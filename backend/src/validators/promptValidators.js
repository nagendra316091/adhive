const { z } = require('zod');

const tool = z.enum(['chatgpt', 'midjourney', 'kling', 'runway', 'canva-ai', 'sora', 'other']);
const category = z.enum(['image', 'video', 'copy', 'hashtags', 'storyboard']);
const industry = z.enum([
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
  'salon-spa',
  'local-business',
]);
const difficulty = z.enum(['beginner', 'intermediate', 'advanced']);

exports.createPromptSchema = z.object({
  title: z.string().min(3).max(140),
  description: z.string().max(5000).optional().default(''),
  promptText: z.string().min(10).max(8000),
  previewText: z.string().max(600).optional(),
  tool,
  category,
  industry: industry.optional(),
  difficulty: difficulty.optional(),
  tags: z
    .union([z.array(z.string()), z.string()])
    .optional()
    .transform((v) => {
      if (!v) return [];
      return Array.isArray(v) ? v : v.split(',').map((s) => s.trim()).filter(Boolean);
    }),
  exampleOutputs: z
    .array(
      z.object({
        url: z.string().url(),
        type: z.enum(['image', 'video']).optional(),
        caption: z.string().max(200).optional(),
      })
    )
    .optional()
    .default([]),
  price: z.coerce.number().min(0),
  license: z.enum(['personal', 'commercial', 'extended']).optional(),
});

// Update allows everything in createPromptSchema (partial) plus moderation
// fields that only admins are allowed to set — the controller enforces that.
exports.updatePromptSchema = exports.createPromptSchema.partial().extend({
  status: z.enum(['draft', 'pending', 'approved', 'rejected']).optional(),
  rejectionReason: z.string().max(500).optional(),
  isFeatured: z.coerce.boolean().optional(),
  isTrending: z.coerce.boolean().optional(),
});

const blank = (v) => (v === '' || v === null || v === undefined ? undefined : v);
const optNum = z.preprocess(blank, z.coerce.number().optional());
const optStr = z.preprocess(blank, z.string().optional());

exports.listPromptsSchema = z.object({
  q: optStr,
  tool: z.preprocess(blank, tool.optional()),
  category: z.preprocess(blank, category.optional()),
  industry: optStr,
  difficulty: z.preprocess(blank, difficulty.optional()),
  minPrice: optNum,
  maxPrice: optNum,
  rating: z.preprocess(blank, z.coerce.number().min(0).max(5).optional()),
  creator: optStr,
  sort: z.preprocess(blank, z.enum(['newest', 'trending', 'top-rated', 'price-asc', 'price-desc', 'best-selling']).optional()),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(60).default(20),
});
