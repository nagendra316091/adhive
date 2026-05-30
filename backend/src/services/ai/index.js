// AI provider router: a single `generate*` interface for the controller.
//
// - When OPENAI_API_KEY / REPLICATE_API_TOKEN env vars are present, calls
//   the real provider (lazily required so missing SDKs don't break boot).
// - Otherwise falls back to the mock provider so the studio always works
//   in dev without keys.
//
// Every provider returns the SAME shape so the controller stays clean:
//   { output, model, costCents, tokensUsed, latencyMs, provider }
// For streaming text endpoints, providers also expose `*Stream(...)` which
// returns an async iterator of string chunks.

const mock = require('./mock');

function hasOpenAI() {
  return !!process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY !== '';
}
function hasReplicate() {
  return !!process.env.REPLICATE_API_TOKEN && process.env.REPLICATE_API_TOKEN !== '';
}

// Lazy require so missing optional packages don't break boot
let _openai = null;
function openai() {
  if (_openai) return _openai;
  if (!hasOpenAI()) return null;
  try {
    _openai = require('./openai');
    return _openai;
  } catch (e) {
    console.warn('OpenAI provider failed to load — falling back to mock:', e.message);
    return null;
  }
}
let _replicate = null;
function replicate() {
  if (_replicate) return _replicate;
  if (!hasReplicate()) return null;
  try {
    _replicate = require('./replicate');
    return _replicate;
  } catch (e) {
    console.warn('Replicate provider failed to load — falling back to mock:', e.message);
    return null;
  }
}

exports.providerStatus = () => ({
  text: hasOpenAI() ? 'openai' : 'mock',
  image: hasReplicate() ? 'replicate' : 'mock',
});

// ── Text generation (one-shot) ──────────────────────────────────────────
exports.generateText = async ({ system, user, maxTokens, temperature, type }) => {
  const o = openai();
  if (o) return o.generateText({ system, user, maxTokens, temperature, type });
  return mock.generateText({ system, user, maxTokens, temperature, type });
};

// ── Text generation (streaming) ─────────────────────────────────────────
// Returns an async iterator yielding string chunks. Resolves to the same
// metadata shape as generateText when iteration completes (via .done()).
exports.generateTextStream = async function* ({ system, user, maxTokens, temperature, type }) {
  const o = openai();
  const provider = o ? o.generateTextStream : mock.generateTextStream;
  yield* provider({ system, user, maxTokens, temperature, type });
};

// ── Image generation ────────────────────────────────────────────────────
exports.generateImage = async ({ prompt, style, aspectRatio, count }) => {
  const r = replicate();
  if (r) return r.generateImage({ prompt, style, aspectRatio, count });
  return mock.generateImage({ prompt, style, aspectRatio, count });
};
