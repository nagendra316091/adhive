// Real OpenAI provider. Loaded only when OPENAI_API_KEY is set.
// Requires the `openai` npm package (install with: npm i openai).
//
// Cost model (Jan 2026 GPT-4o-mini, $/1M tokens):
//   input  $0.15  →  0.000015 cents/token
//   output $0.60  →  0.00006 cents/token
// Numbers in costCents below are stored ×100 of those (so 1 = $0.01).

const OpenAI = require('openai');

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  organization: process.env.OPENAI_ORG_ID || undefined,
});

const MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';
const COST_IN_PER_TOK = 0.000015 / 100;  // → cents
const COST_OUT_PER_TOK = 0.00006 / 100;

function buildMessages({ system, user }) {
  const messages = [];
  if (system) messages.push({ role: 'system', content: system });
  messages.push({ role: 'user', content: user });
  return messages;
}

exports.generateText = async ({ system, user, maxTokens = 600, temperature = 0.7 }) => {
  const t0 = Date.now();
  const res = await client.chat.completions.create({
    model: MODEL,
    messages: buildMessages({ system, user }),
    max_tokens: maxTokens,
    temperature,
  });
  const text = res.choices[0]?.message?.content || '';
  const inT = res.usage?.prompt_tokens || 0;
  const outT = res.usage?.completion_tokens || 0;
  const costCents = Math.ceil(inT * COST_IN_PER_TOK + outT * COST_OUT_PER_TOK);
  return {
    output: { text },
    model: MODEL,
    provider: 'openai',
    costCents,
    tokensUsed: inT + outT,
    latencyMs: Date.now() - t0,
  };
};

// Stream OpenAI's chunked completion. Yields plain text pieces — the
// controller wraps them in SSE `data:` lines for the client.
exports.generateTextStream = async function* ({ system, user, maxTokens = 600, temperature = 0.7 }) {
  const stream = await client.chat.completions.create({
    model: MODEL,
    messages: buildMessages({ system, user }),
    max_tokens: maxTokens,
    temperature,
    stream: true,
  });
  for await (const part of stream) {
    const piece = part.choices?.[0]?.delta?.content;
    if (piece) yield piece;
  }
};
