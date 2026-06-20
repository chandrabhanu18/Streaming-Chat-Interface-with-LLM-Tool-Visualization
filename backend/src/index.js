import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { encodingForModel } from 'js-tiktoken';
import { evaluate } from 'mathjs';
import moment from 'moment-timezone';
import { createChatCompletion, createChatCompletionStream } from './providers/llmProvider.js';

dotenv.config();

const app = express();
const port = process.env.BACKEND_PORT || 3001;

app.use(cors());
app.use(express.json());

let tokenizer = null;
try {
  tokenizer = encodingForModel(process.env.LLM_MODEL || 'gpt-4');
} catch (error) {
  console.warn('Token encoder unavailable for model', process.env.LLM_MODEL, error.message);
}

// Knowledge base documents with semantic similarity
const KNOWLEDGE_BASE = [
  {
    id: 'atlas_launch',
    content: 'The Atlas project is scheduled to launch in Q3. It represents a major milestone in our product roadmap and includes comprehensive feature enhancements.',
    embedding: null,
  },
  {
    id: 'weather_api',
    content: 'The weather API provides real-time weather data for any location. It returns temperature, humidity, wind speed, and precipitation information. The API is available at https://api.weather.example.com',
    embedding: null,
  },
  {
    id: 'auth_docs',
    content: 'Authentication is handled via OAuth 2.0. Users can authenticate using their Google, GitHub, or Microsoft accounts. JWT tokens are issued and expire after 24 hours.',
    embedding: null,
  },
  {
    id: 'database_schema',
    content: 'The database uses PostgreSQL with a schema containing users, projects, tasks, and audit logs. Each table has appropriate indexes for performance. Backups are taken daily at midnight UTC.',
    embedding: null,
  },
  {
    id: 'deployment_guide',
    content: 'Deployment is automated via GitHub Actions. When code is pushed to main branch, tests run first, then Docker images are built and pushed to ECR. Finally, ECS services are updated automatically.',
    embedding: null,
  },
  {
    id: 'performance_metrics',
    content: 'Current system performance shows 99.9% uptime, average response time of 150ms, and peak throughput of 50,000 requests per minute. We use CloudFlare for CDN and caching.',
    embedding: null,
  },
  {
    id: 'team_structure',
    content: 'The team consists of 5 backend engineers, 3 frontend engineers, 2 DevOps engineers, and 1 project manager. We use Agile methodology with 2-week sprints and daily standups.',
    embedding: null,
  },
  {
    id: 'security_policy',
    content: 'Data is encrypted at rest using AES-256 and in transit using TLS 1.3. All API keys are rotated monthly. Security audits are conducted quarterly by external firms.',
    embedding: null,
  },
];

// Generate simple embeddings (bag-of-words with TF-IDF)
function generateEmbedding(text) {
  const words = text.toLowerCase().split(/\W+/);
  const embedding = new Array(100).fill(0);
  for (const word of words) {
    let hash = 0;
    for (let i = 0; i < word.length; i++) {
      hash = ((hash << 5) - hash) + word.charCodeAt(i);
      hash = hash & hash;
    }
    const index = Math.abs(hash) % 100;
    embedding[index] += 1;
  }
  // Normalize
  const magnitude = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));
  return magnitude > 0 ? embedding.map(v => v / magnitude) : embedding;
}

// Calculate cosine similarity
function cosineSimilarity(a, b) {
  let dotProduct = 0;
  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
  }
  return dotProduct;
}

// Initialize embeddings
KNOWLEDGE_BASE.forEach(doc => {
  doc.embedding = generateEmbedding(doc.content);
});

// Tool implementations
const tools = {
  calculator: async (input) => {
    try {
      const expression = input.expression;
      const result = evaluate(expression);
      return {
        success: true,
        result: String(result),
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  },
  get_current_time: async (input) => {
    try {
      const timezone = input.timezone || 'UTC';
      const time = moment.tz(timezone).toISOString();
      return {
        success: true,
        result: time,
        timezone,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  },
  search_knowledge_base: async (input) => {
    try {
      const query = input.query;
      const queryEmbedding = generateEmbedding(query);
      
      const results = KNOWLEDGE_BASE.map(doc => ({
        ...doc,
        similarity: cosineSimilarity(doc.embedding, queryEmbedding),
      })).sort((a, b) => b.similarity - a.similarity);
      
      const topResult = results[0];
      return {
        success: true,
        result: topResult.content,
        similarity: topResult.similarity,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  },
};

// Tool definitions for LLM
const TOOL_DEFINITIONS = [
  {
    type: 'function',
    function: {
      name: 'calculator',
      description: 'Evaluate mathematical expressions safely. Supports basic arithmetic and mathematical functions.',
      parameters: {
        type: 'object',
        properties: {
          expression: {
            type: 'string',
            description: 'A mathematical expression to evaluate (e.g., "2 + 2 * 3")',
          },
        },
        required: ['expression'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_current_time',
      description: 'Get the current time in a specified timezone.',
      parameters: {
        type: 'object',
        properties: {
          timezone: {
            type: 'string',
            description: 'Timezone identifier (e.g., "America/New_York", "UTC", "Europe/London")',
          },
        },
        required: ['timezone'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_knowledge_base',
      description: 'Search the knowledge base for relevant documents using semantic search.',
      parameters: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'Search query to find relevant documents',
          },
        },
        required: ['query'],
      },
    },
  },
];

function countTokens(text) {
  if (!tokenizer) {
    return Math.ceil(text.length / 4);
  }
  try {
    return tokenizer.encode(text).length;
  } catch {
    return Math.ceil(text.length / 4);
  }
}

function formatToolInput(toolCall) {
  try {
    return JSON.parse(toolCall.function.arguments);
  } catch {
    return {};
  }
}

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'healthy' });
});

// Main streaming endpoint
app.post('/api/chat/stream', async (req, res) => {
  const { messages, tools: requestTools } = req.body;

  if (!messages || !Array.isArray(messages)) {
    res.status(400).json({ error: 'Messages array is required' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  let totalTokens = 0;
  const startTime = Date.now();

  try {
    // Convert messages to API format and count tokens
    const apiMessages = messages.map(msg => ({
      role: msg.role,
      content: msg.content,
    }));

    for (const msg of apiMessages) {
      totalTokens += countTokens(msg.content);
    }

    let conversationHistory = [...apiMessages];
    let continueLoop = true;

    while (continueLoop) {
      continueLoop = false;

      // Call LLM with streaming via provider adapter
      const streamResponse = createChatCompletionStream({
        model: process.env.LLM_MODEL || 'gpt-4-turbo',
        messages: conversationHistory,
        tools: TOOL_DEFINITIONS,
        temperature: 0.7,
      });

      let assistantMessage = {
        role: 'assistant',
        content: '',
        tool_calls: [],
      };

      // Process streaming response
      for await (const event of streamResponse) {
        if (event.choices[0]?.delta?.content) {
          const delta = event.choices[0].delta.content;
          assistantMessage.content += delta;
          totalTokens += countTokens(delta);

          res.write(`event: text_delta\n`);
          res.write(`data: ${JSON.stringify({ delta })}\n\n`);
        }

        if (event.choices[0]?.delta?.tool_calls) {
          for (const toolCall of event.choices[0].delta.tool_calls) {
            if (!assistantMessage.tool_calls[toolCall.index]) {
              assistantMessage.tool_calls[toolCall.index] = {
                id: toolCall.id,
                type: 'function',
                function: {
                  name: toolCall.function?.name || '',
                  arguments: '',
                },
              };
            }

            if (toolCall.function?.arguments) {
              assistantMessage.tool_calls[toolCall.index].function.arguments +=
                toolCall.function.arguments;
            }
          }
        }

        if (event.choices[0]?.finish_reason === 'tool_calls') {
          continueLoop = true;
        }
      }

      // Filter out undefined tool calls
      assistantMessage.tool_calls = assistantMessage.tool_calls.filter(tc => tc);

      // Handle tool calls
      if (assistantMessage.tool_calls.length > 0) {
        conversationHistory.push(assistantMessage);

        for (const toolCall of assistantMessage.tool_calls) {
          const toolName = toolCall.function.name;
          const toolInput = formatToolInput(toolCall);

          res.write(`event: tool_call_start\n`);
          res.write(
            `data: ${JSON.stringify({
              tool: toolName,
              id: toolCall.id,
              input: toolInput,
            })}\n\n`
          );

          const toolStartTime = Date.now();

          // Execute tool
          let toolResult;
          if (tools[toolName]) {
            toolResult = await tools[toolName](toolInput);
          } else {
            toolResult = { success: false, error: `Unknown tool: ${toolName}` };
          }

          const toolDuration = Date.now() - toolStartTime;
          totalTokens += countTokens(JSON.stringify(toolResult));

          res.write(`event: tool_result\n`);
          res.write(
            `data: ${JSON.stringify({
              id: toolCall.id,
              result: toolResult.success
                ? toolResult.result
                : `Error: ${toolResult.error}`,
              durationMs: toolDuration,
              success: toolResult.success,
            })}\n\n`
          );

          conversationHistory.push({
            role: 'user',
            content: JSON.stringify(toolResult),
            tool_call_id: toolCall.id,
            name: toolName,
          });
        }
      } else {
        continueLoop = false;
      }
    }

    const duration = Date.now() - startTime;

    res.write(`event: done\n`);
    res.write(
      `data: ${JSON.stringify({
        totalTokens,
        durationMs: duration,
      })}\n\n`
    );

    res.end();
  } catch (error) {
    console.error('Stream error:', error);

    res.write(`event: error\n`);
    res.write(
      `data: ${JSON.stringify({
        error: error.message || 'An error occurred',
      })}\n\n`
    );

    res.end();
  }
});

// Summarization endpoint
app.post('/api/chat/summarize', async (req, res) => {
  const { messages } = req.body;

  if (!messages || !Array.isArray(messages)) {
    res.status(400).json({ error: 'Messages array is required' });
    return;
  }

  try {
    const conversationText = messages
      .filter(m => m.role !== 'tool')
      .map(m => `${m.role}: ${m.content}`)
      .join('\n\n');

    const response = await createChatCompletion({
      model: process.env.LLM_MODEL || 'gpt-4-turbo',
      messages: [
        {
          role: 'system',
          content:
            'Summarize the following conversation concisely in 2-3 sentences, capturing the key points and outcomes.',
        },
        {
          role: 'user',
          content: conversationText,
        },
      ],
      temperature: 0.5,
    });

    const summary = response.choices?.[0]?.message?.content || '';

    res.json({
      summary,
      tokenCount: countTokens(summary),
    });
  } catch (error) {
    console.error('Summarization error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Token counting endpoint
app.post('/api/tokens/count', (req, res) => {
  const { text } = req.body;

  if (!text) {
    res.status(400).json({ error: 'Text is required' });
    return;
  }

  const tokenCount = countTokens(text);
  res.json({ tokenCount });
});

app.listen(port, () => {
  console.log(`Backend server running on port ${port}`);
});
