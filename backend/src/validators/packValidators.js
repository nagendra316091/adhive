const { z } = require('zod');

const industry = z.enum([
  'general',
  'healthcare',
  'restaurant',
  'real-estate',
  'fashion',
  'social-media',
  'fitness',
  'salon-spa',
  'local-business',
  'ecommerce',
  'education',
  'finance',
  'travel',
  'ai-generated',
]);

const itemSchema = z.object({
  kind: z.enum(['ad', 'prompt', 'file']),
  refId: z.string().optional(),
  label: z.string().min(1).max(140),
  fileUrl: z.string().url().optional(),
  fileType: z.enum(['image', 'video', 'document', 'archive', 'other']).optional(),
  fileSize: z.coerce.number().optional(),
}).refine(
  (v) => (v.kind === 'file' ? !!v.fileUrl : !!v.refId),
  { message: 'kind=file needs fileUrl; kind=ad|prompt needs refId' }
);

const summaryRowSchema = z.object({
  icon: z.string().max(40).optional(),
  label: z.string().min(1).max(60),
  count: z.coerce.number().min(0),
});

exports.createPackSchema = z.object({
  title: z.string().min(3).max(140),
  description: z.string().max(5000).optional().default(''),
  industry,
  items: z.array(itemSchema).min(1, 'A pack needs at least one item'),
  coverImage: z.string().url(),
  contentSummary: z.array(summaryRowSchema).optional().default([]),
  price: z.coerce.number().min(0),
  license: z.enum(['personal', 'commercial', 'extended']).optional(),
});

exports.updatePackSchema = exports.createPackSchema.partial().extend({
  status: z.enum(['draft', 'pending', 'approved', 'rejected']).optional(),
  rejectionReason: z.string().max(500).optional(),
  isFeatured: z.coerce.boolean().optional(),
  isTrending: z.coerce.boolean().optional(),
  badge: z.enum(['Bestseller', 'Trending', 'New', '']).optional(),
});

const blank = (v) => (v === '' || v === null || v === undefined ? undefined : v);
const optNum = z.preprocess(blank, z.coerce.number().optional());
const optStr = z.preprocess(blank, z.string().optional());

exports.listPacksSchema = z.object({
  q: optStr,
  industry: z.preprocess(blank, industry.optional()),
  minPrice: optNum,
  maxPrice: optNum,
  rating: z.preprocess(blank, z.coerce.number().min(0).max(5).optional()),
  creator: optStr,
  sort: z.preprocess(blank, z.enum(['newest', 'trending', 'top-rated', 'price-asc', 'price-desc', 'best-selling']).optional()),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(60).default(20),
});
