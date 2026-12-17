import User from "../models/User.js";
import Declaration from "../models/Declaration.js";
import FoundObject from "../models/FoundObject.js";
import Match from "../models/Match.js";
import Case from "../models/Case.js";
import Report from "../models/Report.js";

/**
 * Construit un filtre de dates MongoDB standard basé sur createdAt
 */
const buildDateFilter = (from, to, field = "createdAt") => {
  const filter = {};
  if (from || to) {
    filter[field] = {};
    if (from) filter[field].$gte = new Date(from);
    if (to) filter[field].$lte = new Date(to);
  }
  return filter;
};

/**
 * 1. Vue d'ensemble des KPIs globaux
 * { users, lostObjects, foundObjects, matches, cases, returnedObjects, reports }
 */
export const getOverviewKPIs = async ({ from, to } = {}) => {
  const dateFilter = buildDateFilter(from, to, "createdAt");

  const [
    usersCount,
    lostCount,
    foundCount,
    matchesCount,
    casesCount,
    returnedCount,
    reportsCount,
  ] = await Promise.all([
    User.countDocuments(dateFilter),
    Declaration.countDocuments(dateFilter),
    FoundObject.countDocuments(dateFilter),
    Match.countDocuments(dateFilter),
    Case.countDocuments(dateFilter),
    FoundObject.countDocuments({
      status: "returned",
      ...(from || to ? buildDateFilter(from, to, "updatedAt") : {}),
    }),
    Report.countDocuments(dateFilter),
  ]);

  return {
    users: usersCount,
    lostObjects: lostCount,
    foundObjects: foundCount,
    matches: matchesCount,
    cases: casesCount,
    returnedObjects: returnedCount,
    reports: reportsCount,
  };
};

/**
 * 2. Évolution temporelle des déclarations d'objets perdus vs trouvés
 * Groupement par jour, semaine ou mois avec agrégation $dateToString
 * { series: [{ period, lost, found }] }
 */
export const getLostFoundSeries = async ({ from, to, groupBy = "day" } = {}) => {
  const dateFilter = buildDateFilter(from, to, "createdAt");

  let formatString = "%Y-%m-%d";
  if (groupBy === "week") {
    formatString = "%Y-W%V";
  } else if (groupBy === "month") {
    formatString = "%Y-%m";
  }

  const [lostAgg, foundAgg] = await Promise.all([
    Declaration.aggregate([
      { $match: dateFilter },
      {
        $group: {
          _id: { $dateToString: { format: formatString, date: "$createdAt" } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    FoundObject.aggregate([
      { $match: dateFilter },
      {
        $group: {
          _id: { $dateToString: { format: formatString, date: "$createdAt" } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
  ]);

  // Fusionner les deux séries par période
  const periodMap = new Map();

  for (const item of lostAgg) {
    if (item._id) {
      periodMap.set(item._id, { period: item._id, lost: item.count, found: 0 });
    }
  }

  for (const item of foundAgg) {
    if (item._id) {
      if (periodMap.has(item._id)) {
        periodMap.get(item._id).found = item.count;
      } else {
        periodMap.set(item._id, { period: item._id, lost: 0, found: item.count });
      }
    }
  }

  // Tri chronologique des périodes
  const series = Array.from(periodMap.values()).sort((a, b) =>
    a.period.localeCompare(b.period)
  );

  return { series };
};

/**
 * 3. Statistiques de restitution
 * { casesByStatus, returnedObjects, recoveryRate, avgDaysToReturn }
 */
export const getRecoveryStats = async ({ from, to } = {}) => {
  const caseDateFilter = buildDateFilter(from, to, "createdAt");
  const foundDateFilter = buildDateFilter(from, to, "createdAt");

  const [casesByStatusAgg, totalFound, returnedObjects, avgDaysAgg] =
    await Promise.all([
      // Répartition des dossiers par statut
      Case.aggregate([
        { $match: caseDateFilter },
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
          },
        },
      ]),
      // Total des objets trouvés
      FoundObject.countDocuments(foundDateFilter),
      // Objets effectivement restitués
      FoundObject.countDocuments({
        status: "returned",
        ...(from || to ? buildDateFilter(from, to, "updatedAt") : {}),
      }),
      // Durée moyenne en jours pour clôturer / restituer un dossier
      Case.aggregate([
        {
          $match: {
            status: "closed",
            closedAt: { $exists: true, $ne: null },
            ...caseDateFilter,
          },
        },
        {
          $project: {
            durationDays: {
              $divide: [
                { $subtract: ["$closedAt", "$createdAt"] },
                1000 * 60 * 60 * 24,
              ],
            },
          },
        },
        {
          $group: {
            _id: null,
            avgDays: { $avg: "$durationDays" },
          },
        },
      ]),
    ]);

  const casesByStatus = {
    open: 0,
    approved: 0,
    ready_for_pickup: 0,
    closed: 0,
    cancelled: 0,
  };

  for (const item of casesByStatusAgg) {
    if (casesByStatus[item._id] !== undefined) {
      casesByStatus[item._id] = item.count;
    }
  }

  const recoveryRate =
    totalFound > 0 ? Number(((returnedObjects / totalFound) * 100).toFixed(2)) : 0;

  const avgDaysToReturn =
    avgDaysAgg.length > 0 && avgDaysAgg[0].avgDays != null
      ? Number(avgDaysAgg[0].avgDays.toFixed(2))
      : 0;

  return {
    casesByStatus,
    returnedObjects,
    recoveryRate,
    avgDaysToReturn,
  };
};

/**
 * 4. Statistiques de performance du matching
 * { total, suggested, confirmed, rejected, confirmationRate, averageScore }
 */
export const getMatchingStats = async ({ from, to } = {}) => {
  const dateFilter = buildDateFilter(from, to, "createdAt");

  const result = await Match.aggregate([
    { $match: dateFilter },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        suggested: {
          $sum: { $cond: [{ $eq: ["$status", "suggested"] }, 1, 0] },
        },
        confirmed: {
          $sum: { $cond: [{ $eq: ["$status", "confirmed"] }, 1, 0] },
        },
        rejected: {
          $sum: { $cond: [{ $eq: ["$status", "rejected"] }, 1, 0] },
        },
        averageScore: { $avg: "$score" },
      },
    },
  ]);

  if (result.length === 0) {
    return {
      total: 0,
      suggested: 0,
      confirmed: 0,
      rejected: 0,
      confirmationRate: 0,
      averageScore: 0,
    };
  }

  const data = result[0];
  const confirmationRate =
    data.total > 0
      ? Number(((data.confirmed / data.total) * 100).toFixed(2))
      : 0;
  const averageScore =
    data.averageScore != null ? Number(data.averageScore.toFixed(2)) : 0;

  return {
    total: data.total,
    suggested: data.suggested,
    confirmed: data.confirmed,
    rejected: data.rejected,
    confirmationRate,
    averageScore,
  };
};

/**
 * 5. Statistiques des signalements
 * { total, open, underReview, resolved, dismissed }
 */
export const getReportStats = async ({ from, to } = {}) => {
  const dateFilter = buildDateFilter(from, to, "createdAt");

  const result = await Report.aggregate([
    { $match: dateFilter },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        open: {
          $sum: { $cond: [{ $eq: ["$status", "open"] }, 1, 0] },
        },
        underReview: {
          $sum: { $cond: [{ $eq: ["$status", "under_review"] }, 1, 0] },
        },
        resolved: {
          $sum: { $cond: [{ $eq: ["$status", "resolved"] }, 1, 0] },
        },
        dismissed: {
          $sum: { $cond: [{ $eq: ["$status", "dismissed"] }, 1, 0] },
        },
      },
    },
  ]);

  if (result.length === 0) {
    return {
      total: 0,
      open: 0,
      underReview: 0,
      resolved: 0,
      dismissed: 0,
    };
  }

  const data = result[0];
  return {
    total: data.total,
    open: data.open,
    underReview: data.underReview,
    resolved: data.resolved,
    dismissed: data.dismissed,
  };
};

export default {
  getOverviewKPIs,
  getLostFoundSeries,
  getRecoveryStats,
  getMatchingStats,
  getReportStats,
};
