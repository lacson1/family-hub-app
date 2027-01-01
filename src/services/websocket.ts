// The server that answers API calls also serves the WebSocket
const WS_URL = import.meta.env.VITE_WS_URL ||
    new URL('/ws', new URL(import.meta.env.VITE_API_URL || 'http://localhost:3001/api', window.location.href)).href.replace(/^http/, 'ws');

type MessageHandler = (data: unknown) => void;

interface WebSocketMessage {
    type: string;
    payload?: unknown;
}

class WebSocketClient {
    private ws: WebSocket | null = null;
    private reconnectAttempts = 0;
    private shouldReconnect = false;
    private reconnectTimer: number | null = null;
    private reconnectDelay = 1000; // Start with 1 second
    private maxReconnectDelay = 30000; // Max 30 seconds
    private messageHandlers: Map<string, Set<MessageHandler>> = new Map();
    private isConnecting = false;
    private pingInterval: number | null = null;

    connect(): void {
        if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
            return;
        }

        if (this.isConnecting) {
            return;
        }

        this.shouldReconnect = true;
        this.isConnecting = true;

        try {
            this.ws = new WebSocket(WS_URL);

            this.ws.onopen = () => {
                this.isConnecting = false;

                // Start ping to keep connection alive
                this.startPing();
            };

            this.ws.onmessage = (event) => {
                try {
                    const message: WebSocketMessage = JSON.parse(event.data);
                    // Only an accepted connection counts: a rejected one also opens before it is closed
                    if (message.type === 'connected') this.reconnectAttempts = 0;
                    this.handleMessage(message);
                } catch (error) {
                    console.error('Error parsing WebSocket message:', error);
                }
            };

            this.ws.onerror = (error) => {
                console.error('WebSocket error:', error);
                this.isConnecting = false;
            };

            this.ws.onclose = () => {
                this.isConnecting = false;
                this.stopPing();
                this.attemptReconnect();
            };
        } catch (error) {
            console.error('Error creating WebSocket:', error);
            this.isConnecting = false;
            this.attemptReconnect();
        }
    }

    disconnect(): void {
        this.stopPing();

        this.shouldReconnect = false;
        if (this.reconnectTimer !== null) clearTimeout(this.reconnectTimer);
        this.reconnectAttempts = 0;

        if (this.ws) {
            this.ws.onopen = this.ws.onmessage = this.ws.onerror = this.ws.onclose = null;
            this.ws.close();
            this.ws = null;
        }

        this.isConnecting = false;
    }

    private attemptReconnect(): void {
        if (!this.shouldReconnect) return;

        this.reconnectAttempts++;

        // Exponential backoff
        const delay = Math.min(
            this.reconnectDelay * Math.pow(1.5, this.reconnectAttempts - 1),
            this.maxReconnectDelay
        );

        this.reconnectTimer = window.setTimeout(() => this.connect(), delay);
    }

    private startPing(): void {
        this.stopPing();

        // Send ping every 25 seconds
        this.pingInterval = window.setInterval(() => {
            this.send({ type: 'ping' });
        }, 25000);
    }

    private stopPing(): void {
        if (this.pingInterval !== null) {
            clearInterval(this.pingInterval);
            this.pingInterval = null;
        }
    }

    send(message: WebSocketMessage): void {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify(message));
        } else {
            console.warn('WebSocket not connected, message not sent:', message);
        }
    }

    subscribe(eventType: string, handler: MessageHandler): () => void {
        if (!this.messageHandlers.has(eventType)) {
            this.messageHandlers.set(eventType, new Set());
        }

        this.messageHandlers.get(eventType)!.add(handler);

        // Return unsubscribe function
        return () => {
            const handlers = this.messageHandlers.get(eventType);
            if (handlers) {
                handlers.delete(handler);
            }
        };
    }

    private handleMessage(message: WebSocketMessage): void {
        const handlers = this.messageHandlers.get(message.type);

        if (handlers && handlers.size > 0) {
            handlers.forEach(handler => handler(message.payload));
        }

        // Also call wildcard handlers
        const wildcardHandlers = this.messageHandlers.get('*');
        if (wildcardHandlers && wildcardHandlers.size > 0) {
            wildcardHandlers.forEach(handler => handler(message));
        }
    }

    isConnected(): boolean {
        return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
    }

    getConnectionState(): string {
        if (!this.ws) return 'CLOSED';

        switch (this.ws.readyState) {
            case WebSocket.CONNECTING: return 'CONNECTING';
            case WebSocket.OPEN: return 'OPEN';
            case WebSocket.CLOSING: return 'CLOSING';
            case WebSocket.CLOSED: return 'CLOSED';
            default: return 'UNKNOWN';
        }
    }
}

// Export singleton instance
export const wsClient = new WebSocketClient();
