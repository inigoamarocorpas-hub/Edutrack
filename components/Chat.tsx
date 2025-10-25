import React, { useState, useEffect, useRef } from 'react';
import { ChatMessage } from '../types';

interface ChatProps {
    messages: ChatMessage[];
    currentUserId: string;
    onSendMessage: (text: string) => void;
    placeholder: string;
    buttonText: string;
}

const formatChatTime = (timestamp: number) => {
    return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export const Chat: React.FC<ChatProps> = ({ messages, currentUserId, onSendMessage, placeholder, buttonText }) => {
    const [input, setInput] = useState('');
    const messagesEndRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (input.trim()) {
            onSendMessage(input.trim());
            setInput('');
        }
    };

    return (
        <div className="flex flex-col h-full bg-gray-50 rounded-lg">
            <div className="flex-grow p-4 overflow-y-auto space-y-4">
                {messages.length === 0 ? (
                    <p className="text-center text-sm text-gray-500">No messages yet. Start the conversation!</p>
                ) : (
                    messages.map(msg => {
                        const isCurrentUser = msg.senderId === currentUserId;
                        const isTeacher = msg.senderId === 'teacher';
                        const messageDate = new Date(msg.timestamp);

                        return (
                            <div key={msg.id} className={`flex items-end gap-2 ${isCurrentUser ? 'justify-end' : 'justify-start'}`}>
                                <div className={`flex flex-col max-w-xs md:max-w-md ${isCurrentUser ? 'items-end' : 'items-start'}`}>
                                    <div className={`px-4 py-2 rounded-lg shadow-sm ${
                                        isCurrentUser 
                                            ? 'bg-sky-500 text-white rounded-br-none' 
                                            : isTeacher 
                                            ? 'bg-yellow-200 text-yellow-900 rounded-bl-none'
                                            : 'bg-white text-gray-800 border border-gray-200 rounded-bl-none'
                                    }`}>
                                        {!isCurrentUser && (
                                            <p className={`text-xs font-bold mb-1 ${isTeacher ? 'text-yellow-800' : 'text-sky-600'}`}>{msg.senderName}</p>
                                        )}
                                        <p className="text-sm break-words">{msg.text}</p>
                                    </div>
                                    <p className="text-xs text-gray-400 mt-1" title={messageDate.toLocaleString()}>{formatChatTime(msg.timestamp)}</p>
                                </div>
                            </div>
                        )
                    })
                )}
                 <div ref={messagesEndRef} />
            </div>
            <form onSubmit={handleSubmit} className="p-4 border-t bg-white rounded-b-lg flex-shrink-0">
                <div className="flex items-center gap-2">
                    <input
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder={placeholder}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-1 focus:ring-sky-500"
                        autoComplete="off"
                    />
                    <button type="submit" className="px-4 py-2 bg-sky-500 text-white font-semibold rounded-md hover:bg-sky-600 transition disabled:bg-gray-400" disabled={!input.trim()}>
                        {buttonText}
                    </button>
                </div>
            </form>
        </div>
    );
};