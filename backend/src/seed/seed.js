require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Category = require('../models/Category');
const Ad = require('../models/Ad');
const AIPrompt = require('../models/AIPrompt');
const CampaignPack = require('../models/CampaignPack');
const Brief = require('../models/Brief');
const Proposal = require('../models/Proposal');
const Milestone = require('../models/Milestone');
const Purchase = require('../models/Purchase');
const Transaction = require('../models/Transaction');

const CATEGORIES = [
  { name: 'Social Media', slug: 'social-media', icon: '📱' },
  { name: 'Video Ads', slug: 'video-ads', icon: '🎬' },
  { name: 'Posters', slug: 'posters', icon: '🖼️' },
  { name: 'Reels', slug: 'reels', icon: '📹' },
  { name: 'AI Generated', slug: 'ai-generated', icon: '🤖' },
  { name: 'Healthcare', slug: 'healthcare', icon: '🏥' },
  { name: 'Restaurant', slug: 'restaurant', icon: '🍔' },
  { name: 'Real Estate', slug: 'real-estate', icon: '🏘️' },
  { name: 'Fashion', slug: 'fashion', icon: '👗' },
];

const picsum = (seed, w = 1200, h = 800) => `https://picsum.photos/seed/${seed}/${w}/${h}`;

const AD_SEEDS = [
  { title: 'Bold Sneaker Drop — Instagram Reel', type: 'reel', industry: 'fashion', cat: 'reels', price: 157700, tags: ['fashion', 'sneakers', 'reel'] },
  { title: 'Cozy Burger Joint Poster Pack', type: 'poster', industry: 'restaurant', cat: 'posters', price: 124500, tags: ['food', 'poster', 'burger'] },
  { title: 'Luxury Condo Walkthrough Video', type: 'video', industry: 'real-estate', cat: 'video-ads', price: 406700, tags: ['real-estate', 'video', 'luxury'] },
  { title: 'AI Generated Skincare Campaign', type: 'campaign', industry: 'ai-generated', cat: 'ai-generated', price: 323700, ai: true, tags: ['ai', 'skincare'] },
  { title: 'Hospital Trust — Healthcare Banner Set', type: 'image', industry: 'healthcare', cat: 'healthcare', price: 240700, tags: ['healthcare', 'trust'] },
  { title: 'Dropshipping Hooks — 30 Reel Ideas', type: 'ai-prompt-pack', industry: 'social-media', cat: 'social-media', price: 82170, tags: ['hooks', 'reels', 'prompts'] },
  { title: 'Sustainable Fashion — Editorial Posters', type: 'poster', industry: 'fashion', cat: 'posters', price: 199200, tags: ['eco', 'editorial'] },
  { title: 'Pizza Tuesdays — Animated Story Ad', type: 'reel', industry: 'restaurant', cat: 'reels', price: 99600, tags: ['pizza', 'story'] },
  { title: 'Open House — Realtor Reel Template', type: 'reel', industry: 'real-estate', cat: 'reels', price: 141100, tags: ['realtor', 'open-house'] },
  { title: 'AI Coffee Brand Identity Pack', type: 'campaign', industry: 'ai-generated', cat: 'ai-generated', price: 489700, ai: true, tags: ['ai', 'branding'] },
  { title: 'Dental Clinic — Friendly Poster Set', type: 'poster', industry: 'healthcare', cat: 'healthcare', price: 157700, tags: ['dental', 'friendly'] },
  { title: 'Streetwear Drop — Hype Reel', type: 'reel', industry: 'fashion', cat: 'reels', price: 174300, tags: ['streetwear', 'hype'] },
];

// 12 dummy AI prompts spanning every tool + several industries.
// promptText is the gated payload; previewText is what non-buyers see.
const PROMPT_SEEDS = [
  {
    title: 'Midjourney v7 — Cinematic Restaurant Reel Storyboard',
    tool: 'midjourney',
    category: 'image',
    industry: 'restaurant',
    difficulty: 'intermediate',
    price: 149400,
    tags: ['midjourney', 'cinematic', 'reel'],
    promptText:
      'A neon-lit ramen shop at golden hour, shallow depth of field, 35mm film grain, steam rising slowly from a hand-thrown bowl, condensation on the window, a single chef in motion behind the counter, warm tungsten accents, color grade: amber/teal, cinematic mood, shot on Arri Alexa Mini, --ar 9:16 --style raw --v 7 --s 250',
    previewText: 'A neon-lit ramen shop at golden hour, steam rising from bowls, shallow depth of field...',
  },
  {
    title: 'ChatGPT — High-converting healthcare ad-copy generator',
    tool: 'chatgpt',
    category: 'copy',
    industry: 'healthcare',
    difficulty: 'beginner',
    price: 74700,
    tags: ['chatgpt', 'healthcare', 'copywriting'],
    promptText:
      'You are a senior medical-ad copywriter at an FDA-aware agency. Given a procedure name [PROCEDURE], a target patient demographic [AGE / GENDER], and a clinic location [CITY], generate 5 distinct ad hooks that: (a) avoid making outcome claims, (b) use HIPAA-safe language, (c) prioritize trust signals (board-certified, X+ years), (d) finish with a soft CTA. Return JSON with fields: hook, body (≤90 chars), cta, hashtags[3].',
    previewText: 'You are a senior medical-ad copywriter. Generate 5 hook variants for [PROCEDURE] targeting [AGE]...',
  },
  {
    title: 'Kling AI — Real Estate walkthrough cinematic motion',
    tool: 'kling',
    category: 'video',
    industry: 'real-estate',
    difficulty: 'advanced',
    price: 199200,
    tags: ['kling', 'real-estate', 'walkthrough'],
    promptText:
      'Slow cinematic dolly forward through a sunlit modern living room, soft glow on white linen drapes, golden hour ray of light hitting a polished oak floor, plants softly swaying, 5 seconds, 16:9, motion strength 4, end on a slow tilt-up revealing a vaulted ceiling. Style: editorial real estate, Apple commercial palette, no actors.',
    previewText: 'Slow cinematic dolly forward through a sunlit modern living room, soft glow on white linen, golden hour, 5s...',
  },
  {
    title: 'Runway Gen-3 — Gym transformation montage pack',
    tool: 'runway',
    category: 'video',
    industry: 'fitness',
    difficulty: 'intermediate',
    price: 124500,
    tags: ['runway', 'gym', 'transformation'],
    promptText:
      'Frame: gym athlete mid-rep on a heavy deadlift, hard rim lighting from camera-left, visible sweat on shoulders, chalk dust in the air. Motion: slow push-in 30% over 8 seconds, time-ramp the lift portion to 50%, then snap to normal speed at lockout. Output: 9:16, 8s, color: high-contrast bronze.',
    previewText: 'Frame: gym athlete mid-rep, hard rim lighting, sweat detail. Motion: slow push-in + 30% time-ramp, 9:16, 8s...',
  },
  {
    title: 'Midjourney — Salon mood board for Instagram drops',
    tool: 'midjourney',
    category: 'image',
    industry: 'salon-spa',
    difficulty: 'beginner',
    price: 58100,
    tags: ['midjourney', 'salon', 'beauty'],
    promptText:
      'Editorial portrait of a model with sculpted shoulder-length curls, beige seamless backdrop, soft beauty lighting from camera-right, subtle bronze highlights on the hair, skin texture preserved, hair detail razor-sharp, color palette: warm neutral with a single deep terracotta accent. Style: Vogue Beauty 2024. --ar 4:5 --style raw --v 7',
    previewText: 'Editorial portrait of a model with sculpted curls, beige seamless backdrop, soft beauty lighting...',
  },
  {
    title: 'ChatGPT — Instagram caption + hashtag generator (any niche)',
    tool: 'chatgpt',
    category: 'hashtags',
    industry: 'local-business',
    difficulty: 'beginner',
    price: 41500,
    tags: ['chatgpt', 'instagram', 'hashtags'],
    promptText:
      'You are an Instagram growth strategist for local small businesses. Inputs: [BRAND], [PRODUCT], [LOCATION], [TONE: warm | professional | playful]. Output JSON: { captions: [{hook, body, cta}] (5 variants under 120 chars each), hashtags: [{tag, estReach, niche}] (25 hashtags ranked by niche match, mix of broad/mid/micro/long-tail, never banned hashtags). Avoid emojis unless TONE=playful.',
    previewText: 'For [BRAND] selling [PRODUCT] in [LOCATION], generate 5 hook captions <120 chars + 25 niche hashtags...',
  },
  {
    title: 'Sora — Fashion drop reveal teaser',
    tool: 'sora',
    category: 'video',
    industry: 'fashion',
    difficulty: 'advanced',
    price: 240700,
    tags: ['sora', 'fashion', 'teaser'],
    promptText:
      'Studio reveal: a hooded streetwear figure backlit by neon magenta, slow 360° dolly around the subject, fabric ripples in slow-motion as the figure exhales, sparks of pink dust catching the rim light. Camera ends on a tight crop of the chest logo. 6 seconds, 9:16, color: cyberpunk grit + magenta key. No face visible.',
    previewText: 'Studio reveal: hooded streetwear figure backlit by neon magenta, slow 360° dolly, fabric ripple in slow-mo...',
  },
  {
    title: 'Canva AI — Healthcare carousel layout system',
    tool: 'canva-ai',
    category: 'image',
    industry: 'healthcare',
    difficulty: 'beginner',
    price: 49800,
    tags: ['canva', 'healthcare', 'carousel'],
    promptText:
      'Generate a 5-slide patient education Instagram carousel for [TOPIC]. Slide 1 hook: question that promises a payoff. Slides 2-4: one clean fact each in 12 words, supporting icon. Slide 5: CTA with clinic name. Palette: pastel medical (#A8DADC, #F1FAEE, #E63946 accent). Font: bold sans serif, accessibility AA contrast. Export 1080x1350.',
    previewText: 'Generate a 5-slide patient education carousel for [TOPIC], pastel medical palette, bold sans serif, accessibility AA...',
  },
  {
    title: 'Midjourney — Real estate aerial drone style pack',
    tool: 'midjourney',
    category: 'image',
    industry: 'real-estate',
    difficulty: 'intermediate',
    price: 132800,
    tags: ['midjourney', 'real-estate', 'aerial'],
    promptText:
      'Aerial drone view of a $2M coastal villa, sunrise, swimming pool reflection of the sky, lush landscaping, cypress trees casting long shadows, white-stone modernist architecture, ocean visible in the upper third. Style: luxury listing brochure. --ar 16:9 --v 7 --s 250 --style raw',
    previewText: 'Aerial drone view of a $2M coastal villa, sunrise, swimming pool reflection, lush landscaping...',
  },
  {
    title: 'ChatGPT — Restaurant menu launch ad sequence',
    tool: 'chatgpt',
    category: 'copy',
    industry: 'restaurant',
    difficulty: 'intermediate',
    price: 91300,
    tags: ['chatgpt', 'restaurant', 'launch'],
    promptText:
      'You are a restaurant marketing strategist. Build a 7-day Instagram launch sequence for a new menu item [DISH]. For each day output: post type (carousel / reel / story), copy (≤100 chars), CTA, recommended posting time, and the emotional driver (curiosity, scarcity, social proof, exclusivity). Day 7 should be the launch CTA.',
    previewText: 'You are a restaurant marketing strategist. Build a 7-day Instagram launch sequence for a new menu item [DISH]...',
  },
  {
    title: 'Runway — Festival creative animator (Diwali / Christmas / Eid)',
    tool: 'runway',
    category: 'video',
    industry: 'local-business',
    difficulty: 'intermediate',
    price: 107900,
    tags: ['runway', 'festival', 'animation'],
    promptText:
      'Animated still: static brand poster of [BRAND_LOGO] on a festival background ([FESTIVAL]). Motion: gentle particle drift (snow for Christmas, diyas/sparks for Diwali, lanterns for Eid), 6 seconds, looping seamlessly. Camera: subtle parallax 5%. Output 1080x1080, MP4, 30fps.',
    previewText: 'Animated still: static brand poster of [BRAND_LOGO] on a festival background. Motion: gentle particle drift...',
  },
  {
    title: 'Midjourney — Gym hero shot (founder portrait style)',
    tool: 'midjourney',
    category: 'image',
    industry: 'fitness',
    difficulty: 'intermediate',
    price: 99600,
    tags: ['midjourney', 'gym', 'portrait'],
    promptText:
      'Founder-style portrait of a gym owner inside their facility, low-key dramatic lighting, single warm tungsten key from camera-left, deep shadows, subject standing with crossed arms, soft smile, racks of equipment blurred in background, color palette: charcoal + amber, shot on 85mm f/1.4. --ar 4:5 --style raw --v 7',
    previewText: 'Founder-style portrait of a gym owner inside their facility, low-key dramatic lighting, charcoal+amber...',
  },
];

async function run() {
  await connectDB();
  console.log('Clearing existing data…');
  await Promise.all([
    User.deleteMany({}),
    Category.deleteMany({}),
    Ad.deleteMany({}),
    AIPrompt.deleteMany({}),
    CampaignPack.deleteMany({}),
    Brief.deleteMany({}),
    Proposal.deleteMany({}),
    Milestone.deleteMany({}),
    Purchase.deleteMany({}),
    Transaction.deleteMany({}),
  ]);
  // Also drop the Purchase collection's old non-partial unique index, if it
  // still exists from the previous schema. Safe to ignore if missing.
  try {
    await Purchase.collection.dropIndex('buyer_1_ad_1');
  } catch (e) {
    /* index didn't exist — fine */
  }

  console.log('Seeding categories…');
  const cats = await Category.insertMany(CATEGORIES);
  const catBySlug = Object.fromEntries(cats.map((c) => [c.slug, c]));

  console.log('Seeding users…');
  const admin = await User.create({
    name: 'Admin', email: 'admin@adhive.io', password: 'Admin@123', role: 'admin', emailVerified: true, isVerified: true,
  });
  const creator = await User.create({
    name: 'Aria Levin', email: 'aria@adhive.io', password: 'Aria@123', role: 'user',
    bio: 'Brand designer & motion artist crafting scroll-stopping ads.', headline: 'Brand · Motion · Reels',
    city: 'Amsterdam', pincode: '1011AB', country: 'NL',
    isVerified: true, emailVerified: true, avgRating: 4.8, ratingCount: 42, followersCount: 1280,
    avatar: picsum('aria-avatar', 200, 200),
  });
  const buyer = await User.create({
    name: 'Sam Cooper', email: 'sam@adhive.io', password: 'Sam@1234', role: 'user', emailVerified: true,
    city: 'Bengaluru', pincode: '560001', country: 'IN',
    avatar: picsum('sam-avatar', 200, 200),
  });
  const agency = await User.create({
    name: 'Northwind Studio', email: 'northwind@adhive.io', password: 'North@123', role: 'user',
    bio: 'Award-winning ad agency. We sell our top-shelf templates here.',
    city: 'Mumbai', pincode: '400001', country: 'IN',
    isVerified: true, emailVerified: true,
    avgRating: 4.9, ratingCount: 128, followersCount: 5400, avatar: picsum('northwind', 200, 200),
  });

  console.log('Seeding ads…');
  const docs = [];
  for (const a of AD_SEEDS) {
    docs.push({
      creator: Math.random() > 0.5 ? creator._id : agency._id,
      title: a.title,
      description: `${a.title}. High-converting, fully-editable creative pack. Includes source files, fonts, and a usage guide. Perfect for ${a.industry} brands looking to stand out.`,
      category: catBySlug[a.cat]._id,
      industry: a.industry,
      type: a.type,
      tags: a.tags,
      price: a.price,
      previews: [
        { url: picsum(a.title.replace(/\s/g, '-')), type: 'image' },
        { url: picsum(a.title.replace(/\s/g, '-') + '-2'), type: 'image' },
      ],
      blurredPreview: picsum(a.title.replace(/\s/g, '-')),
      accessTier: 'paid',
      status: 'approved',
      isFeatured: Math.random() > 0.6,
      isTrending: Math.random() > 0.5,
      isAiGenerated: !!a.ai,
      views: Math.floor(Math.random() * 5000),
      purchases: Math.floor(Math.random() * 200),
      avgRating: 4 + Math.random(),
      ratingCount: Math.floor(Math.random() * 50),
    });
  }
  // Use .create() (not insertMany) so the pre('save') slug hook runs per doc.
  for (const d of docs) await Ad.create(d);

  console.log('Seeding AI prompts…');
  for (const p of PROMPT_SEEDS) {
    const exampleSeed = p.title.replace(/\s+/g, '-');
    await AIPrompt.create({
      creator: Math.random() > 0.5 ? creator._id : agency._id,
      title: p.title,
      description: `Battle-tested ${p.tool} prompt designed for ${p.industry} brands. Includes example outputs and tweak guidance. Use as-is or adapt to your campaign.`,
      promptText: p.promptText,
      previewText: p.previewText,
      tool: p.tool,
      category: p.category,
      industry: p.industry,
      difficulty: p.difficulty,
      tags: p.tags,
      exampleOutputs: [
        { url: picsum(exampleSeed, 800, 1000), type: 'image' },
        { url: picsum(exampleSeed + '-2', 800, 1000), type: 'image' },
      ],
      price: p.price,
      license: 'commercial',
      status: 'approved',
      isFeatured: Math.random() > 0.65,
      isTrending: Math.random() > 0.55,
      sales: Math.floor(Math.random() * 800) + 50,
      views: Math.floor(Math.random() * 5000) + 200,
      avgRating: +(4.4 + Math.random() * 0.6).toFixed(2),
      ratingCount: Math.floor(Math.random() * 80) + 10,
    });
  }

  console.log('Seeding Industry Packs…');
  // Group seeded prompts + ads by industry so packs can reference real items
  const allPrompts = await AIPrompt.find({}).select('_id title industry').lean();
  const allAds = await Ad.find({}).select('_id title industry type').lean();
  const promptsByIndustry = allPrompts.reduce((m, p) => {
    (m[p.industry] = m[p.industry] || []).push(p);
    return m;
  }, {});
  const adsByIndustry = allAds.reduce((m, a) => {
    (m[a.industry] = m[a.industry] || []).push(a);
    return m;
  }, {});

  const PACK_SEEDS = [
    {
      title: 'Dental Clinic — Patient Acquisition Kit',
      industry: 'healthcare',
      cover: picsum('pack-dental-clinic', 1200, 800),
      price: 406700,
      badge: 'Bestseller',
      contentSummary: [
        { icon: 'image', label: 'Posters', count: 12 },
        { icon: 'video', label: 'Reels', count: 6 },
        { icon: 'document', label: 'Caption sets', count: 30 },
        { icon: 'hash', label: 'Hashtag bundles', count: 8 },
      ],
    },
    {
      title: 'Restaurant Instagram — 30-Day Content Pack',
      industry: 'restaurant',
      cover: picsum('pack-restaurant-ig30', 1200, 800),
      price: 323700,
      badge: '',
      contentSummary: [
        { icon: 'image', label: 'Daily posts', count: 30 },
        { icon: 'video', label: 'Story templates', count: 14 },
        { icon: 'document', label: 'Caption packs', count: 30 },
        { icon: 'hash', label: 'Niche hashtags', count: 10 },
      ],
    },
    {
      title: 'Gym & Fitness — Transformation Ad Bundle',
      industry: 'fitness',
      cover: picsum('pack-gym-transformation', 1200, 800),
      price: 348600,
      badge: 'Trending',
      contentSummary: [
        { icon: 'video', label: 'Reel templates', count: 18 },
        { icon: 'image', label: 'Before/After posters', count: 10 },
        { icon: 'document', label: 'Captions', count: 25 },
        { icon: 'hash', label: 'Hashtags', count: 12 },
      ],
    },
    {
      title: 'Real Estate — Listing Promotion Suite',
      industry: 'real-estate',
      cover: picsum('pack-realestate-listing', 1200, 800),
      price: 489700,
      badge: '',
      contentSummary: [
        { icon: 'video', label: 'Walkthrough templates', count: 8 },
        { icon: 'image', label: 'Listing posters', count: 16 },
        { icon: 'document', label: 'Listing copy', count: 20 },
        { icon: 'hash', label: 'Local hashtags', count: 6 },
      ],
    },
    {
      title: 'Salon & Spa — Monthly Content Drop',
      industry: 'salon-spa',
      cover: picsum('pack-salon-monthly', 1200, 800),
      price: 282200,
      badge: '',
      contentSummary: [
        { icon: 'image', label: 'Style cards', count: 20 },
        { icon: 'video', label: 'Process reels', count: 10 },
        { icon: 'document', label: 'Service captions', count: 24 },
        { icon: 'hash', label: 'Hashtags', count: 8 },
      ],
    },
    {
      title: 'Local Business — Brand Starter Kit',
      industry: 'local-business',
      cover: picsum('pack-localbiz-starter', 1200, 800),
      price: 240700,
      badge: 'New',
      contentSummary: [
        { icon: 'image', label: 'Brand templates', count: 24 },
        { icon: 'video', label: 'Intro reels', count: 6 },
        { icon: 'document', label: 'About copy variants', count: 12 },
        { icon: 'hash', label: 'Local hashtags', count: 10 },
      ],
    },
  ];

  for (const p of PACK_SEEDS) {
    // Build items[] — mix real prompts/ads matching the industry + a few raw files
    const items = [];
    const industryPrompts = promptsByIndustry[p.industry] || [];
    const industryAds = adsByIndustry[p.industry] || [];
    for (const pr of industryPrompts.slice(0, 2)) {
      items.push({ kind: 'prompt', refId: pr._id, label: pr.title });
    }
    for (const a of industryAds.slice(0, 2)) {
      items.push({ kind: 'ad', refId: a._id, label: a.title });
    }
    // Pad with a couple raw file placeholders so the pack feels complete
    for (let i = 0; i < 4; i++) {
      items.push({
        kind: 'file',
        label: `${p.industry} bonus asset ${i + 1}`,
        fileUrl: picsum(`${p.industry}-asset-${i}`, 1200, 1500),
        fileType: i % 2 === 0 ? 'image' : 'video',
      });
    }

    await CampaignPack.create({
      creator: Math.random() > 0.5 ? creator._id : agency._id,
      title: p.title,
      description: `Production-ready ${p.industry.replace(/-/g, ' ')} campaign kit. Includes editable templates, ready-to-post captions, and hashtag research. Built and tested by working ad creators.`,
      industry: p.industry,
      items,
      coverImage: p.cover,
      contentSummary: p.contentSummary,
      price: p.price,
      license: 'commercial',
      status: 'approved',
      badge: p.badge,
      isFeatured: p.badge === 'Bestseller' || Math.random() > 0.7,
      isTrending: p.badge === 'Trending' || Math.random() > 0.55,
      sales: Math.floor(Math.random() * 400) + 50,
      views: Math.floor(Math.random() * 3000) + 200,
      avgRating: +(4.5 + Math.random() * 0.5).toFixed(2),
      ratingCount: Math.floor(Math.random() * 60) + 10,
    });
  }

  console.log('Seeding hiring briefs…');
  // 3 open public briefs the buyer (Sam) posted, plus 1 active engagement
  // where Aria (creator) was hired and is mid-milestone.
  const BRIEF_SEEDS = [
    {
      title: 'Need 6 reels for new vegan restaurant launch',
      brief: '## What we need\n\nWe\'re opening a vegan restaurant in Brooklyn on June 15. Need a 6-reel pack for Instagram + TikTok hitting opening week.\n\n- 2 menu-tease reels (hero dishes)\n- 2 founder-story reels (chef interviews)\n- 2 location/vibe reels\n\nDeadline tight. Brand kit + footage will be provided.',
      industry: 'restaurant',
      budget: { min: 6640000, max: 12450000, currency: 'USD' },
      deadline: new Date(Date.now() + 21 * 86400000), // 3 weeks out
      deliverables: [
        { label: 'Menu-tease reels', type: 'reel' },
        { label: 'Founder-story reels', type: 'reel' },
        { label: 'Location/vibe reels', type: 'reel' },
      ],
    },
    {
      title: 'Healthcare clinic — patient acquisition campaign (Instagram + Facebook)',
      brief: '## Background\n\nMid-sized dental practice expanding to a second location. Need an Instagram + Facebook ad campaign focused on:\n\n- New patient acquisition\n- Tone: warm, professional, HIPAA-safe\n- 30-day content calendar (posters, reels, captions)\n- A/B variants for paid testing\n\nLooking for healthcare-experienced creators only.',
      industry: 'healthcare',
      budget: { min: 16600000, max: 33200000, currency: 'USD' },
      deadline: new Date(Date.now() + 35 * 86400000),
      deliverables: [
        { label: '30-day content calendar', type: 'campaign' },
        { label: 'Patient acquisition reels', type: 'reel' },
        { label: 'A/B caption variants', type: 'copy' },
      ],
    },
    {
      title: 'Real-estate listing video (luxury condo, $4.5M)',
      brief: '## Scope\n\nNeed a 60-90 second cinematic walkthrough video for a luxury Manhattan condo listing. Hiring a Kling AI or Runway expert who can mix real footage with AI-generated b-roll.\n\n- Cinematic dolly shots through the unit\n- Drone-style exterior intros (AI-generated OK)\n- Color grade: warm editorial\n\nClient is the listing agent — fast turnaround preferred.',
      industry: 'real-estate',
      budget: { min: 12450000, max: 20750000, currency: 'USD' },
      deadline: new Date(Date.now() + 14 * 86400000),
      deliverables: [
        { label: 'Hero walkthrough video (60-90s)', type: 'video' },
        { label: '15s teaser cut for stories', type: 'reel' },
      ],
    },
  ];

  for (const b of BRIEF_SEEDS) {
    await Brief.create({ ...b, buyer: buyer._id });
  }

  // 4th brief — already hired Aria + has a funded milestone in progress.
  // Useful for demoing the workspace UI without going through the whole flow.
  const activeBrief = await Brief.create({
    buyer: buyer._id,
    title: 'Gym chain — 14-day transformation reel campaign',
    brief: '## What we need\n\n14 reels over 14 days. Before/after format. Need a creator who can move fast and has gym-niche experience.\n\nFinal deliverable: 14 ready-to-post 9:16 reels with captions + hashtags.',
    industry: 'fitness',
    budget: { min: 8300000, max: 14940000, currency: 'USD' },
    deadline: new Date(Date.now() + 20 * 86400000),
    deliverables: [
      { label: 'Transformation reels (×14)', type: 'reel' },
      { label: 'Captions + hashtags', type: 'copy' },
    ],
  });

  const activeProposal = await Proposal.create({
    brief: activeBrief._id,
    creator: creator._id,
    message:
      'I\'ve produced 200+ gym transformation reels for clients including Equinox and Barry\'s. I can ship 14 reels in 3 milestones of 3-5 reels each, with captions optimized for IG\'s 2026 algorithm. Total turnaround: 18 days from kickoff.',
    totalPrice: 12035000,
    currency: 'USD',
    estimatedDays: 18,
    milestones: [
      { title: 'Milestone 1 — First 5 reels + style locked', description: 'Establish visual language, deliver first 5 reels for approval.', amount: 4150000, daysAfterStart: 6 },
      { title: 'Milestone 2 — Next 5 reels', description: 'Continue with locked style, deliver reels 6-10.', amount: 4150000, daysAfterStart: 12 },
      { title: 'Milestone 3 — Final 4 reels + caption pack', description: 'Deliver reels 11-14 and the complete caption + hashtag pack.', amount: 3735000, daysAfterStart: 18 },
    ],
    status: 'accepted',
  });

  // Mirror milestones into real Milestone docs, with the first one already
  // funded + submitted (creator is awaiting buyer review).
  const milestoneDocs = await Milestone.insertMany(
    activeProposal.milestones.map((m, i) => ({
      brief: activeBrief._id,
      proposal: activeProposal._id,
      buyer: buyer._id,
      creator: creator._id,
      order: i,
      title: m.title,
      description: m.description,
      amount: m.amount,
      currency: 'USD',
      daysAfterStart: m.daysAfterStart,
      status: i === 0 ? 'submitted' : 'pending',
      fundedAt: i === 0 ? new Date(Date.now() - 5 * 86400000) : null,
      submittedAt: i === 0 ? new Date(Date.now() - 1 * 86400000) : null,
      provider: 'dev',
      stripePaymentIntentId: i === 0 ? `dev-pi-seed-${i}` : null,
      deliverables: i === 0
        ? [
            { url: picsum('milestone-deliverable-1', 1200, 1600), label: 'Reel 1 — Sara M.', submittedAt: new Date(Date.now() - 1 * 86400000) },
            { url: picsum('milestone-deliverable-2', 1200, 1600), label: 'Reel 2 — DJ K.', submittedAt: new Date(Date.now() - 1 * 86400000) },
            { url: picsum('milestone-deliverable-3', 1200, 1600), label: 'Reel 3 — Alex P.', submittedAt: new Date(Date.now() - 1 * 86400000) },
            { url: picsum('milestone-deliverable-4', 1200, 1600), label: 'Reel 4 — Mia T.', submittedAt: new Date(Date.now() - 1 * 86400000) },
            { url: picsum('milestone-deliverable-5', 1200, 1600), label: 'Reel 5 — Carlos R.', submittedAt: new Date(Date.now() - 1 * 86400000) },
          ]
        : [],
    }))
  );

  // Reflect the funded escrow on the buyer's Transaction history
  await Transaction.create({
    user: buyer._id,
    kind: 'purchase',
    amount: -50000,
    currency: 'USD',
    provider: 'internal',
    providerRef: `dev-escrow-${milestoneDocs[0]._id}`,
    description: 'Escrow: Milestone 1 — First 5 reels + style locked (DEV)',
  });

  // Sync brief status
  activeBrief.status = 'in-progress';
  activeBrief.hiredCreator = creator._id;
  activeBrief.hiredProposal = activeProposal._id;
  activeBrief.proposalCount = 1;
  await activeBrief.save();

  // Add a second proposal on one of the open briefs to demo the proposal-list UI
  const restaurantBrief = await Brief.findOne({ industry: 'restaurant', status: 'open' });
  if (restaurantBrief) {
    await Proposal.create({
      brief: restaurantBrief._id,
      creator: agency._id,
      message:
        'Northwind Studio has produced launch reels for 18 NYC restaurants in the last 18 months. We can ship 6 reels in 8 days with two rounds of revision per reel included.',
      totalPrice: 9960000,
      currency: 'USD',
      estimatedDays: 8,
      milestones: [
        { title: 'Style + 2 hero reels', amount: 4980000, daysAfterStart: 4 },
        { title: 'Remaining 4 reels + delivery', amount: 4980000, daysAfterStart: 8 },
      ],
      status: 'submitted',
    });
    await Proposal.create({
      brief: restaurantBrief._id,
      creator: creator._id,
      message:
        'Solo creator, restaurant-niche specialist. I can deliver 6 reels in 10 days. Lower price than agencies, direct comms with you.',
      totalPrice: 7885000,
      currency: 'USD',
      estimatedDays: 10,
      milestones: [
        { title: 'First 3 reels', amount: 4150000, daysAfterStart: 5 },
        { title: 'Final 3 reels + delivery', amount: 3735000, daysAfterStart: 10 },
      ],
      status: 'submitted',
    });
    restaurantBrief.status = 'proposals-in';
    restaurantBrief.proposalCount = 2;
    await restaurantBrief.save();
  }

  // Bring Transaction in for the seed scope (it was already imported above
  // for other purposes via paymentController; we need it here directly).

  console.log('Done. Sample logins:');
  console.log('  admin@adhive.io     / Admin@123   (admin)');
  console.log('  aria@adhive.io      / Aria@123    (user — sells creative)');
  console.log('  sam@adhive.io       / Sam@1234    (user — browses & buys)');
  console.log('  northwind@adhive.io / North@123   (user — studio)');
  await mongoose.disconnect();
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
