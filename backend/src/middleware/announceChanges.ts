import { Response, NextFunction } from 'express';
import { wsManager, type UpdateType } from '../realtime/websocket';
import { FamilyRequest } from './family';

const actions = { POST: 'created', PUT: 'updated', PATCH: 'updated', DELETE: 'deleted' } as const;

// After a successful write, tell the family's open pages which records to reload
export const announceChanges = (type: UpdateType) => (req: FamilyRequest, res: Response, next: NextFunction) => {
    const action = actions[req.method as keyof typeof actions];
    if (action) {
        res.on('finish', () => {
            if (res.statusCode < 400) wsManager.broadcastUpdate(type, req.familyId, action);
        });
    }
    next();
};
