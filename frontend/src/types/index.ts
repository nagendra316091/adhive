export type Role = 'user' | 'admin';

export interface User {
  _id: string;
  name: string;
  email: string;
  role: Role;
  avatar?: string;
  bio?: string;
  headline?: string;
  location?: string;
  city?: string;
  pincode?: string;
  country?: string;
  phone?: string;
  phoneVerified?: boolean;
  isVerified?: boolean;
  emailVerified?: boolean;
  followersCount?: number;
  followingCount?: number;
  totalEarnings?: number;
  avgRating?: number;
  ratingCount?: number;
  socials?: Record<string, string>;
  skills?: string[];
}

export interface Asset {
  url: string;
  publicId?: string;
  type?: 'image' | 'video' | 'file';
  format?: string;
  width?: number;
  height?: number;
  bytes?: number;
}

export interface Category {
  _id: string;
  name: string;
  slug: string;
  icon?: string;
}

export interface Ad {
  _id: string;
  slug: string;
  title: string;
  description: string;
  creator: User;
  category: Category | string;
  industry: string;
  type: string;
  tags: string[];
  previews: Asset[];
  blurredPreview?: string;
  assets?: Asset[];
  price: number;
  currency: string;
  license: string;
  accessTier: 'free' | 'paid' | 'subscription';
  minPlan?: 'free' | 'basic' | 'pro' | 'agency';
  isFeatured?: boolean;
  isTrending?: boolean;
  isAiGenerated?: boolean;
  status: string;
  views: number;
  purchases: number;
  avgRating: number;
  ratingCount: number;
  favoritesCount: number;
  createdAt: string;
}

export interface Plan {
  id: string;
  name: string;
  price: number;
  billing?: string;
  features: string[];
}

export type BriefStatus = 'open' | 'proposals-in' | 'hired' | 'in-progress' | 'completed' | 'cancelled' | 'disputed';

export interface BriefDeliverable {
  label: string;
  type?: string;
}

export interface Brief {
  _id: string;
  slug: string;
  buyer: User;
  title: string;
  brief: string;
  industry: string;
  budget: { min: number; max: number; currency: string };
  deadline?: string;
  deliverables: BriefDeliverable[];
  attachments: { url: string; label?: string }[];
  status: BriefStatus;
  hiredCreator?: User | string;
  hiredProposal?: string;
  visibility: 'public' | 'private';
  invitedCreators: string[];
  proposalCount: number;
  views: number;
  createdAt: string;
}

export type ProposalStatus = 'submitted' | 'accepted' | 'rejected' | 'withdrawn';

export interface ProposalMilestone {
  title: string;
  description?: string;
  amount: number;
  daysAfterStart?: number;
}

export interface Proposal {
  _id: string;
  brief: string | Brief;
  creator: User;
  message: string;
  totalPrice: number;
  currency: string;
  estimatedDays: number;
  milestones: ProposalMilestone[];
  status: ProposalStatus;
  createdAt: string;
}

export type MilestoneStatus =
  | 'pending' | 'funded' | 'submitted' | 'revisions-requested'
  | 'approved' | 'released' | 'cancelled';

export interface Milestone {
  _id: string;
  brief: string;
  proposal: string;
  buyer: User | string;
  creator: User | string;
  order: number;
  title: string;
  description?: string;
  amount: number;
  currency: string;
  daysAfterStart: number;
  status: MilestoneStatus;
  fundedAt?: string;
  submittedAt?: string;
  approvedAt?: string;
  releasedAt?: string;
  cancelledAt?: string;
  commissionRate: number;
  commissionAmount?: number;
  creatorPayout?: number;
  deliverables: { url: string; label?: string; submittedAt: string }[];
  revisionRequests: { note: string; requestedAt: string }[];
}

export type PromptTool = 'chatgpt' | 'midjourney' | 'kling' | 'runway' | 'canva-ai' | 'sora' | 'other';
export type PromptCategory = 'image' | 'video' | 'copy' | 'hashtags' | 'storyboard';
export type PromptDifficulty = 'beginner' | 'intermediate' | 'advanced';

export interface PromptExampleOutput {
  url: string;
  type?: 'image' | 'video';
  caption?: string;
}

export type PackItemKind = 'ad' | 'prompt' | 'file';

export interface PackItem {
  kind: PackItemKind;
  refId?: string;
  label: string;
  // Present only after the buyer downloads (server returns resolved URLs).
  fileUrl?: string;
  fileType?: 'image' | 'video' | 'document' | 'archive' | 'other';
  fileSize?: number;
}

export interface PackContentSummaryRow {
  icon?: string;
  label: string;
  count: number;
}

export interface CampaignPack {
  _id: string;
  slug: string;
  title: string;
  description: string;
  creator: User;
  industry: string;
  items: PackItem[];
  coverImage: string;
  contentSummary: PackContentSummaryRow[];
  price: number;
  currency: string;
  license: 'personal' | 'commercial' | 'extended';
  status: 'draft' | 'pending' | 'approved' | 'rejected';
  isFeatured?: boolean;
  isTrending?: boolean;
  badge?: string;
  sales: number;
  views: number;
  avgRating: number;
  ratingCount: number;
  createdAt: string;
}

export interface AIPrompt {
  _id: string;
  slug: string;
  title: string;
  description: string;
  creator: User;
  // Gated — only present when caller has unlocked the prompt
  promptText?: string;
  previewText: string;
  tool: PromptTool;
  category: PromptCategory;
  industry: string;
  difficulty: PromptDifficulty;
  tags: string[];
  exampleOutputs: PromptExampleOutput[];
  price: number;
  currency: string;
  license: 'personal' | 'commercial' | 'extended';
  status: 'draft' | 'pending' | 'approved' | 'rejected';
  isFeatured?: boolean;
  isTrending?: boolean;
  sales: number;
  views: number;
  avgRating: number;
  ratingCount: number;
  createdAt: string;
}
