import { apiClient } from './api'

export interface Message {
    id: string
    sender_id: string
    recipient_id: string
    content: string
    read: boolean
    read_at?: string
    attachment_url?: string
    attachment_type?: string
    attachment_name?: string
    edited?: boolean
    edited_at?: string
    created_at: string
    updated_at: string
}

export interface MessageCreate {
    sender_id: string
    recipient_id: string
    content: string
    attachment_url?: string
    attachment_type?: string
    attachment_name?: string
}

export interface MessageUpdate {
    content: string
}

export interface AttachmentUploadResponse {
    url: string
    type: string
    name: string
    size: number
}

export interface TypingStatusUpdate {
    conversation_id: string
    user_id: string
    is_typing: boolean
}

export const messagesAPI = {
    getAll: (userId?: string, conversationWith?: string): Promise<Message[]> => {
        const params = new URLSearchParams()
        if (userId) params.append('user_id', userId)
        if (conversationWith) params.append('conversation_with', conversationWith)
        return apiClient(`/messages?${params.toString()}`)
    },

    getById: (id: string): Promise<Message> => apiClient(`/messages/${id}`),

    create: (message: MessageCreate): Promise<Message> =>
        apiClient('/messages', { method: 'POST', body: JSON.stringify(message) }),

    markAsRead: (id: string): Promise<Message> =>
        apiClient(`/messages/${id}/read`, { method: 'PUT' }),

    update: (id: string, message: MessageUpdate): Promise<Message> =>
        apiClient(`/messages/${id}`, { method: 'PUT', body: JSON.stringify(message) }),

    delete: async (id: string): Promise<void> => {
        await apiClient(`/messages/${id}`, { method: 'DELETE' })
    },

    uploadAttachment: (file: File): Promise<AttachmentUploadResponse> => {
        const formData = new FormData()
        formData.append('file', file)
        return apiClient('/messages/upload', { method: 'POST', body: formData })
    },

    getTypingStatus: (conversationId: string): Promise<{ isTyping: boolean; userId?: string }> =>
        apiClient(`/messages/typing/${conversationId}`),

    updateTypingStatus: (status: TypingStatusUpdate): Promise<{ success: boolean }> =>
        apiClient('/messages/typing', { method: 'POST', body: JSON.stringify(status) })
}
