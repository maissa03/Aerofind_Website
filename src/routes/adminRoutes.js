import express from "express";
import {
  authenticateJWT,
  requireRole,
  auditLog,
  paginate,
  uploadLimit,
  validateImageType,
} from "../middlewares/auth.js";
import {
  validateBody,
  validateQuery,
  validateObjectId,
} from "../middlewares/validate.js";
import { uploadMedia } from "../middlewares/upload.js";
import {
  computeFingerprint,
  describeImage,
} from "../services/search/imageFingerprintService.js";
import ImageFingerprint from "../models/ImageFingerprint.js";
import FoundObject from "../models/FoundObject.js";

// Import validateurs 5.a
import {
  listUsersQuerySchema,
  updateUserBodySchema,
} from "../validators/adminUserValidator.js";
import {
  listLostObjectsQuerySchema,
  updateLostObjectBodySchema,
  listFoundObjectsQuerySchema,
  createFoundObjectBodySchema,
  updateFoundObjectBodySchema,
} from "../validators/adminObjectValidator.js";
import {
  listReportsQuerySchema,
  updateReportStatusBodySchema,
} from "../validators/reportValidator.js";

// Import validateurs 5.b
import { updateSettingBodySchema } from "../validators/settingValidator.js";
import {
  listStorageLocationsQuerySchema,
  updateAvailabilityBodySchema,
} from "../validators/storageValidator.js";
import {
  listCasesQuerySchema,
  updateCaseStatusBodySchema,
} from "../validators/caseValidator.js";
import {
  createDeliveryBodySchema,
  listDeliveriesQuerySchema,
  updateDeliveryStatusBodySchema,
} from "../validators/deliveryValidator.js";
import {
  createBonusBodySchema,
  listBonusesQuerySchema,
} from "../validators/bonusValidator.js";
import { listAuditLogsQuerySchema } from "../validators/auditLogValidator.js";

// Import validateurs 5.c
import {
  dateRangeQuerySchema,
  lostFoundAnalyticsQuerySchema,
} from "../validators/analyticsValidator.js";

// Import contrôleurs 5.a
import {
  listUsers,
  getUserById,
  updateUser,
  suspendUser,
  restoreUser,
  deleteUser,
} from "../controllers/adminUserController.js";
import {
  listLostObjects,
  getLostObjectById,
  updateLostObject,
  deleteLostObject,
  listFoundObjects,
  getFoundObjectById,
  createFoundObject,
  updateFoundObject,
  deleteFoundObject,
} from "../controllers/adminObjectController.js";
import {
  listReports,
  getReportById,
  updateReportStatus,
} from "../controllers/reportController.js";

// Import contrôleurs 5.b
import {
  getSettings,
  updateSettings,
} from "../controllers/settingController.js";
import {
  listStorageLocations,
  getStorageLocationById,
  updateAvailability,
} from "../controllers/storageController.js";
import {
  listCases,
  getCaseById,
  updateCaseStatus,
} from "../controllers/caseController.js";
import {
  createDelivery,
  listDeliveries,
  getDeliveryById,
  updateDeliveryStatus,
} from "../controllers/deliveryController.js";
import {
  createBonus,
  listBonuses,
  cancelBonus,
} from "../controllers/bonusController.js";
import { listAuditLogs } from "../controllers/auditLogController.js";

// Import contrôleurs 5.c
import {
  getOverview,
  getLostFound,
  getRecovery,
  getMatching,
  getReports,
} from "../controllers/analyticsController.js";

const router = express.Router();

/* ==========================================================================
   1. GESTION DES UTILISATEURS (/api/admin/users)
   ========================================================================== */

router.get(
  "/users",
  authenticateJWT,
  requireRole("admin"),
  validateQuery(listUsersQuerySchema),
  paginate,
  listUsers,
);

router.get(
  "/users/:id",
  authenticateJWT,
  requireRole("admin"),
  validateObjectId("id"),
  getUserById,
);

router.patch(
  "/users/:id",
  authenticateJWT,
  requireRole("admin"),
  validateObjectId("id"),
  validateBody(updateUserBodySchema),
  auditLog("user.update"),
  updateUser,
);

router.post(
  "/users/:id/suspend",
  authenticateJWT,
  requireRole("admin"),
  validateObjectId("id"),
  auditLog("user.suspend"),
  suspendUser,
);

router.post(
  "/users/:id/restore",
  authenticateJWT,
  requireRole("admin"),
  validateObjectId("id"),
  auditLog("user.restore"),
  restoreUser,
);

router.delete(
  "/users/:id",
  authenticateJWT,
  requireRole("admin"),
  validateObjectId("id"),
  auditLog("user.delete"),
  deleteUser,
);

/* ==========================================================================
   2. MODÉRATION OBJETS PERDUS (/api/admin/lost-objects)
   ========================================================================== */

router.get(
  "/lost-objects",
  authenticateJWT,
  requireRole("admin", "staff"),
  validateQuery(listLostObjectsQuerySchema),
  paginate,
  listLostObjects,
);

router.get(
  "/lost-objects/:id",
  authenticateJWT,
  requireRole("admin", "staff"),
  validateObjectId("id"),
  getLostObjectById,
);

router.patch(
  "/lost-objects/:id",
  authenticateJWT,
  requireRole("admin", "staff"),
  validateObjectId("id"),
  validateBody(updateLostObjectBodySchema),
  auditLog("lost_object.update"),
  updateLostObject,
);

router.delete(
  "/lost-objects/:id",
  authenticateJWT,
  requireRole("admin"),
  validateObjectId("id"),
  auditLog("lost_object.delete"),
  deleteLostObject,
);

/* ==========================================================================
   3. MODÉRATION OBJETS TROUVÉS (/api/admin/found-objects)
   ========================================================================== */

router.get(
  "/found-objects",
  authenticateJWT,
  requireRole("admin", "staff"),
  validateQuery(listFoundObjectsQuerySchema),
  paginate,
  listFoundObjects,
);

router.post(
  "/found-objects",
  authenticateJWT,
  requireRole("admin", "staff"),
  validateBody(createFoundObjectBodySchema),
  auditLog("found_object.create"),
  createFoundObject,
);

router.get(
  "/found-objects/:id",
  authenticateJWT,
  requireRole("admin", "staff"),
  validateObjectId("id"),
  getFoundObjectById,
);

router.patch(
  "/found-objects/:id",
  authenticateJWT,
  requireRole("admin", "staff"),
  validateObjectId("id"),
  validateBody(updateFoundObjectBodySchema),
  auditLog("found_object.update"),
  updateFoundObject,
);

router.delete(
  "/found-objects/:id",
  authenticateJWT,
  requireRole("admin"),
  validateObjectId("id"),
  auditLog("found_object.delete"),
  deleteFoundObject,
);

/**
 * Upload d'une image réelle pour indexation fingerprint + description IA
 * POST /api/admin/found-objects/:id/index-image
 */
router.post(
  "/found-objects/:id/index-image",
  authenticateJWT,
  requireRole("admin", "staff"),
  validateObjectId("id"),
  uploadLimit(5 * 1024 * 1024),
  uploadMedia.single("image"),
  validateImageType,
  async (req, res) => {
    const obj = await FoundObject.findById(req.params.id);
    if (!obj)
      return res.status(404).json({ message: "Found object not found" });

    const { dHash, colorHistogram } = await computeFingerprint(req.file.buffer);
    const description = await describeImage(req.file.buffer);
    const photoUrl = `upload_${Date.now()}`;

    await ImageFingerprint.findOneAndUpdate(
      { foundObjectId: obj._id, photoUrl },
      {
        $set: {
          foundObjectId: obj._id,
          photoUrl,
          dHash,
          colorHistogram,
          description,
        },
      },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
    );

    res.json({
      success: true,
      message: "Image indexed successfully",
      objectId: obj._id,
      description,
    });
  },
);

/* ==========================================================================
   4. MODÉRATION DES SIGNALEMENTS (/api/admin/reports)
   ========================================================================== */

router.get(
  "/reports",
  authenticateJWT,
  requireRole("admin", "staff"),
  validateQuery(listReportsQuerySchema),
  paginate,
  listReports,
);

router.get(
  "/reports/:id",
  authenticateJWT,
  requireRole("admin", "staff"),
  validateObjectId("id"),
  getReportById,
);

router.patch(
  "/reports/:id/status",
  authenticateJWT,
  requireRole("admin", "staff"),
  validateObjectId("id"),
  validateBody(updateReportStatusBodySchema),
  auditLog("report.status"),
  updateReportStatus,
);

/* ==========================================================================
   5. PARAMÈTRES GLOBAUX (/api/admin/settings)
   ========================================================================== */

router.get("/settings", authenticateJWT, requireRole("admin"), getSettings);

router.patch(
  "/settings",
  authenticateJWT,
  requireRole("admin"),
  validateBody(updateSettingBodySchema),
  auditLog("settings.update"),
  updateSettings,
);

/* ==========================================================================
   6. EMPLACEMENTS DE STOCKAGE (/api/admin/storage-locations)
   ========================================================================== */

router.get(
  "/storage-locations",
  authenticateJWT,
  requireRole("admin", "staff"),
  validateQuery(listStorageLocationsQuerySchema),
  paginate,
  listStorageLocations,
);

router.get(
  "/storage-locations/:id",
  authenticateJWT,
  requireRole("admin", "staff"),
  validateObjectId("id"),
  getStorageLocationById,
);

router.patch(
  "/storage-locations/:id/availability",
  authenticateJWT,
  requireRole("admin", "staff"),
  validateObjectId("id"),
  validateBody(updateAvailabilityBodySchema),
  auditLog("storage_location.availability"),
  updateAvailability,
);

/* ==========================================================================
   7. DOSSIERS DE RESTITUTION (/api/admin/cases)
   ========================================================================== */

router.get(
  "/cases",
  authenticateJWT,
  requireRole("admin", "staff"),
  validateQuery(listCasesQuerySchema),
  paginate,
  listCases,
);

router.get(
  "/cases/:id",
  authenticateJWT,
  requireRole("admin", "staff"),
  validateObjectId("id"),
  getCaseById,
);

router.patch(
  "/cases/:id/status",
  authenticateJWT,
  requireRole("admin", "staff"),
  validateObjectId("id"),
  validateBody(updateCaseStatusBodySchema),
  auditLog("case.status"),
  updateCaseStatus,
);

/* ==========================================================================
   8. LIVRAISONS (/api/admin/deliveries & /api/admin/cases/:caseId/deliveries)
   ========================================================================== */

router.post(
  "/cases/:caseId/deliveries",
  authenticateJWT,
  requireRole("admin", "staff"),
  validateObjectId("caseId"),
  validateBody(createDeliveryBodySchema),
  auditLog("delivery.create"),
  createDelivery,
);

router.get(
  "/deliveries",
  authenticateJWT,
  requireRole("admin", "staff"),
  validateQuery(listDeliveriesQuerySchema),
  paginate,
  listDeliveries,
);

router.get(
  "/deliveries/:id",
  authenticateJWT,
  requireRole("admin", "staff"),
  validateObjectId("id"),
  getDeliveryById,
);

router.patch(
  "/deliveries/:id/status",
  authenticateJWT,
  requireRole("admin", "staff"),
  validateObjectId("id"),
  validateBody(updateDeliveryStatusBodySchema),
  auditLog("delivery.status"),
  updateDeliveryStatus,
);

/* ==========================================================================
   9. BONUS (/api/admin/bonuses)
   ========================================================================== */

router.get(
  "/bonuses",
  authenticateJWT,
  requireRole("admin", "staff"),
  validateQuery(listBonusesQuerySchema),
  paginate,
  listBonuses,
);

router.post(
  "/bonuses",
  authenticateJWT,
  requireRole("admin", "staff"),
  validateBody(createBonusBodySchema),
  auditLog("bonus.grant"),
  createBonus,
);

router.patch(
  "/bonuses/:id/cancel",
  authenticateJWT,
  requireRole("admin"),
  validateObjectId("id"),
  auditLog("bonus.cancel"),
  cancelBonus,
);

/* ==========================================================================
   10. JOURNAUX D'AUDIT (/api/admin/audit-logs)
   ========================================================================== */

router.get(
  "/audit-logs",
  authenticateJWT,
  requireRole("admin"),
  validateQuery(listAuditLogsQuerySchema),
  paginate,
  listAuditLogs,
);

/* ==========================================================================
   11. ANALYTICS & STATISTIQUES (/api/admin/analytics)
   ========================================================================== */

router.get(
  "/analytics/overview",
  authenticateJWT,
  requireRole("admin"),
  validateQuery(dateRangeQuerySchema),
  getOverview,
);

router.get(
  "/analytics/lost-found",
  authenticateJWT,
  requireRole("admin"),
  validateQuery(lostFoundAnalyticsQuerySchema),
  getLostFound,
);

router.get(
  "/analytics/recovery",
  authenticateJWT,
  requireRole("admin"),
  validateQuery(dateRangeQuerySchema),
  getRecovery,
);

router.get(
  "/analytics/matching",
  authenticateJWT,
  requireRole("admin"),
  validateQuery(dateRangeQuerySchema),
  getMatching,
);

router.get(
  "/analytics/reports",
  authenticateJWT,
  requireRole("admin"),
  validateQuery(dateRangeQuerySchema),
  getReports,
);

export default router;
