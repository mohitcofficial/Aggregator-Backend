import mongoose from "mongoose";
import { User } from "../models/User.js";
import { Lead } from "../models/Lead.js";
import { catchAsyncError } from "../middleware/catchAsyncError.js";
import ErrorHandler from "../utils/ErrorHandler.js";

// --------------------------------------------------
// AGGREGATE LEAD PERFORMANCE
// --------------------------------------------------

// const getEmployeeStats = async (employeeIds, range) => {
//   return Lead.aggregate([
//     {
//       $match: {
//         assignedTo: {
//           $in: employeeIds,
//         },
//         createdAt: {
//           $gte: range.start,
//           $lte: range.end,
//         },
//       },
//     },
//     {
//       $addFields: {
//         followUpCount: {
//           $size: {
//             $ifNull: ["$followUps", []],
//           },
//         },
//       },
//     },
//     {
//       $group: {
//         _id: "$assignedTo",

//         totalLeads: {
//           $sum: 1,
//         },

//         totalConversions: {
//           $sum: {
//             $cond: [{ $eq: ["$status", "converted"] }, 1, 0],
//           },
//         },

//         totalFollowups: {
//           $sum: "$followUpCount",
//         },

//         totalProfit: {
//           $sum: {
//             $ifNull: ["$profit", 0],
//           },
//         },
//       },
//     },
//   ]);
// };

const getEmployeeStats = async (employeeIds, range) => {
  const result = await Lead.aggregate([
    {
      $match: {
        assignedTo: { $in: employeeIds },
      },
    },

    {
      $facet: {
        // New business leads only
        leadStats: [
          {
            $match: {
              leadType: { $ne: "renewal" },
              createdAt: {
                $gte: range.start,
                $lte: range.end,
              },
            },
          },
          {
            $group: {
              _id: "$assignedTo",

              totalLeads: { $sum: 1 },

              totalFollowups: {
                $sum: {
                  $size: {
                    $ifNull: ["$followUps", []],
                  },
                },
              },
            },
          },
        ],

        // New business conversions only
        conversionStats: [
          {
            $match: {
              // leadType: { $ne: "renewal" },
              status: "converted",
              convertedAt: {
                $gte: range.start,
                $lte: range.end,
              },
            },
          },
          {
            $group: {
              _id: "$assignedTo",
              totalConversions: { $sum: 1 },
            },
          },
        ],

        // Total profit and renewal profit
        profitStats: [
          {
            $match: {
              status: "converted",
              convertedAt: {
                $gte: range.start,
                $lte: range.end,
              },
            },
          },
          {
            $group: {
              _id: "$assignedTo",

              // New business + renewal profit
              totalProfit: {
                $sum: {
                  $ifNull: ["$profit", 0],
                },
              },

              // Renewal profit only
              renewalProfit: {
                $sum: {
                  $cond: [
                    { $eq: ["$leadType", "renewal"] },
                    { $ifNull: ["$profit", 0] },
                    0,
                  ],
                },
              },
            },
          },
        ],
        // 4. Renewal statistics
        renewalStats: [
          {
            $match: {
              leadType: "renewal",
              createdAt: {
                $gte: range.start,
                $lte: range.end,
              },
            },
          },
          {
            $group: {
              _id: "$assignedTo",
              totalRenewals: { $sum: 1 },
            },
          },
        ],
      },
    },
  ]);

  const {
    leadStats = [],
    conversionStats = [],
    profitStats = [],
    renewalStats = [],
  } = result[0] || {};

  const statsMap = new Map();

  // Lead statistics
  leadStats.forEach((item) => {
    statsMap.set(item._id.toString(), {
      _id: item._id,
      totalLeads: item.totalLeads,
      totalFollowups: item.totalFollowups,
      totalConversions: 0,
      totalProfit: 0,
      renewalProfit: 0,
      totalRenewals: 0,
    });
  });

  // Conversion statistics
  conversionStats.forEach((item) => {
    const id = item._id.toString();

    const existing = statsMap.get(id) || {
      _id: item._id,
      totalLeads: 0,
      totalFollowups: 0,
      totalConversions: 0,
      totalProfit: 0,
      renewalProfit: 0,
    };

    statsMap.set(id, {
      ...existing,
      totalConversions: item.totalConversions,
    });
  });

  // Profit statistics
  profitStats.forEach((item) => {
    const id = item._id.toString();

    const existing = statsMap.get(id) || {
      _id: item._id,
      totalLeads: 0,
      totalFollowups: 0,
      totalConversions: 0,
      totalProfit: 0,
      renewalProfit: 0,
    };

    statsMap.set(id, {
      ...existing,
      totalProfit: item.totalProfit,
      renewalProfit: item.renewalProfit,
    });
  });

  // Renewal counts
  renewalStats.forEach((item) => {
    const id = item._id.toString();

    const existing = statsMap.get(id) || {
      _id: item._id,
      totalLeads: 0,
      totalFollowups: 0,
      totalConversions: 0,
      totalProfit: 0,
      renewalProfit: 0,
      totalRenewals: 0,
    };

    statsMap.set(id, {
      ...existing,
      totalRenewals: item.totalRenewals,
    });
  });

  return Array.from(statsMap.values());
};

// --------------------------------------------------
// KPI COMPARISON
// --------------------------------------------------

const createComparison = (current, previous) => {
  const difference = current - previous;

  let percentage = null;
  let direction = "same";
  let comparisonStatus = "normal";

  if (difference > 0) direction = "ahead";
  if (difference < 0) direction = "behind";

  if (previous === 0) {
    if (current > 0) {
      direction = "ahead";
      comparisonStatus = "new";
    } else {
      percentage = 0;
    }
  } else {
    percentage = Number(((difference / Math.abs(previous)) * 100).toFixed(2));
  }

  return {
    current: Number(current.toFixed(2)),
    previous: Number(previous.toFixed(2)),
    difference: Number(difference.toFixed(2)),
    percentage,
    direction,
    comparisonStatus,
  };
};

// --------------------------------------------------
// CALCULATE TOTALS
// --------------------------------------------------

const calculateTotals = (stats) => {
  return stats.reduce(
    (acc, item) => ({
      totalLeads: acc.totalLeads + (item.totalLeads || 0),
      totalConversions: acc.totalConversions + (item.totalConversions || 0),
      totalFollowups: acc.totalFollowups + (item.totalFollowups || 0),

      totalProfit: acc.totalProfit + (item.totalProfit || 0),
      renewalProfit: acc.renewalProfit + (item.renewalProfit || 0),

      totalRenewals: acc.totalRenewals + (item.totalRenewals || 0),
    }),
    {
      totalLeads: 0,
      totalConversions: 0,
      totalFollowups: 0,
      totalProfit: 0,
      renewalProfit: 0,
      totalRenewals: 0,
    },
  );
};

// --------------------------------------------------
// DASHBOARD CONTROLLER
// --------------------------------------------------

const IST_OFFSET = 330 * 60 * 1000;

// Parse YYYY-MM-DD without JavaScript timezone ambiguity
const parseDateOnly = (dateString) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateString || "")) {
    return null;
  }

  const [year, month, day] = dateString.split("-").map(Number);

  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return { year, month, day };
};

// Convert IST calendar dates into UTC boundaries
const getISTDateRange = (start, end) => {
  const startUTC = Date.UTC(start.year, start.month - 1, start.day);

  const endUTC = Date.UTC(end.year, end.month - 1, end.day + 1);

  return {
    start: new Date(startUTC - IST_OFFSET),
    end: new Date(endUTC - IST_OFFSET - 1),
  };
};

// Shift a date by months while handling month-end dates
const shiftDateByMonths = (date, months) => {
  const targetMonth = date.month - 1 + months;

  const year = date.year + Math.floor(targetMonth / 12);
  const month = ((targetMonth % 12) + 12) % 12;

  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

  return {
    year,
    month: month + 1,
    day: Math.min(date.day, lastDay),
  };
};

// Generate current and previous comparison ranges
export const getDateRanges = (startDate, endDate) => {
  const start = parseDateOnly(startDate);
  const end = parseDateOnly(endDate);

  if (!start || !end) return null;

  const startValue = Date.UTC(start.year, start.month - 1, start.day);

  const endValue = Date.UTC(end.year, end.month - 1, end.day);

  if (startValue > endValue) return null;

  const previousStart = shiftDateByMonths(start, -1);
  const previousEnd = shiftDateByMonths(end, -1);

  return {
    current: getISTDateRange(start, end),
    previous: getISTDateRange(previousStart, previousEnd),
  };
};

export const getSalesDashboardData = catchAsyncError(async (req, res) => {
  try {
    const { startDate, endDate, employeeId = "all" } = req.query;

    // 1. Validate dates and generate IST date ranges
    const ranges = getDateRanges(startDate, endDate);

    if (!ranges) {
      return res.status(400).json({
        success: false,
        message:
          "Invalid date range. Please provide valid startDate and endDate.",
      });
    }

    // 2. Validate employee ID
    if (
      req.user.role !== "sales" &&
      employeeId !== "all" &&
      !mongoose.Types.ObjectId.isValid(employeeId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid employee ID.",
      });
    }

    // 3. Determine effective employee ID
    const selectedEmployeeId =
      req.user.role === "sales"
        ? req.user._id
        : employeeId !== "all"
          ? new mongoose.Types.ObjectId(employeeId)
          : null;

    // 4. Get employees
    const userFilter = {
      isActive: true,
    };

    if (selectedEmployeeId) {
      userFilter._id = selectedEmployeeId;
    }

    const employees = await User.find(userFilter)
      .select("name email profileImage role target")
      .lean();

    if (selectedEmployeeId && !employees.length) {
      return res.status(404).json({
        success: false,
        message: "Employee not found.",
      });
    }

    const employeeIds = employees.map((employee) => employee._id);

    // 5. Common filter: Exclude renewal leads
    // $ne also includes older records where leadType is missing.
    const newBusinessFilter = {
      leadType: { $ne: "renewal" },
    };

    // 6. Current period lead filter
    const leadFilter = {
      ...newBusinessFilter,
      createdAt: {
        $gte: ranges.current.start,
        $lte: ranges.current.end,
      },
    };

    // 7. Previous period lead filter
    const previousLeadFilter = {
      ...newBusinessFilter,
      createdAt: {
        $gte: ranges.previous.start,
        $lte: ranges.previous.end,
      },
    };

    // 8. Apply employee filter
    if (selectedEmployeeId) {
      leadFilter.assignedTo = selectedEmployeeId;
      previousLeadFilter.assignedTo = selectedEmployeeId;
    }

    // 9. Fetch lead counts and employee statistics
    const [currentTotalLeads, previousTotalLeads, currentStats, previousStats] =
      await Promise.all([
        Lead.countDocuments(leadFilter),

        Lead.countDocuments(previousLeadFilter),

        employeeIds.length
          ? getEmployeeStats(employeeIds, ranges.current, newBusinessFilter)
          : [],

        employeeIds.length
          ? getEmployeeStats(employeeIds, ranges.previous, newBusinessFilter)
          : [],
      ]);

    // 10. Create employee performance maps
    const currentMap = new Map(
      currentStats.map((item) => [item._id.toString(), item]),
    );

    // 11. Calculate employee-based totals
    const currentTotals = calculateTotals(currentStats);
    const previousTotals = calculateTotals(previousStats);

    // 12. Calculate KPI values
    const getKpiValues = (totals, totalLeads) => {
      const conversionRate = totalLeads
        ? (totals.totalConversions / totalLeads) * 100
        : 0;

      const avgFollowups = totalLeads ? totals.totalFollowups / totalLeads : 0;

      const totalTarget = employees.reduce(
        (sum, employee) => sum + (Number(employee.target) || 0),
        0,
      );

      const targetAchievement = totalTarget
        ? (totals.totalProfit / totalTarget) * 100
        : 0;

      return {
        totalLeads,
        totalConversions: totals.totalConversions,
        conversionRate,
        avgFollowups,
        totalProfit: totals.totalProfit,
        renewalProfit: totals.renewalProfit,
        totalRenewals: totals.totalRenewals,
        targetAchievement,
      };
    };

    const currentKpis = getKpiValues(currentTotals, currentTotalLeads);

    const previousKpis = getKpiValues(previousTotals, previousTotalLeads);

    // 13. Create KPI comparisons
    const kpis = {};

    Object.keys(currentKpis).forEach((key) => {
      kpis[key] = createComparison(currentKpis[key], previousKpis[key]);
    });

    // Conversion rate percentage point difference
    kpis.conversionRate.percentagePointDifference = Number(
      (currentKpis.conversionRate - previousKpis.conversionRate).toFixed(2),
    );

    // 14. Employee performance
    const employeePerformance = employees.map((employee) => {
      const id = employee._id.toString();

      const stats = currentMap.get(id) || {};

      const totalLeads = stats.totalLeads || 0;
      const totalConversions = stats.totalConversions || 0;
      const totalFollowups = stats.totalFollowups || 0;
      const totalProfit = stats.totalProfit || 0;
      const renewalProfit = stats.renewalProfit || 0;
      const totalRenewals = stats.totalRenewals || 0;

      const target = Number(employee.target) || 0;

      const conversionRate = totalLeads
        ? (totalConversions / totalLeads) * 100
        : 0;

      const avgFollowups = totalLeads ? totalFollowups / totalLeads : 0;

      const targetAchievement = target ? (totalProfit / target) * 100 : 0;

      return {
        employeeId: employee._id,
        employeeRole: employee.role,
        employeeName: employee.name,
        email: employee.email,
        profileImage: employee.profileImage,

        leadsTaken: totalLeads,
        avgFollowups: Number(avgFollowups.toFixed(2)),

        conversion: totalConversions,
        conversionRate: Number(conversionRate.toFixed(2)),

        profit: totalProfit,
        renewals: totalRenewals,
        renewalProfit,
        target,

        targetAchievement: Number(targetAchievement.toFixed(2)),
      };
    });

    // 15. Sort employees by profit
    employeePerformance.sort((a, b) => b.profit - a.profit);

    // 16. Response
    return res.status(200).json({
      success: true,

      data: {
        filters: {
          startDate,
          endDate,
          employeeId: selectedEmployeeId
            ? selectedEmployeeId.toString()
            : "all",

          previousStartDate: ranges.previous.start,
          previousEndDate: ranges.previous.end,
        },

        kpis,

        employeePerformance,
      },
    });
  } catch (error) {
    console.error("Sales Dashboard Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch sales dashboard data.",
      error: error.message,
    });
  }
});

const TIME_ZONE = "Asia/Kolkata";
const OFFSET = 330 * 60 * 1000;

// Get current and previous month boundaries
const getMonthBoundaries = () => {
  const now = new Date();

  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "numeric",
  }).formatToParts(now);

  const year = Number(parts.find((p) => p.type === "year").value);
  const month = Number(parts.find((p) => p.type === "month").value);

  const toISTDate = (y, m, day) => new Date(Date.UTC(y, m - 1, day) - OFFSET);

  const currentStart = toISTDate(year, month, 1);

  const previousStart =
    month === 1 ? toISTDate(year - 1, 12, 1) : toISTDate(year, month - 1, 1);

  return {
    currentStart,
    currentEnd: now,

    previousStart,
    previousEnd: currentStart,

    currentMonth: month,
    currentYear: year,

    previousMonth: month === 1 ? 12 : month - 1,
    previousYear: month === 1 ? year - 1 : year,
  };
};

const getWeeklyData = async ({
  dateField,
  startDate,
  endDate,
  employeeId,
  calculateProfit = false,
  excludeRenewals = false,
}) => {
  const match = {
    [dateField]: {
      $gte: startDate,
      $lt: endDate,
    },
  };

  // Employee filter
  if (employeeId) {
    match.assignedTo = employeeId;
  }

  // Exclude renewal leads when required
  // Also includes old records where leadType is missing
  if (excludeRenewals) {
    match.leadType = { $ne: "renewal" };
  }

  // Profit only from converted leads
  if (calculateProfit) {
    match.status = "converted";
  }

  const pipeline = [
    {
      $match: match,
    },
    {
      $project: {
        dateParts: {
          $dateToParts: {
            date: `$${dateField}`,
            timezone: TIME_ZONE,
          },
        },
        profit: 1,
      },
    },
    {
      $project: {
        year: "$dateParts.year",
        month: "$dateParts.month",
        week: {
          $ceil: {
            $divide: ["$dateParts.day", 7],
          },
        },
        profit: 1,
      },
    },
    {
      $group: {
        _id: {
          year: "$year",
          month: "$month",
          week: "$week",
        },
        value: calculateProfit
          ? {
              $sum: {
                $ifNull: ["$profit", 0],
              },
            }
          : {
              $sum: 1,
            },
      },
    },
  ];

  return Lead.aggregate(pipeline);
};

// Combine weekly data for all three metrics
const formatWeeklyComparison = ({
  currentLeads,
  previousLeads,
  currentConversions,
  previousConversions,
  currentProfit,
  previousProfit,
  dates,
}) => {
  const getValue = (data, month, year, week) => {
    const result = data.find(
      (item) =>
        item._id.month === month &&
        item._id.year === year &&
        item._id.week === week,
    );

    return result?.value || 0;
  };

  return Array.from({ length: 5 }, (_, index) => {
    const week = index + 1;

    return {
      week: `W${week}`,

      leads: {
        current: getValue(
          currentLeads,
          dates.currentMonth,
          dates.currentYear,
          week,
        ),
        previous: getValue(
          previousLeads,
          dates.previousMonth,
          dates.previousYear,
          week,
        ),
      },

      conversions: {
        current: getValue(
          currentConversions,
          dates.currentMonth,
          dates.currentYear,
          week,
        ),
        previous: getValue(
          previousConversions,
          dates.previousMonth,
          dates.previousYear,
          week,
        ),
      },

      profit: {
        current: getValue(
          currentProfit,
          dates.currentMonth,
          dates.currentYear,
          week,
        ),
        previous: getValue(
          previousProfit,
          dates.previousMonth,
          dates.previousYear,
          week,
        ),
      },
    };
  });
};

// Main Sales Overview Controller

export const getSalesOverview = catchAsyncError(async (req, res, next) => {
  var { assignedTo } = req.query;

  if (assignedTo === "all") assignedTo = null;

  // Validate employee ID
  if (assignedTo && !mongoose.Types.ObjectId.isValid(assignedTo)) {
    return next(new ErrorHandler("Invalid employee ID", 400));
  }

  const employeeId = assignedTo
    ? new mongoose.Types.ObjectId(assignedTo)
    : null;

  const dates = getMonthBoundaries();

  const [
    currentLeads,
    previousLeads,
    currentConversions,
    previousConversions,
    currentProfit,
    previousProfit,
  ] = await Promise.all([
    // Current month leads (exclude renewals)
    getWeeklyData({
      dateField: "createdAt",
      startDate: dates.currentStart,
      endDate: dates.currentEnd,
      employeeId,
      excludeRenewals: true,
    }),

    // Previous month leads (exclude renewals)
    getWeeklyData({
      dateField: "createdAt",
      startDate: dates.previousStart,
      endDate: dates.previousEnd,
      employeeId,
      excludeRenewals: true,
    }),

    // Current month conversions (exclude renewals)
    getWeeklyData({
      dateField: "convertedAt",
      startDate: dates.currentStart,
      endDate: dates.currentEnd,
      employeeId,
      excludeRenewals: true,
    }),

    // Previous month conversions (exclude renewals)
    getWeeklyData({
      dateField: "convertedAt",
      startDate: dates.previousStart,
      endDate: dates.previousEnd,
      employeeId,
      excludeRenewals: true,
    }),

    // Current month profit (include renewals)
    getWeeklyData({
      dateField: "convertedAt",
      startDate: dates.currentStart,
      endDate: dates.currentEnd,
      employeeId,
      calculateProfit: true,
    }),

    // Previous month profit (include renewals)
    getWeeklyData({
      dateField: "convertedAt",
      startDate: dates.previousStart,
      endDate: dates.previousEnd,
      employeeId,
      calculateProfit: true,
    }),
  ]);

  // Format weekly comparison
  const weeks = formatWeeklyComparison({
    currentLeads,
    previousLeads,
    currentConversions,
    previousConversions,
    currentProfit,
    previousProfit,
    dates,
  });

  // Calculate current and previous totals
  const getTotal = (metric, period) =>
    weeks.reduce((total, item) => total + item[metric][period], 0);

  const summary = {
    leads: {
      current: getTotal("leads", "current"),
      previous: getTotal("leads", "previous"),
    },

    conversions: {
      current: getTotal("conversions", "current"),
      previous: getTotal("conversions", "previous"),
    },

    profit: {
      current: getTotal("profit", "current"),
      previous: getTotal("profit", "previous"),
    },
  };

  return res.status(200).json({
    success: true,
    message: "Sales overview fetched successfully",

    data: {
      scope: employeeId ? "employee" : "overall",
      employeeId: employeeId || null,

      period: {
        current: "Current Month",
        previous: "Previous Month",
      },

      summary,
      weeks,
    },
  });
});

// ==================================================================================

export const getMonthlyRevenue = catchAsyncError(async (req, res, next) => {
  var { year, assignedTo } = req.query;
  if (assignedTo === "all") assignedTo = null;

  const selectedYear = Number(year) || new Date().getFullYear();

  // Validate year
  if (
    !Number.isInteger(selectedYear) ||
    selectedYear < 2000 ||
    selectedYear > 2100
  ) {
    return next(new ErrorHandler("Invalid year", 400));
  }

  // Validate employee ID if provided
  if (assignedTo && !mongoose.Types.ObjectId.isValid(assignedTo)) {
    return next(new ErrorHandler("Invalid employee ID", 400));
  }

  const employeeId = assignedTo
    ? new mongoose.Types.ObjectId(assignedTo)
    : null;

  const TIME_ZONE = "Asia/Kolkata";
  const OFFSET = 330 * 60 * 1000;

  // IST year boundaries
  const startDate = new Date(Date.UTC(selectedYear, 0, 1) - OFFSET);

  const endDate = new Date(Date.UTC(selectedYear + 1, 0, 1) - OFFSET);

  // Build aggregation match
  const match = {
    status: "converted",
    convertedAt: {
      $gte: startDate,
      $lt: endDate,
    },
  };

  // Filter by employee if selected
  if (employeeId) {
    match.assignedTo = employeeId;
  }

  // Aggregate monthly profit
  const monthlyRevenue = await Lead.aggregate([
    {
      $match: match,
    },
    {
      $project: {
        profit: 1,
        dateParts: {
          $dateToParts: {
            date: "$convertedAt",
            timezone: TIME_ZONE,
          },
        },
      },
    },
    {
      $group: {
        _id: "$dateParts.month",
        revenue: {
          $sum: {
            $ifNull: ["$profit", 0],
          },
        },
      },
    },
    {
      $sort: {
        _id: 1,
      },
    },
  ]);

  // Month labels
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];

  // Ensure all 12 months are returned
  const monthlyData = months.map((month, index) => {
    const result = monthlyRevenue.find((item) => item._id === index + 1);

    return {
      month,
      thisYear: result?.revenue || 0,
    };
  });

  // Calculate annual total
  const totalRevenue = monthlyData.reduce(
    (total, item) => total + item.thisYear,
    0,
  );

  res.status(200).json({
    success: true,
    message: "Monthly revenue fetched successfully",
    data: {
      year: selectedYear,
      scope: employeeId ? "employee" : "overall",
      employeeId: employeeId || null,
      totalRevenue,
      monthlyData,
    },
  });
});

export const getLeadFunnel = catchAsyncError(async (req, res, next) => {
  var { assignedTo, startDate, endDate } = req.query;
  if (assignedTo === "all") assignedTo = null;

  const TIME_ZONE = "Asia/Kolkata";
  const OFFSET = 330 * 60 * 1000;

  // Validate employee ID
  if (assignedTo && !mongoose.Types.ObjectId.isValid(assignedTo)) {
    return next(new ErrorHandler("Invalid employee ID", 400));
  }

  // Both dates must be provided together
  if (Boolean(startDate) !== Boolean(endDate)) {
    return next(
      new ErrorHandler("Both startDate and endDate are required", 400),
    );
  }

  // Convert YYYY-MM-DD into IST date
  const toISTDate = (date) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return null;
    }

    const [year, month, day] = date.split("-").map(Number);

    const utcDate = new Date(Date.UTC(year, month - 1, day) - OFFSET);

    const check = new Date(Date.UTC(year, month - 1, day));

    if (
      check.getUTCFullYear() !== year ||
      check.getUTCMonth() + 1 !== month ||
      check.getUTCDate() !== day
    ) {
      return null;
    }

    return utcDate;
  };

  let rangeStart;
  let rangeEnd;

  if (startDate && endDate) {
    rangeStart = toISTDate(startDate);
    const end = toISTDate(endDate);

    if (!rangeStart || !end) {
      return next(new ErrorHandler("Invalid date format. Use YYYY-MM-DD", 400));
    }

    if (rangeStart > end) {
      return next(
        new ErrorHandler("startDate cannot be greater than endDate", 400),
      );
    }

    // Include the complete end date
    rangeEnd = new Date(end.getTime() + 24 * 60 * 60 * 1000);
  } else {
    // Default: Current month
    const now = new Date();

    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: TIME_ZONE,
      year: "numeric",
      month: "numeric",
    }).formatToParts(now);

    const year = Number(parts.find((p) => p.type === "year").value);

    const month = Number(parts.find((p) => p.type === "month").value);

    rangeStart = new Date(Date.UTC(year, month - 1, 1) - OFFSET);

    rangeEnd = now;
  }

  const employeeId = assignedTo
    ? new mongoose.Types.ObjectId(assignedTo)
    : null;

  // Build aggregation match
  const match = {
    createdAt: {
      $gte: rangeStart,
      $lt: rangeEnd,
    },
  };

  // Employee filter (optional)
  if (employeeId) {
    match.assignedTo = employeeId;
  }

  // Aggregate funnel stages
  const [result] = await Lead.aggregate([
    {
      $match: match,
    },
    {
      $facet: {
        totalLeads: [
          {
            $count: "count",
          },
        ],

        interested: [
          {
            $match: {
              status: {
                $in: ["interested", "converted"],
              },
            },
          },
          {
            $count: "count",
          },
        ],

        converted: [
          {
            $match: {
              status: "converted",
            },
          },
          {
            $count: "count",
          },
        ],
      },
    },
  ]);

  // Extract counts
  const totalLeads = result.totalLeads[0]?.count || 0;

  const interested = result.interested[0]?.count || 0;

  const converted = result.converted[0]?.count || 0;

  // Calculate percentages
  const percentage = (value, total) =>
    total > 0 ? Number(((value / total) * 100).toFixed(1)) : 0;

  res.status(200).json({
    success: true,
    message: "Lead funnel fetched successfully",

    data: {
      scope: employeeId ? "employee" : "overall",
      employeeId: employeeId || null,

      period: {
        startDate: rangeStart,
        endDate: rangeEnd,
      },

      funnel: {
        leads: {
          count: totalLeads,
          percentage: 100,
        },

        interested: {
          count: interested,
          percentage: percentage(interested, totalLeads),
        },

        converted: {
          count: converted,
          percentage: percentage(converted, totalLeads),
        },
      },
    },
  });
});
