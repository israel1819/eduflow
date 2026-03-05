import apiClient from '../utils/axios';

export interface ChatMessage {
    role: 'user' | 'assistant' | 'system';
    content: string;
}

export const sendMessage = async (message: string): Promise<{ reply: string }> => {
    const response = await apiClient.post('/chatbot/message', { message });
    return response.data;
};

export const getChatHistory = async (): Promise<{ history: ChatMessage[] }> => {
    const response = await apiClient.get('/chatbot/history');
    return response.data;
};

export const clearChatHistory = async (): Promise<void> => {
    await apiClient.delete('/chatbot/history');
};
