// Upload storage router.
//
// - When CLOUDINARY_* env vars are set: streams to Cloudinary (production path).
// - Otherwise: writes to backend/uploads/ on local disk, with a public URL
//   served by Express at /uploads/*.
//
// The two storage backends return the same shape to multer:
//   file.path       → URL the controller can store as Asset.url
//   file.filename   → identifier (Cloudinary public_id OR local filename)
//   file.size, mimetype, etc. → standard multer fields
//
// This way the controller's `toAsset()` mapping doesn't care which backend
// is active. Flipping to real Cloudinary is purely an env change.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');

function hasCloudinary() {
  return !!process.env.CLOUDINARY_CLOUD_NAME &&
         !!process.env.CLOUDINARY_API_KEY &&
         !!process.env.CLOUDINARY_API_SECRET;
}

// ── Cloudinary storage (lazy) ────────────────────────────────────────────
let _cloudinaryStorages = null;
function cloudinaryStorages() {
  if (_cloudinaryStorages) return _cloudinaryStorages;
  if (!hasCloudinary()) return null;
  try {
    // Lazy-require so missing optional packages don't break boot when
    // we're using disk storage anyway.
    const cloudinary = require('cloudinary').v2;
    const { CloudinaryStorage } = require('multer-storage-cloudinary');
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    });
    _cloudinaryStorages = {
      ads: new CloudinaryStorage({
        cloudinary,
        params: async (_req, file) => {
          const isVideo = file.mimetype.startsWith('video/');
          return {
            folder: 'adhive/ads',
            resource_type: isVideo ? 'video' : 'image',
            allowed_formats: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'mp4', 'mov', 'webm', 'zip', 'psd'],
          };
        },
      }),
      avatars: new CloudinaryStorage({
        cloudinary,
        params: { folder: 'adhive/avatars', resource_type: 'image' },
      }),
      cloudinary,
    };
    return _cloudinaryStorages;
  } catch (e) {
    console.warn('[upload] Cloudinary configured but client failed to init:', e.message);
    return null;
  }
}

// ── Local disk storage (dev fallback) ────────────────────────────────────
//
// Files are written to backend/uploads/<sub>/<uniqueName>.
// `file.path` is set to an ABSOLUTE PUBLIC URL like
//   http://localhost:5000/uploads/ads/abc123.png
// so the controller can persist that as Asset.url with no transformation.
const UPLOADS_ROOT = path.resolve(__dirname, '..', '..', 'uploads');
fs.mkdirSync(path.join(UPLOADS_ROOT, 'ads'), { recursive: true });
fs.mkdirSync(path.join(UPLOADS_ROOT, 'avatars'), { recursive: true });

function safeExt(originalname, mimetype) {
  const fromName = path.extname(originalname).slice(1).toLowerCase();
  if (fromName && /^[a-z0-9]{1,8}$/.test(fromName)) return fromName;
  // Fallback by mime type
  const m = {
    'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif',
    'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm',
    'application/zip': 'zip', 'application/x-zip-compressed': 'zip',
    'application/vnd.adobe.photoshop': 'psd',
  };
  return m[mimetype] || 'bin';
}

function diskStorage(sub) {
  return multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, path.join(UPLOADS_ROOT, sub)),
    filename: (_req, file, cb) => {
      const id = crypto.randomBytes(10).toString('hex');
      const ext = safeExt(file.originalname, file.mimetype);
      const name = `${id}.${ext}`;
      cb(null, name);
    },
  });
}

// Wraps the disk storage so file.path becomes a public URL after multer
// has written the file to disk. Done by patching `_handleFile`.
function makeDiskStorageForSub(sub) {
  const ds = diskStorage(sub);
  const original = ds._handleFile.bind(ds);
  ds._handleFile = (req, file, cb) => {
    original(req, file, (err, info) => {
      if (err) return cb(err);
      // info.path is the absolute local path. Replace with a public URL.
      const publicBase = process.env.PUBLIC_API_URL ||
        `http://localhost:${process.env.PORT || 5000}`;
      info.path = `${publicBase}/uploads/${sub}/${info.filename}`;
      cb(null, info);
    });
  };
  return ds;
}

// ── Public exports ───────────────────────────────────────────────────────

const cs = cloudinaryStorages();
exports.adStorage     = cs ? cs.ads     : makeDiskStorageForSub('ads');
exports.avatarStorage = cs ? cs.avatars : makeDiskStorageForSub('avatars');
exports.UPLOADS_ROOT  = UPLOADS_ROOT;
exports.usingCloudinary = !!cs;
exports.cloudinary    = cs?.cloudinary || null;

// Status report (handy for /api/health-ish endpoints)
exports.providerStatus = () => ({
  uploads: cs ? 'cloudinary' : 'disk',
  uploadsRoot: cs ? null : UPLOADS_ROOT,
});

console.log(`[upload] storage: ${cs ? 'Cloudinary' : `local disk (${UPLOADS_ROOT})`}`);
