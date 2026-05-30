// Email templates. Each export takes a `vars` object → { subject, html, text }.
// Keep these simple HTML — no templating engine. Subject lines stay punchy.
//
// Adding a new template: define it here, then reference by key in emailService.send.

const wrapper = (title, bodyHtml) => `<!DOCTYPE html><html><body style="font-family:-apple-system,Segoe UI,Inter,sans-serif;background:#faf8f3;margin:0;padding:24px;color:#181c1c">
  <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:16px;padding:32px;border:1px solid #e8e2d8">
    <div style="font-weight:700;font-size:18px;margin-bottom:24px"><span style="background:linear-gradient(135deg,#10b981,#f59e0b);-webkit-background-clip:text;color:transparent">AdHive AI</span></div>
    <h1 style="font-size:24px;margin:0 0 16px">${title}</h1>
    ${bodyHtml}
    <hr style="border:none;border-top:1px solid #e8e2d8;margin:32px 0 16px">
    <div style="font-size:12px;color:#6e6c64">Sent by AdHive AI · ${process.env.CLIENT_URL || 'https://adhive.ai'}</div>
  </div>
</body></html>`;

const button = (href, label) =>
  `<a href="${href}" style="display:inline-block;background:linear-gradient(135deg,#10b981,#059669);color:#fff;font-weight:600;padding:12px 24px;border-radius:12px;text-decoration:none;margin-top:8px">${label}</a>`;

exports.verify = ({ name, url }) => ({
  subject: 'Verify your AdHive AI email',
  html: wrapper(
    `Welcome to AdHive AI, ${name || 'creator'} 👋`,
    `<p>Tap the button below to verify your email so we can keep your account secure.</p>
     ${button(url, 'Verify email')}
     <p style="font-size:13px;color:#6e6c64;margin-top:24px">Or paste this link into your browser:<br><a href="${url}" style="color:#10b981">${url}</a></p>`
  ),
  text: `Welcome to AdHive AI!\n\nVerify your email: ${url}`,
});

exports.reset = ({ url }) => ({
  subject: 'Reset your AdHive AI password',
  html: wrapper(
    'Reset your password',
    `<p>Tap below to choose a new password. This link expires in 1 hour.</p>
     ${button(url, 'Reset password')}
     <p style="font-size:13px;color:#6e6c64;margin-top:24px">If you didn't request this, you can safely ignore it.</p>`
  ),
  text: `Reset your AdHive AI password (1 hour link):\n${url}`,
});

exports.sale = ({ creatorName, itemTitle, amount, link }) => ({
  subject: `New sale: ${itemTitle}`,
  html: wrapper(
    `Cha-ching, ${creatorName || 'creator'} 💰`,
    `<p>Your asset <strong>${itemTitle}</strong> just sold for <strong>$${(amount / 100).toFixed(2)}</strong>.</p>
     ${button(link, 'View on dashboard')}`
  ),
  text: `You sold ${itemTitle} for $${(amount / 100).toFixed(2)}.\n${link}`,
});

exports['milestone-funded'] = ({ milestoneTitle, amount, link }) => ({
  subject: `Milestone funded: ${milestoneTitle}`,
  html: wrapper(
    'Escrow funded — you can start work',
    `<p>The buyer funded <strong>$${(amount / 100).toFixed(0)}</strong> into escrow for <strong>${milestoneTitle}</strong>.</p>
     ${button(link, 'Open milestone')}`
  ),
  text: `Milestone funded: ${milestoneTitle} ($${(amount / 100).toFixed(0)} in escrow).\n${link}`,
});

exports['milestone-submitted'] = ({ milestoneTitle, link }) => ({
  subject: `Work submitted: ${milestoneTitle}`,
  html: wrapper(
    'Work is ready for your review',
    `<p>The creator submitted deliverables for <strong>${milestoneTitle}</strong>. Approve to release the payout, or request a revision.</p>
     ${button(link, 'Review work')}`
  ),
  text: `Work submitted for "${milestoneTitle}". Review at ${link}`,
});

exports['milestone-released'] = ({ milestoneTitle, amount, link }) => ({
  subject: `Payout released: ${milestoneTitle}`,
  html: wrapper(
    'Payout released',
    `<p>You earned <strong>$${(amount / 100).toFixed(2)}</strong> from <strong>${milestoneTitle}</strong>, net of platform fee.</p>
     ${button(link, 'See earnings')}`
  ),
  text: `Payout released: $${(amount / 100).toFixed(2)} for ${milestoneTitle}.\n${link}`,
});

exports['proposal-received'] = ({ briefTitle, creatorName, totalPrice, link }) => ({
  subject: `New proposal on "${briefTitle}"`,
  html: wrapper(
    'A creator proposed on your brief',
    `<p><strong>${creatorName}</strong> submitted a proposal for <strong>${briefTitle}</strong> at <strong>$${(totalPrice / 100).toFixed(0)}</strong>.</p>
     ${button(link, 'Review proposal')}`
  ),
  text: `${creatorName} proposed $${(totalPrice / 100).toFixed(0)} on "${briefTitle}".\n${link}`,
});

exports['proposal-accepted'] = ({ briefTitle, link }) => ({
  subject: `You won the project: ${briefTitle}`,
  html: wrapper(
    'Your proposal was accepted 🎉',
    `<p>The buyer chose your proposal for <strong>${briefTitle}</strong>. Open the project to see milestones and get started.</p>
     ${button(link, 'Open project')}`
  ),
  text: `Your proposal for "${briefTitle}" was accepted.\n${link}`,
});

// Generic — used by notificationService when title/body are already curated
// strings and we don't need a bespoke template per notification type.
exports.notification = ({ title, body, link, ctaLabel }) => ({
  subject: title,
  html: wrapper(
    title,
    `${body ? `<p>${body}</p>` : ''}
     ${link ? button(link, ctaLabel || 'Open AdHive AI') : ''}`
  ),
  text: `${title}\n\n${body || ''}\n\n${link || ''}`.trim(),
});

// Resolver — return null when type has no template (caller can decide to skip)
exports.resolve = (type, vars) => {
  const fn = exports[type];
  return fn ? fn(vars || {}) : null;
};
