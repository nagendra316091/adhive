const ai = require('../services/ai');
const { incrementUsage, getUserQuota } = require('../middleware/aiQuota');
const Generation = require('../models/Generation');
const AIPrompt = require('../models/AIPrompt');
const Purchase = require('../models/Purchase');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const SYSTEM_PROMPTS = {
  copy: 'You are a senior direct-response copywriter. Write conversion-focused ad copy that is specific, scannable, and on-brand. Format with markdown headings and bold for hooks.',
  caption: 'You are an Instagram growth strategist. Produce caption + hashtag variants tuned to the 2026 algorithm. Mix broad and niche hashtags.',
  script: 'You are a short-form video scriptwriter for Reels and TikTok. Write 30-second scripts with timestamps, hooks, and clear CTAs.',
  enhance: 'You are a prompt-engineering specialist. Take the user\'s raw prompt and rewrite it with explicit aspect ratio, lighting, camera/lens, style anchor, and negative prompts. Explain each improvement briefly.',
};

// Helper to log a generation row + bump usage. Pulled out so all 5 endpoints
// share the exact same logging shape.
async function logAndCount({ user, type, input, result, promptUsed, status = 'success', errorMessage }) {
  await Generation.create({
    user: user._id,
    type,
    provider: result?.provider || 'mock',
    model: result?.model || 'mock-text-v1',
    input,
    output: result?.output,
    costCents: result?.costCents || 0,
    tokensUsed: result?.tokensUsed || 0,
    latencyMs: result?.latencyMs || 0,
    promptUsed: promptUsed || undefined,
    status,
    errorMessage,
  });
  if (status === 'success') {
    await incrementUsage(user._id, type);
  }
}

// If the user is invoking a prompt they bought, verify ownership so creators
// can't be tricked into running each other's gated content.
async function resolvePromptIfReferenced(user, promptId) {
  if (!promptId) return null;
  const prompt = await AIPrompt.findById(promptId).lean();
  if (!prompt) throw new ApiError(404, 'Referenced prompt not found');
  const isCreator = String(prompt.creator) === String(user._id);
  if (isCreator || user.role === 'admin') return prompt;
  const purchase = await Purchase.findOne({
    buyer: user._id, prompt: prompt._id, status: 'paid',
  }).lean();
  if (!purchase) throw new ApiError(402, 'You must purchase this prompt before running it');
  return prompt;
}

// ── Endpoints ────────────────────────────────────────────────────────────

exports.generateCopy = asyncHandler(async (req, res) => {
  const { brand, product, tone, length, prompt, promptId } = req.body;
  const userPrompt = prompt || `Brand: ${brand || '[unspecified]'}\nProduct: ${product || '[unspecified]'}\nTone: ${tone || 'bold'}\nLength: ${length || 'short'}\n\nGenerate 3 ad copy variants with hooks, body, and CTAs.`;
  const promptDoc = await resolvePromptIfReferenced(req.user, promptId);
  const system = promptDoc?.promptText || SYSTEM_PROMPTS.copy;

  try {
    const result = await ai.generateText({ system, user: userPrompt, type: 'copy' });
    await logAndCount({ user: req.user, type: 'copy', input: req.body, result, promptUsed: promptDoc?._id });
    res.json(result);
  } catch (e) {
    await logAndCount({ user: req.user, type: 'copy', input: req.body, result: null, status: 'failed', errorMessage: e.message });
    throw new ApiError(502, `Generation failed: ${e.message}`);
  }
});

exports.generateCaption = asyncHandler(async (req, res) => {
  const { brand, product, niche, location, tone, prompt, promptId } = req.body;
  const userPrompt = prompt || `Brand: ${brand || '[unspecified]'}\nProduct/topic: ${product || niche || '[unspecified]'}\nLocation: ${location || '[any]'}\nTone: ${tone || 'professional'}\n\nGenerate 5 caption variants under 120 chars + 20 hashtags.`;
  const promptDoc = await resolvePromptIfReferenced(req.user, promptId);
  const system = promptDoc?.promptText || SYSTEM_PROMPTS.caption;

  try {
    const result = await ai.generateText({ system, user: userPrompt, type: 'caption' });
    await logAndCount({ user: req.user, type: 'caption', input: req.body, result, promptUsed: promptDoc?._id });
    res.json(result);
  } catch (e) {
    await logAndCount({ user: req.user, type: 'caption', input: req.body, result: null, status: 'failed', errorMessage: e.message });
    throw new ApiError(502, `Generation failed: ${e.message}`);
  }
});

exports.generateScript = asyncHandler(async (req, res) => {
  const { topic, audience, duration, prompt, promptId } = req.body;
  const userPrompt = prompt || `Topic: ${topic || '[unspecified]'}\nAudience: ${audience || 'general'}\nDuration: ${duration || '30'} seconds\n\nWrite a Reel script with hook, body, evidence, CTA, and per-beat timestamps.`;
  const promptDoc = await resolvePromptIfReferenced(req.user, promptId);
  const system = promptDoc?.promptText || SYSTEM_PROMPTS.script;

  try {
    const result = await ai.generateText({ system, user: userPrompt, type: 'script' });
    await logAndCount({ user: req.user, type: 'script', input: req.body, result, promptUsed: promptDoc?._id });
    res.json(result);
  } catch (e) {
    await logAndCount({ user: req.user, type: 'script', input: req.body, result: null, status: 'failed', errorMessage: e.message });
    throw new ApiError(502, `Generation failed: ${e.message}`);
  }
});

exports.enhancePrompt = asyncHandler(async (req, res) => {
  const { prompt, targetTool } = req.body;
  if (!prompt) throw new ApiError(400, 'prompt is required');
  const userPrompt = `Target tool: ${targetTool || 'Midjourney'}\n\nRaw prompt:\n${prompt}`;
  const system = SYSTEM_PROMPTS.enhance;

  try {
    const result = await ai.generateText({ system, user: userPrompt, type: 'enhance' });
    await logAndCount({ user: req.user, type: 'enhance', input: req.body, result });
    res.json(result);
  } catch (e) {
    await logAndCount({ user: req.user, type: 'enhance', input: req.body, result: null, status: 'failed', errorMessage: e.message });
    throw new ApiError(502, `Generation failed: ${e.message}`);
  }
});

exports.generateImage = asyncHandler(async (req, res) => {
  const { prompt, style, aspectRatio, count, promptId } = req.body;
  const promptDoc = await resolvePromptIfReferenced(req.user, promptId);
  const finalPrompt = prompt || promptDoc?.promptText;
  if (!finalPrompt) throw new ApiError(400, 'prompt is required');

  // Image gen takes longer — set a Cloudflare-friendly long header
  res.setTimeout(60000);

  try {
    const result = await ai.generateImage({ prompt: finalPrompt, style, aspectRatio, count: count || 1 });
    await logAndCount({ user: req.user, type: 'image', input: { prompt: finalPrompt, style, aspectRatio, count }, result, promptUsed: promptDoc?._id });
    res.json(result);
  } catch (e) {
    await logAndCount({ user: req.user, type: 'image', input: req.body, result: null, status: 'failed', errorMessage: e.message });
    throw new ApiError(502, `Image generation failed: ${e.message}`);
  }
});

// ── Streaming variant (SSE) — used by the studio for text endpoints ─────
// POSTs return a text/event-stream with `data: {chunk}` lines and a final
// `event: done\ndata: {metadata json}` event.
exports.streamText = asyncHandler(async (req, res) => {
  const { type, prompt, system: customSystem, promptId, ...rest } = req.body;
  if (!type || !['copy', 'caption', 'script', 'enhance'].includes(type)) {
    throw new ApiError(400, 'type must be one of copy|caption|script|enhance');
  }
  const promptDoc = await resolvePromptIfReferenced(req.user, promptId);
  const system = customSystem || promptDoc?.promptText || SYSTEM_PROMPTS[type];
  const userPrompt = prompt || JSON.stringify(rest);

  // SSE setup
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no'); // disable nginx buffering
  res.flushHeaders?.();

  const t0 = Date.now();
  let collected = '';
  let providerUsed = 'mock';
  let modelUsed = 'mock-text-v1';
  try {
    for await (const chunk of ai.generateTextStream({ system, user: userPrompt, type })) {
      collected += chunk;
      res.write(`data: ${JSON.stringify({ chunk })}\n\n`);
    }
    // Estimate metadata for log (real provider would expose exact tokens)
    providerUsed = process.env.OPENAI_API_KEY ? 'openai' : 'mock';
    modelUsed = providerUsed === 'openai' ? (process.env.OPENAI_MODEL || 'gpt-4o-mini') : 'mock-text-v1';
    const result = {
      provider: providerUsed,
      model: modelUsed,
      costCents: providerUsed === 'openai' ? Math.ceil(collected.length / 4 * 0.00006 / 100) : 0,
      tokensUsed: Math.ceil(collected.length / 4),
      latencyMs: Date.now() - t0,
      output: { text: collected },
    };
    await logAndCount({ user: req.user, type, input: req.body, result, promptUsed: promptDoc?._id });
    res.write(`event: done\ndata: ${JSON.stringify(result)}\n\n`);
    res.end();
  } catch (e) {
    await logAndCount({
      user: req.user, type, input: req.body, result: null,
      status: 'failed', errorMessage: e.message,
    });
    res.write(`event: error\ndata: ${JSON.stringify({ message: e.message })}\n\n`);
    res.end();
  }
});

// ── Usage + history ─────────────────────────────────────────────────────

exports.myUsage = asyncHandler(async (req, res) => {
  const quota = await getUserQuota(req.user);
  res.json({
    ...quota,
    providers: ai.providerStatus(),
  });
});

exports.myHistory = asyncHandler(async (req, res) => {
  const items = await Generation.find({ user: req.user._id })
    .sort({ createdAt: -1 })
    .limit(50)
    .populate('promptUsed', 'title slug tool')
    .lean();
  res.json({ items });
});

// ── Legacy stubs (kept for backwards compat with the old aiRoutes shape) ─
exports.generateAdCopy = exports.generateCopy;
exports.generateAdImage = exports.generateImage;
