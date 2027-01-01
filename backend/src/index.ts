import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import http from 'http';
import cookieParser from 'cookie-parser';
import { requireAuth } from './middleware/auth';
import { announceChanges } from './middleware/announceChanges';
import { requireCsrf } from './middleware/csrf';
import { apiLimiter, signInLimiter } from './middleware/rateLimit';
import { initDatabase } from './database/init';
import { wsManager } from './realtime/websocket';
import { startReminderJobs } from './jobs/reminders';
import { startRecurringTaskJobs } from './jobs/recurringTasks';
import { startEventRemindersCron, startRecurringEventsCron } from './jobs/eventReminders';
import tasksRouter from './routes/tasks';
import eventsRouter from './routes/events';
import familyMembersRouter from './routes/familyMembers';
import shoppingItemsRouter from './routes/shoppingItems';
import mealsRouter from './routes/meals';
import familyRelationshipsRouter from './routes/familyRelationships';
import transactionsRouter from './routes/transactions';
import budgetsRouter from './routes/budgets';
import notificationsRouter from './routes/notifications';
import notificationsTestRouter from './routes/notifications-test';
import notificationPreferencesRouter from './routes/notification-preferences';
import contactsRouter from './routes/contacts';
import authRouter from './routes/auth';
import familiesRouter from './routes/families';
import messagesRouter from './routes/messages';
import activityLogRouter from './routes/activityLog';
import dashboardRouter from './routes/dashboard';
import analyticsRouter from './routes/analytics';
import uploadRouter from './routes/upload';
import pushRouter from './routes/push';
import { serveUpload } from './services/uploads';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;
const allowedOrigins = process.env.CORS_ORIGIN?.split(',').map(o => o.trim()) || ['http://localhost:5173', 'https://family-hub-app-t7ea-8l1ssm5sk-lacs-projects-650efe27.vercel.app'];

// Hosts put a proxy in front of the app, so the caller's address comes from the proxy's header
app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS ?? (process.env.NODE_ENV === 'production' ? 1 : 0)));

// Middleware
app.use(cookieParser());
app.use(cors({
    origin: allowedOrigins,
    credentials: true,
}));
app.use(express.json());

// Health check endpoint
app.get('/api/health', (req: Request, res: Response) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use(apiLimiter);
app.use('/api/auth/login', signInLimiter);
app.use(requireCsrf);

// Routes
app.use('/api/tasks', requireAuth, announceChanges('task_update'), tasksRouter);
app.use('/api/events', requireAuth, announceChanges('event_update'), eventsRouter);
app.use('/api/family-members', requireAuth, familyMembersRouter);
app.use('/api/shopping-items', requireAuth, announceChanges('shopping_update'), shoppingItemsRouter);
app.use('/api/meals', requireAuth, announceChanges('meal_update'), mealsRouter);
app.use('/api/family-relationships', requireAuth, familyRelationshipsRouter);
app.use('/api/transactions', requireAuth, transactionsRouter);
app.use('/api/budgets', requireAuth, budgetsRouter);
app.use('/api/notifications', requireAuth, notificationsRouter);
app.use('/api/notifications-test', requireAuth, notificationsTestRouter);
app.use('/api/notification-preferences', requireAuth, notificationPreferencesRouter);
app.use('/api/contacts', requireAuth, contactsRouter);
app.use('/api/auth', authRouter);
app.use('/api/families', familiesRouter);
app.use('/api/messages', requireAuth, messagesRouter);
app.use('/api/activity-log', requireAuth, activityLogRouter);
app.use('/api/dashboard', requireAuth, dashboardRouter);
app.use('/api/analytics', requireAuth, analyticsRouter);
app.use('/api/upload', requireAuth, uploadRouter);
app.use('/api/push', requireAuth, pushRouter);

// Serve uploaded files to members of the family they belong to
app.get('/uploads/*', requireAuth, serveUpload);

// Error handling middleware
// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
    console.error(err.stack);
    res.status(500).json({ error: 'Something went wrong!', message: err.message });
});

// Initialize database and start server
const startServer = async () => {
    try {
        await initDatabase();
        console.log('Database initialized successfully');

        // Create HTTP server
        const server = http.createServer(app);

        // Initialize WebSocket server
        wsManager.initialize(server, allowedOrigins);
        console.log('WebSocket server initialized');

        // Start cron jobs
        startReminderJobs();
        startRecurringTaskJobs();
        startEventRemindersCron();
        startRecurringEventsCron();
        console.log('Cron jobs started');

        // Start server
        server.listen(PORT, () => {
            console.log(`Server is running on port ${PORT}`);
            console.log(`WebSocket server available at ws://localhost:${PORT}/ws`);
        });

        // Graceful shutdown
        process.on('SIGTERM', () => {
            console.log('SIGTERM signal received: closing HTTP server');
            wsManager.close();
            server.close(() => {
                console.log('HTTP server closed');
            });
        });
    } catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
};

startServer();

