// Lazy-generate + stream PDF invoices. Generation is cached on the model
// row (invoiceUrl) — but in dev we don't have Cloudinary set up so each
// request re-renders. That's fine — pdfkit is fast.
//
// Invoice numbering is sequential via the Counter model. Reserved on first
// access, never re-issued. Format: INV-YYYY-NNNNNN  (purchases)  /
//                                  STA-YYYY-NNNNNN  (payout statements)

const Purchase = require('../models/Purchase');
const Payout = require('../models/Payout');
const Counter = require('../models/Counter');
const Ad = require('../models/Ad');
const AIPrompt = require('../models/AIPrompt');
const CampaignPack = require('../models/CampaignPack');
const User = require('../models/User');
const invoicePdf = require('../services/invoicePdf');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

async function nextInvoiceNumber(prefix) {
  const year = new Date().getUTCFullYear();
  const seq = await Counter.next(`invoice:${prefix}:${year}`);
  return `${prefix}-${year}-${String(seq).padStart(6, '0')}`;
}

async function resolveItem(purchase) {
  if (purchase.ad) return Ad.findById(purchase.ad).select('title description slug').lean();
  if (purchase.prompt) return AIPrompt.findById(purchase.prompt).select('title description slug').lean();
  if (purchase.pack) return CampaignPack.findById(purchase.pack).select('title description slug').lean();
  return null;
}

// Buyer or creator (or admin) can fetch a purchase receipt.
exports.purchaseReceipt = asyncHandler(async (req, res) => {
  const purchase = await Purchase.findById(req.params.id);
  if (!purchase) throw new ApiError(404, 'Purchase not found');
  const isBuyer = String(purchase.buyer) === String(req.user._id);
  const isCreator = String(purchase.creator) === String(req.user._id);
  if (!isBuyer && !isCreator && req.user.role !== 'admin') {
    throw new ApiError(403, 'Not allowed');
  }
  if (purchase.status !== 'paid') throw new ApiError(400, 'Purchase is not paid');

  // Reserve a sequential invoice number on first access
  if (!purchase.invoiceNumber) {
    purchase.invoiceNumber = await nextInvoiceNumber('INV');
    await purchase.save();
  }

  const [item, buyer, creator] = await Promise.all([
    resolveItem(purchase),
    User.findById(purchase.buyer).select('name email').lean(),
    User.findById(purchase.creator).select('name email').lean(),
  ]);

  const pdf = await invoicePdf.purchaseReceipt({ purchase, item, buyer, creator });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${purchase.invoiceNumber}.pdf"`);
  res.send(pdf);
});

// Only the creator who got paid (or admin) can fetch a payout statement.
exports.payoutStatement = asyncHandler(async (req, res) => {
  const payout = await Payout.findById(req.params.id);
  if (!payout) throw new ApiError(404, 'Payout not found');
  if (String(payout.creator) !== String(req.user._id) && req.user.role !== 'admin') {
    throw new ApiError(403, 'Not allowed');
  }
  if (payout.status !== 'paid') throw new ApiError(400, 'Payout has not been completed');

  if (!payout.invoiceNumber) {
    payout.invoiceNumber = await nextInvoiceNumber('STA');
    await payout.save();
  }

  // Expand the line items
  const purchases = await Purchase.find({ _id: { $in: payout.purchases } })
    .populate({ path: 'ad',     select: 'title' })
    .populate({ path: 'prompt', select: 'title' })
    .populate({ path: 'pack',   select: 'title' })
    .lean();

  const lineItems = purchases.map((p) => ({
    createdAt: p.createdAt,
    itemTitle: p.ad?.title || p.prompt?.title || p.pack?.title || `${p.kind} #${p._id.toString().slice(-6)}`,
    kind: p.kind,
    creatorPayout: p.creatorPayout,
  }));

  const creator = await User.findById(payout.creator).select('name email').lean();
  const pdf = await invoicePdf.payoutStatement({ payout, creator, purchases: lineItems });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${payout.invoiceNumber}.pdf"`);
  res.send(pdf);
});
