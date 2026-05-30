// Mock AI provider — used in dev when no real API keys are set.
// Output is canned per type but feels real: realistic structure, streaming
// token-by-token with a small delay so the UI exercises its progressive
// rendering. Cost is set to 0 (no real spend).

const CANNED = {
  copy: ({ user }) => {
    const brand = matchVar(user, 'BRAND') || 'Your brand';
    const product = matchVar(user, 'PRODUCT') || 'your product';
    return [
      `# Ad copy variants for ${brand}\n\n`,
      `## Variant 1 — Curiosity hook\n`,
      `**Hook:** What if ${product} could do more in 7 days than your old setup did all year?\n`,
      `**Body:** Built for teams that ship fast. ${brand} cuts the busywork so you can focus on the creative.\n`,
      `**CTA:** Try free for 14 days\n\n`,
      `## Variant 2 — Pain hook\n`,
      `**Hook:** Tired of duct-taping 5 tools together? ${product} replaces all of them.\n`,
      `**Body:** One subscription. Zero integrations. Goodbye to spreadsheet hell.\n`,
      `**CTA:** See the demo\n\n`,
      `## Variant 3 — Social proof hook\n`,
      `**Hook:** 12,000 teams already moved to ${brand}. Here's why.\n`,
      `**Body:** Real results, real ROI. The brands you love already trust ${product}.\n`,
      `**CTA:** Join them\n`,
    ];
  },
  caption: ({ user }) => {
    const niche = matchVar(user, 'NICHE') || matchVar(user, 'INDUSTRY') || 'your niche';
    return [
      `**Caption variants**\n\n`,
      `1. The secret to ${niche} that nobody's talking about ↓\n`,
      `2. POV: you finally found the ${niche} hack that actually works\n`,
      `3. 3 mistakes I made in ${niche} so you don't have to\n`,
      `4. This changed how I think about ${niche} forever 🤯\n`,
      `5. If you do ${niche}, save this for later 👇\n\n`,
      `**Hashtag pack (mix of broad + niche)**\n\n`,
      `#${niche.replace(/\\s+/g, '')} #${niche.replace(/\\s+/g, '')}tips #${niche.replace(/\\s+/g, '')}community `,
      `#smallbusiness #marketing #contentcreator #reels2026 `,
      `#viralcontent #behindthescenes #foryoupage #explore `,
      `#instagramreels #trending #digitalmarketing #brandbuilding\n`,
    ];
  },
  script: ({ user }) => {
    const topic = (user || '').slice(0, 60) || 'your topic';
    return [
      `# 30s Reel Script — "${topic}"\n\n`,
      `**[0-3s] HOOK** *(close-up, fast cut)*\n`,
      `"Stop scrolling — this is the ${topic} take you needed."\n\n`,
      `**[3-8s] PROBLEM** *(wide shot, talk-to-camera)*\n`,
      `"Most people get ${topic} wrong because they skip the basics."\n\n`,
      `**[8-18s] PAYOFF** *(b-roll over voiceover)*\n`,
      `"Here's the 3-step framework I use every time:\n`,
      `1. Define the outcome.\n`,
      `2. Pick the one variable that matters.\n`,
      `3. Test it for 7 days."\n\n`,
      `**[18-25s] EVIDENCE** *(text overlay + screen-grab)*\n`,
      `"Did this once — got my best result in months."\n\n`,
      `**[25-30s] CTA** *(direct-to-camera)*\n`,
      `"Save this for your next ${topic} project. Follow for more."\n`,
    ];
  },
  enhance: ({ user }) => {
    const original = user || '(empty prompt)';
    return [
      `**Enhanced prompt:**\n\n`,
      `\`\`\`\n`,
      original,
      `\n\n`,
      `// improvements added:\n`,
      `- explicit aspect ratio (--ar 9:16 for IG / Reels)\n`,
      `- lighting direction (soft key from camera-left)\n`,
      `- color palette (warm neutral + single accent)\n`,
      `- camera/lens (85mm f/1.4 portrait)\n`,
      `- style anchor (editorial, 2026 trend)\n`,
      `- negative prompts (no text, no watermark, no logo)\n`,
      `\`\`\`\n`,
      `\n*Tip: For Midjourney v7+, add \`--style raw\` to bypass aesthetic bias.*`,
    ];
  },
};

// Find a [VAR] placeholder value from the user prompt — very simple heuristic
function matchVar(text, name) {
  if (!text) return null;
  const m = text.match(new RegExp(`\\[${name}\\][:\\s]*([^\\n\\[]*)`, 'i'));
  return m && m[1] ? m[1].trim().slice(0, 40) : null;
}

function chunks(type, opts) {
  const fn = CANNED[type] || CANNED.copy;
  return fn(opts);
}

exports.generateText = async ({ system, user, type = 'copy' }) => {
  const t0 = Date.now();
  await new Promise((r) => setTimeout(r, 200 + Math.random() * 400));
  const text = chunks(type, { system, user }).join('');
  return {
    output: { text },
    model: 'mock-text-v1',
    provider: 'mock',
    costCents: 0,
    tokensUsed: Math.ceil(text.length / 4),
    latencyMs: Date.now() - t0,
  };
};

// Async generator that yields ~20-char chunks with small delays so the UI
// exercises its streaming render. Final value (via .return()-style isn't used —
// the controller computes metadata after collection).
exports.generateTextStream = async function* ({ system, user, type = 'copy' }) {
  const parts = chunks(type, { system, user });
  for (const part of parts) {
    // Stream each part in ~10-char pieces with short delays
    let i = 0;
    while (i < part.length) {
      const piece = part.slice(i, i + 10);
      await new Promise((r) => setTimeout(r, 12 + Math.random() * 30));
      yield piece;
      i += 10;
    }
  }
};

exports.generateImage = async ({ prompt, style, aspectRatio = '1:1', count = 1 }) => {
  const t0 = Date.now();
  // Simulate gen latency
  await new Promise((r) => setTimeout(r, 600 + Math.random() * 800));
  // Picsum sized by aspect ratio
  const sizes = {
    '1:1': [800, 800],
    '4:5': [800, 1000],
    '9:16': [675, 1200],
    '16:9': [1200, 675],
  };
  const [w, h] = sizes[aspectRatio] || sizes['1:1'];
  const seedBase = encodeURIComponent((prompt || 'mock').slice(0, 40)) + '-' + (style || 'default') + '-';
  const images = Array.from({ length: count }).map((_, i) => ({
    url: `https://picsum.photos/seed/${seedBase}${i}-${Math.floor(Math.random() * 9999)}/${w}/${h}`,
    width: w,
    height: h,
  }));
  return {
    output: { images, prompt, style, aspectRatio },
    model: 'mock-image-v1',
    provider: 'mock',
    costCents: 0,
    tokensUsed: 0,
    latencyMs: Date.now() - t0,
  };
};
