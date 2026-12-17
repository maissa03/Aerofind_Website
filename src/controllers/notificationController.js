import Notification from "../models/Notification.js";
import { AppError } from "../utils/AppError.js";

/**
 * Récupère les notifications paginées de l'utilisateur connecté
 */
export const getMyNotifications = async (req, res) => {
  /* #swagger.tags = ['Notifications']
     #swagger.summary = 'Lister ses notifications'
     #swagger.description = 'Consulte l\'ensemble des notifications destinées à l\'utilisateur connecté.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.responses[200] = { description: 'Notifications récupérées avec succès' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
  */
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));
  const skip = (page - 1) * limit;

  const query = { userId: req.user.id };
  if (req.query.unreadOnly === "true") {
    query.read = false;
  }

  const [notifications, total] = await Promise.all([
    Notification.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Notification.countDocuments(query),
  ]);

  const totalPages = Math.ceil(total / limit) || 1;

  res.status(200).json({
    success: true,
    data: notifications.map((n) => ({
      id: n._id.toString(),
      type: n.type,
      title: n.title,
      body: n.body,
      read: n.read,
      createdAt: n.createdAt,
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNext: page < totalPages,
    },
  });
};

/**
 * Marque une notification spécifique comme lue
 */
export const markNotificationAsRead = async (req, res) => {
  /* #swagger.tags = ['Notifications']
     #swagger.summary = 'Marquer une notification comme lue'
     #swagger.description = 'Passe une notification spécifique à l\'état lu.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.parameters['id'] = { in: 'path', required: true, type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1', description: 'ID de la notification' }
     #swagger.responses[200] = { description: 'Notification marquée comme lue' }
     #swagger.responses[400] = { description: 'INVALID_ID : Format ObjectId invalide' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
     #swagger.responses[404] = { description: 'NOTIFICATION_NOT_FOUND : Notification introuvable' }
  */
  const { id } = req.params;

  const notification = await Notification.findOne({
    _id: id,
    userId: req.user.id,
  });

  if (!notification) {
    throw new AppError("NOTIFICATION_NOT_FOUND");
  }

  notification.read = true;
  await notification.save();

  res.status(200).json({
    success: true,
    data: {
      id: notification._id.toString(),
      read: true,
    },
  });
};

/**
 * Marque toutes les notifications de l'utilisateur comme lues
 */
export const markAllNotificationsAsRead = async (req, res) => {
  /* #swagger.tags = ['Notifications']
     #swagger.summary = 'Marquer toutes les notifications comme lues'
     #swagger.description = 'Passe l\'ensemble des notifications non lues de l\'utilisateur à l\'état lu.'
     #swagger.security = [{ "bearerAuth": [] }]
     #swagger.responses[200] = { description: 'Toutes les notifications ont été marquées comme lues' }
     #swagger.responses[401] = { description: 'AUTH_REQUIRED : Non authentifié' }
  */
  await Notification.updateMany(
    { userId: req.user.id, read: false },
    { $set: { read: true } }
  );

  res.status(200).json({
    success: true,
    message: "Toutes les notifications ont été marquées comme lues.",
  });
};

export default {
  getMyNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
};
