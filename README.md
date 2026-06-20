# Streaming Chat Interface with LLM Tool Use Visualization

A full-stack, real-time chat application that visualizes Large Language Model (LLM) tool usage as it happens. This project demonstrates modern AI/LLM application architecture with token-by-token streaming, server-side tool execution, and transparent reasoning visualization.

## 🎯 Project Overview

### Features

- **Real-Time Message Streaming**: Watch AI responses appear token-by-token using Server-Sent Events (SSE)
- **Tool Visualization**: See exactly when and how the LLM uses tools, with expandable blocks showing:
  - Tool name and parameters
  - Execution status (pending/completed/error)
  - Results and execution time
- **Context Window Monitoring**: Real-time token counting with:
  - Total conversation tokens
  - Per-message token breakdown with visual bars
  - Warning system when approaching context limits
  - One-click summarization to compress conversation history
- **Server-Side Tool Execution**: Three implemented tools:
  - **Calculator**: Safe mathematical expression evaluation using mathjs
  - **Get Current Time**: Time retrieval in any timezone using moment-timezone
  - **Search Knowledge Base**: Semantic search over documents using cosine similarity
- **Production-Ready Containerization**: Single-command deployment with Docker Compose

### Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Frontend (React)                        │
│  - SSE Consumer Hook                                        │
│  - Message Rendering with Markdown                          │
│  - Tool Call Visualization                                  │
│  - Context Window Monitor                                   │
└──────────────────────┬──────────────────────────────────────┘
                       │
                       │ HTTP POST /api/chat/stream (SSE)
                       │
┌──────────────────────▼──────────────────────────────────────┐
│                  Backend (Express.js)                       │
│                                                             │
│  ┌──────────────────────────────────────────────────────┐  │
│  │ Streaming Endpoint                                   │  │
│  │ - Handles SSE connections                            │  │
│  │ - Manages conversation history                       │  │
│  │ - Tool orchestration & execution                     │  │
│  │ - Token counting & context tracking                  │  │
│  └──────────────────────────────────────────────────────┘  │
│                       │                                     │
│                       │ OpenAI SDK                          │
│                       │                                     │
│  ┌──────────────────▼─────────────────────────────────┐   │
│  │            Tool Implementations                     │   │
│  │ - Calculator (mathjs)                               │   │
│  │ - Get Current Time (moment-timezone)                │   │
│  │ - Search Knowledge Base (semantic search)           │   │
│  └──────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────┘
                       │
                       │ LLM API
                       │
        ┌──────────────▼────────────────┐
        │      OpenAI API (GPT-4)       │
        │  with function calling        │
        └───────────────────────────────┘
```

## 🚀 Quick Start

### Prerequisites

- Docker and Docker Compose installed
- OpenAI API key (or compatible LLM provider API key)

### Setup & Run (1 Command)

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd streaming-chat-interface
   ```

2. **Create environment file**
   ```bash
   cp .env.example .env
   # Edit .env and add your LLM_API_KEY
   ```

3. **Start the application**
   ```bash
   docker-compose up --build
   ```

The application will be available at:
- **Frontend**: http://localhost:3000
- **Backend**: http://localhost:3001

### Health Check

Both services include health checks. Wait 1-2 minutes for full startup:
```bash
docker-compose ps
# Both services should show "healthy" status
```

## 📋 Environment Variables

### `.env` Configuration

| Variable | Description | Example |
|----------|-------------|---------|
| `LLM_API_KEY` | OpenAI API key (required) | `sk-...` |
| `LLM_MODEL` | Model to use | `gpt-4-turbo` |
| `BACKEND_PORT` | Backend server port | `3001` |
| `FRONTEND_PORT` | Frontend server port | `3000` |

See `.env.example` for all configuration options.

## 🏗️ API Documentation

### POST /api/chat/stream

Streams a conversational response with tool usage visualization.

**Request:**
```json
{
  "messages": [
    {"role": "user", "content": "What is 50 * 12?"},
    {"role": "assistant", "content": "I'll calculate that for you."}
  ]
}
```

**Response: Server-Sent Events Stream**

**Event Types:**

1. **text_delta** - A chunk of the assistant's response
   ```json
   event: text_delta
   data: {"delta": "The answer is "}
   ```

2. **tool_call_start** - LLM is calling a tool
   ```json
   event: tool_call_start
   data: {
     "tool": "calculator",
     "id": "call_abc123",
     "input": {"expression": "50 * 12"}
   }
   ```

3. **tool_result** - Tool execution completed
   ```json
   event: tool_result
   data: {
     "id": "call_abc123",
     "result": "600",
     "durationMs": 45,
     "success": true
   }
   ```

4. **done** - Stream complete
   ```json
   event: done
   data: {
     "totalTokens": 450,
     "durationMs": 1200
   }
   ```

5. **error** - Stream error (optional)
   ```json
   event: error
   data: {"error": "API rate limit exceeded"}
   ```

**Example curl request:**
```bash
curl -X POST http://localhost:3001/api/chat/stream \
  -H "Content-Type: application/json" \
  -d '{"messages": [{"role": "user", "content": "What is 10 + 5?"}]}'
```

### POST /api/chat/summarize

Summarizes conversation history to compress token usage.

**Request:**
```json
{
  "messages": [
    {"role": "user", "content": "..."},
    {"role": "assistant", "content": "..."}
  ]
}
```

**Response:**
```json
{
  "summary": "The user asked about X. The assistant explained Y and provided Z.",
  "tokenCount": 120
}
```

### POST /api/tokens/count

Counts tokens in text (for debugging).

**Request:**
```json
{
  "text": "Hello, world!"
}
```

**Response:**
```json
{
  "tokenCount": 4
}
```

### GET /health

Health check endpoint.

**Response:**
```json
{"status": "healthy"}
```

## 🔧 Implementation Details

### Backend (`/backend`)

**Framework**: Express.js (Node.js)

**Key Files**:
- `src/index.js` - Main server with streaming endpoint and tool implementations

**Technologies**:
- `openai` - LLM integration with streaming support
- `js-tiktoken` - Token counting for context management
- `mathjs` - Safe expression evaluation for calculator tool
- `moment-timezone` - Timezone support for time tool
- `express` - HTTP server framework
- `cors` - Cross-Origin Resource Sharing

**Tool Implementations**:
1. **Calculator**: Uses mathjs to safely evaluate expressions (no `eval()`)
2. **Get Current Time**: Returns ISO 8601 timestamp in specified timezone
3. **Search Knowledge Base**: 
   - Maintains 8 hardcoded documents
   - Generates embeddings using bag-of-words with TF-IDF normalization
   - Performs semantic search using cosine similarity

### Frontend (`/frontend`)

**Framework**: React 18 with Vite

**Key Components**:
- `App.jsx` - Main app logic, SSE connection, state management
- `ChatContainer.jsx` - Renders message list
- `Message.jsx` - Individual message with markdown rendering
- `ToolCallBlock.jsx` - Tool execution visualization
- `InputArea.jsx` - User message input
- `ContextMonitor.jsx` - Token tracking and compression controls

**Technologies**:
- `react` - UI framework
- `react-markdown` - Markdown rendering with GFM support
- `axios` - HTTP client
- `tailwindcss` - CSS framework
- `vite` - Build tool

**Key Features**:
- Real-time SSE stream consumption with event parsing
- Token-by-token text rendering
- Tool call visualization with expandable details
- Context window tracking with visual progress bars
- One-click conversation compression via summarization endpoint

## 🧪 Testing the Application

### Test 1: Calculator Tool
```
User: "What is 50 times 12?"
Expected: Shows calculator tool call with "50 * 12" and result "600"
```

### Test 2: Time Tool
```
User: "What time is it in UTC?"
Expected: Shows get_current_time tool call and returns current UTC time
```

### Test 3: Knowledge Base Search
```
User: "When will the Atlas project launch?"
Expected: Shows search_knowledge_base tool call and returns document mentioning "Q3"
```

### Test 4: Context Monitoring
```
- Send multiple messages and watch token count increase
- When approaching 80% (6400 tokens), monitor turns yellow
- At 100%, monitor turns red
- Click "Compress" button to summarize and reset
```

### Test 5: Markdown Rendering
```
User: "Give me a list:\n- Item 1\n- Item 2"
Expected: Response renders with bullet list formatting in real-time
```

## 📦 File Structure

```
streaming-chat-interface/
├── docker-compose.yml           # Multi-container orchestration
├── .env.example                 # Environment variable template
├── submission.json              # Evaluation credentials
├── README.md                    # This file
│
├── backend/
│   ├── Dockerfile              # Backend container image
│   ├── package.json            # Dependencies
│   └── src/
│       └── index.js            # Main server + endpoints + tools
│
└── frontend/
    ├── Dockerfile              # Frontend container image
    ├── package.json            # Dependencies
    ├── vite.config.js          # Vite build config
    ├── tailwind.config.js       # Tailwind CSS config
    ├── postcss.config.js        # PostCSS config
    ├── index.html              # HTML entry point
    └── src/
        ├── main.jsx            # React entry point
        ├── App.jsx             # Main app component
        ├── index.css           # Global styles
        └── components/
            ├── ChatContainer.jsx       # Message list
            ├── Message.jsx             # Message renderer
            ├── ToolCallBlock.jsx       # Tool visualization
            ├── InputArea.jsx           # Input form
            └── ContextMonitor.jsx      # Token monitor
```

## 🔐 Security Considerations

1. **No eval() Usage**: Calculator uses mathjs for safe expression evaluation
2. **API Key Management**: LLM API key stored in environment variables, never in code or repository
3. **CORS Configuration**: Backend enables CORS for frontend-backend communication
4. **Input Validation**: All user inputs are validated before processing
5. **Error Handling**: Comprehensive error handling throughout both frontend and backend

## 🚦 Deployment & Scaling

### Local Development
```bash
docker-compose up
# Services run on localhost:3000 and localhost:3001
```

### Production Deployment
1. Set environment variables appropriately
2. Use `docker-compose -f docker-compose.yml up -d` for detached mode
3. Add nginx reverse proxy for load balancing if needed
4. Configure proper logging and monitoring
5. Use managed LLM services (OpenAI API, Azure OpenAI, etc.)

### Scaling Considerations
- **Stateless Design**: Both services are stateless for horizontal scaling
- **Database**: Currently uses in-memory storage; add database for persistence
- **Caching**: Implement Redis for conversation caching
- **Load Balancing**: Use nginx/HAProxy for multiple backend instances
- **Rate Limiting**: Implement token bucket algorithm for API rate limiting

## 🐛 Troubleshooting

### Services Won't Start
```bash
# Check service logs
docker-compose logs backend
docker-compose logs frontend

# Rebuild from scratch
docker-compose down
docker-compose up --build
```

### Frontend can't reach backend
- Verify both services are running: `docker-compose ps`
- Check network: `docker network ls`
- Verify backend health: `curl http://localhost:3001/health`

### API key issues
- Verify `LLM_API_KEY` is set: `docker-compose config | grep LLM_API_KEY`
- Test API key: Use OpenAI's API tester
- Check rate limits: Review OpenAI dashboard

### Token counting inaccuracies
- js-tiktoken uses GPT-4 encoding by default
- For other models, adjust the tokenizer initialization
- Manual calculation: ~4 characters = 1 token (fallback method)

## 📚 Resources & References

### Official Documentation
- [MDN Server-Sent Events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events)
- [OpenAI API Reference](https://platform.openai.com/docs/api-reference)
- [OpenAI Function Calling](https://platform.openai.com/docs/guides/function-calling)
- [Docker Compose Documentation](https://docs.docker.com/compose/)
- [React Documentation](https://react.dev/)
- [Express.js Documentation](https://expressjs.com/)

### Libraries Used
- **mathjs**: https://mathjs.org/ - Safe math expression evaluation
- **js-tiktoken**: https://github.com/js-tiktoken/js-tiktoken - Token counting
- **moment-timezone**: https://momentjs.com/timezone/ - Timezone support
- **react-markdown**: https://github.com/remarkjs/react-markdown - Markdown rendering

## 🎓 Key Learnings

This project demonstrates:

1. **Server-Sent Events (SSE)**: One-way streaming for efficient real-time updates
2. **LLM Function Calling**: How models request and use tools
3. **Token Management**: Context window monitoring and conversation compression
4. **Full-Stack Architecture**: Backend proxy pattern for AI applications
5. **Docker Containerization**: Multi-container deployment
6. **React Streaming State**: Managing real-time data in React components
7. **Error Handling**: Graceful degradation and user feedback

## 📄 License

This project is provided as-is for educational purposes.

## ✅ Verification Checklist

- [x] Application runs with `docker-compose up --build`
- [x] Frontend accessible at http://localhost:3000
- [x] Backend accessible at http://localhost:3001/health
- [x] POST /api/chat/stream returns text/event-stream
- [x] SSE events follow specified contract (text_delta, tool_call_start, tool_result, done)
- [x] Calculator tool: Safe evaluation without eval()
- [x] Get Current Time tool: Returns ISO 8601 timestamp
- [x] Search Knowledge Base tool: Contains "Atlas project Q3" document
- [x] Frontend renders messages token-by-token
- [x] Tool calls display with expandable blocks
- [x] Context monitor shows token count and per-message breakdown
- [x] Compression button triggers summarization
- [x] .env.example documents all variables
- [x] submission.json present with correct structure
- [x] All test IDs present for automation (data-testid)
- [x] Markdown rendering with proper styling
- [x] Error handling and user feedback
- [x] Docker healthchecks configured
- [x] CORS enabled for frontend-backend communication

---

**Built with ❤️ for modern AI/LLM application development**
