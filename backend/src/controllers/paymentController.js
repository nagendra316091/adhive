const { stripe, PRICE_LOOKUP } = require('../config/stripe');
const razorpay = require('../services/razorpay');
const Ad = require('../models/Ad');
const AIPrompt = require('../models/AIPrompt');
const CampaignPack = require('../models/CampaignPack');
const Purchase = require('../models/Purchase');
const Subscription = require('../models/Subscription');
const Transaction = require('../models/Transaction');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { emitToAdmins } = require('../socket');

// Push a paid-purchase event to every connected admin so the live dashboard
// can show the sale instantly. Looks up the item title + buyer/creator details
// best-effort; failures here must not block payment processing.
async function broadcastPaidPurchaseToAdmins(purchase, kind, itemTitle) {
  try {
    const [buyer, creator] = await Promise.all([
      User.findById(purchase.buyer).select('name email').lean(),
      User.findById(purchase.creator).select('name email').lean(),
    ]);
    emitToAdmins('admin:purchase:new', {
      _id: String(purchase._id),
      kind,
      pricePaid: purchase.pricePaid,
      creatorPayout: purchase.creatorPayout,
      currency: purchase.currency,
      itemTitle: itemTitle || `${kind} purchase`,
      buyer: buyer ? { _id: String(buyer._id), name: buyer.name, email: buyer.email } : null,
      creator: creator ? { _id: String(creator._id), name: creator.name, email: creator.email } : null,
      createdAt: new Date(),
    });
  } catch (e) {
    console.warn('[payments] admin emit failed:', e.message);
  }
}

// One-off ad purchase
exports.createCheckoutSession = asyncHandler(async (req, res) => {
  const { adId } = req.body;
  const ad = await Ad.findById(adId).populate('creator', 'stripeAccountId email');
  if (!ad) throw new ApiError(404, 'Ad not found');
  if (ad.accessTier === 'free') throw new ApiError(400, 'This ad is free — no checkout needed');

  // Ensure customer record
  let customerId = req.user.stripeCustomerId;
  if (!customerId) {
    const customer = await stripe.customers.create({ email: req.user.email, name: req.user.name });
    customerId = customer.id;
    await User.updateOne({ _id: req.user._id }, { stripeCustomerId: customerId });
  }

  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    customer: customerId,
    line_items: [
      {
        price_data: {
          currency: ad.currency.toLowerCase(),
          unit_amount: ad.price,
          product_data: {
            name: ad.title,
            description: ad.description.slice(0, 200),
            images: ad.previews?.[0]?.url ? [ad.previews[0].url] : [],
          },
        },
        quantity: 1,
      },
    ],
    metadata: {
      kind: 'ad-purchase',
      adId: String(ad._id),
      buyerId: String(req.user._id),
      creatorId: String(ad.creator._id),
    },
    success_url: `${process.env.CLIENT_URL}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${process.env.CLIENT_URL}/ads/${ad._id}`,
  });

  // Create pending purchase to claim later via webhook
  await Purchase.findOneAndUpdate(
    { buyer: req.user._id, ad: ad._id },
    {
      buyer: req.user._id,
      ad: ad._id,
      creator: ad.creator._id,
      pricePaid: ad.price,
      currency: ad.currency,
      license: ad.license,
      provider: 'stripe',
      providerSessionId: session.id,
      status: 'pending',
    },
    { upsert: true, new: true }
  );

  res.json({ url: session.url });
});

// One-off AI prompt purchase
exports.createPromptCheckoutSession = asyncHandler(async (req, res) => {
  const { promptId } = req.body;
  const prompt = await AIPrompt.findById(promptId).populate('creator', 'email');
  if (!prompt) throw new ApiError(404, 'Prompt not found');
  if (prompt.status !== 'approved') throw new ApiError(400, 'Prompt is not available for purchase');
  if (String(prompt.creator._id) === String(req.user._id)) {
    throw new ApiError(400, 'You cannot buy your own prompt');
  }

  // Already owns it?
  const existing = await Purchase.findOne({
    buyer: req.user._id,
    prompt: prompt._id,
    status: 'paid',
  });
  if (existing) throw new ApiError(409, 'You already own this prompt');

  let customerId = req.user.stripeCustomerId;
  if (!customerId) {
    const customer = await stripe.customers.create({ email: req.user.email, name: req.user.name });
    customerId = customer.id;
    await User.updateOne({ _id: req.user._id }, { stripeCustomerId: customerId });
  }

  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    customer: customerId,
    line_items: [
      {
        price_data: {
          currency: prompt.currency.toLowerCase(),
          unit_amount: prompt.price,
          product_data: {
            name: `Prompt — ${prompt.title}`,
            description: prompt.description?.slice(0, 200) || prompt.previewText,
            images: prompt.exampleOutputs?.[0]?.url ? [prompt.exampleOutputs[0].url] : [],
          },
        },
        quantity: 1,
      },
    ],
    metadata: {
      kind: 'prompt-purchase',
      promptId: String(prompt._id),
      buyerId: String(req.user._id),
      creatorId: String(prompt.creator._id),
    },
    success_url: `${process.env.CLIENT_URL}/prompts/${prompt.slug}?unlocked=1&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${process.env.CLIENT_URL}/prompts/${prompt.slug}`,
  });

  // Pre-create the pending Purchase so the webhook can flip it to paid.
  await Purchase.findOneAndUpdate(
    { buyer: req.user._id, prompt: prompt._id },
    {
      buyer: req.user._id,
      kind: 'prompt',
      prompt: prompt._id,
      creator: prompt.creator._id,
      pricePaid: prompt.price,
      currency: prompt.currency,
      license: prompt.license,
      provider: 'stripe',
      providerSessionId: session.id,
      status: 'pending',
    },
    { upsert: true, new: true }
  );

  res.json({ url: session.url });
});

// One-off Industry Pack purchase
exports.createPackCheckoutSession = asyncHandler(async (req, res) => {
  const { packId } = req.body;
  const pack = await CampaignPack.findById(packId).populate('creator', 'email');
  if (!pack) throw new ApiError(404, 'Pack not found');
  if (pack.status !== 'approved') throw new ApiError(400, 'Pack is not available for purchase');
  if (String(pack.creator._id) === String(req.user._id)) {
    throw new ApiError(400, 'You cannot buy your own pack');
  }

  const existing = await Purchase.findOne({
    buyer: req.user._id,
    pack: pack._id,
    status: 'paid',
  });
  if (existing) throw new ApiError(409, 'You already own this pack');

  let customerId = req.user.stripeCustomerId;
  if (!customerId) {
    const customer = await stripe.customers.create({ email: req.user.email, name: req.user.name });
    customerId = customer.id;
    await User.updateOne({ _id: req.user._id }, { stripeCustomerId: customerId });
  }

  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    customer: customerId,
    line_items: [
      {
        price_data: {
          currency: pack.currency.toLowerCase(),
          unit_amount: pack.price,
          product_data: {
            name: `Industry Pack — ${pack.title}`,
            description: pack.description?.slice(0, 200) || `Campaign kit for ${pack.industry}`,
            images: pack.coverImage ? [pack.coverImage] : [],
          },
        },
        quantity: 1,
      },
    ],
    metadata: {
      kind: 'pack-purchase',
      packId: String(pack._id),
      buyerId: String(req.user._id),
      creatorId: String(pack.creator._id),
    },
    success_url: `${process.env.CLIENT_URL}/packs/${pack.slug}?unlocked=1&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${process.env.CLIENT_URL}/packs/${pack.slug}`,
  });

  await Purchase.findOneAndUpdate(
    { buyer: req.user._id, pack: pack._id },
    {
      buyer: req.user._id,
      kind: 'pack',
      pack: pack._id,
      creator: pack.creator._id,
      pricePaid: pack.price,
      currency: pack.currency,
      license: pack.license,
      provider: 'stripe',
      providerSessionId: session.id,
      status: 'pending',
    },
    { upsert: true, new: true }
  );

  res.json({ url: session.url });
});

// Subscription checkout
exports.createSubscriptionSession = asyncHandler(async (req, res) => {
  const { plan } = req.body; // 'basic' | 'pro' | 'agency'
  const priceId = PRICE_LOOKUP[plan];
  if (!priceId) throw new ApiError(400, 'Unknown plan or price not configured');

  let customerId = req.user.stripeCustomerId;
  if (!customerId) {
    const customer = await stripe.customers.create({ email: req.user.email, name: req.user.name });
    customerId = customer.id;
    await User.updateOne({ _id: req.user._id }, { stripeCustomerId: customerId });
  }

  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    customer: customerId,
    line_items: [{ price: priceId, quantity: 1 }],
    metadata: { kind: 'subscription', plan, userId: String(req.user._id) },
    success_url: `${process.env.CLIENT_URL}/dashboard?subscribed=1`,
    cancel_url: `${process.env.CLIENT_URL}/pricing`,
  });
  res.json({ url: session.url });
});

// Stripe webhook handler — MOUNTED with express.raw in server.js
exports.webhook = asyncHandler(async (req, res) => {
  const sig = req.headers['stripe-signature'];
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error('Webhook signature failed:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object;
      if (session.metadata?.kind === 'ad-purchase') {
        await handleAdPurchaseSuccess(session);
      } else if (session.metadata?.kind === 'prompt-purchase') {
        await handlePromptPurchaseSuccess(session);
      } else if (session.metadata?.kind === 'pack-purchase') {
        await handlePackPurchaseSuccess(session);
      } else if (session.metadata?.kind === 'subscription') {
        await handleSubscriptionStarted(session);
      }
      break;
    }
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted': {
      const sub = event.data.object;
      await Subscription.updateOne(
        { stripeSubscriptionId: sub.id },
        {
          status: sub.status,
          currentPeriodEnd: new Date(sub.current_period_end * 1000),
          cancelAtPeriodEnd: sub.cancel_at_period_end,
        }
      );
      break;
    }
    case 'charge.refunded': {
      const charge = event.data.object;
      await Purchase.updateOne(
        { providerPaymentIntentId: charge.payment_intent },
        { status: 'refunded' }
      );
      break;
    }
    default:
      // ignore unhandled
      break;
  }

  res.json({ received: true });
});

async function handleAdPurchaseSuccess(session) {
  const { adId, buyerId, creatorId } = session.metadata;
  const purchase = await Purchase.findOne({ providerSessionId: session.id });
  if (!purchase) return;
  purchase.status = 'paid';
  purchase.providerPaymentIntentId = session.payment_intent;
  const commission = Math.round(purchase.pricePaid * purchase.commissionRate);
  purchase.creatorPayout = purchase.pricePaid - commission;
  await purchase.save();
  const ad = await Ad.findById(adId).select('title').lean();
  broadcastPaidPurchaseToAdmins(purchase, 'ad', ad?.title);

  await Promise.all([
    Ad.updateOne({ _id: adId }, { $inc: { purchases: 1 } }),
    User.updateOne({ _id: creatorId }, { $inc: { totalEarnings: purchase.creatorPayout } }),
    Transaction.create({
      user: creatorId,
      kind: 'purchase',
      amount: purchase.creatorPayout,
      currency: purchase.currency,
      provider: 'stripe',
      providerRef: session.payment_intent,
      relatedAd: adId,
      relatedPurchase: purchase._id,
      description: 'Ad sale (net of commission)',
    }),
    Transaction.create({
      user: buyerId,
      kind: 'purchase',
      amount: -purchase.pricePaid,
      currency: purchase.currency,
      provider: 'stripe',
      providerRef: session.payment_intent,
      relatedAd: adId,
      relatedPurchase: purchase._id,
      description: 'Ad purchase',
    }),
  ]);
}

async function handlePromptPurchaseSuccess(session) {
  const { promptId, buyerId, creatorId } = session.metadata;
  const purchase = await Purchase.findOne({ providerSessionId: session.id });
  if (!purchase) return;
  // Idempotency: do not re-process a purchase we've already marked paid
  if (purchase.status === 'paid') return;

  purchase.status = 'paid';
  purchase.providerPaymentIntentId = session.payment_intent;
  const commission = Math.round(purchase.pricePaid * purchase.commissionRate);
  purchase.creatorPayout = purchase.pricePaid - commission;
  await purchase.save();
  const prompt = await AIPrompt.findById(promptId).select('title').lean();
  broadcastPaidPurchaseToAdmins(purchase, 'prompt', prompt?.title);

  await Promise.all([
    AIPrompt.updateOne({ _id: promptId }, { $inc: { sales: 1 } }),
    User.updateOne({ _id: creatorId }, { $inc: { totalEarnings: purchase.creatorPayout } }),
    Transaction.create({
      user: creatorId,
      kind: 'purchase',
      amount: purchase.creatorPayout,
      currency: purchase.currency,
      provider: 'stripe',
      providerRef: session.payment_intent,
      relatedPurchase: purchase._id,
      description: 'Prompt sale (net of commission)',
    }),
    Transaction.create({
      user: buyerId,
      kind: 'purchase',
      amount: -purchase.pricePaid,
      currency: purchase.currency,
      provider: 'stripe',
      providerRef: session.payment_intent,
      relatedPurchase: purchase._id,
      description: 'Prompt purchase',
    }),
  ]);
}

async function handlePackPurchaseSuccess(session) {
  const { packId, buyerId, creatorId } = session.metadata;
  const purchase = await Purchase.findOne({ providerSessionId: session.id });
  if (!purchase) return;
  if (purchase.status === 'paid') return;

  purchase.status = 'paid';
  purchase.providerPaymentIntentId = session.payment_intent;
  const commission = Math.round(purchase.pricePaid * purchase.commissionRate);
  purchase.creatorPayout = purchase.pricePaid - commission;
  await purchase.save();
  const pack = await CampaignPack.findById(packId).select('title').lean();
  broadcastPaidPurchaseToAdmins(purchase, 'pack', pack?.title);

  await Promise.all([
    CampaignPack.updateOne({ _id: packId }, { $inc: { sales: 1 } }),
    User.updateOne({ _id: creatorId }, { $inc: { totalEarnings: purchase.creatorPayout } }),
    Transaction.create({
      user: creatorId,
      kind: 'purchase',
      amount: purchase.creatorPayout,
      currency: purchase.currency,
      provider: 'stripe',
      providerRef: session.payment_intent,
      relatedPurchase: purchase._id,
      description: 'Pack sale (net of commission)',
    }),
    Transaction.create({
      user: buyerId,
      kind: 'purchase',
      amount: -purchase.pricePaid,
      currency: purchase.currency,
      provider: 'stripe',
      providerRef: session.payment_intent,
      relatedPurchase: purchase._id,
      description: 'Pack purchase',
    }),
  ]);
}

async function handleSubscriptionStarted(session) {
  const { userId, plan } = session.metadata;
  const sub = await stripe.subscriptions.retrieve(session.subscription);
  const subDoc = await Subscription.create({
    user: userId,
    plan,
    billingCycle: sub.items.data[0].plan.interval === 'year' ? 'yearly' : 'monthly',
    stripeSubscriptionId: sub.id,
    stripeCustomerId: sub.customer,
    status: sub.status,
    currentPeriodEnd: new Date(sub.current_period_end * 1000),
  });
  await User.updateOne({ _id: userId }, { activeSubscription: subDoc._id });
}

// ── Razorpay flow ────────────────────────────────────────────────────────
//
// Unlike Stripe Checkout (hosted page), Razorpay uses a client-side modal
// that the frontend opens after we hand it an order_id + key. After the user
// pays, the modal fires a callback with { razorpay_payment_id, razorpay_order_id,
// razorpay_signature } which the frontend POSTs to /razorpay/verify. That
// endpoint checks the HMAC and flips the Purchase to `paid`.

const ENTITY_BY_KIND = {
  ad: { model: Ad, purchaseKey: 'ad', kindLabel: 'Ad' },
  prompt: { model: AIPrompt, purchaseKey: 'prompt', kindLabel: 'AI prompt' },
  pack: { model: CampaignPack, purchaseKey: 'pack', kindLabel: 'Pack' },
};

// Resolve the entity for a given item kind + id. Returns null when missing.
async function resolveEntity(kind, id) {
  const cfg = ENTITY_BY_KIND[kind];
  if (!cfg) return null;
  const doc = await cfg.model.findById(id).populate('creator', 'email name');
  return doc ? { doc, cfg } : null;
}

exports.createRazorpayOrder = asyncHandler(async (req, res) => {
  const { kind, itemId } = req.body;
  const resolved = await resolveEntity(kind, itemId);
  if (!resolved) throw new ApiError(404, `${kind} not found`);
  const { doc, cfg } = resolved;
  if (String(doc.creator._id) === String(req.user._id)) {
    throw new ApiError(400, 'You cannot buy your own item');
  }
  // Block duplicate purchase
  const existing = await Purchase.findOne({
    buyer: req.user._id,
    [cfg.purchaseKey]: doc._id,
    status: 'paid',
  });
  if (existing) throw new ApiError(409, 'Already purchased');

  // Razorpay expects amount in the smallest currency unit (paise for INR).
  // Our `price` is already cents/paise (smallest unit), so pass through.
  const order = await razorpay.createOrder({
    amount: doc.price,
    currency: (doc.currency || 'INR').toUpperCase(),
    receipt: `r_${cfg.purchaseKey}_${doc._id}_${Date.now()}`,
    notes: { kind, buyerId: String(req.user._id), itemId: String(doc._id), creatorId: String(doc.creator._id) },
  });

  // Pre-create pending purchase keyed by the order_id so /verify can flip it
  await Purchase.findOneAndUpdate(
    { buyer: req.user._id, [cfg.purchaseKey]: doc._id },
    {
      buyer: req.user._id,
      kind,
      [cfg.purchaseKey]: doc._id,
      creator: doc.creator._id,
      pricePaid: doc.price,
      currency: doc.currency,
      license: doc.license,
      provider: 'razorpay',
      providerSessionId: order.orderId,
      status: 'pending',
    },
    { upsert: true, new: true }
  );

  res.json({
    orderId: order.orderId,
    key: order.key,
    amount: order.amount,
    currency: order.currency,
    name: doc.title,
    description: cfg.kindLabel,
  });
});

// Client POSTs the modal's callback payload here. We verify the HMAC and
// promote the purchase to paid + record stats / earnings.
exports.verifyRazorpayPayment = asyncHandler(async (req, res) => {
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body;
  if (!orderId || !paymentId || !signature) throw new ApiError(400, 'Missing razorpay fields');

  const ok = razorpay.verifySignature({ orderId, paymentId, signature });
  if (!ok) throw new ApiError(400, 'Invalid signature — payment not verified');

  const purchase = await Purchase.findOne({ providerSessionId: orderId, provider: 'razorpay' });
  if (!purchase) throw new ApiError(404, 'Pending purchase not found');
  if (purchase.status === 'paid') return res.json({ status: 'paid', purchase });

  purchase.status = 'paid';
  purchase.providerPaymentIntentId = paymentId;
  const commission = Math.round(purchase.pricePaid * purchase.commissionRate);
  purchase.creatorPayout = purchase.pricePaid - commission;
  await purchase.save();

  // Bump entity stats + record both transaction sides
  const inc = { $inc: {} };
  const updateOps = [
    User.updateOne({ _id: purchase.creator }, { $inc: { totalEarnings: purchase.creatorPayout } }),
    Transaction.create({
      user: purchase.creator,
      kind: 'purchase',
      amount: purchase.creatorPayout,
      currency: purchase.currency,
      provider: 'razorpay',
      providerRef: paymentId,
      relatedPurchase: purchase._id,
      description: `${purchase.kind} sale (net of commission)`,
    }),
    Transaction.create({
      user: purchase.buyer,
      kind: 'purchase',
      amount: -purchase.pricePaid,
      currency: purchase.currency,
      provider: 'razorpay',
      providerRef: paymentId,
      relatedPurchase: purchase._id,
      description: `${purchase.kind} purchase`,
    }),
  ];
  if (purchase.ad)     updateOps.push(Ad.updateOne({ _id: purchase.ad }, { $inc: { purchases: 1 } }));
  if (purchase.prompt) updateOps.push(AIPrompt.updateOne({ _id: purchase.prompt }, { $inc: { sales: 1 } }));
  if (purchase.pack)   updateOps.push(CampaignPack.updateOne({ _id: purchase.pack }, { $inc: { sales: 1 } }));
  await Promise.all(updateOps);

  // Live admin feed
  let itemTitle;
  if (purchase.ad) itemTitle = (await Ad.findById(purchase.ad).select('title').lean())?.title;
  else if (purchase.prompt) itemTitle = (await AIPrompt.findById(purchase.prompt).select('title').lean())?.title;
  else if (purchase.pack) itemTitle = (await CampaignPack.findById(purchase.pack).select('title').lean())?.title;
  broadcastPaidPurchaseToAdmins(purchase, purchase.kind, itemTitle);

  res.json({ status: 'paid', purchase });
});

// Webhook for asynchronous payment events (refunds, disputes, etc.)
exports.razorpayWebhook = asyncHandler(async (req, res) => {
  const sig = req.headers['x-razorpay-signature'];
  const rawBody = req.body; // express.raw was applied at the route level
  if (!razorpay.verifyWebhook(rawBody, sig)) {
    return res.status(400).send('Bad signature');
  }
  const event = JSON.parse(rawBody.toString());
  if (event.event === 'payment.refunded') {
    const paymentId = event.payload?.payment?.entity?.id;
    await Purchase.updateOne({ providerPaymentIntentId: paymentId }, { status: 'refunded' });
  }
  res.json({ received: true });
});

// Dev helper: returns a signed mock signature for a pending Razorpay order
// so the frontend (or a test) can complete the round-trip without a browser.
// Only exposed in non-production.
exports.devRazorpayComplete = asyncHandler(async (req, res) => {
  if (process.env.NODE_ENV === 'production') throw new ApiError(404, 'Not found');
  const { orderId } = req.body;
  if (!orderId) throw new ApiError(400, 'orderId required');
  const paymentId = `pay_mock_${Date.now()}`;
  const signature = razorpay.devSign({ orderId, paymentId });
  res.json({
    razorpay_order_id: orderId,
    razorpay_payment_id: paymentId,
    razorpay_signature: signature,
  });
});

// Unified provider info: what's configured + which provider this user should
// be routed to. Frontend uses this to render the right checkout button.
exports.providers = asyncHandler(async (req, res) => {
  // Heuristic: explicit `provider` query param wins. Otherwise INR users
  // and India-country accounts route to Razorpay; everyone else to Stripe.
  const explicit = req.query.provider;
  const isIndia = req.user?.country === 'IN' || req.user?.payoutsCurrency === 'INR';
  const routedTo =
    explicit ? explicit :
    isIndia ? 'razorpay' : 'stripe';

  // Match isStripeLive() in payoutController.js — placeholder keys = not available
  const k = process.env.STRIPE_SECRET_KEY || '';
  const stripeAvailable = !!k && !k.includes('dummy') && !k.endsWith('_xxx') &&
    /^sk_(test|live)_[A-Za-z0-9]{20,}$/.test(k);
  res.json({
    stripe: { available: stripeAvailable },
    razorpay: razorpay.providerStatus(),
    routedTo,
    razorpayKey: razorpay.publicKey(),
  });
});

exports.myTransactions = asyncHandler(async (req, res) => {
  const tx = await Transaction.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(100);
  res.json({ items: tx });
});
