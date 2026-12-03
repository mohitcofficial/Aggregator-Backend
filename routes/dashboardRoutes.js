import express from "express";
import { authorizeRoles, isAuthenticated } from "../middleware/auth.js";
import {
  getLeadFunnel,
  getMonthlyRevenue,
  getSalesDashboardData,
  getSalesOverview,
} from "../controllers/dashboardController.js";

const router = express.Router();

router.get(
  "/dashboard",
  isAuthenticated,
  authorizeRoles("super_admin", "admin", "sales"),
  getSalesDashboardData,
);

router.get(
  "/dashboard/sales-overview",
  isAuthenticated,
  authorizeRoles("super_admin", "admin"),
  getSalesOverview,
);

router.get("/dashboard/monthly-revenue", isAuthenticated, getMonthlyRevenue);
router.get("/dashboard/lead-funnel", isAuthenticated, getLeadFunnel);

export default router;
