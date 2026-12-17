import User from "../models/User.js";
import Declaration from "../models/Declaration.js";
import FoundObject from "../models/FoundObject.js";
import Claim from "../models/Claim.js";
import Case from "../models/Case.js";
import Delivery from "../models/Delivery.js";
import Bonus from "../models/Bonus.js";
import { AppError } from "../utils/AppError.js";

/**
 * Lister et filtrer les utilisateurs (réservé admin)
 */
export const listUsers = async (req, res) => {
  /* #swagger.tags = ['Admin - Moderation & Cases']
     #swagger.summary = 'Lister les utilisateurs (Admin)'
     #swagger.description = 'Gestion et consultation globale des comptes utilisateurs avec filtres de rôle et statut.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['page'] = { in: 'query', type: 'integer', default: 1, description: 'Numéro de page' }
     #swagger.parameters['limit'] = { in: 'query', type: 'integer', default: 10, description: 'Nombre par page' }
     #swagger.parameters['role'] = { in: 'query', type: 'string', enum: ['traveler', 'staff', 'admin'], description: 'Rôle applicatif' }
     #swagger.parameters['status'] = { in: 'query', type: 'string', enum: ['active', 'suspended', 'pending'], description: 'Statut du compte' }
     #swagger.parameters['search'] = { in: 'query', type: 'string', description: 'Recherche par nom ou email' }
     #swagger.responses[200] = { description: 'Liste des utilisateurs retournée' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
  */
  const { page = 1, limit = 10, search, role, status } = req.validated?.query || req.query;

  const query = {};
  if (role) query.role = role;
  if (status) query.status = status;
  if (search) {
    query.$or = [
      { fullName: { $regex: search, $options: "i" } },
      { email: { $regex: search, $options: "i" } },
    ];
  }

  const skip = (Number(page) - 1) * Number(limit);
  const [users, total] = await Promise.all([
    User.find(query)
      .select("-passwordHash -mfa")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit))
      .lean(),
    User.countDocuments(query),
  ]);

  const totalPages = Math.ceil(total / Number(limit)) || 1;
  const hasNext = Number(page) < totalPages;

  return res.status(200).json({
    success: true,
    data: users,
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages,
      hasNext,
    },
  });
};

/**
 * Consulter le profil complet d'un utilisateur par son ID (hors secrets)
 */
export const getUserById = async (req, res) => {
  /* #swagger.tags = ['Admin - Moderation & Cases']
     #swagger.summary = 'Consulter un utilisateur (Admin)'
     #swagger.description = 'Récupère la fiche complète d\'un utilisateur par son identifiant.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de l\'utilisateur' }
     #swagger.responses[200] = { description: 'Fiche utilisateur trouvée' }
     #swagger.responses[400] = { description: 'INVALID_ID : Format ObjectId invalide' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
     #swagger.responses[404] = { description: 'USER_NOT_FOUND : Utilisateur introuvable' }
  */
  const { id } = req.params;

  const user = await User.findById(id).select("-passwordHash -mfa").lean();
  if (!user) {
    throw new AppError("USER_NOT_FOUND");
  }

  return res.status(200).json({
    success: true,
    data: user,
  });
};

/**
 * Modifier les informations autorisées d'un utilisateur
 */
export const updateUser = async (req, res) => {
  /* #swagger.tags = ['Admin - Moderation & Cases']
     #swagger.summary = 'Modifier un utilisateur (Admin)'
     #swagger.description = 'Met à jour le rôle ou les coordonnées d\'un compte utilisateur.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de l\'utilisateur' }
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             properties: {
               role: { type: 'string', enum: ['traveler', 'staff', 'admin'], example: 'staff' },
               status: { type: 'string', enum: ['active', 'suspended', 'pending'], example: 'active' },
               fullName: { type: 'string', example: 'Arij Guizani' },
               phone: { type: 'string', example: '+21620123456' }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Utilisateur mis à jour' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Données invalides' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN / ADMIN_PROTECTED : Action interdite' }
     #swagger.responses[404] = { description: 'USER_NOT_FOUND : Utilisateur introuvable' }
  */
  const { id } = req.params;
  const { fullName, email, phone, role } = req.body;

  const user = await User.findById(id);
  if (!user) {
    throw new AppError("USER_NOT_FOUND");
  }

  // Protection contre le déclassement de son propre rôle admin
  if (role && role !== "admin" && user._id.toString() === req.user.id) {
    throw new AppError("USER_SELF_ACTION_FORBIDDEN");
  }

  // Vérification de l'unicité de l'email si modifié
  if (email && email.toLowerCase() !== user.email.toLowerCase()) {
    const existing = await User.findOne({
      email: email.toLowerCase(),
      _id: { $ne: id },
    });
    if (existing) {
      throw new AppError("USER_EMAIL_ALREADY_EXISTS");
    }
    user.email = email.toLowerCase();
  }

  if (fullName !== undefined) user.fullName = fullName;
  if (phone !== undefined) user.phone = phone;
  if (role !== undefined) user.role = role;

  await user.save();

  const userResponse = await User.findById(id).select("-passwordHash -mfa").lean();

  return res.status(200).json({
    success: true,
    data: userResponse,
  });
};

/**
 * Suspendre un compte utilisateur
 */
export const suspendUser = async (req, res) => {
  /* #swagger.tags = ['Admin - Moderation & Cases']
     #swagger.summary = 'Suspendre un utilisateur (Admin)'
     #swagger.description = 'Suspend l\'accès d\'un utilisateur à la plateforme.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de l\'utilisateur' }
     #swagger.responses[200] = { description: 'Utilisateur suspendu avec succès' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'ADMIN_PROTECTED / USER_SELF_ACTION_FORBIDDEN : Action non autorisée' }
     #swagger.responses[404] = { description: 'USER_NOT_FOUND : Utilisateur introuvable' }
     #swagger.responses[409] = { description: 'USER_ALREADY_SUSPENDED : Compte déjà suspendu' }
  */
  const { id } = req.params;

  const user = await User.findById(id);
  if (!user) {
    throw new AppError("USER_NOT_FOUND");
  }

  // Un admin ne peut pas se suspendre lui-même
  if (user._id.toString() === req.user.id) {
    throw new AppError("USER_SELF_ACTION_FORBIDDEN");
  }

  // Protection des comptes administrateurs
  if (user.role === "admin") {
    throw new AppError("ADMIN_PROTECTED");
  }

  // Vérifier si déjà suspendu
  if (user.status === "suspended") {
    throw new AppError("USER_ALREADY_SUSPENDED");
  }

  user.status = "suspended";
  await user.save();

  return res.status(200).json({
    success: true,
    data: {
      _id: user._id,
      status: "suspended",
    },
  });
};

/**
 * Restaurer un compte utilisateur suspendu
 */
export const restoreUser = async (req, res) => {
  /* #swagger.tags = ['Admin - Moderation & Cases']
     #swagger.summary = 'Réactiver un utilisateur (Admin)'
     #swagger.description = 'Rétablit l\'accès d\'un compte suspendu.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de l\'utilisateur' }
     #swagger.responses[200] = { description: 'Utilisateur réactivé avec succès' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'FORBIDDEN : Rôle admin requis' }
     #swagger.responses[404] = { description: 'USER_NOT_FOUND : Utilisateur introuvable' }
     #swagger.responses[409] = { description: 'USER_ALREADY_ACTIVE : Compte déjà actif' }
  */
  const { id } = req.params;

  const user = await User.findById(id);
  if (!user) {
    throw new AppError("USER_NOT_FOUND");
  }

  if (user.status === "active") {
    throw new AppError("USER_ALREADY_ACTIVE");
  }

  user.status = "active";
  await user.save();

  return res.status(200).json({
    success: true,
    data: {
      _id: user._id,
      status: "active",
    },
  });
};

/**
 * Supprimer un compte utilisateur si aucune relation métier active ne l'interdit
 */
export const deleteUser = async (req, res) => {
  /* #swagger.tags = ['Admin - Moderation & Cases']
     #swagger.summary = 'Supprimer définitivement un utilisateur (Admin)'
     #swagger.description = 'Suppression d\'un compte utilisateur si aucune relation active n\'y est rattachée.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de l\'utilisateur' }
     #swagger.responses[200] = { description: 'Utilisateur supprimé avec succès' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'ADMIN_PROTECTED / USER_SELF_ACTION_FORBIDDEN : Action interdite' }
     #swagger.responses[404] = { description: 'USER_NOT_FOUND : Utilisateur introuvable' }
     #swagger.responses[409] = { description: 'USER_HAS_ACTIVE_RELATIONS : Relations actives rattachées' }
  */
  const { id } = req.params;

  const user = await User.findById(id);
  if (!user) {
    throw new AppError("USER_NOT_FOUND");
  }

  // Interdiction de se supprimer soi-même
  if (user._id.toString() === req.user.id) {
    throw new AppError("USER_SELF_ACTION_FORBIDDEN");
  }

  // Protection des comptes admin
  if (user.role === "admin") {
    throw new AppError("ADMIN_PROTECTED");
  }

  // Vérification de toutes les références métier avant suppression
  const [activeDecl, activeFound, activeClaim, activeDelivery, activeBonus] =
    await Promise.all([
      Declaration.findOne({
        userId: id,
        status: { $nin: ["closed", "cancelled"] },
      }),
      FoundObject.findOne({
        reportedBy: id,
        status: { $nin: ["returned", "cancelled"] },
      }),
      Claim.findOne({
        userId: id,
        status: { $in: ["pending", "under_review", "approved"] },
      }),
      Delivery.findOne({
        requestedBy: id,
        status: { $in: ["requested", "scheduled", "in_transit"] },
      }),
      Bonus.findOne({
        userId: id,
        status: "granted",
      }),
    ]);

  if (activeDecl || activeFound || activeClaim || activeDelivery || activeBonus) {
    throw new AppError("USER_HAS_ACTIVE_RELATIONS");
  }

  await User.findByIdAndDelete(id);

  return res.status(200).json({
    success: true,
    message: "Utilisateur supprimé avec succès.",
  });
};

export default {
  listUsers,
  getUserById,
  updateUser,
  suspendUser,
  restoreUser,
  deleteUser,
};
