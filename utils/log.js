import { logLeadActivity } from "../controllers/leadActivityController.js";

export const safeLogLeadActivity = async (activityData) => {
  try {
    await logLeadActivity(activityData);
  } catch (error) {
    console.error("Lead Activity Logging Error:", error);
  }
};
