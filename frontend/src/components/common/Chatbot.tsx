import { useState, useRef, useEffect } from 'react';
import { Bot, Send, X, Trash2, MessageSquare, Loader2 } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getChatHistory, clearChatHistory } from '../../services/chatbot';
import type { ChatMessage } from '../../services/chatbot';
import { toast } from 'react-toastify';
import ReactMarkdown from 'react-markdown';

const Chatbot = () => {
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState('');
    const [isStreaming, setIsStreaming] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const queryClient = useQueryClient();

    const { data: historyData, isLoading } = useQuery({
        queryKey: ['chatHistory'],
        queryFn: getChatHistory,
        enabled: isOpen, // Only fetch when opened
    });

    useEffect(() => {
        if (historyData?.history) {
            // Filter out system prompts from UI
            setMessages(historyData.history.filter(m => m.role !== 'system'));
        }
    }, [historyData]);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, isStreaming]);

    const clearMutation = useMutation({
        mutationFn: clearChatHistory,
        onSuccess: () => {
            setMessages([]);
            queryClient.invalidateQueries({ queryKey: ['chatHistory'] });
            toast.success('Chat history cleared');
        }
    });

    const handleSend = async () => {
        if (!input.trim() || isStreaming) return;

        const userMsg = input.trim();
        setInput('');

        // Optimistic UI
        setMessages(prev => [...prev, { role: 'user', content: userMsg }]);

        setIsStreaming(true);
        // Add a placeholder for the assistant's streaming response
        setMessages(prev => [...prev, { role: 'assistant', content: '' }]);

        try {
            // Get token for fetch
            const token = localStorage.getItem('access_token');
            const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';

            const response = await fetch(`${apiUrl}/chatbot/stream`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ message: userMsg })
            });

            if (!response.ok) throw new Error('Failed to stream response');

            const reader = response.body?.getReader();
            const decoder = new TextDecoder('utf-8');

            if (reader) {
                while (true) {
                    const { done, value } = await reader.read();
                    if (done) break;

                    const chunk = decoder.decode(value, { stream: true });
                    const lines = chunk.split('\n');

                    for (const line of lines) {
                        if (line.startsWith('data: ')) {
                            const data = line.substring(6);
                            if (data === '[DONE]') {
                                break;
                            }

                            // Update the last message (the assistant's response)
                            setMessages(prev => {
                                const newMessages = [...prev];
                                const lastIndex = newMessages.length - 1;
                                newMessages[lastIndex] = {
                                    ...newMessages[lastIndex],
                                    content: newMessages[lastIndex].content + data
                                };
                                return newMessages;
                            });
                        }
                    }
                }
            }
        } catch (error) {
            console.error('Streaming error:', error);
            setMessages(prev => {
                const newMessages = [...prev];
                const lastIndex = newMessages.length - 1;
                newMessages[lastIndex] = {
                    ...newMessages[lastIndex],
                    content: "Sorry, I encountered an error. Please try again."
                };
                return newMessages;
            });
            toast.error("Error communicating with AI Assistant");
        } finally {
            setIsStreaming(false);
            queryClient.invalidateQueries({ queryKey: ['chatHistory'] });
        }
    };

    return (
        <>
            {/* Floating Action Button */}
            <button
                onClick={() => setIsOpen(!isOpen)}
                className={`fixed bottom-6 right-6 p-4 rounded-full shadow-lg transition-transform hover:scale-110 z-50 flex items-center justify-center ${isOpen ? 'bg-gray-800 hover:bg-gray-900' : 'bg-indigo-600 hover:bg-indigo-700'} text-white`}
            >
                {isOpen ? <X className="w-6 h-6" /> : <MessageSquare className="w-6 h-6" />}
            </button>

            {/* Chat Interface */}
            {isOpen && (
                <div className="fixed bottom-24 right-6 w-96 max-w-[calc(100vw-3rem)] h-[500px] max-h-[80vh] bg-white rounded-2xl shadow-2xl border border-gray-200 flex flex-col overflow-hidden z-50 animate-in slide-in-from-bottom-5 duration-300">

                    {/* Header */}
                    <div className="bg-indigo-600 p-4 text-white flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Bot className="w-6 h-6" />
                            <div>
                                <h3 className="font-semibold text-sm">EduFlow Assistant</h3>
                                <p className="text-xs text-indigo-200">AI-powered support</p>
                            </div>
                        </div>
                        <button
                            onClick={() => clearMutation.mutate()}
                            disabled={clearMutation.isPending || isStreaming || messages.length === 0}
                            className="p-1.5 hover:bg-indigo-500 rounded-md transition-colors disabled:opacity-50"
                            title="Clear Chat History"
                        >
                            <Trash2 className="w-4 h-4" />
                        </button>
                    </div>

                    {/* Messages Area */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50/50">
                        {isLoading ? (
                            <div className="flex items-center justify-center h-full text-gray-400">
                                <Loader2 className="w-6 h-6 animate-spin" />
                            </div>
                        ) : messages.length === 0 ? (
                            <div className="flex flex-col items-center justify-center h-full text-center space-y-3 opacity-50">
                                <Bot className="w-12 h-12 text-gray-400" />
                                <p className="text-sm text-gray-500 max-w-[200px]">
                                    Hello! Ask me about your grades, schedule, or system features.
                                </p>
                            </div>
                        ) : (
                            messages.map((msg, i) => (
                                <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                    <div className={`max-w-[85%] rounded-2xl px-4 py-2 ${msg.role === 'user'
                                            ? 'bg-indigo-600 text-white rounded-tr-none'
                                            : 'bg-white border border-gray-200 text-gray-800 rounded-tl-none shadow-sm prose prose-sm prose-p:my-1 max-w-none'
                                        }`}>
                                        {msg.role === 'user' ? (
                                            msg.content
                                        ) : (
                                            <ReactMarkdown className="break-words">
                                                {msg.content}
                                            </ReactMarkdown>
                                        )}
                                    </div>
                                </div>
                            ))
                        )}
                        <div ref={messagesEndRef} />
                    </div>

                    {/* Input Area */}
                    <div className="p-4 bg-white border-t border-gray-100">
                        <form
                            onSubmit={(e) => { e.preventDefault(); handleSend(); }}
                            className="flex items-center gap-2"
                        >
                            <input
                                type="text"
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                placeholder="Type a message..."
                                disabled={isStreaming}
                                className="flex-1 rounded-full border border-gray-300 px-4 py-2 text-sm focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 disabled:bg-gray-50"
                            />
                            <button
                                type="submit"
                                disabled={!input.trim() || isStreaming}
                                className="p-2 bg-indigo-600 text-white rounded-full hover:bg-indigo-700 disabled:opacity-50 disabled:hover:bg-indigo-600 transition-colors"
                            >
                                <Send className="w-4 h-4 -ml-0.5 mt-0.5" />
                            </button>
                        </form>
                    </div>

                </div>
            )}
        </>
    );
};

export default Chatbot;
