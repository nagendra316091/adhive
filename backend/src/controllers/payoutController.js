// Creator payouts + Stripe Connect onboarding.
//
// Three things in this controller:
//  1. Connect onboarding link — gets the creator KYC-verified with Stripe.
//     Real: creates an Account + AccountLink and returns the hosted-onboarding URL.
//     Mock: returns a `/dashboard/connect/dev-complete?...` URL that, when
//     POSTed back, flips the user to ready (lets us demo without Stripe).
//
//  2. My payouts / unpaid earnings — what creators see in their dashboard.
//
//  3. Weekly payouts runner — sums each creator's unpaid earnings since
//     their last Payout row and (in real mode) calls stripe.transfers.create,
//     then writes a Payout doc. Idempotent: if there are no new earnings
//     since last week, skips that creator.

const { stripe } = require('../config/stripe');
const Purchase = require('../models/Purchase');
const Milestone = require('../models/Milestone');
const Payout = require('../models/Payout');
const Transaction = require('../models/Transaction');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

// "Live" means we have a real (non-placeholder) Stripe key. The seed .env
// ships `sk_test_xxx` which is the documented placeholder, not a real key.
function isStripeLive() {
  const k = process.env.STRIPE_SECRET_KEY || '';
  if (!k) return false;
  if (k.includes('dummy')) return false;
  if (k.endsWith('_xxx') || k === 'sk_test_xxx') return false;
  // Real Stripe keys are sk_test_<24+ char> or sk_live_<24+ char>
  return /^sk_(test|live)_[A-Za-z0-9]{20,}$/.test(k);
}

// Step 1: creator clicks "Set up payouts" → we mint a Stripe Connect Account
// Link (real) or return a dev URL (mock). Real Stripe will redirect back to
// `return_url` once onboarding is done; the account.updated webhook flips
// the user's status. The mock path lets the dev /dashboard auto-complete it.
exports.connectOnboardingLink = asyncHandler(async (req, res) => {
  const u = req.user;

  if (isStripeLive()) {
    // Lazily create the Connect Account on first call
    let accountId = u.stripeAccountId;
    if (!accountId) {
      const acct = await stripe.accounts.create({
        type: 'standard',
        email: u.email,
        country: u.country || 'US',
        metadata: { userId: String(u._id) },
      });
      accountId = acct.id;
      await User.updateOne(
        { _id: u._id },
        { stripeAccountId: accountId, stripeAccountStatus: 'onboarding' }
      );
    }
    const link = await stripe.accountLinks.create({
      account: accountId,
      refresh_url: `${process.env.CLIENT_URL}/dashboard?tab=payouts&refresh=1`,
      return_url:  `${process.env.CLIENT_URL}/dashboard?tab=payouts&done=1`,
      type: 'account_onboarding',
    });
    await User.updateOne({ _id: u._id }, { stripeAccountStatus: 'onboarding' });
    return res.json({ url: link.url, provider: 'stripe' });
  }

  // Mock onboarding: return a URL the frontend can POST to /connect/dev-complete
  // (rather than redirecting away). The status is bumped to onboarding.
  await User.updateOne({ _id: u._id }, { stripeAccountStatus: 'onboarding' });
  res.json({
    url: `${process.env.CLIENT_URL}/dashboard?tab=payouts&dev_complete=1`,
    provider: 'mock',
    devMessage: 'Real Stripe Connect not configured — POST /connect/dev-complete to mark ready',
  });
});

// Read the current Connect status so the dashboard can render the right UI.
exports.connectStatus = asyncHandler(async (req, res) => {
  const u = req.user;
  res.json({
    status: u.stripeAccountStatus || 'none',
    payoutsEnabled: !!u.payoutsEnabled,
    stripeAccountId: u.stripeAccountId || null,
    provider: isStripeLive() ? 'stripe' : 'mock',
    country: u.country || '',
    payoutsCurrency: u.payoutsCurrency || 'USD',
  });
});

// Dev-only — finishes the mock onboarding flow without going to Stripe
exports.devConnectComplete = asyncHandler(async (req, res) => {
  if (process.env.NODE_ENV === 'production') throw new ApiError(404, 'Not found');
  await User.updateOne(
    { _id: req.user._id },
    {
      stripeAccountStatus: 'ready',
      payoutsEnabled: true,
      stripeAccountId: req.user.stripeAccountId || `acct_mock_${req.user._id}`,
    }
  );
  res.json({ status: 'ready', payoutsEnabled: true });
});

// Sum of money owed to the caller — paid purchases + released milestones,
// minus what's been paid out already.
async function computeUnpaidForCreator(creatorId) {
  const since = new Date(0);

  // Find the last paid Payout to scope the window
  const lastPayout = await Payout.findOne({ creator: creatorId, status: 'paid' })
    .sort({ createdAt: -1 })
    .select('createdAt');
  const after = lastPayout ? lastPayout.createdAt : since;

  // Purchases earning the creator since `after`
  const purchases = await Purchase.find({
    creator: creatorId,
    status: 'paid',
    createdAt: { $gt: after },
  }).select('_id pricePaid creatorPayout currency createdAt').lean();

  // Released milestones since `after` count as earnings too
  const milestones = await Milestone.find({
    creator: creatorId,
    status: 'released',
    releasedAt: { $gt: after },
  }).select('_id amount creatorPayout currency releasedAt').lean();

  const purchaseSum = purchases.reduce((s, p) => s + (p.creatorPayout || 0), 0);
  const milestoneSum = milestones.reduce((s, m) => s + (m.creatorPayout || 0), 0);
  return {
    since: after,
    totalCents: purchaseSum + milestoneSum,
    purchaseIds: purchases.map((p) => p._id),
    milestoneIds: milestones.map((m) => m._id),
    purchaseCount: purchases.length,
    milestoneCount: milestones.length,
    currency: purchases[0]?.currency || milestones[0]?.currency || 'USD',
  };
}

exports.myUnpaidEarnings = asyncHandler(async (req, res) => {
  const u = req.user;
  const summary = await computeUnpaidForCreator(u._id);
  res.json({
    totalCents: summary.totalCents,
    purchaseCount: summary.purchaseCount,
    milestoneCount: summary.milestoneCount,
    currency: summary.currency,
    sinceDate: summary.since,
  });
});

exports.myPayouts = asyncHandler(async (req, res) => {
  const items = await Payout.find({ creator: req.user._id })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
  res.json({ items });
});

// Admin-triggerable payout runner. In prod a cron would call this weekly.
// For each creator with `payoutsEnabled=true`, computes unpaid earnings
// since their last payout, transfers via Stripe (real) or marks paid (mock),
// and writes a Payout row.
exports.runWeeklyPayouts = asyncHandler(async (req, res) => {
  const minPayoutCents = Number(process.env.MIN_PAYOUT_CENTS || 1000); // $10 default
  const now = new Date();
  const weekStart = new Date(now.getTime() - 7 * 86400000);

  const creators = await User.find({ payoutsEnabled: true }).select('_id name email stripeAccountId payoutsCurrency').lean();
  const summary = { processed: 0, skipped: 0, failed: 0, payouts: [] };

  for (const c of creators) {
    const unpaid = await computeUnpaidForCreator(c._id);
    if (unpaid.totalCents < minPayoutCents) {
      summary.skipped++;
      continue;
    }

    const payout = await Payout.create({
      creator: c._id,
      amount: unpaid.totalCents,
      currency: unpaid.currency,
      weekRange: { start: weekStart, end: now },
      purchases: unpaid.purchaseIds,
      provider: isStripeLive() ? 'stripe' : 'dev',
      status: 'processing',
    });

    try {
      if (isStripeLive() && c.stripeAccountId) {
        const transfer = await stripe.transfers.create({
          amount: unpaid.totalCents,
          currency: (unpaid.currency || 'USD').toLowerCase(),
          destination: c.stripeAccountId,
          description: `AdHive AI payout — week ending ${now.toISOString().slice(0, 10)}`,
          metadata: { creatorId: String(c._id), payoutId: String(payout._id) },
        });
        payout.providerRef = transfer.id;
      } else {
        payout.providerRef = `dev-transfer-${payout._id}`;
      }
      payout.status = 'paid';
      await payout.save();

      // Mirror to Transaction ledger so the creator's history shows it
      await Transaction.create({
        user: c._id,
        kind: 'payout',
        amount: -unpaid.totalCents, // negative because it's leaving the platform
        currency: unpaid.currency,
        provider: payout.provider === 'stripe' ? 'stripe' : 'internal',
        providerRef: payout.providerRef,
        description: `Weekly payout (${unpaid.purchaseCount} sales + ${unpaid.milestoneCount} milestones)`,
      });

      summary.processed++;
      summary.payouts.push({ creator: c._id, name: c.name, amount: unpaid.totalCents, id: payout._id });
    } catch (e) {
      payout.status = 'failed';
      payout.failureReason = e.message;
      await payout.save();
      summary.failed++;
    }
  }

  res.json({ ...summary, ranAt: now });
});
