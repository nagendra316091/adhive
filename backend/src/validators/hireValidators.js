const { z } = require('zod');

const industry = z.enum([
  'general', 'healthcare', 'restaurant', 'real-estate', 'fashion',
  'social-media', 'fitness', 'salon-spa', 'local-business', 'ecommerce',
  'education', 'finance', 'travel', 'ai-generated',
]);

exports.createBriefSchema = z.object({
  title: z.string().min(3).max(140),
  brief: z.string().min(10).max(8000),
  industry: industry.optional(),
  budget: z.object({
    min: z.coerce.number().min(0),
    max: z.coerce.number().min(0),
    currency: z.string().length(3).optional(),
  }),
  deadline: z.coerce.date().optional(),
  deliverables: z
    .array(z.object({
      label: z.string().min(1).max(140),
      type: z.string().max(40).optional(),
    }))
    .optional()
    .default([]),
  attachments: z
    .array(z.object({
      url: z.string().url(),
      label: z.string().max(140).optional(),
    }))
    .optional()
    .default([]),
  visibility: z.enum(['public', 'private']).optional(),
  invitedCreators: z.array(z.string()).optional().default([]),
});

exports.updateBriefSchema = exports.createBriefSchema.partial();

exports.listBriefsSchema = z.object({
  q: z.string().optional(),
  industry: industry.optional(),
  status: z.string().optional(),
  minBudget: z.coerce.number().optional(),
  maxBudget: z.coerce.number().optional(),
  buyer: z.string().optional(),
  sort: z.enum(['newest', 'budget-asc', 'budget-desc', 'deadline']).optional(),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(60).default(20),
});

exports.createProposalSchema = z.object({
  message: z.string().min(10).max(5000),
  totalPrice: z.coerce.number().min(0),
  currency: z.string().length(3).optional(),
  estimatedDays: z.coerce.number().min(1),
  milestones: z
    .array(z.object({
      title: z.string().min(1).max(140),
      description: z.string().max(2000).optional(),
      amount: z.coerce.number().min(0),
      daysAfterStart: z.coerce.number().min(0).optional(),
    }))
    .min(1, 'Provide at least one milestone'),
});

exports.submitDeliverablesSchema = z.object({
  deliverables: z
    .array(z.object({
      url: z.string().url(),
      label: z.string().max(140).optional(),
    }))
    .min(1, 'At least one deliverable required'),
});

exports.requestRevisionSchema = z.object({
  note: z.string().min(5).max(2000),
});
