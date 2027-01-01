import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';

export const generateCsrfToken = () => crypto.randomBytes(24).toString('hex');

export const setCsrfCookie = (res: Response) => {
    const token = generateCsrfToken();
    res.cookie('csrfToken', token, {
        httpOnly: false, // must be readable by frontend
        secure: process.env.NODE_ENV === 'production',
        sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    return token;
};

// These start or renew a session, so the caller may not have a token yet
const exemptPaths = ['/api/auth/login', '/api/auth/register', '/api/auth/refresh'];

// Require CSRF token for unsafe methods
export const requireCsrf = (req: Request, res: Response, next: NextFunction) => {
    const method = req.method.toUpperCase();
    if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return next();
    if (exemptPaths.includes(req.path)) return next();
    const cookieToken = req.cookies?.csrfToken;
    const headerToken = req.headers['x-csrf-token'];
    if (!cookieToken || !headerToken || cookieToken !== headerToken) {
        return res.status(403).json({ error: 'CSRF token invalid or missing' });
    }
    return next();
};


