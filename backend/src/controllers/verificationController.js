// Creator-side verification (KYC) endpoints. Admin review lives in
// adminController.listVerifications + reviewVerification.

const Verification = require('../models/Verification');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

// Creator submits their KYC. Upserts so resubmission after a rejection works.
exports.submit = asyncHandler(async (req, res) => {
  const { legalName, country, idDocumentUrl, portfolioUrls, pitch } = req.body;
  if (!legalName) throw new ApiError(400, 'legalName is required');

  const v = await Verification.findOneAndUpdate(
    { user: req.user._id },
    {
      user: req.user._id,
      legalName,
      country,
      idDocumentUrl,
      portfolioUrls: Array.isArray(portfolioUrls) ? portfolioUrls : [],
      pitch,
      status: 'pending',
      // Clear any prior rejection state
      rejectionReason: undefined,
      reviewedBy: undefined,
      reviewedAt: undefined,
    },
    { upsert: true, new: true }
  );
  res.status(201).json({ verification: v });
});

// Get caller's own verification status (drives the UI banner)
exports.mine = asyncHandler(async (req, res) => {
  const v = await Verification.findOne({ user: req.user._id });
  res.json({
    verification: v || { status: 'unsubmitted' },
  });
});
