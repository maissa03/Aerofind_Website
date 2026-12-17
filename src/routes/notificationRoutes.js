import express from "express";
import {
  getMyNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
} from "../controllers/notificationController.js";
import {
  authenticateJWT,
  authenticatedRateLimit,
} from "../middlewares/auth.js";
import { validateObjectId } from "../middlewares/validate.js";

const router = express.Router();

router.use(authenticateJWT);
router.use(authenticatedRateLimit);

// GET /api/notifications
router.get("/", getMyNotifications);

// PATCH /api/notifications/read-all (déclarée avant :id pour éviter collision)
router.patch("/read-all", markAllNotificationsAsRead);

// PATCH /api/notifications/:id/read
router.patch("/:id/read", validateObjectId("id"), markNotificationAsRead);

export default router;
