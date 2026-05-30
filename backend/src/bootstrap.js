const bcrypt = require('bcryptjs');
const User = require('./models/User');

// Runs once after DB connection. Two responsibilities:
//   1) Collapse legacy roles (buyer/creator/agency/recruiter/anything else)
//      down to the new 'user' role. Admins are left alone.
//   2) Ensure exactly one bootstrap admin exists, sourced from
//      ADMIN_EMAIL + ADMIN_PASSWORD in the .env. If a user with that email
//      already exists, promote them; otherwise create them.
async function bootstrap() {
  // 1) Role migration
  const res = await User.updateMany(
    { role: { $nin: ['user', 'admin'] } },
    { $set: { role: 'user' } }
  );
  if (res.modifiedCount > 0) {
    console.log(`[bootstrap] migrated ${res.modifiedCount} legacy role(s) → 'user'`);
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
