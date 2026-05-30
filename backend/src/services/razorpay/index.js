// Razorpay provider — real client when RAZORPAY_KEY_ID/SECRET set, mock otherwise.
//
// Public API:
//   createOrder({ amount, currency, receipt, notes })  → { orderId, key }
//   verifySignature({ orderId, paymentId, signature }) → boolean
//   getPaymentInfo(paymentId)                          → raw provider response
//
// Mock provider: orderId is `rzp_mock_<nanoid>`, signature is HMAC-SHA256 of
// `orderId|paymentId` keyed by RAZORPAY_KEY_SECRET || 'mock_secret'. The dev
// front-end can sign + verify deterministically so we can exercise the full
// round-trip in tests without real credentials.

const crypto = require('crypto');

function hasReal() {
  return !!process.env.RAZORPAY_KEY_ID && !!process.env.RAZORPAY_KEY_SECRET;
}

let _client = null;
function client() {
  if (_client) return _client;
  if (!hasReal()) return null;
  try {
    const Razorpay = require('razorpay');
    _client = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    });
    return _client;
  } catch (e) {
    console.warn('[razorpay] package not installed — run: npm i razorpay');
    return null;
  }
}

function devSecret() {
  return process.env.RAZORPAY_KEY_SECRET || 'mock_secret';
}

exports.providerStatus = () => ({ razorpay: hasReal() ? 'live' : 'mock' });

exports.publicKey = () =>
  process.env.RAZORPAY_KEY_ID || 'rzp_mock_publishable';

// Server-side: create an order the client can pay against.
// Amount is in PAISE for INR (Razorpay convention) — caller passes cents
// already and we convert if the currency is INR.
exports.createOrder = async ({ amount, currency = 'INR', receipt, notes }) => {
  const r = client();
  if (r) {
    const order = await r.orders.create({
      amount, // already in smallest unit (paise for INR)
      currency,
      receipt,
      notes,
    });
    return { orderId: order.id, key: process.env.RAZORPAY_KEY_ID, provider: 'razorpay', amount, currency };
  }
  // Mock — generate a deterministic-shaped id
  const orderId = `order_mock_${crypto.randomBytes(8).toString('hex')}`;
  return { orderId, key: 'rzp_mock_publishable', provider: 'mock', amount, currency };
};

// Razorpay sends back razorpay_payment_id + razorpay_signature (HMAC of
// `orderId|paymentId` using the key secret). We verify here.
exports.verifySignature = ({ orderId, paymentId, signature }) => {
  const expected = crypto
    .createHmac('sha256', devSecret())
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  // Constant-time compare to avoid timing attacks
  if (expected.length !== signature.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
};

// Dev helper — sign a mock payment as if it came from Razorpay client-side.
// Lets the E2E test verify the whole round-trip without a browser.
exports.devSign = ({ orderId, paymentId }) =>
  crypto.createHmac('sha256', devSecret()).update(`${orderId}|${paymentId}`).digest('hex');

// Webhook signature verification — separate secret in real Razorpay
exports.verifyWebhook = (rawBody, signature) => {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET || devSecret();
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  if (expected.length !== signature.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
};
