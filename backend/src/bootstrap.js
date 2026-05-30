const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Ad = require('./models/Ad');
const AIPrompt = require('./models/AIPrompt');
const CampaignPack = require('./models/CampaignPack');
const Brief = require('./models/Brief');
const Proposal = require('./models/Proposal');
const Milestone = require('./models/Milestone');
const Purchase = require('./models/Purchase');
const Payout = require('./models/Payout');
const Transaction = require('./models/Transaction');

// Runs once after DB connection. Responsibilities:
//   1) Collapse legacy roles (buyer/creator/agency/recruiter/anything else)
//      down to the new 'user' role. Admins are left alone.
//   2) Migrate any legacy `currency: 'USD'` records to 'INR' — the platform
//      is INR-only now.
//   3) Ensure exactly one bootstrap admin exists from ADMIN_EMAIL +
//      ADMIN_PASSWORD in .env.
async function bootstrap() {
  // 1) Role migration
  const res = await User.updateMany(
    { role: { $nin: ['user', 'admin'] } },
    { $set: { role: 'user' } }
  );
  if (res.modifiedCount > 0) {
    console.log(`[bootstrap] migrated ${res.modifiedCount} legacy role(s) → 'user'`);
  }

  // 2) Currency migration — flip any USD record to INR. Numeric prices are
  //    left as-is (interpret existing values as INR paise going forward).
  const collections = [
    ['Ad', Ad], ['AIPrompt', AIPrompt], ['CampaignPack', CampaignPack],
    ['Brief', Brief], ['Proposal', Proposal], ['Milestone', Milestone],
    ['Purchase', Purchase], ['Payout', Payout], ['Transaction', Transaction],
  ];
  let totalCurrencyMigrated = 0;
  for (const [name, Model] of collections) {
    try {
      // Top-level currency field
      const r1 = await Model.updateMany({ currency: 'USD' }, { $set: { currency: 'INR' } });
      // Nested budget.currency on Brief
      const r2 = name === 'Brief'
        ? await Model.updateMany({ 'budget.currency': 'USD' }, { $set: { 'budget.currency': 'INR' } })
        : { modifiedCount: 0 };
      totalCurrencyMigrated += (r1.modifiedCount || 0) + (r2.modifiedCount || 0);
    } catch (e) {
      console.warn(`[bootstrap] currency migrate ${name} failed:`, e.message);
    }
  }
  // Also flip user.payoutsCurrency
  try {
    const r = await User.updateMany({ payoutsCurrency: 'USD' }, { $set: { payoutsCurrency: 'INR' } });
    totalCurrencyMigrated += r.modifiedCount || 0;
  } catch (e) { /* ignore */ }
  if (totalCurrencyMigrated > 0) {
    console.log(`[bootstrap] migrated ${totalCurrencyMigrated} document(s) USD → INR`);
  }

  // 2) Admin bootstrap from env
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    console.warn('[bootstrap] ADMIN_EMAIL / ADMIN_PASSWORD not set — skipping admin bootstrap');
    return;
  }

  const existing = await User.findOne({ email }).select('+password');
  if (existing) {
    if (existing.role !== 'admin') {
      existing.role = 'admin';
      await existing.save();
      console.log(`[bootstrap] promoted ${email} → admin`);
    }
  } else {
    await User.create({
      name: process.env.ADMIN_NAME || 'Admin',
      email,
      password,
      role: 'admin',
      emailVerified: true,
      isVerified: true,
    });
    console.log(`[bootstrap] created admin account: ${email}`);
  }
}

module.exports = bootstrap;
