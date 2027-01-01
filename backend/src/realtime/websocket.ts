import { WebSocket, WebSocketServer } from 'ws';
import { Server as HTTPServer } from 'http';
import { IncomingMessage } from 'http';
import jwt from 'jsonwebtoken';
import pool from '../database/db';

type AuthenticatedWebSocket = WebSocket & {
  userId?: string;
  userName?: string;
  isAlive?: boolean;
};

// A database row that belongs to a family
interface FamilyRecord {
  family_id?: string | null;
}

interface WebSocketMessage {
  type: string;
  payload?: unknown;
  userId?: string;
  userName?: string;
}

class WebSocketManager {
  private wss: WebSocketServer | null = null;
  private clients: Map<string, Set<AuthenticatedWebSocket>> = new Map();
  private heartbeatInterval: NodeJS.Timeout | null = null;

  initialize(server: HTTPServer, allowedOrigins: string[]): void {
    this.wss = new WebSocketServer({
      server,
      path: '/ws',
      // Browsers send cookies with cross-site WebSocket requests and CORS does not apply to them
      verifyClient: ({ origin }: { origin?: string }) => !origin || allowedOrigins.includes(origin)
    });

    this.wss.on('connection', (ws: AuthenticatedWebSocket, request: IncomingMessage) => {
      const user = this.authenticate(request);
      if (!user) {
        ws.close(1008, 'Not authenticated');
        return;
      }

      ws.isAlive = true;
      ws.userId = user.id;
      ws.userName = user.name || 'Unknown';
      this.addClient(user.id, ws);
      console.log(`User ${ws.userName} (${ws.userId}) connected via WebSocket`);

      // Heartbeat response
      ws.on('pong', () => {
        ws.isAlive = true;
      });

      // Handle incoming messages
      ws.on('message', (data: Buffer) => {
        try {
          const message: WebSocketMessage = JSON.parse(data.toString());
          this.handleMessage(ws, message);
        } catch (error) {
          console.error('Error parsing WebSocket message:', error);
        }
      });

      // Handle connection close
      ws.on('close', () => {
        if (ws.userId) {
          this.removeClient(ws.userId, ws);
          console.log(`User ${ws.userName} (${ws.userId}) disconnected`);
        }
      });

      // Handle errors
      ws.on('error', (error: Error) => {
        console.error('WebSocket error:', error);
      });

      // Send welcome message
      this.sendToClient(ws, {
        type: 'connected',
        payload: { message: 'Connected to Family Hub real-time server' }
      });
    });

    // Start heartbeat check
    this.startHeartbeat();

    console.log('WebSocket server initialized on /ws');
  }

  // Identity comes from the signed session cookie, never from what the client claims
  private authenticate(request: IncomingMessage): { id: string; name?: string } | null {
    const token = request.headers.cookie?.match(/(?:^|; )token=([^;]*)/)?.[1];
    const secret = process.env.JWT_SECRET;
    if (!token || !secret) return null;
    try {
      return jwt.verify(token, secret) as { id: string; name?: string };
    } catch {
      return null;
    }
  }

  private handleMessage(ws: AuthenticatedWebSocket, message: WebSocketMessage): void {
    switch (message.type) {
      case 'auth':
        // Already authenticated on connect; kept so existing clients get their reply
        this.sendToClient(ws, {
          type: 'auth_success',
          payload: { userId: ws.userId, userName: ws.userName }
        });
        break;

      case 'ping':
        // Respond to ping
        this.sendToClient(ws, { type: 'pong' });
        break;

      default:
        console.log('Unknown message type:', message.type);
    }
  }

  private addClient(userId: string, ws: AuthenticatedWebSocket): void {
    if (!this.clients.has(userId)) {
      this.clients.set(userId, new Set());
    }
    this.clients.get(userId)?.add(ws);
  }

  private removeClient(userId: string, ws: AuthenticatedWebSocket): void {
    const userClients = this.clients.get(userId);
    if (userClients) {
      userClients.delete(ws);
      if (userClients.size === 0) {
        this.clients.delete(userId);
      }
    }
  }

  private sendToClient(ws: AuthenticatedWebSocket, message: WebSocketMessage): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }

  // Broadcast to the current members of a family, optionally skipping the sender
  async broadcastToFamily(familyId: string | null | undefined, message: WebSocketMessage, exceptUserId?: string): Promise<void> {
    if (!familyId) return;
    try {
      const { rows } = await pool.query('SELECT user_id FROM user_families WHERE family_id = $1', [familyId]);
      for (const { user_id } of rows) {
        if (user_id !== exceptUserId) this.broadcastToUser(user_id, message);
      }
    } catch (error) {
      console.error('Error broadcasting to family:', error);
    }
  }

  // Broadcast to specific user (all their devices)
  broadcastToUser(userId: string, message: WebSocketMessage): void {
    const userClients = this.clients.get(userId);
    if (userClients) {
      userClients.forEach((ws) => {
        this.sendToClient(ws, message);
      });
    }
  }

  // Broadcast specific event types
  broadcastTaskUpdate(task: FamilyRecord, action: 'created' | 'updated' | 'deleted', userId?: string): Promise<void> {
    const message: WebSocketMessage = {
      type: 'task_update',
      payload: { task, action },
      userId
    };

    return this.broadcastToFamily(task.family_id, message, userId);
  }

  broadcastEventUpdate(event: FamilyRecord, action: 'created' | 'updated' | 'deleted', userId?: string): Promise<void> {
    const message: WebSocketMessage = {
      type: 'event_update',
      payload: { event, action },
      userId
    };

    return this.broadcastToFamily(event.family_id, message, userId);
  }

  broadcastShoppingUpdate(item: FamilyRecord, action: 'created' | 'updated' | 'deleted', userId?: string): Promise<void> {
    const message: WebSocketMessage = {
      type: 'shopping_update',
      payload: { item, action },
      userId
    };

    return this.broadcastToFamily(item.family_id, message, userId);
  }

  broadcastMealUpdate(meal: FamilyRecord, action: 'created' | 'updated' | 'deleted', userId?: string): Promise<void> {
    const message: WebSocketMessage = {
      type: 'meal_update',
      payload: { meal, action },
      userId
    };

    return this.broadcastToFamily(meal.family_id, message, userId);
  }

  broadcastMessageNotification(message: unknown, recipientId: string): void {
    this.broadcastToUser(recipientId, {
      type: 'new_message',
      payload: { message }
    });
  }

  broadcastActivityLog(activity: FamilyRecord): Promise<void> {
    return this.broadcastToFamily(activity.family_id, {
      type: 'activity_log',
      payload: { activity }
    });
  }

  // Heartbeat to detect dead connections
  private startHeartbeat(): void {
    this.heartbeatInterval = setInterval(() => {
      this.clients.forEach((userClients) => {
        userClients.forEach((ws) => {
          if (ws.isAlive === false) {
            console.log(`Terminating dead connection for user ${ws.userName}`);
            ws.terminate();
            return;
          }

          ws.isAlive = false;
          ws.ping();
        });
      });
    }, 30000); // Check every 30 seconds
  }

  // Get connection stats
  getStats(): { totalConnections: number; uniqueUsers: number } {
    let totalConnections = 0;
    this.clients.forEach((userClients) => {
      totalConnections += userClients.size;
    });

    return {
      totalConnections,
      uniqueUsers: this.clients.size
    };
  }

  // Cleanup
  close(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
    }

    if (this.wss) {
      this.wss.close();
    }

    this.clients.clear();
    console.log('WebSocket server closed');
  }
}

// Export singleton instance
export const wsManager = new WebSocketManager();

