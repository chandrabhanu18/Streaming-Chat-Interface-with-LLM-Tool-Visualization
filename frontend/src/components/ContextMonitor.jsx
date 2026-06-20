import React from 'react';

function ContextMonitor({ totalTokens, messageTokenCounts, messages, onCompress }) {
  const MAX_CONTEXT_TOKENS = 8000;
  const WARNING_THRESHOLD = 0.8;
  const tokenPercentage = (totalTokens / MAX_CONTEXT_TOKENS) * 100;
  const isWarning = tokenPercentage > WARNING_THRESHOLD * 100;

  const getStatusColor = () => {
    if (tokenPercentage > 100) return 'bg-red-900 border-red-700';
    if (isWarning) return 'bg-yellow-900 border-yellow-700';
    return 'bg-gray-800 border-gray-700';
  };

  return (
    <div className="w-80 bg-gray-800 border-l border-gray-700 overflow-y-auto flex flex-col">
      <div className="sticky top-0 bg-gray-800 border-b border-gray-700 p-4">
        <h2 className="font-bold text-white text-lg mb-4">Context Monitor</h2>

        <div
          data-testid="context-monitor"
          className={`border rounded p-4 ${getStatusColor()} transition-colors`}
        >
          <div className="flex justify-between items-center mb-2">
            <span className="text-white font-semibold">Token Count</span>
            <span
              data-testid="total-tokens"
              className="text-2xl font-bold text-white"
            >
              {totalTokens}
            </span>
          </div>
          <div className="text-xs opacity-75 mb-3">
            {totalTokens} / {MAX_CONTEXT_TOKENS} tokens
          </div>

          <div className="w-full bg-gray-900 bg-opacity-50 rounded h-2 overflow-hidden">
            <div
              className={`h-full transition-all ${
                isWarning
                  ? 'bg-yellow-500'
                  : tokenPercentage > 100
                  ? 'bg-red-500'
                  : 'bg-green-500'
              }`}
              style={{ width: `${Math.min(tokenPercentage, 100)}%` }}
            />
          </div>

          {isWarning && (
            <div className="mt-3 p-2 bg-yellow-900 bg-opacity-50 rounded text-xs text-yellow-200">
              ⚠️ Context limit approaching! Consider compressing the conversation.
            </div>
          )}

          {tokenPercentage > 100 && (
            <div className="mt-3 p-2 bg-red-900 bg-opacity-50 rounded text-xs text-red-200">
              🚨 Context limit exceeded! The next message may fail.
            </div>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4">
        <h3 className="font-semibold text-white mb-3 text-sm">Per-Message Tokens</h3>
        <div className="space-y-2">
          {messages.map((msg, idx) => {
            const tokens = messageTokenCounts[msg.id] || 0;
            return (
              <div key={msg.id} className="text-xs">
                <div className="flex justify-between mb-1">
                  <span className="opacity-75">
                    {msg.role === 'user' ? '👤 User' : '🤖 Assistant'} #{idx + 1}
                  </span>
                  <span className="font-semibold">{tokens}</span>
                </div>
                <div className="w-full bg-gray-700 rounded h-1">
                  <div
                    className="h-1 bg-blue-500 rounded transition-all"
                    style={{
                      width: `${Math.min((tokens / MAX_CONTEXT_TOKENS) * 100, 100)}%`,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="border-t border-gray-700 p-4">
        <button
          data-testid="compress-button"
          onClick={onCompress}
          disabled={messages.length === 0}
          className="w-full bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600 disabled:opacity-50 text-white font-semibold py-2 rounded transition-colors text-sm"
        >
          📦 Compress Conversation
        </button>
        <p className="text-xs opacity-75 mt-2 text-center">
          Summarize history and free up context space
        </p>
      </div>
    </div>
  );
}

export default ContextMonitor;
