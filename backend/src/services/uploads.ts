import { Response } from 'express';
import pool from '../database/db';
import type { AuthenticatedRequest } from '../middleware/auth';

// Record which family an uploaded file belongs to. Files without a record are never served.
export const recordUploads = async (familyId: string | undefined, urls: (string | null)[]): Promise<void> => {
    await pool.query(
        `INSERT INTO uploads (url, family_id)
        SELECT DISTINCT url, $2::uuid FROM unnest($1::text[]) AS url WHERE url IS NOT NULL`,
        [urls, familyId]
    );
};

// Serve an uploaded file to members of the family it belongs to. Membership is checked against the
// file's own family because image tags and links can't send the active-family header.
export const serveUpload = async (req: AuthenticatedRequest, res: Response) => {
    try {
        const file = decodeURIComponent(req.path).slice('/uploads'.length);
        const result = await pool.query(
            `SELECT 1 FROM uploads u
            JOIN user_families uf ON uf.family_id = u.family_id
            WHERE u.url = $1 AND uf.user_id = $2`,
            [`/uploads${file}`, req.user?.id]
        );
        if (result.rows.length === 0) return res.status(404).json({ error: 'File not found' });

        // Browsers may keep a copy but must check access again before showing it
        res.set({ 'Cache-Control': 'private, no-cache', 'X-Content-Type-Options': 'nosniff' });
        res.sendFile(file, { root: 'uploads', cacheControl: false }, err => {
            if (err && !res.headersSent) res.status(404).json({ error: 'File not found' });
        });
    } catch (error) {
        if (error instanceof URIError) return res.status(400).json({ error: 'Invalid file path' });
        console.error('Error serving upload:', error);
        res.status(500).json({ error: 'Failed to load file' });
    }
};
