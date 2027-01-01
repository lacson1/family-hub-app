import { Router, Response } from 'express';
import { body, query, validationResult } from 'express-validator';
import pool from '../database/db';
import { requireFamily, type FamilyRequest } from '../middleware/family';
import { wsManager } from '../realtime/websocket';

const router = Router();

// Every route here is scoped to the caller's active family
router.use(requireFamily);

// Get recent activity logs
router.get(
    '/',
    [
        query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
        query('user_id').optional().trim(),
        query('entity_type').optional().trim(),
    ],
    async (req: FamilyRequest, res: Response) => {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        try {
            const { limit = 50, user_id, entity_type } = req.query;

            const conditions = ['family_id = $1'];
            const params: unknown[] = [req.familyId];

            if (user_id) {
                params.push(user_id);
                conditions.push(`user_id = $${params.length}`);
            }

            if (entity_type) {
                params.push(entity_type);
                conditions.push(`entity_type = $${params.length}`);
            }

            params.push(limit);

            const result = await pool.query(
                `SELECT * FROM activity_log WHERE ${conditions.join(' AND ')} ORDER BY created_at DESC LIMIT $${params.length}`,
                params
            );
            res.json(result.rows);
        } catch (error) {
            console.error('Error fetching activity logs:', error);
            res.status(500).json({ error: 'Failed to fetch activity logs' });
        }
    }
);

// Create activity log
router.post(
    '/',
    [
        body('user_id').trim().notEmpty().withMessage('User ID is required'),
        body('user_name').optional().trim(),
        body('action_type').trim().notEmpty().withMessage('Action type is required'),
        body('entity_type').trim().notEmpty().withMessage('Entity type is required'),
        body('entity_id').optional().trim(),
        body('description').trim().notEmpty().withMessage('Description is required'),
        body('metadata').optional().isObject(),
    ],
    async (req: FamilyRequest, res: Response) => {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        try {
            const { user_id, user_name, action_type, entity_type, entity_id, description, metadata } = req.body;

            const result = await pool.query(
                `INSERT INTO activity_log 
                (user_id, user_name, action_type, entity_type, entity_id, description, metadata, family_id) 
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8) 
                RETURNING *`,
                [user_id, user_name || null, action_type, entity_type, entity_id || null, description, metadata ? JSON.stringify(metadata) : null, req.familyId]
            );

            const activity = result.rows[0];

            // Broadcast activity to connected members of the family
            await wsManager.broadcastActivityLog(activity);

            res.status(201).json(activity);
        } catch (error) {
            console.error('Error creating activity log:', error);
            res.status(500).json({ error: 'Failed to create activity log' });
        }
    }
);

// Delete old activity logs (cleanup)
router.delete(
    '/cleanup',
    [
        query('days').optional().isInt({ min: 1, max: 365 }).toInt(),
    ],
    async (req: FamilyRequest, res: Response) => {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        try {
            const { days = 30 } = req.query;

            const result = await pool.query(
                `DELETE FROM activity_log 
                WHERE family_id = $1 AND created_at < NOW() - INTERVAL '${days} days' 
                RETURNING id`,
                [req.familyId]
            );

            res.json({
                message: `Deleted ${result.rowCount} activity logs older than ${days} days`,
                count: result.rowCount
            });
        } catch (error) {
            console.error('Error cleaning up activity logs:', error);
            res.status(500).json({ error: 'Failed to cleanup activity logs' });
        }
    }
);

// Helper function to log activities (can be imported by other routes)
export const logActivity = async (
    familyId: string,
    userId: string,
    userName: string,
    actionType: string,
    entityType: string,
    entityId: string | null,
    description: string,
    metadata?: unknown
): Promise<void> => {
    try {
        const result = await pool.query(
            `INSERT INTO activity_log 
            (user_id, user_name, action_type, entity_type, entity_id, description, metadata, family_id) 
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8) 
            RETURNING *`,
            [userId, userName, actionType, entityType, entityId, description, metadata ? JSON.stringify(metadata) : null, familyId]
        );

        // Broadcast to WebSocket clients
        await wsManager.broadcastActivityLog(result.rows[0]);
    } catch (error) {
        console.error('Error logging activity:', error);
        // Don't throw error - logging should not break main functionality
    }
};

export default router;

