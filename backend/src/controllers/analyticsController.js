// Analytics for the admin dashboard.
//
// All endpoints use live aggregations. For volume > ~100k purchases you'd
// want pre-aggregated daily rollups (cron writes `DailyRollup` docs, this
// reads from them) — that's a future enhancement.
//
// Window resolution: callers pass `range=7d|30d|90d|365d` (defaults 30d).
// Timezone: all bucketing is UTC. Document-store-rendered charts handle
// timezone conversion client-side.

const Purchase = require('../models/Purchase');
const Payout = require('../models/Payout');
const User = require('../models/User');
const Subscription = require('../models/Subscription');
const AIPrompt = require('../models/AIPrompt');
const CampaignPack = require('../models/CampaignPack');
const Ad = require('../models/Ad');
const asyncHandler = require('../utils/asyncHandler');

function rangeToDate(range = '30d') {
  const m = String(range).match(/^(\d+)([dwmy])$/);
  if (!m) return new Date(Date.now() - 30 * 86400000);
  const n = Number(m[1]);
  const factor = { d: 86400000, w: 7 * 86400000, m: 30 * 86400000, y: 365 * 86400000 }[m[2]];
  return new Date(Date.now() - n * factor);
}

// GMV = gross merchandise value: sum of every paid purchase. Bucketed by day.
exports.gmv = asyncHandler(async (req, res) => {
  const since = rangeToDate(req.query.range);
  const items = await Purchase.aggregate([
    { $match: { status: 'paid', createdAt: { $gte: since } } },
    {
      $group: {
        _id: { day: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } } },
        gmvCents: { $sum: '$pricePaid' },
        purchases: { $sum: 1 },
      },
    },
    { $sort: { '_id.day': 1 } },
  ]);
  const total = items.reduce((s, x) => s + x.gmvCents, 0);
  res.json({ range: req.query.range || '30d', total, points: items.map((x) => ({ day: x._id.day, gmvCents: x.gmvCents, purchases: x.purchases })) });
});

// MRR = current month's recurring revenue, computed from active subscriptions.
// Plan prices are read from env; if not configured we fall back to 0 for that
// plan (so MRR is a lower bound, not a hallucination).
const PLAN_MONTHLY_CENTS = {
  free:   0,
  basic:  Number(process.env.PLAN_PRICE_BASIC_CENTS  || 0),
  pro:    Number(process.env.PLAN_PRICE_PRO_CENTS    || 1900), // $19/mo default
  agency: Number(process.env.PLAN_PRICE_AGENCY_CENTS || 9900), // $99/mo default
};

exports.mrr = asyncHandler(async (_req, res) => {
  const subs = await Subscription.aggregate([
    { $match: { status: { $in: ['active', 'trialing'] } } },
    { $group: { _id: { plan: '$plan', billing: '$billingCycle' }, count: { $sum: 1 } } },
  ]);
  let mrrCents = 0;
  const breakdown = [];
  for (const s of subs) {
    const monthly = (PLAN_MONTHLY_CENTS[s._id.plan] || 0) * (s._id.billing === 'yearly' ? 1 / 12 : 1);
    const contrib = Math.round(monthly * s.count);
    mrrCents += contrib;
    breakdown.push({ plan: s._id.plan, billing: s._id.billing, count: s.count, contribCents: contrib });
  }
  res.json({ mrrCents, breakdown });
});

// Daily new-user counts within the range
exports.signups = asyncHandler(async (req, res) => {
  const since = rangeToDate(req.query.range);
  const items = await User.aggregate([
    { $match: { createdAt: { $gte: since } } },
    {
      $group: {
        _id: { day: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, role: '$role' },
        count: { $sum: 1 },
      },
    },
    { $sort: { '_id.day': 1 } },
  ]);
  res.json({
    range: req.query.range || '30d',
    points: items.map((x) => ({ day: x._id.day, role: x._id.role, count: x.count })),
  });
});

// Top creators by net earnings within the range
exports.topCreators = asyncHandler(async (req, res) => {
  const since = rangeToDate(req.query.range);
  const items = await Purchase.aggregate([
    { $match: { status: 'paid', createdAt: { $gte: since } } },
    {
      $group: {
        _id: '$creator',
        netCents: { $sum: '$creatorPayout' },
        sales: { $sum: 1 },
      },
    },
    { $sort: { netCents: -1 } },
    { $limit: 10 },
    { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } },
    { $unwind: '$user' },
    { $project: { _id: 1, netCents: 1, sales: 1, 'user.name': 1, 'user.email': 1, 'user.avatar': 1, 'user.isVerified': 1 } },
  ]);
  res.json({ items });
});

// Top item categories by GMV. Combines ads / prompts / packs.
exports.topCategories = asyncHandler(async (req, res) => {
  const since = rangeToDate(req.query.range);
  const adAgg = Purchase.aggregate([
    { $match: { status: 'paid', createdAt: { $gte: since }, ad: { $exists: true } } },
    { $lookup: { from: 'ads', localField: 'ad', foreignField: '_id', as: 'a' } },
    { $unwind: '$a' },
    { $group: { _id: { kind: 'ad', industry: '$a.industry' }, gmvCents: { $sum: '$pricePaid' }, count: { $sum: 1 } } },
  ]);
  const promptAgg = Purchase.aggregate([
    { $match: { status: 'paid', createdAt: { $gte: since }, prompt: { $exists: true } } },
    { $lookup: { from: 'aiprompts', localField: 'prompt', foreignField: '_id', as: 'p' } },
    { $unwind: '$p' },
    { $group: { _id: { kind: 'prompt', industry: '$p.industry' }, gmvCents: { $sum: '$pricePaid' }, count: { $sum: 1 } } },
  ]);
  const packAgg = Purchase.aggregate([
    { $match: { status: 'paid', createdAt: { $gte: since }, pack: { $exists: true } } },
    { $lookup: { from: 'campaignpacks', localField: 'pack', foreignField: '_id', as: 'k' } },
    { $unwind: '$k' },
    { $group: { _id: { kind: 'pack', industry: '$k.industry' }, gmvCents: { $sum: '$pricePaid' }, count: { $sum: 1 } } },
  ]);
  const [ads, prompts, packs] = await Promise.all([adAgg, promptAgg, packAgg]);
  const merged = [...ads, ...prompts, ...packs]
    .sort((a, b) => b.gmvCents - a.gmvCents)
    .slice(0, 12);
  res.json({ items: merged.map((m) => ({ kind: m._id.kind, industry: m._id.industry, gmvCents: m.gmvCents, count: m.count })) });
});

// Commission revenue / GMV → take rate
exports.takeRate = asyncHandler(async (req, res) => {
  const since = rangeToDate(req.query.range);
  const agg = await Purchase.aggregate([
    { $match: { status: 'paid', createdAt: { $gte: since } } },
    {
      $group: {
        _id: null,
        gmvCents: { $sum: '$pricePaid' },
        creatorCents: { $sum: '$creatorPayout' },
      },
    },
  ]);
  const gmv = agg[0]?.gmvCents || 0;
  const creator = agg[0]?.creatorCents || 0;
  const commission = gmv - creator;
  res.json({
    gmvCents: gmv,
    creatorPaidCents: creator,
    commissionCents: commission,
    takeRate: gmv > 0 ? commission / gmv : 0,
  });
});

// Refund rate per creator (within range)
exports.refundRate = asyncHandler(async (req, res) => {
  const since = rangeToDate(req.query.range);
  const items = await Purchase.aggregate([
    { $match: { createdAt: { $gte: since } } },
    {
      $group: {
        _id: '$creator',
        paid: { $sum: { $cond: [{ $eq: ['$status', 'paid'] }, 1, 0] } },
        refunded: { $sum: { $cond: [{ $eq: ['$status', 'refunded'] }, 1, 0] } },
      },
    },
    { $addFields: { refundRate: { $cond: [{ $gt: ['$paid', 0] }, { $divide: ['$refunded', '$paid'] }, 0] } } },
    { $match: { paid: { $gte: 3 } } }, // ignore creators with too few sales to be meaningful
    { $sort: { refundRate: -1 } },
    { $limit: 20 },
    { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } },
    { $unwind: '$user' },
    { $project: { _id: 1, paid: 1, refunded: 1, refundRate: 1, 'user.name': 1, 'user.email': 1 } },
  ]);
  res.json({ items });
});

// Active counts in the trailing 7 days
exports.active = asyncHandler(async (_req, res) => {
  const since = new Date(Date.now() - 7 * 86400000);
  const [sellers, buyers] = await Promise.all([
    Purchase.distinct('creator', { status: 'paid', createdAt: { $gte: since } }),
    Purchase.distinct('buyer', { status: 'paid', createdAt: { $gte: since } }),
  ]);
  res.json({ activeSellers: sellers.length, activeBuyers: buyers.length, sinceDate: since });
});

// One call = the dashboard's top-bar KPI tiles. Picked to be cheap.
exports.overview = asyncHandler(async (_req, res) => {
  const since30 = new Date(Date.now() - 30 * 86400000);
  const [usersTotal, signups30, gmvAgg30, mrrSubs, totals, refundedAgg] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ createdAt: { $gte: since30 } }),
    Purchase.aggregate([
      { $match: { status: 'paid', createdAt: { $gte: since30 } } },
      { $group: { _id: null, gmv: { $sum: '$pricePaid' }, count: { $sum: 1 } } },
    ]),
    Subscription.aggregate([
      { $match: { status: { $in: ['active', 'trialing'] } } },
      { $group: { _id: '$plan', count: { $sum: 1 } } },
    ]),
    Promise.all([
      AIPrompt.countDocuments({ status: 'approved' }),
      CampaignPack.countDocuments({ status: 'approved' }),
      Ad.countDocuments({ status: 'approved' }),
    ]),
    Purchase.aggregate([
      { $match: { status: 'refunded', createdAt: { $gte: since30 } } },
      { $group: { _id: null, count: { $sum: 1 } } },
    ]),
  ]);

  let mrrCents = 0;
  for (const s of mrrSubs) mrrCents += (PLAN_MONTHLY_CENTS[s._id] || 0) * s.count;

  res.json({
    usersTotal,
    signups30,
    gmv30Cents: gmvAgg30[0]?.gmv || 0,
    purchases30: gmvAgg30[0]?.count || 0,
    refunded30: refundedAgg[0]?.count || 0,
    mrrCents,
    counts: {
      prompts: totals[0],
      packs: totals[1],
      ads: totals[2],
    },
  });
});
