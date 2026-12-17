/**
 * Stratégie de Chatbot Premium Déterministe
 * Fournisseur pur sans clé API externe, guidé sur le parcours aéroportuaire.
 */

export const CHAT_QUESTIONS = [
  {
    id: "q1",
    text: "Dans quel terminal ou zone avez-vous vu votre objet pour la dernière fois ?",
    type: "single_choice",
  },
  {
    id: "q2",
    text: "Quelle est la marque ou le modèle de votre objet ?",
    type: "text",
  },
  {
    id: "q3",
    text: "À quelle tranche horaire approximative estimez-vous la perte ?",
    type: "single_choice",
  },
  {
    id: "q4",
    text: "Quel était votre numéro de vol ou de porte d'embarquement ?",
    type: "text",
  },
  {
    id: "q5",
    text: "Avez-vous effectué un arrêt dans un commerce, restaurant ou salon VIP ?",
    type: "text",
  },
  {
    id: "q6",
    text: "Y a-t-il des particularités ou accessoires remarquables (coque, rayure, autocollant) ?",
    type: "text",
  },
];

export class DeterministicChatProvider {
  constructor(questions = CHAT_QUESTIONS) {
    this.questions = questions;
    this.name = "deterministic";
  }

  getInitialQuestion() {
    return this.questions[0];
  }

  getNextQuestion(currentQuestionId) {
    const currentIndex = this.questions.findIndex((q) => q.id === currentQuestionId);
    if (currentIndex >= 0 && currentIndex < this.questions.length - 1) {
      return this.questions[currentIndex + 1];
    }
    return null; // Fin du questionnaire
  }

  getTotalQuestions() {
    return this.questions.length;
  }

  extractClues(turns = []) {
    const answersMap = {};
    for (const turn of turns) {
      answersMap[turn.questionId] = turn.answer;
    }

    const lieux = [];
    if (answersMap.q1) lieux.push(answersMap.q1);
    if (answersMap.q4) lieux.push(answersMap.q4);
    if (answersMap.q5) lieux.push(answersMap.q5);

    const horaires = [];
    if (answersMap.q3) horaires.push(answersMap.q3);

    const caracteristiques = [];
    if (answersMap.q2) caracteristiques.push(answersMap.q2);
    if (answersMap.q6) caracteristiques.push(answersMap.q6);

    return {
      lieux,
      horaires,
      caracteristiques,
    };
  }
}

export const defaultChatProvider = new DeterministicChatProvider();

export default defaultChatProvider;
