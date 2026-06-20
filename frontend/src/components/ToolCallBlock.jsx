import React, { useState } from 'react';

function ToolCallBlock({ toolCall }) {
  const [expanded, setExpanded] = useState(false);

  const getStatusColor = () => {
    switch (toolCall.status) {
      case 'pending':
        return 'bg-yellow-900 border-yellow-700';
      case 'completed':
        return 'bg-green-900 border-green-700';
      case 'error':
        return 'bg-red-900 border-red-700';
      default:
        return 'bg-gray-700 border-gray-600';
    }
  };

  const getStatusIcon = () => {
    switch (toolCall.status) {
      case 'pending':
        return '⏳';
      case 'completed':
        return '✓';
      case 'error':
        return '✗';
      default:
        return '•';
    }
  };

  return (
    <div
      data-testid="tool-call-block"
      className={`border rounded p-3 ${getStatusColor()} cursor-pointer transition-colors hover:opacity-80`}
      onClick={() => setExpanded(!expanded)}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-lg">{getStatusIcon()}</span>
          <span className="font-semibold" data-testid="tool-name">
            {toolCall.tool}
          </span>
          {toolCall.status === 'completed' && toolCall.durationMs && (
            <span className="text-xs opacity-75">({toolCall.durationMs}ms)</span>
          )}
        </div>
        <span className="text-lg">{expanded ? '▼' : '▶'}</span>
      </div>

      {expanded && (
        <div className="mt-3 space-y-2 text-sm bg-black bg-opacity-30 rounded p-2">
          <div>
            <p className="opacity-75 mb-1">Input:</p>
            <pre
              data-testid="tool-input"
              className="bg-black bg-opacity-50 p-2 rounded text-xs overflow-x-auto"
            >
              {JSON.stringify(toolCall.input, null, 2)}
            </pre>
          </div>

          {toolCall.status === 'completed' && (
            <div>
              <p className="opacity-75 mb-1">Result:</p>
              <pre
                data-testid="tool-result"
                className="bg-black bg-opacity-50 p-2 rounded text-xs overflow-x-auto"
              >
                {typeof toolCall.result === 'string'
                  ? toolCall.result
                  : JSON.stringify(toolCall.result, null, 2)}
              </pre>
            </div>
          )}

          {toolCall.status === 'error' && (
            <div>
              <p className="opacity-75 mb-1">Error:</p>
              <p className="bg-red-900 bg-opacity-50 p-2 rounded text-xs">
                {toolCall.result}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default ToolCallBlock;
