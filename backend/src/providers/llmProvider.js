import { OpenAI } from 'openai';
import fetch from 'node-fetch';

function getProvider() {
  return process.env.LLM_PROVIDER || 'openai';
}

function makeOpenAIClient() {
  return new OpenAI({ apiKey: process.env.LLM_API_KEY });
}

function normalizeToolDefinitions(tools = []) {
  return Array.isArray(tools)
    ? tools.map((tool) => (tool.function ? tool.function : tool))
    : [];
}

function inferToolCallFromMessages(messages, tools = []) {
  const normalizedTools = normalizeToolDefinitions(tools);
  const lastUser = [...messages].reverse().find((m) => m.role === 'user');
  if (!lastUser?.content) return null;

  const content = lastUser.content;
  const lower = content.toLowerCase();
  const calculatorMatch = lower.match(/(?:calculate|compute|what is|what's|find|evaluate)\s*([0-9\.\s\+\-\*\/\^\(\)]+)/i);
  const timezoneMatch = lower.match(/(?:timezone|time zone|in)\s*([A-Za-z_\/\s]+)$/i);
  const searchMatch = lower.match(/(?:search|find|lookup|look up|tell me about)\s*(.+)/i);

  if ((lower.includes('calculator') || lower.includes('calculate') || lower.includes('compute')) && normalizedTools.some((t) => t.name === 'calculator')) {
    const expression = calculatorMatch ? calculatorMatch[1].trim() : content;
    return {
      name: 'calculator',
      arguments: { expression },
    };
  }

  if ((lower.includes('current time') || lower.includes('timezone') || lower.includes('time in')) && normalizedTools.some((t) => t.name === 'get_current_time')) {
    const timezone = timezoneMatch ? timezoneMatch[1].trim() : 'UTC';
    return {
      name: 'get_current_time',
      arguments: { timezone },
    };
  }

  if ((lower.includes('search') || lower.includes('lookup') || lower.includes('knowledge')) && normalizedTools.some((t) => t.name === 'search_knowledge_base')) {
    const query = searchMatch ? searchMatch[1].trim() : content;
    return {
      name: 'search_knowledge_base',
      arguments: { query },
    };
  }

  return null;
}

export async function createChatCompletion({ model, messages, temperature, tools }) {
  const provider = getProvider();
  const functions = normalizeToolDefinitions(tools);

  if (provider === 'mock') {
    return {
      choices: [
        {
          message: {
            content: 'This is a mocked summary response from the local provider.',
          },
        },
      ],
    };
  }

  if (provider === 'ollama') {
    const baseUrl = process.env.LLM_BASE_URL || 'http://localhost:11434';
    const url = `${baseUrl.replace(/\/$/, '')}/v1/chat/completions`;
    const body = {
      model,
      messages,
      temperature,
    };
    if (functions.length) {
      body.functions = functions;
      body.function_call = 'auto';
    }

    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    const json = await resp.json();
    if (!resp.ok) {
      const errorDetail = json?.error ? JSON.stringify(json.error) : json?.message || resp.statusText;
      throw new Error(`Ollama error ${resp.status}: ${errorDetail}`);
    }

    return json;
  }

  const client = makeOpenAIClient();
  return client.chat.completions.create({ model, messages, temperature, functions });
}

// Return an async iterable of events that match the shape used in index.js
export async function* createChatCompletionStream({ model, messages, tools, temperature }) {
  const provider = getProvider();
  if (provider === 'mock') {
    // Mock streaming: yield a few token chunks, a tool call, then final content
    const text = 'This is a mocked assistant response that demonstrates streaming and tool usage.';
    // yield some token deltas
    const parts = text.match(/.{1,20}/g) || [text];
    for (const part of parts) {
      yield { choices: [{ delta: { content: part } }] };
      await new Promise(r => setTimeout(r, 80));
    }

    // Simulate a tool call
    const toolId = 'tool-1';
    yield { choices: [{ delta: { tool_calls: [{ index: 0, id: toolId, function: { name: 'calculator', arguments: JSON.stringify({ expression: '50 * 12' }) } }] } }] };
    // finish_reason indicates tool_calls so index.js will handle executing
    yield { choices: [{ finish_reason: 'tool_calls' }] };

    // After tool result the model continues
    const after = ' The result of the calculation is 600. Full stop.';
    const afterParts = after.match(/.{1,20}/g) || [after];
    for (const part of afterParts) {
      yield { choices: [{ delta: { content: part } }] };
      await new Promise(r => setTimeout(r, 80));
    }

    yield { choices: [{ finish_reason: 'stop' }] };
    return;
  }

  if (provider === 'ollama') {
    // Ollama: fallback to non-streaming request and yield entire message as one chunk,
    // or simulate tool call events if the model returns a function_call.
    const functions = normalizeToolDefinitions(tools);
    const baseUrl = process.env.LLM_BASE_URL || 'http://localhost:11434';
    const url = `${baseUrl.replace(/\/$/, '')}/v1/chat/completions`;
    const body = {
      model,
      messages,
      temperature,
    };
    if (functions.length) {
      body.functions = functions;
      body.function_call = 'auto';
    }

    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    const json = await resp.json();
    if (!resp.ok) {
      throw new Error(`Ollama error ${resp.status}: ${json?.error || json?.message || resp.statusText}`);
    }

    const choice = json.choices?.[0] || {};
    const content = choice.message?.content;
    const functionCall = choice.message?.function_call || choice.message?.tool_call;

    if (functionCall?.name) {
      const toolId = `tool-${Date.now()}`;
      yield {
        choices: [
          {
            delta: {
              tool_calls: [
                {
                  index: 0,
                  id: toolId,
                  function: {
                    name: functionCall.name,
                    arguments: typeof functionCall.arguments === 'string'
                      ? functionCall.arguments
                      : JSON.stringify(functionCall.arguments),
                  },
                },
              ],
            },
          },
        ],
      };
      yield { choices: [{ finish_reason: 'tool_calls' }] };
      return;
    }

    const inferred = inferToolCallFromMessages(messages, tools);
    if (inferred) {
      const toolId = `tool-${Date.now()}`;
      yield {
        choices: [
          {
            delta: {
              tool_calls: [
                {
                  index: 0,
                  id: toolId,
                  function: {
                    name: inferred.name,
                    arguments: JSON.stringify(inferred.arguments),
                  },
                },
              ],
            },
          },
        ],
      };
      yield { choices: [{ finish_reason: 'tool_calls' }] };
      return;
    }

    if (content) {
      yield { choices: [{ delta: { content } }] };
    }
    yield { choices: [{ finish_reason: 'stop' }] };
    return;
  }

  // Default: OpenAI provider using SDK streaming interface
  const client = makeOpenAIClient();
  const stream = await client.chat.completions.create({
    model,
    messages,
    tools,
    stream: true,
    temperature,
  });

  for await (const part of stream) {
    yield part;
  }
}

export default { createChatCompletionStream };
