import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import ToolCallBlock from './ToolCallBlock';

function Message({ message }) {
  const isUser = message.role === 'user';
  const isAssistant = message.role === 'assistant';

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-2xl ${
          isUser
            ? 'bg-blue-600 text-white rounded-lg'
            : 'bg-gray-800 text-gray-100 rounded-lg'
        } p-4`}
      >
        {isUser && (
          <p className="text-sm font-semibold mb-2 opacity-75">You</p>
        )}

        {isAssistant && (
          <p className="text-sm font-semibold mb-2 opacity-75">Assistant</p>
        )}

        {message.content && (
          <div className="prose prose-invert max-w-none">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                h1: ({ node, ...props }) => (
                  <h1 className="text-2xl font-bold mt-4 mb-2" {...props} />
                ),
                h2: ({ node, ...props }) => (
                  <h2 className="text-xl font-bold mt-3 mb-2" {...props} />
                ),
                h3: ({ node, ...props }) => (
                  <h3 className="text-lg font-bold mt-2 mb-1" {...props} />
                ),
                p: ({ node, ...props }) => (
                  <p className="mb-2" {...props} />
                ),
                ul: ({ node, ...props }) => (
                  <ul className="list-disc list-inside mb-2" {...props} />
                ),
                ol: ({ node, ...props }) => (
                  <ol className="list-decimal list-inside mb-2" {...props} />
                ),
                code: ({ node, inline, ...props }) =>
                  inline ? (
                    <code
                      className="bg-gray-700 px-1 py-0.5 rounded text-sm"
                      {...props}
                    />
                  ) : (
                    <code
                      className="block bg-gray-700 p-2 rounded my-2 overflow-x-auto"
                      {...props}
                    />
                  ),
              }}
              data-testid="assistant-message-text"
            >
              {message.content}
            </ReactMarkdown>
          </div>
        )}

        {message.error && (
          <div className="bg-red-900 border border-red-700 text-red-100 px-3 py-2 rounded mt-2">
            {message.content}
          </div>
        )}

        {message.toolCalls && message.toolCalls.length > 0 && (
          <div className="mt-4 space-y-2">
            {message.toolCalls.map(toolCall => (
              <ToolCallBlock key={toolCall.id} toolCall={toolCall} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default Message;
