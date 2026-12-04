import mongoose from "mongoose";

const leadActivitySchema = new mongoose.Schema(
  {
    lead: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Lead",
      required: true,
    },

    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    activityType: {
      type: String,
      enum: [
        "created",
        "updated",
        "assigned",
        "status_changed",
        "note_added",
        "call_logged",
        "followup_created",
        "followup_completed",
        "quotation_created",
        "converted",
        "reopened",
      ],
      required: true,
    },

    description: {
      type: String,
      trim: true,
      required: true,
    },

    // Store additional details depending on activity type
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  },
);

// Fetch a lead's activities in chronological order
leadActivitySchema.index({ lead: 1, createdAt: -1 });

// Useful for employee activity reports
leadActivitySchema.index({ performedBy: 1, createdAt: -1 });

const LeadActivity = mongoose.model("LeadActivity", leadActivitySchema);

export default LeadActivity;
