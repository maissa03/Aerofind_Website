import PremiumConversation from "../../models/premium_conversation.js";
import Message from "../../models/Message.js";
import Declaration from "../../models/Declaration.js";
import { defaultChatProvider } from "./chatStrategy.js";
import { AppError } from "../../utils/AppError.js";

/**
 * Service Chatbot Premium Déterministe (Binôme 3)
 */

/**
 * Démarrer une nouvelle session de chat guidé
 */
export const createSession = async ({ declarationId, language = "fr", channel = "web", user }) => {
  const decl = await Declaration.findById(declarationId);
  if (!decl) {
    throw new AppError("DECLARATION_NOT_FOUND");
  }

  // Vérifier les droits du voyageur sur la déclaration
  if (user && user.role === "traveler" && decl.userId && decl.userId.toString() !== user.id) {
    throw new AppError("FORBIDDEN");
  }

  const initialQuestion = defaultChatProvider.getInitialQuestion();

  const session = await PremiumConversation.create({
    userId: user?._id || decl.userId,
    declarationId: decl._id,
    relatedDeclarationIds: [decl._id],
    language,
    channel,
    status: "active",
    currentQuestion: {
      id: initialQuestion.id,
      text: initialQuestion.text,
      type: initialQuestion.type,
    },
    turns: [],
  });

  // Enregistrement du premier message de l'assistant
  await Message.create({
    conversationId: session._id,
    role: "assistant",
    content: initialQuestion.text,
    provider: defaultChatProvider.name,
  });

  return {
    sessionId: session._id.toString(),
    status: "active",
    currentQuestion: {
      id: initialQuestion.id,
      text: initialQuestion.text,
      type: initialQuestion.type,
    },
  };
};

/**
 * Consulter l'historique et la question en cours d'une session
 */
export const getSession = async (sessionId, user) => {
  const session = await PremiumConversation.findById(sessionId).lean();
  if (!session) {
    throw new AppError("CHAT_CONVERSATION_NOT_FOUND");
  }

  // Contrôle de propriété
  if (user && user.role === "traveler" && session.userId.toString() !== user.id) {
    throw new AppError("FORBIDDEN");
  }

  const turns = (session.turns || []).map((t) => ({
    questionId: t.questionId,
    answer: t.answer,
  }));

  const currentQuestion = session.currentQuestion?.id
    ? {
        id: session.currentQuestion.id,
        text: session.currentQuestion.text,
      }
    : null;

  return {
    sessionId: session._id.toString(),
    status: session.status,
    turns,
    currentQuestion,
  };
};

/**
 * Répondre à une question et obtenir la suivante avec gestion de l'idempotence
 */
export const sendMessage = async (sessionId, { questionId, answer, clientMessageId, user }) => {
  const session = await PremiumConversation.findById(sessionId);
  if (!session) {
    throw new AppError("CHAT_CONVERSATION_NOT_FOUND");
  }

  // Contrôle de propriété
  if (user && user.role === "traveler" && session.userId.toString() !== user.id) {
    throw new AppError("FORBIDDEN");
  }

  if (session.status !== "active") {
    throw new AppError("CHAT_CONVERSATION_CLOSED");
  }

  // Idempotence : si ce clientMessageId a déjà été reçu pour cette session
  if (clientMessageId) {
    const existingTurn = session.turns.find(
      (t) => t.clientMessageId === clientMessageId
    );
    if (existingTurn) {
      const nextQ = defaultChatProvider.getNextQuestion(existingTurn.questionId);
      return {
        sessionId: session._id.toString(),
        saved: true,
        nextQuestion: nextQ ? { id: nextQ.id, text: nextQ.text } : null,
        progress: {
          answered: session.turns.length,
          totalEstimated: defaultChatProvider.getTotalQuestions(),
        },
      };
    }
  }

  // 1. Enregistrement du message utilisateur
  await Message.create({
    conversationId: session._id,
    role: "user",
    content: answer,
    provider: defaultChatProvider.name,
    clientMessageId: clientMessageId || null,
  });

  // 2. Détermination de la question suivante
  const nextQ = defaultChatProvider.getNextQuestion(questionId);

  // 3. Mise à jour de la session
  session.turns.push({
    questionId,
    questionText: session.currentQuestion?.text || "",
    answer,
    clientMessageId: clientMessageId || null,
    answeredAt: new Date(),
  });

  if (nextQ) {
    session.currentQuestion = {
      id: nextQ.id,
      text: nextQ.text,
      type: nextQ.type,
    };

    // Message assistant en base
    await Message.create({
      conversationId: session._id,
      role: "assistant",
      content: nextQ.text,
      provider: defaultChatProvider.name,
    });
  } else {
    session.currentQuestion = null;
  }

  await session.save();

  return {
    sessionId: session._id.toString(),
    saved: true,
    nextQuestion: nextQ ? { id: nextQ.id, text: nextQ.text } : null,
    progress: {
      answered: session.turns.length,
      totalEstimated: defaultChatProvider.getTotalQuestions(),
    },
  };
};

/**
 * Terminer le questionnaire et structurer les indices (clues)
 */
export const completeSession = async (sessionId, { confirm, consentToUseForMatching, user }) => {
  const session = await PremiumConversation.findById(sessionId);
  if (!session) {
    throw new AppError("CHAT_CONVERSATION_NOT_FOUND");
  }

  if (user && user.role === "traveler" && session.userId.toString() !== user.id) {
    throw new AppError("FORBIDDEN");
  }

  if (session.status !== "active") {
    throw new AppError("CHAT_CONVERSATION_CLOSED");
  }

  session.status = "completed";
  session.consentToUseForMatching = Boolean(consentToUseForMatching);

  // Règle 237 : consentToUseForMatching obligatoire pour produire les clues
  if (consentToUseForMatching) {
    session.clues = defaultChatProvider.extractClues(session.turns);
  } else {
    session.clues = {
      lieux: [],
      horaires: [],
      caracteristiques: [],
    };
  }

  await session.save();

  return {
    sessionId: session._id.toString(),
    status: "completed",
    clues: session.clues,
  };
};

export default {
  createSession,
  getSession,
  sendMessage,
  completeSession,
};
