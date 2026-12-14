const multer = require('multer');
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const cloudinary = require('../config/cloudinary');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const ALLOWED_MIME_TO_EXT = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf'
};

let storage;

try {
  storage = new CloudinaryStorage({
    cloudinary: cloudinary,
    params: {
      folder: 'african_scholar',
      allowed_formats: ['jpg', 'jpeg', 'png', 'webp', 'pdf'],
      transformation: [{ width: 1000, height: 1000, crop: 'limit' }]
    }
  });
} catch (error) {
  console.warn('Cloudinary Storage fallback to disk:', error.message);
  const uploadDir = path.join(__dirname, '../../uploads');
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }
  storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => {
      const safeExt = ALLOWED_MIME_TO_EXT[file.mimetype] || '';
      cb(null, `${Date.now()}-${crypto.randomUUID()}${safeExt}`);
    }
  });
}

const fileFilter = (req, file, cb) => {
  if (!ALLOWED_MIME_TO_EXT[file.mimetype]) {
    return cb(new Error('Unsupported file type. Allowed formats: JPG, PNG, WebP, and PDF.'));
  }
  return cb(null, true);
};

const upload = multer({
  storage: storage,
  fileFilter,
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

module.exports = upload;
