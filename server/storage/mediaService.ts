import multer from 'multer';
import { Request } from 'express';
import { uploadToLinode, deleteFromLinode, UploadedFile } from './linode';

// Configure multer for memory storage
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 1024 * 1024 * 1024, // 1GB limit for media files
    files: 5, // Maximum 5 files per upload
  },
  fileFilter: (req, file, cb) => {
    // Allow images and videos
    if (file.mimetype.startsWith('image/') || file.mimetype.startsWith('video/')) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only images and videos are allowed.'));
    }
  },
});

export interface MediaUploadResult {
  files: UploadedFile[];
  error?: string;
}

export async function handleMediaUpload(req: Request): Promise<MediaUploadResult> {
  try {
    let filesToUpload: Express.Multer.File[] = [];

    // Handle both single file (req.file) and multiple files (req.files)
    if (req.file) {
      // Single file upload
      filesToUpload = [req.file];
    } else if (req.files && Array.isArray(req.files)) {
      // Multiple files upload
      filesToUpload = req.files as Express.Multer.File[];
    } else {
      throw new Error('No files uploaded');
    }

    const uploadPromises = filesToUpload.map((file) => uploadToLinode(file));
    const uploadedFiles = await Promise.all(uploadPromises);

    return {
      files: uploadedFiles,
    };
  } catch (error) {
    console.error('Error uploading media:', error);
    return {
      files: [],
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    };
  }
}

export async function deleteMedia(filename: string): Promise<void> {
  await deleteFromLinode(filename);
}

export { upload };
