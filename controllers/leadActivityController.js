import { catchAsyncError } from "../middleware/catchAsyncError.js";
import LeadActivity from "../models/LeadActivity.js";

// Reusable helper: call this from other controllers
export const logLeadActivity = catchAsyncError(
  async ({ leadId, performedBy, activityType, description, metadata = {} }) => {
    try {
      if (!leadId || !performedBy || !activityType || !description) {
        throw new Error("Missing required activity details");
      }

      return await LeadActivity.create({
        lead: leadId,
        performedBy,
        activityType,
        description,
        metadata,
      });
    } catch (error) {
      // Activity logging should not undo an already successful lead action.
      console.error("Lead activity logging failed:", error);
      return null;
    }
  },
);

// API: Get activities for a particular lead
export const getAllLeadActivities = catchAsyncError(async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
    const skip = (page - 1) * limit;

    const [activities, total] = await Promise.all([
      LeadActivity.find()
        .populate("performedBy", "name email profileImage role")
        .populate("lead", "name phoneNumber email service status")
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),

      LeadActivity.countDocuments(),
    ]);

    return res.status(200).json({
      success: true,
      message: "All lead activities fetched successfully",
      data: activities,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page * limit < total,
        hasPrevPage: page > 1,
      },
    });
  } catch (error) {
    return next(error);
  }
});
