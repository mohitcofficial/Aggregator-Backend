import mongoose from "mongoose";
import { catchAsyncError } from "../middleware/catchAsyncError.js";
import { Lead } from "../models/Lead.js";
import ErrorHandler from "../utils/ErrorHandler.js";
import { User } from "../models/User.js";
import Quotation from "../models/Quotation.js";
import { logLeadActivity } from "./leadActivityController.js";
import { safeLogLeadActivity } from "../utils/log.js";

export const createLead = catchAsyncError(async (req, res, next) => {
  const {
    name,
    email,
    phoneNumber,
    service,
    location,
    budget,
    source,
    status,
    assignedTo,
    profit,
    remark,
    leadType = "new",
  } = req.body;
  if (!phoneNumber)
    return next(new ErrorHandler("Phone Number is mandatory !", 400));
  if (!assignedTo && req.user.role === "admin")
    return next(new ErrorHandler("Assigned Employee ID Not Found !", 400));

  var assignedUser;
  const salesPerson = await User.findById(assignedTo);
  if (!salesPerson) return next(new ErrorHandler("Invalid Assigned ID !", 400));
  const isAdmin = req.user.role === "admin";

  if (isAdmin && salesPerson.role === "super_admin")
    return next(new ErrorHandler("You Cannot assign to Super Admin !", 400));

  if (req.user.role === "sales" && salesPerson.role === "super_admin")
    return next(new ErrorHandler("You Cannot assign to Super Admin !", 400));
  if (req.user.role === "sales" && salesPerson.role === "admin")
    return next(new ErrorHandler("You Cannot assign to Admin !", 400));

  assignedUser = assignedTo;

  const leadData = {
    phoneNumber,
    assignedTo: assignedUser,
    createdBy: req.user._id,
  };

  if (name) leadData.name = name;
  if (email) leadData.email = email;
  if (service) leadData.service = service;
  if (location) leadData.location = location;
  if (budget) leadData.budget = budget;
  if (source) leadData.source = source;
  if (status) leadData.status = status;
  if (profit !== undefined) leadData.profit = profit;
  if (remark) leadData.remark = remark;
  if (leadType) leadData.leadType = leadType;

  const lead = await Lead.create(leadData);

  try {
    await logLeadActivity({
      leadId: lead._id,
      performedBy: req.user._id,
      activityType: "created",
      description: "Lead created successfully",
      metadata: {
        assignedTo: assignedUser,
        source: lead.source || null,
        service: lead.service || null,
        status: lead.status || "new",
      },
    });
  } catch (error) {
    console.error("Lead Activity Logging Error:", error);
  }

  res.status(201).json({
    message: "Lead Created Successfully",
    lead,
  });
});

export const getMyLeads = catchAsyncError(async (req, res, next) => {
  const { startDate, endDate, status, source, page = 1, limit = 25 } = req.body;

  if (!startDate || !endDate)
    return next(
      new ErrorHandler("Please provide both start and end dates", 400),
    );

  const start = new Date(startDate);
  const end = new Date(endDate);

  if (isNaN(start) || isNaN(end))
    return next(new ErrorHandler("Invalid date format", 400));

  if (start > end)
    return next(
      new ErrorHandler("Start date cannot be greater than end date", 400),
    );

  const employeeId = req.user._id;

  // const normalizedStart = new Date(start.setHours(0, 0, 0, 0));
  // const normalizedEnd = new Date(end.setHours(23, 59, 59, 999));

  const IST_OFFSET = 330;

  const [startYear, startMonth, startDay] = startDate.split("-").map(Number);
  const [endYear, endMonth, endDay] = endDate.split("-").map(Number);

  const normalizedStart = new Date(
    Date.UTC(startYear, startMonth - 1, startDay) - IST_OFFSET * 60 * 1000,
  );

  const normalizedEnd = new Date(
    Date.UTC(endYear, endMonth - 1, endDay, 23, 59, 59, 999) -
      IST_OFFSET * 60 * 1000,
  );
  const query = {
    $or: [
      { assignedTo: employeeId },
      { assignedTo: { $exists: false } },
      { assignedTo: null },
    ],
    createdAt: { $gte: normalizedStart, $lte: normalizedEnd },
  };

  if (status && status !== "all") query.status = status;
  if (source && source !== "all") query.source = source;

  const pageNumber = parseInt(page);
  const limitNumber = parseInt(limit);
  const skip = (pageNumber - 1) * limitNumber;

  const totalLeads = await Lead.countDocuments(query);

  const leads = await Lead.find(query)
    .populate("assignedTo", "name email phone")
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limitNumber);

  res.status(200).json({
    success: true,
    message: "Leads Fetched Successfully",
    total: totalLeads,
    currentPage: pageNumber,
    totalPages: Math.ceil(totalLeads / limitNumber),
    limit: limitNumber,
    count: leads.length,
    leads,
  });
});

export const getAllLeads = catchAsyncError(async (req, res, next) => {
  const {
    startDate,
    endDate,
    source,
    status,
    assignedTo,
    page = 1,
    limit = 25,
  } = req.body;

  if (!startDate || !endDate)
    return next(
      new ErrorHandler("Please provide both start and end dates", 400),
    );

  const start = new Date(startDate);
  const end = new Date(endDate);

  if (isNaN(start) || isNaN(end))
    return next(new ErrorHandler("Invalid date format", 400));

  if (start > end)
    return next(
      new ErrorHandler("Start date cannot be greater than end date", 400),
    );

  // const normalizedStart = new Date(start.setHours(0, 0, 0, 0));
  // const normalizedEnd = new Date(end.setHours(23, 59, 59, 999));

  const IST_OFFSET = 330;

  const [startYear, startMonth, startDay] = startDate.split("-").map(Number);
  const [endYear, endMonth, endDay] = endDate.split("-").map(Number);

  const normalizedStart = new Date(
    Date.UTC(startYear, startMonth - 1, startDay) - IST_OFFSET * 60 * 1000,
  );

  const normalizedEnd = new Date(
    Date.UTC(endYear, endMonth - 1, endDay, 23, 59, 59, 999) -
      IST_OFFSET * 60 * 1000,
  );

  const query = {
    createdAt: { $gte: normalizedStart, $lte: normalizedEnd },
  };

  if (status && status !== "all") query.status = status;
  if (source && source !== "all") query.source = source;

  if (assignedTo && assignedTo !== "all") {
    if (!mongoose.Types.ObjectId.isValid(assignedTo))
      return next(new ErrorHandler("Invalid assignedTo ID", 400));

    query.assignedTo = assignedTo;
  }

  const pageNumber = parseInt(page);
  const limitNumber = parseInt(limit);

  const skip = (pageNumber - 1) * limitNumber;

  const totalLeads = await Lead.countDocuments(query);

  const leads = await Lead.find(query)
    .populate("assignedTo", "name email phone")
    .populate("createdBy", "name")
    .populate("followUps.createdBy", "name email")
    .populate("followUps.lastEditedBy", "name email")
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limitNumber);

  res.status(200).json({
    success: true,
    message: "Leads Fetched Successfully",

    total: totalLeads,
    currentPage: pageNumber,
    totalPages: Math.ceil(totalLeads / limitNumber),
    limit: limitNumber,

    count: leads.length,
    leads,
  });
});

export const getLeadById = catchAsyncError(async (req, res, next) => {
  const { id } = req.params;

  if (!id) {
    return next(new ErrorHandler("Lead ID is required", 400));
  }

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return next(new ErrorHandler("Invalid Lead ID", 400));
  }

  const objectId = new mongoose.Types.ObjectId(id);

  const lead = await Lead.findById(objectId)
    .populate("assignedTo", "name email phone")
    .populate("createdBy", "name")
    .populate("followUps.createdBy", "name email")
    .populate("followUps.lastEditedBy", "name");

  if (!lead) {
    return next(new ErrorHandler("Lead not found", 404));
  }

  const quotations = await Quotation.find({ leadId: lead._id })
    .sort({ createdAt: -1 })
    .populate("createdBy", "name email");

  res.status(200).json({
    success: true,
    lead,
    quotations,
  });
});

export const deleteLead = catchAsyncError(async (req, res, next) => {
  const { id } = req.params;

  if (!id) {
    return next(new ErrorHandler("Please provide lead ID", 400));
  }

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return next(new ErrorHandler("Invalid Lead ID", 400));
  }

  const lead = await Lead.findById(id);

  if (!lead) {
    return next(new ErrorHandler("Lead not found", 404));
  }

  const followUpCount = lead.followUps?.length || 0;

  const quotationResult = await Quotation.deleteMany({
    leadId: lead._id,
  });

  await Lead.findByIdAndDelete(id);

  await safeLogLeadActivity({
    leadId: lead._id,
    performedBy: req.user._id,
    activityType: "deleted",
    description: `Lead "${lead.name}" was deleted`,
    metadata: {
      leadName: lead.name,
      phoneNumber: lead.phoneNumber,
      deletedFollowUps: followUpCount,
      deletedQuotations: quotationResult.deletedCount,
    },
  });

  res.status(200).json({
    success: true,
    message: "Lead and all linked records deleted successfully",
    deleted: {
      lead: true,
      followUps: followUpCount,
      quotations: quotationResult.deletedCount,
    },
  });
});

export const updateLead = catchAsyncError(async (req, res, next) => {
  const {
    status,
    source,
    remark,
    profit,
    name,
    email,
    convertedAt,
    assignedTo,
    location,
    budget,
    phoneNumber,
    leadType,
  } = req.body;

  const id = req.params.id;

  if (!id) {
    return next(new ErrorHandler("ID is required", 400));
  }

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return next(new ErrorHandler("Invalid Lead ID", 400));
  }

  // Validate status
  const validStatuses = [
    "new",
    "interested",
    "not_interested",
    "unreachable",
    "converted",
  ];

  if (status !== undefined && !validStatuses.includes(status)) {
    return next(new ErrorHandler("Invalid status value.", 400));
  }

  // Validate source
  const validSources = ["mail", "call", "whatsapp", "meta", "referral"];

  if (source !== undefined && !validSources.includes(source)) {
    return next(new ErrorHandler("Invalid source value.", 400));
  }

  // Find lead
  const lead = await Lead.findById(id);

  if (!lead) {
    return next(new ErrorHandler("Lead Not Found!", 404));
  }

  // Compare values
  const changes = [];

  const normalizeValue = (value) => {
    if (value === null || value === undefined) return value;
    if (value instanceof Date) return value.getTime();
    return value.toString();
  };

  const formatValue = (value) => {
    if (value === null || value === undefined) return null;
    if (value instanceof Date) return value.toISOString();
    return value.toString();
  };

  const addChange = (field, oldValue, newValue) => {
    if (normalizeValue(oldValue) !== normalizeValue(newValue)) {
      changes.push({
        field,
        oldValue: formatValue(oldValue),
        newValue: formatValue(newValue),
      });
    }
  };

  // Prepare update data
  const updateData = {};

  if (status && status !== lead.status) {
    updateData.status = status;
    addChange("status", lead.status, status);
  }

  if (name && name !== lead.name) {
    updateData.name = name;
    addChange("name", lead.name, name);
  }

  if (email && email !== lead.email) {
    updateData.email = email;
    addChange("email", lead.email, email);
  }
  if (phoneNumber && phoneNumber !== lead.phoneNumber) {
    updateData.phoneNumber = phoneNumber;
    addChange("phoneNumber", lead.phoneNumber, phoneNumber);
  }

  if (source && source !== lead.source) {
    updateData.source = source;
    addChange("source", lead.source, source);
  }

  if (remark && remark !== lead.remark) {
    updateData.remark = remark;
    addChange("remark", lead.remark, remark);
  }

  if (profit && profit !== lead.profit) {
    updateData.profit = profit;
    addChange("profit", lead.profit, profit);
  }

  if (location && location !== lead.location) {
    updateData.location = location;
    addChange("location", lead.location, location);
  }

  if (budget && budget !== lead.budget) {
    updateData.budget = budget;
    addChange("budget", lead.budget, budget);
  }
  if (leadType && leadType !== lead.leadType) {
    updateData.leadType = leadType;
    addChange("leadType", lead.leadType, leadType);
  }

  if (convertedAt && convertedAt !== lead.assignedTo) {
    updateData.convertedAt = convertedAt;

    const oldDate = lead.convertedAt
      ? new Date(lead.convertedAt).toLocaleDateString("en-CA", {
          timeZone: "Asia/Kolkata",
        })
      : null;

    const newDate = convertedAt
      ? new Date(convertedAt).toLocaleDateString("en-CA", {
          timeZone: "Asia/Kolkata",
        })
      : null;

    if (oldDate !== newDate) {
      changes.push({
        field: "convertedAt",
        oldValue: oldDate,
        newValue: newDate,
      });
    }
  }

  // Validate reassignment
  let assignedEmployee = null;

  if (assignedTo && assignedTo !== lead.assignedTo) {
    if (!mongoose.Types.ObjectId.isValid(assignedTo)) {
      return next(new ErrorHandler("Invalid Assigned Employee ID", 400));
    }

    assignedEmployee =
      await User.findById(assignedTo).select("name email role");

    if (!assignedEmployee || assignedEmployee.role !== "sales") {
      return next(new ErrorHandler("Invalid Sales Employee ID", 400));
    }

    updateData.assignedTo = assignedTo;
    addChange("assignedTo", lead.assignedTo, assignedTo);
  }

  // Automatically set conversion date
  if (status === "converted" && !lead.convertedAt) {
    updateData.convertedAt = new Date();

    addChange("convertedAt", lead.convertedAt, updateData.convertedAt);
  }

  // Check for actual changes
  if (changes.length === 0) {
    return next(new ErrorHandler("No changes detected to update", 400));
  }

  // Update lead
  const updatedLead = await Lead.findByIdAndUpdate(
    id,
    { $set: updateData },
    {
      new: true,
      runValidators: true,
    },
  )
    .populate("assignedTo", "name email phone")
    .populate("createdBy", "name email phone");

  // ==========================================
  // ACTIVITY LOGGING
  // ==========================================

  const statusChanges = changes.filter((item) => item.field === "status");

  const assignmentChanges = changes.filter(
    (item) => item.field === "assignedTo",
  );

  const otherChanges = changes.filter(
    (item) => !["status", "assignedTo"].includes(item.field),
  );

  // Status activity
  if (statusChanges.length > 0) {
    const change = statusChanges[0];

    await safeLogLeadActivity({
      leadId: lead._id,
      performedBy: req.user._id,
      activityType: "status_changed",
      description: `Lead status changed from ${change.oldValue} to ${change.newValue}`,
      metadata: {
        changes: statusChanges,
      },
    });
  }

  // Assignment activity
  if (assignmentChanges.length > 0) {
    await safeLogLeadActivity({
      leadId: lead._id,
      performedBy: req.user._id,
      activityType: "assigned",
      description: `Lead assigned to ${assignedEmployee.name}`,
      metadata: {
        changes: assignmentChanges,
        assignedEmployee: {
          id: assignedEmployee._id,
          name: assignedEmployee.name,
        },
      },
    });
  }

  // General update activity
  if (otherChanges.length > 0) {
    await safeLogLeadActivity({
      leadId: lead._id,
      performedBy: req.user._id,
      activityType: "updated",
      description: `Lead details updated: ${otherChanges
        .map((item) => item.field)
        .join(", ")}`,
      metadata: {
        changes: otherChanges,
      },
    });
  }

  res.status(200).json({
    success: true,
    message: "Lead updated successfully",
    lead: updatedLead,
  });
});

export const assignLeadToMe = catchAsyncError(async (req, res, next) => {
  const { leadId } = req.params;

  if (!leadId) {
    return next(new ErrorHandler("Lead ID is required", 400));
  }

  const lead = await Lead.findById(leadId);

  if (!lead) {
    return next(new ErrorHandler("Lead not found", 404));
  }

  if (req.user.role === "sales") {
    // Already assigned to someone
    if (lead.assignedTo) {
      if (lead.assignedTo.toString() === req.user._id.toString()) {
        return next(new ErrorHandler("Lead already assigned to you!", 400));
      }

      return next(new ErrorHandler("Lead already taken by another user!", 400));
    }
  }

  const previousAssignedTo = lead.assignedTo;

  lead.assignedTo = req.user._id;

  await lead.save();

  // Log lead activity
  await safeLogLeadActivity({
    leadId: lead._id,
    performedBy: req.user._id,
    activityType: "assigned",
    description: `Lead assigned to ${req.user.name}`,
    metadata: {
      changes: [
        {
          field: "assignedTo",
          oldValue: previousAssignedTo || null,
          newValue: req.user._id,
        },
      ],
    },
  });

  res.status(200).json({
    success: true,
    message: "Lead assigned successfully!",
    lead,
  });
});

export const deleteFollowUp = catchAsyncError(async (req, res, next) => {
  const { leadId, followUpId } = req.params;

  if (!leadId || !followUpId) {
    return next(new ErrorHandler("Lead ID and Follow-up ID are required", 400));
  }

  if (
    !mongoose.Types.ObjectId.isValid(leadId) ||
    !mongoose.Types.ObjectId.isValid(followUpId)
  ) {
    return next(new ErrorHandler("Invalid ID provided", 400));
  }

  const lead = await Lead.findById(leadId);

  if (!lead) {
    return next(new ErrorHandler("Lead not found", 404));
  }

  const followUp = lead.followUps.id(followUpId);

  if (!followUp) {
    return next(new ErrorHandler("Follow-up not found", 404));
  }

  // Preserve follow-up details before deletion
  const deletedFollowUp = {
    followUpId: followUp._id,
    date: followUp.date,
    note: followUp.note,
    createdBy: followUp.createdBy,
  };

  // Delete follow-up
  followUp.deleteOne();

  await lead.save();

  // Activity log
  await safeLogLeadActivity({
    leadId: lead._id,
    performedBy: req.user._id,
    activityType: "deleted",
    description: `A follow-up was deleted from lead "${lead.name}"`,
    metadata: {
      leadName: lead.name,
      followUpId: deletedFollowUp.followUpId,
      followUpDate: deletedFollowUp.date,
      followUpNote: deletedFollowUp.note,
      followUpCreatedBy: deletedFollowUp.createdBy,
    },
  });

  await lead.populate([
    { path: "assignedTo", select: "name email phone" },
    { path: "followUps.createdBy", select: "name email" },
    { path: "followUps.lastEditedBy", select: "name email" },
  ]);

  res.status(200).json({
    success: true,
    message: "Follow-up deleted successfully",
    lead,
  });
});

export const createLeadFollowUp = catchAsyncError(async (req, res, next) => {
  try {
    const { date, note } = req.body;

    if (!date || !note?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Date and note are required",
      });
    }

    const lead = await Lead.findById(req.params.id);

    if (!lead) {
      return res.status(404).json({
        success: false,
        message: "Lead not found",
      });
    }

    const followUp = {
      date: new Date(date),
      note: note.trim(),
      createdBy: req.user._id,
    };

    lead.followUps.push(followUp);

    await lead.save();

    // Activity Log
    await safeLogLeadActivity({
      leadId: lead._id,
      performedBy: req.user._id,
      activityType: "created",
      description: `A follow-up was added to lead "${lead.name}"`,
      metadata: {
        leadName: lead.name,
        followUpId: lead.followUps[lead.followUps.length - 1]._id,
        followUpDate: followUp.date,
        followUpNote: followUp.note,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Follow-up created successfully",
      lead,
    });
  } catch (error) {
    next(error);
  }
});

// UPDATE FOLLOW-UP
export const updateLeadFollowUp = catchAsyncError(async (req, res, next) => {
  try {
    const { date, note } = req.body;

    const lead = await Lead.findById(req.params.id);

    if (!lead) {
      return res.status(404).json({
        success: false,
        message: "Lead not found",
      });
    }

    const followUp = lead.followUps.id(req.params.followUpId);

    if (!followUp) {
      return res.status(404).json({
        success: false,
        message: "Follow-up not found",
      });
    }

    // Capture old values before updating
    const oldValues = {
      date: followUp.date,
      note: followUp.note,
    };

    if (date) followUp.date = new Date(date);
    if (note !== undefined) followUp.note = note.trim();

    followUp.lastEditedAt = new Date();
    followUp.lastEditedBy = req.user._id;

    await lead.save();

    // Activity Log
    await safeLogLeadActivity({
      leadId: lead._id,
      performedBy: req.user._id,
      activityType: "updated",
      description: `A follow-up was updated for lead "${lead.name}"`,
      metadata: {
        leadName: lead.name,
        followUpId: followUp._id,
        oldValues,
        newValues: {
          date: followUp.date,
          note: followUp.note,
        },
      },
    });

    return res.status(200).json({
      success: true,
      message: "Follow-up updated successfully",
      lead,
    });
  } catch (error) {
    next(error);
  }
});

// DELETE FOLLOW-UP
export const deleteLeadFollowUp = catchAsyncError(async (req, res, next) => {
  try {
    const lead = await Lead.findById(req.params.id);

    if (!lead) {
      return res.status(404).json({
        success: false,
        message: "Lead not found",
      });
    }

    const followUp = lead.followUps.id(req.params.followUpId);

    if (!followUp) {
      return res.status(404).json({
        success: false,
        message: "Follow-up not found",
      });
    }

    // Preserve deleted follow-up details
    const deletedFollowUp = {
      followUpId: followUp._id,
      date: followUp.date,
      note: followUp.note,
      createdBy: followUp.createdBy,
    };

    // Delete follow-up
    followUp.deleteOne();

    await lead.save();

    // Activity Log
    await safeLogLeadActivity({
      leadId: lead._id,
      performedBy: req.user._id,
      activityType: "deleted",
      description: `A follow-up was deleted from lead "${lead.name}"`,
      metadata: {
        leadName: lead.name,
        followUpId: deletedFollowUp.followUpId,
        followUpDate: deletedFollowUp.date,
        followUpNote: deletedFollowUp.note,
        followUpCreatedBy: deletedFollowUp.createdBy,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Follow-up deleted successfully",
    });
  } catch (error) {
    next(error);
  }
});

export const updateLeadCreatedAt = catchAsyncError(async (req, res, next) => {
  const { leadId } = req.params;
  const { createdAt } = req.body;

  if (!mongoose.Types.ObjectId.isValid(leadId)) {
    return next(new ErrorHandler("Invalid lead ID!", 400));
  }

  if (!createdAt || isNaN(new Date(createdAt).getTime())) {
    return next(new ErrorHandler("Valid creation date is required!", 400));
  }

  const lead = await Lead.findById(leadId);

  if (!lead) {
    return next(new ErrorHandler("Lead not found!", 404));
  }

  const oldValue = lead.createdAt;
  const newValue = new Date(createdAt);

  // Direct MongoDB update (bypasses Mongoose immutability)
  const result = await Lead.collection.updateOne(
    { _id: lead._id },
    {
      $set: {
        createdAt: newValue,
      },
    },
  );

  console.log("MongoDB update result:", result);

  if (result.matchedCount === 0) {
    return next(new ErrorHandler("Lead not found during update!", 404));
  }

  // Fetch updated document
  const updatedLead = await Lead.findById(leadId).lean();

  console.log("Updated createdAt:", updatedLead.createdAt);

  await safeLogLeadActivity({
    leadId: lead._id,
    performedBy: req.user._id,
    activityType: "updated",
    description: `Lead creation date changed from ${oldValue.toLocaleString("en-IN")} to ${newValue.toLocaleString("en-IN")}`,
    metadata: {
      changes: [
        {
          field: "createdAt",
          oldValue,
          newValue,
        },
      ],
    },
  });

  res.status(200).json({
    success: true,
    message: "Lead creation date updated successfully",
    lead: updatedLead,
  });
});
