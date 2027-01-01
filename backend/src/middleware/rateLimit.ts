import rateLimit, { ipKeyGenerator } from 'express-rate-limit';

// Every request, per address. Generous, because a whole family often shares one address.
export const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: Number(process.env.RATE_LIMIT_PER_MINUTE) || 600,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests. Please try again in a minute.' },
});

// Failed sign-ins, per address and email, to slow down password guessing
export const signInLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: req => `${ipKeyGenerator(req.ip || '')}|${String(req.body?.email || '').trim().toLowerCase()}`,
    message: { error: 'Too many failed attempts. Please try again in 15 minutes.' },
});
