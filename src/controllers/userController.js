import User from "../models/User.js";
import Declaration from "../models/Declaration.js";
import FoundObject from "../models/FoundObject.js";
import Match from "../models/Match.js";
import Claim from "../models/Claim.js";
import RefreshToken from "../models/RefreshToken.js";
import { AppError } from "../utils/AppError.js";
import { sendVerificationCode } from "../utils/emailVerification.js";

/**
 * Récupérer les informations de profil de l'utilisateur connecté
 * GET /api/users/me
 */
export const getProfile = async (req, res) => {
  /* #swagger.tags = ['Users']
     #swagger.summary = 'Consulter son profil'
     #swagger.description = 'Récupère les informations du profil de l\'utilisateur connecté.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.responses[200] = { description: 'Profil récupéré avec succès' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED / AUTH_TOKEN_EXPIRED : Non authentifié' }
     #swagger.responses[404] = { description: 'USER_NOT_FOUND : Utilisateur introuvable' }
  */
  const user = await User.findById(req.user.id);
  if (!user) {
    throw new AppError("USER_NOT_FOUND");
  }

  // Format exact de l'Excel : id, name, email, emailVerified, role (+ phone, isPremium)
  return res.status(200).json({
    id: user._id.toString(),
    name: user.fullName,
    email: user.email,
    phone: user.phone,
    emailVerified: user.emailVerified,
    role: user.role === "traveler" ? "user" : user.role,
    isPremium: Boolean(user.isPremium),
  });
};

/**
 * Mettre à jour les informations de profil de l'utilisateur connecté
 * PATCH /api/users/me
 */
export const updateProfile = async (req, res) => {
  /* #swagger.tags = ['Users']
     #swagger.summary = 'Mettre à jour son profil'
     #swagger.description = 'Modifie les coordonnées (nom, téléphone, email) de l\'utilisateur connecté.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.requestBody = {
       required: true,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             properties: {
               name: { type: 'string', example: 'Arij Guizani' },
               phone: { type: 'string', example: '+21620987654' },
               email: { type: 'string', example: 'nouveau.email@aerofind.tn' }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Profil mis à jour avec succès' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Données invalides' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[409] = { description: 'USER_EMAIL_ALREADY_EXISTS : Email déjà utilisé' }
  */
  const body = req.validated.body;
  const user = await User.findById(req.user.id);
  if (!user) {
    throw new AppError("USER_NOT_FOUND");
  }

  // Modification du nom / prénom
  if (body.name || body.fullName) {
    user.fullName = (body.fullName || body.name).trim();
  }

  // Modification du téléphone
  if (body.phone) {
    user.phone = body.phone.trim();
  }

  // Modification de l'adresse email
  let emailChanged = false;
  if (body.email && body.email.toLowerCase() !== user.email.toLowerCase()) {
    const existing = await User.findOne({
      email: body.email.toLowerCase(),
      _id: { $ne: user._id },
    });
    if (existing) {
      throw new AppError("USER_EMAIL_ALREADY_EXISTS");
    }

    user.email = body.email.toLowerCase().trim();
    user.emailVerified = false;
    emailChanged = true;
  }

  await user.save();

  if (emailChanged) {
    await sendVerificationCode(user);
  }

  return res.status(200).json({
    message: "Profil mis à jour.",
    data: {
      id: user._id.toString(),
      name: user.fullName,
      email: user.email,
      phone: user.phone,
      emailVerified: user.emailVerified,
      role: user.role === "traveler" ? "user" : user.role,
      isPremium: Boolean(user.isPremium),
    },
  });
};

/**
 * Suppression logique et anonymisation du compte utilisateur
 * DELETE /api/users/me
 */
export const deleteProfile = async (req, res) => {
  /* #swagger.tags = ['Users']
     #swagger.summary = 'Supprimer son compte'
     #swagger.description = 'Désactivation ou suppression logique du compte utilisateur.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.responses[200] = { description: 'Compte supprimé avec succès' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[403] = { description: 'ADMIN_PROTECTED : Suppression d\'un admin interdite par ce canal' }
     #swagger.responses[409] = { description: 'USER_HAS_ACTIVE_RELATIONS : Relations actives rattachées' }
  */
  const user = await User.findById(req.user.id);
  if (!user) {
    throw new AppError("USER_NOT_FOUND");
  }

  // 1. Passage des déclarations ouvertes à cancelled
  const openLost = await Declaration.find({
    userId: user._id,
    status: { $in: ["open", "matching"] },
  });

  await Declaration.updateMany(
    { userId: user._id, status: { $in: ["open", "matching"] } },
    { $set: { status: "cancelled", deletedAt: new Date() } },
  );

  await FoundObject.updateMany(
    { reportedBy: user._id, status: { $in: ["reported", "stored"] } },
    { $set: { status: "cancelled", deletedAt: new Date() } },
  );

  // 2. Annulation des correspondances (matches) en attente pour ces déclarations
  const lostIds = openLost.map((d) => d._id);
  if (lostIds.length > 0) {
    await Match.updateMany(
      {
        declarationId: { $in: lostIds },
        status: { $nin: ["accepted", "confirmed"] },
      },
      { $set: { status: "rejected" } },
    );
  }

  // 3. Révocation de toutes les sessions actives (Refresh Tokens)
  await RefreshToken.updateMany(
    { userId: user._id },
    { $set: { revoked: true } },
  );

  // 4. Anonymisation des données personnelles et suspension du compte
  user.fullName = "Utilisateur Anonymisé";
  user.email = `anonymized_${user._id}@deleted.local`;
  user.phone = "+0000000000";
  user.status = "suspended";
  await user.save();

  return res.status(200).json({
    message: "Compte supprimé.",
  });
};

/**
 * Historique des actions et événements réels de l'utilisateur
 * GET /api/users/me/history
 */
export const getHistory = async (req, res) => {
  /* #swagger.tags = ['Users']
     #swagger.summary = 'Consulter l\'historique personnel'
     #swagger.description = 'Liste paginée des déclarations, correspondances et réclamations de l\'utilisateur.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['page'] = { in: 'query', type: 'integer', default: 1, description: 'Numéro de page' }
     #swagger.parameters['limit'] = { in: 'query', type: 'integer', default: 10, description: 'Nombre d\'éléments par page' }
     #swagger.parameters['type'] = { in: 'query', type: 'string', enum: ['declaration', 'match', 'claim', 'all'], default: 'all', description: 'Type d\'historique' }
     #swagger.responses[200] = { description: 'Historique récupéré' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
  */
  const { page = 1, limit = 10, type = "all" } = req.validated.query;
  const skip = (page - 1) * limit;

  const events = [];

  // Récupération des déclarations perdues
  if (type === "all" || type === "declaration") {
    const lostList = await Declaration.find({ userId: req.user.id })
      .select("item location flightNumber status createdAt")
      .lean();

    for (const item of lostList) {
      events.push({
        id: item._id,
        type: "declaration_lost",
        category: item.item?.category,
        description: item.item?.description,
        status: item.status,
        date: item.createdAt,
      });
    }

    // Récupération des objets trouvés déclarés
    const foundList = await FoundObject.find({ reportedBy: req.user.id })
      .select("item foundLocation status createdAt")
      .lean();

    for (const item of foundList) {
      events.push({
        id: item._id,
        type: "declaration_found",
        category: item.item?.category,
        description: item.item?.description,
        status: item.status,
        date: item.createdAt,
      });
    }
  }

  // Récupération des correspondances liées
  if (type === "all" || type === "match") {
    const userDeclarations = await Declaration.find({ userId: req.user.id })
      .select("_id")
      .lean();
    const declIds = userDeclarations.map((d) => d._id);

    if (declIds.length > 0) {
      const matchList = await Match.find({ declarationId: { $in: declIds } })
        .select("declarationId foundObjectId score status createdAt")
        .lean();

      for (const m of matchList) {
        events.push({
          id: m._id,
          type: "match",
          declarationId: m.declarationId,
          score: m.score,
          status: m.status,
          date: m.createdAt,
        });
      }
    }
  }

  // Récupération des réclamations (claims)
  if (type === "all" || type === "claim") {
    const claimList = await Claim.find({ claimantId: req.user.id })
      .select("declarationId foundObjectId status createdAt")
      .lean();

    for (const c of claimList) {
      events.push({
        id: c._id,
        type: "claim",
        declarationId: c.declarationId,
        status: c.status,
        date: c.createdAt,
      });
    }
  }

  // Tri chronologique décroissant
  events.sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
  );

  const total = events.length;
  const paginatedEvents = events.slice(skip, skip + limit);

  return res.status(200).json({
    success: true,
    data: paginatedEvents,
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages: Math.ceil(total / limit) || 1,
      hasNext: skip + limit < total,
    },
  });
};

/**
 * Rôles et permissions effectives de l'utilisateur
 * GET /api/users/me/permissions
 */
export const getPermissions = async (req, res) => {
  /* #swagger.tags = ['Users']
     #swagger.summary = 'Consulter ses permissions'
     #swagger.description = 'Renvoie les rôles et habilitations applicatives de l\'utilisateur courant.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.responses[200] = { description: 'Permissions récupérées' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
  */
  const user = await User.findById(req.user.id);
  if (!user) {
    throw new AppError("USER_NOT_FOUND");
  }

  const role = user.role;
  const isPremium =
    Boolean(user.isPremium) ||
    (user.subscription?.plan === "premium" &&
      user.subscription?.status === "active");

  let permissions = [];

  if (role === "admin") {
    permissions = ["*"];
  } else if (role === "staff") {
    permissions = [
      "declaration:create",
      "declaration:read_all",
      "declaration:update_all",
      "search:advanced",
      "search:export",
      "match:run",
      "match:recalculate",
      "match:accept",
      "case:manage",
      "storage:manage",
    ];
  } else {
    // Traveler / User standard
    permissions = [
      "declaration:create",
      "declaration:read_own",
      "declaration:update_own",
      "declaration:delete_own",
      "search:public",
      "match:read_own",
    ];

    if (isPremium) {
      permissions.push(
        "search:voice",
        "search:image",
        "chat:premium",
        "prediction:location",
      );
    }
  }

  return res.status(200).json({
    role: role === "traveler" ? "user" : role,
    subscription: user.subscription?.plan || "free",
    permissions,
  });
};

/**
 * Mise à niveau du compte utilisateur vers Premium
 * POST /api/users/me/upgrade
 */
export const upgradePremium = async (req, res) => {
  /* #swagger.tags = ['Users']
     #swagger.summary = 'Passer au plan Premium'
     #swagger.description = 'Active l\'accès Premium (isPremium: true) pour l\'utilisateur connecté.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.requestBody = {
       required: false,
       content: {
         'application/json': {
           schema: {
             type: 'object',
             properties: {
               plan: { type: 'string', enum: ['premium'], example: 'premium' }
             }
           }
         }
       }
     }
     #swagger.responses[200] = { description: 'Compte mis à niveau vers Premium' }
     #swagger.responses[400] = { description: 'VALIDATION_ERROR : Données invalides' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[404] = { description: 'USER_NOT_FOUND : Utilisateur introuvable' }
  */
  const user = await User.findById(req.user.id);
  if (!user) {
    throw new AppError("USER_NOT_FOUND");
  }

  user.isPremium = true;
  user.subscription = {
    plan: "premium",
    status: "active",
    startedAt: user.subscription?.startedAt || new Date(),
    expiresAt: user.subscription?.expiresAt || null,
  };

  await user.save();

  return res.status(200).json({
    message: "Compte mis à niveau vers Premium.",
    data: {
      id: user._id.toString(),
      name: user.fullName,
      email: user.email,
      phone: user.phone,
      emailVerified: user.emailVerified,
      role: user.role === "traveler" ? "user" : user.role,
      isPremium: Boolean(user.isPremium),
    },
  });
};
