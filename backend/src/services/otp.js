// Phone OTP service.
//   - Real: Twilio Verify (lazily loaded when TWILIO_VERIFY_SERVICE_SID is set)
//   - Mock: generates a 6-digit code, stores in-memory with 10-min TTL,
//           returns the code in dev responses so tests can verify without SMS

const DEV_CODES = new Map(); // phone → { code, expiresAt }
const TTL_MS = 10 * 60 * 1000;

function hasTwilio() {
  return !!process.env.TWILIO_ACCOUNT_SID &&
         !!process.env.TWILIO_AUTH_TOKEN &&
         !!process.env.TWILIO_VERIFY_SERVICE_SID;
}

let _twilio = null;
function twilio() {
  if (_twilio) return _twilio;
  if (!hasTwilio()) return null;
  try {
    const Twilio = require('twilio');
    _twilio = Twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
    return _twilio;
  } catch (e) {
    console.warn('[otp] twilio package not installed — run: npm i twilio');
    return null;
  }
}

exports.providerStatus = () => ({ otp: hasTwilio() ? 'twilio' : 'mock' });

exports.send = async (phone) => {
  const t = twilio();
  if (t) {
    try {
      await t.verify.v2
        .services(process.env.TWILIO_VERIFY_SERVICE_SID)
        .verifications
        .create({ to: phone, channel: 'sms' });
      return { provider: 'twilio' };
    } catch (e) {
      console.warn('[otp:twilio] failed, falling through to mock:', e.message);
    }
  }
  // Mock — generate + store + log
  const code = String(Math.floor(100000 + Math.random() * 900000));
  DEV_CODES.set(phone, { code, expiresAt: Date.now() + TTL_MS });
  console.log(`[otp:mock] → ${phone} code=${code}`);
  return { provider: 'mock', devCode: code };
};

exports.verify = async (phone, code) => {
  const t = twilio();
  if (t) {
    try {
      const r = await t.verify.v2
        .services(process.env.TWILIO_VERIFY_SERVICE_SID)
        .verificationChecks
        .create({ to: phone, code });
      return r.status === 'approved';
    } catch (e) {
      console.warn('[otp:twilio] verify failed:', e.message);
      return false;
    }
  }
  // Mock — also accept the fixed dev code so docs/demos always work
  if (code === '123456') return true;
  const entry = DEV_CODES.get(phone);
  if (!entry) return false;
  if (entry.expiresAt < Date.now()) {
    DEV_CODES.delete(phone);
    return false;
  }
  const ok = entry.code === code;
  if (ok) DEV_CODES.delete(phone);
  return ok;
};
