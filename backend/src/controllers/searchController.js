// Global typeahead search — partial-match (regex) across prompts, packs, ads,
// and creators. Returns a small bucketed payload designed for an autocomplete
// dropdown in the Navbar. Public (anonymous browsing allowed).

const AIPrompt = require('../models/AIPrompt');
const CampaignPack = require('../models/CampaignPack');
const Ad = require('../models/Ad');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');

function escapeRegex(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

exports.globalSearch = asyncHandler(async (req, res) => {
  const q = (req.query.q || '').trim();
  // Less than 2 chars → empty result (lets the client skip the dropdown).
  if (q.length < 2) {
    return res.json({ q, prompts: [], packs: [], ads: [], creators: [], total: 0 });
  }
  const limit = Math.min(Number(req.query.limit) || 5, 10);
  const re = new RegExp(escapeRegex(q), 'i');

  const promptF  = { status: 'approved', $or: [{ title: re }, { tool: re }, { industry: re }, { tags: re }] };
  const packF    = { status: 'approved', $or: [{ title: re }, { industry: re }] };
  const adF      = { status: 'approved', $or: [{ title: re }, { industry: re }, { type: re }, { tags: re }] };
  const creatorF = { role: 'user', isBanned: { $ne: true }, $or: [{ name: re }, { headline: re }] };

  const [prompts, packs, ads, creators] = await Promise.all([
    AIPrompt.find(promptF)
      .select('title slug tool industry price currency exampleOutputs creator')
      .populate('creator', 'name avatar')
      .limit(limit).lean(),
    CampaignPack.find(packF)
      .select('title slug industry price currency coverImage creator')
      .populate('creator', 'name avatar')
      .limit(limit).lean(),
    Ad.find(adF)
      .select('title slug type industry price currency previews creator')
      .populate('creator', 'name avatar')
      .limit(limit).lean(),
    User.find(creatorF)
      .select('name avatar headline isVerified')
      .limit(limit).lean(),
  ]);

  res.json({
    q,
    prompts,
    packs,
    ads,
    creators,
    total: prompts.length + packs.length + ads.length + creators.length,
  });
});
