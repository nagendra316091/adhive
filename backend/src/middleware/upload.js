const multer = require('multer');
// Auto-routes between Cloudinary (when configured) and local disk fallback.
// Same file.path shape either way, so the controller doesn't have to care.
const { adStorage, avatarStorage } = require('../config/uploadStorage');
const ApiError = require('../utils/ApiError');

const ALLOWED_MIME = /^(image\/|video\/|application\/(zip|x-zip-compressed|octet-stream|vnd\.adobe\.photoshop))/;

const fileFilter = (_req, file, cb) => {
  if (!ALLOWED_MIME.test(file.mimetype)) {
    return cb(new ApiError(415, `Unsupported file type: ${file.mimetype}`));
  }
  cb(null, true);
};

exports.uploadAdAssets = multer({
  storage: adStorage,
  fileFilter,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB
});

exports.uploadAvatar = multer({
  storage: avatarStorage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 },
});
