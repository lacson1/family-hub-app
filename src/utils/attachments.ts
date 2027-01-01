// Keep in step with backend/src/middleware/attachmentFilter.ts
export const ATTACHMENT_ACCEPT = '.jpg,.jpeg,.png,.gif,.webp,.pdf,.doc,.docx,.txt'

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp', 'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain']

// Why a file can't be attached, or undefined if it can
export const getAttachmentError = (file: File): string | undefined => {
    if (file.size > 10 * 1024 * 1024) return 'File size must be less than 10MB'
    if (!ALLOWED_TYPES.includes(file.type)) return 'Invalid file type. Only images and documents allowed.'
}
