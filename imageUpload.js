import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import Logger from './logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, '..', '..', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Create logger for image uploads
const uploadLogger = new Logger('image-upload');

// Configure multer storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    // Generate unique filename with timestamp
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    const filename = file.fieldname + '-' + uniqueSuffix + ext;
    cb(null, filename);
  }
});

// File filter to allow only images
const fileFilter = (req, file, cb) => {
  // Accept only image files
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    uploadLogger.warn('Invalid file type attempted for upload', {
      mimetype: file.mimetype,
      originalname: file.originalname
    });
    cb(new Error('Only image files are allowed'), false);
  }
};

// Create multer upload instance with limits
const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
    files: 1 // Only allow one file at a time
  }
});

// Middleware to handle image upload errors
const handleUploadError = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      uploadLogger.warn('File too large', {
        fileSize: req.file?.size,
        limit: '5MB'
      });
      return res.status(400).json({
        error: 'File too large',
        message: 'Image must be smaller than 5MB'
      });
    }
    if (err.code === 'LIMIT_FILE_COUNT') {
      uploadLogger.warn('Too many files', {
        fileCount: req.files?.length
      });
      return res.status(400).json({
        error: 'Too many files',
        message: 'Only one image can be uploaded at a time'
      });
    }
    uploadLogger.error('Multer error', {
      error: err.message,
      code: err.code
    });
    return res.status(400).json({
      error: 'Upload error',
      message: err.message
    });
  } else if (err) {
    uploadLogger.error('Upload error', {
      error: err.message
    });
    return res.status(400).json({
      error: 'Upload error',
      message: err.message
    });
  }
  next();
};

// Function to delete uploaded file
const deleteUploadedImage = (filename) => {
  try {
    const filePath = path.join(uploadsDir, filename);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      uploadLogger.info('Deleted uploaded image', { filename });
    }
  } catch (error) {
    uploadLogger.error('Error deleting uploaded image', {
      error: error.message,
      filename
    });
  }
};

export { upload, handleUploadError, deleteUploadedImage };