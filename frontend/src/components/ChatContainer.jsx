import React from 'react';
import Message from './Message';

function ChatContainer({ messages, messagesEndRef }) {
  return (
    <div className="flex-1 overflow-y-auto bg-gray-900 px-6 py-4 space-y-4">
      {messages.length === 0 && (
        <div className="flex items-center justify-center h-full">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-gray-300 mb-4">
              Welcome to Streaming Chat
            </h2>
            <p className="text-gray-400">
              Ask anything and watch the AI's reasoning unfold in real-time!
            </p>
          </div>
        </div>
      )}

      {messages.map(message => (
        <Message key={message.id} message={message} />
      ))}

      <div ref={messagesEndRef} />
    </div>
  );
}

export default ChatContainer;
