import type { Request } from 'express';
import type { FileFilterCallback } from 'multer';
import path from 'path';

const ALLOWED_TYPES: Record<string, string[]> = {
    '.jpg': ['image/jpeg', 'image/jpg'],
    '.jpeg': ['image/jpeg', 'image/jpg'],
    '.png': ['image/png'],
    '.gif': ['image/gif'],
    '.webp': ['image/webp'],
    '.pdf': ['application/pdf'],
    '.doc': ['application/msword'],
    '.docx': ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    '.txt': ['text/plain'],
};

// Accept the images and documents that can be attached to messages and events
export const attachmentFilter = (req: Request, file: Express.Multer.File, cb: FileFilterCallback) => {
    // Multer reads names as latin1, which garbles accented letters
    file.originalname = Buffer.from(file.originalname, 'latin1').toString('utf8');
    if (ALLOWED_TYPES[path.extname(file.originalname).toLowerCase()]?.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Invalid file type. Only images and documents are allowed.'));
    }
};
