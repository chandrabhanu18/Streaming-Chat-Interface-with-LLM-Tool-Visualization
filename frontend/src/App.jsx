import React, { useState, useRef, useEffect } from 'react';
import ChatContainer from './components/ChatContainer';
import InputArea from './components/InputArea';
import ContextMonitor from './components/ContextMonitor';
import axios from 'axios';

function App() {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [totalTokens, setTotalTokens] = useState(0);
  const [messageTokenCounts, setMessageTokenCounts] = useState({});
  const messagesEndRef = useRef(null);

  const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || 'http://localhost:3001';

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = async (text) => {
    if (!text.trim()) return;

    const userMessage = {
      id: `user_${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);

    const userTokenCount = Math.ceil(text.length / 4);
    setMessageTokenCounts(prev => ({
      ...prev,
      [userMessage.id]: userTokenCount,
    }));
    setTotalTokens(prev => prev + userTokenCount);

    setLoading(true);

    const assistantMessageId = `assistant_${Date.now()}`;
    const assistantMessage = {
      id: assistantMessageId,
      role: 'assistant',
      content: '',
      toolCalls: [],
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, assistantMessage]);

    const conversationToSend = [
      ...messages
        .filter(m => m.role !== 'tool-result')
        .map(m => ({
          role: m.role,
          content: m.content,
          tool_calls: m.toolCalls,
        })),
      {
        role: userMessage.role,
        content: userMessage.content,
      },
    ];

    try {
      const response = await fetch(`${BACKEND_URL}/api/chat/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: conversationToSend,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let assistantTokenCount = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines[lines.length - 1];

        for (let i = 0; i < lines.length - 1; i++) {
          const line = lines[i];

          if (line.startsWith('event: ')) {
            const eventType = line.replace('event: ', '').trim();

            if (eventType === 'text_delta') {
              i++;
              if (lines[i]?.startsWith('data: ')) {
                try {
                  const data = JSON.parse(lines[i].replace('data: ', ''));
                  const delta = data.delta || '';
                  assistantTokenCount += Math.ceil(delta.length / 4);

                  setMessages(prev =>
                    prev.map(m =>
                      m.id === assistantMessageId
                        ? { ...m, content: m.content + delta }
                        : m
                    )
                  );
                } catch (e) {
                  console.error('Error parsing text_delta:', e);
                }
              }
            }

            if (eventType === 'tool_call_start') {
              i++;
              if (lines[i]?.startsWith('data: ')) {
                try {
                  const data = JSON.parse(lines[i].replace('data: ', ''));
                  const toolCall = {
                    id: data.id,
                    tool: data.tool,
                    input: data.input,
                    status: 'pending',
                    result: null,
                    durationMs: 0,
                  };

                  setMessages(prev =>
                    prev.map(m =>
                      m.id === assistantMessageId
                        ? { ...m, toolCalls: [...m.toolCalls, toolCall] }
                        : m
                    )
                  );
                } catch (e) {
                  console.error('Error parsing tool_call_start:', e);
                }
              }
            }

            if (eventType === 'tool_result') {
              i++;
              if (lines[i]?.startsWith('data: ')) {
                try {
                  const data = JSON.parse(lines[i].replace('data: ', ''));

                  setMessages(prev =>
                    prev.map(m => {
                      if (m.id === assistantMessageId) {
                        return {
                          ...m,
                          toolCalls: m.toolCalls.map(tc =>
                            tc.id === data.id
                              ? {
                                  ...tc,
                                  status: data.success ? 'completed' : 'error',
                                  result: data.result,
                                  durationMs: data.durationMs,
                                }
                              : tc
                          ),
                        };
                      }
                      return m;
                    })
                  );
                } catch (e) {
                  console.error('Error parsing tool_result:', e);
                }
              }
            }

            if (eventType === 'done') {
              i++;
              if (lines[i]?.startsWith('data: ')) {
                try {
                  const data = JSON.parse(lines[i].replace('data: ', ''));
                  setMessageTokenCounts(prev => ({
                    ...prev,
                    [assistantMessageId]: data.totalTokens - (totalTokens + userTokenCount),
                  }));
                  setTotalTokens(data.totalTokens);
                } catch (e) {
                  console.error('Error parsing done:', e);
                }
              }
            }

            if (eventType === 'error') {
              i++;
              if (lines[i]?.startsWith('data: ')) {
                try {
                  const data = JSON.parse(lines[i].replace('data: ', ''));
                  setMessages(prev =>
                    prev.map(m =>
                      m.id === assistantMessageId
                        ? { ...m, content: `Error: ${data.error}`, error: true }
                        : m
                    )
                  );
                } catch (e) {
                  console.error('Error parsing error event:', e);
                }
              }
            }
          }
        }
      }
    } catch (error) {
      console.error('Error sending message:', error);
      setMessages(prev =>
        prev.map(m =>
          m.id === assistantMessageId
            ? {
                ...m,
                content: `Error: ${error.message}. Please make sure the backend is running and your API key is configured.`,
                error: true,
              }
            : m
        )
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCompress = async () => {
    if (messages.length === 0) return;

    try {
      const response = await axios.post(`${BACKEND_URL}/api/chat/summarize`, {
        messages: messages.map(m => ({
          role: m.role,
          content: m.content,
        })),
      });

      const summary = response.data.summary;
      const summaryTokens = response.data.tokenCount;

      setMessages([
        {
          id: `summary_${Date.now()}`,
          role: 'assistant',
          content: `**Conversation Summary:**\n\n${summary}`,
          timestamp: new Date(),
        },
      ]);

      setTotalTokens(summaryTokens);
      setMessageTokenCounts({});
    } catch (error) {
      console.error('Error compressing conversation:', error);
      alert('Failed to compress conversation: ' + error.message);
    }
  };

  return (
    <div className="flex h-screen bg-gray-900">
      <div className="flex-1 flex flex-col">
        <div className="bg-gray-800 border-b border-gray-700 px-6 py-4">
          <h1 className="text-2xl font-bold text-white">
            Streaming Chat with LLM Tool Visualization
          </h1>
          <p className="text-gray-400 text-sm mt-1">
            Real-time insight into LLM reasoning and tool usage
          </p>
        </div>

        <ChatContainer messages={messages} messagesEndRef={messagesEndRef} />

        <InputArea onSendMessage={handleSendMessage} isLoading={loading} />
      </div>

      <ContextMonitor
        totalTokens={totalTokens}
        messageTokenCounts={messageTokenCounts}
        messages={messages}
        onCompress={handleCompress}
      />
    </div>
  );
}

export default App;
