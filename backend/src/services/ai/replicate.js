// Real Replicate image provider. Loaded only when REPLICATE_API_TOKEN is set.
// Requires the `replicate` npm package (install with: npm i replicate).
//
// Default model: FLUX 1.1 Pro — high quality, fast, $0.04/image (= 4 cents).
// Override with REPLICATE_IMAGE_MODEL env var if you want SDXL etc.

const Replicate = require('replicate');

const client = new Replicate({ auth: process.env.REPLICATE_API_TOKEN });

const MODEL = process.env.REPLICATE_IMAGE_MODEL || 'black-forest-labs/flux-1.1-pro';
const COST_PER_IMAGE_CENTS = Number(process.env.REPLICATE_COST_PER_IMAGE_CENTS) || 4;

const ASPECT_TO_MEGAPIXEL_INPUT = {
  '1:1': { aspect_ratio: '1:1' },
  '4:5': { aspect_ratio: '4:5' },
  '9:16': { aspect_ratio: '9:16' },
  '16:9': { aspect_ratio: '16:9' },
};

exports.generateImage = async ({ prompt, style, aspectRatio = '1:1', count = 1 }) => {
  const t0 = Date.now();
  const input = {
    prompt: style ? `${prompt}, ${style} style` : prompt,
    ...(ASPECT_TO_MEGAPIXEL_INPUT[aspectRatio] || {}),
    output_format: 'webp',
    safety_tolerance: 2,
  };
  // Replicate returns an array of URLs (or a single URL — normalize)
  const images = [];
  for (let i = 0; i < count; i++) {
    const out = await client.run(MODEL, { input });
    const urls = Array.isArray(out) ? out : [out];
    for (const url of urls) {
      images.push({ url: typeof url === 'string' ? url : url.url(), width: null, height: null });
    }
  }
  return {
    output: { images, prompt, style, aspectRatio },
    model: MODEL,
    provider: 'replicate',
    costCents: COST_PER_IMAGE_CENTS * count,
    tokensUsed: 0,
    latencyMs: Date.now() - t0,
  };
};
