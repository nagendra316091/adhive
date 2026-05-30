const { z } = require('zod');

exports.createAdSchema = z.object({
  title: z.string().min(3).max(140),
  description: z.string().min(10).max(5000),
  category: z.string().min(1),
  industry: z
    .enum([
      'general',
      'healthcare',
      'restaurant',
      'real-estate',
      'fashion',
      'social-media',
      'ai-generated',
      'ecommerce',
      'fitness',
      'education',
      'finance',
      'travel',
    ])
    .optional(),
  type: z.enum(['image', 'video', 'reel', 'poster', 'canva', 'psd', 'zip', 'ai-prompt-pack', 'campaign']),
  tags: z
    .union([z.array(z.string()), z.string()])
    .transform((v) => (Array.isArray(v) ? v : v.split(',').map((s) => s.trim()).filter(Boolean))),
  price: z.coerce.number().min(0),
  license: z.enum(['personal', 'commercial', 'extended', 'exclusive']).optional(),
  accessTier: z.enum(['free', 'paid', 'subscription']).optional(),
  minPlan: z.enum(['free', 'basic', 'pro', 'agency']).optional(),
  isAiGenerated: z.coerce.boolean().optional(),
  aiPromptIncluded: z.coerce.boolean().optional(),
});

exports.updateAdSchema = exports.createAdSchema.partial();

exports.listAdsSchema = z.object({
  q: z.string().optional(),
  category: z.string().optional(),
  industry: z.string().optional(),
  type: z.string().optional(),
  minPrice: z.coerce.number().optional(),
  maxPrice: z.coerce.number().optional(),
  rating: z.coerce.number().min(0).max(5).optional(),
  creator: z.string().optional(),
  sort: z.enum(['newest', 'trending', 'top-rated', 'price-asc', 'price-desc']).optional(),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(60).default(20),
});
