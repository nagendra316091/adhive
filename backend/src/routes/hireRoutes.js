const router = require('express').Router();
const legacy = require('../controllers/hireController');
const brief = require('../controllers/briefController');
const proposal = require('../controllers/proposalController');
const milestone = require('../controllers/milestoneController');
const { protect, optionalAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const v = require('../validators/hireValidators');

// ── LEGACY direct-hire flow (kept for backwards compat with old UI) ──────
router.post('/', protect, legacy.create);
router.get('/incoming', protect, legacy.myIncoming);
router.get('/outgoing', protect, legacy.myOutgoing);
router.patch('/:id/status', protect, legacy.updateStatus);

// ── PHASE 3 marketplace hiring flow ──────────────────────────────────────

// Briefs
router.get('/briefs', validate(v.listBriefsSchema, 'query'), optionalAuth, brief.listBriefs);
router.get('/briefs/me', protect, brief.myBriefs);
router.get('/briefs/:id', optionalAuth, brief.getBrief);
router.post('/briefs', protect, validate(v.createBriefSchema), brief.createBrief);
router.patch('/briefs/:id', protect, validate(v.updateBriefSchema), brief.updateBrief);
router.post('/briefs/:id/cancel', protect, brief.cancelBrief);

// Proposals
router.get('/briefs/:briefId/proposals', protect, proposal.listProposals);
router.post('/briefs/:briefId/proposals', protect, validate(v.createProposalSchema), proposal.submitProposal);
router.get('/proposals/me', protect, proposal.myProposals);
router.post('/proposals/:id/withdraw', protect, proposal.withdrawProposal);
router.post('/proposals/:id/accept', protect, proposal.acceptProposal);
router.post('/proposals/:id/reject', protect, proposal.rejectProposal);

// Milestones
router.get('/briefs/:briefId/milestones', protect, milestone.listForBrief);
router.get('/milestones/me', protect, milestone.myMilestones);
router.get('/milestones/:id', protect, milestone.getMilestone);
router.post('/milestones/:id/fund', protect, milestone.fundMilestone);
router.post('/milestones/:id/submit', protect, validate(v.submitDeliverablesSchema), milestone.submitMilestone);
router.post('/milestones/:id/approve', protect, milestone.approveMilestone);
router.post('/milestones/:id/request-revision', protect, validate(v.requestRevisionSchema), milestone.requestRevision);
router.post('/milestones/:id/cancel', protect, milestone.cancelMilestone);

module.exports = router;
