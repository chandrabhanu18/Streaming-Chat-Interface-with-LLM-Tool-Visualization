import { createChatCompletionStream } from './src/providers/llmProvider.js';

async function run() {
  const stream = createChatCompletionStream({
    model: 'llama3.2:latest',
    messages: [{ role: 'user', content: 'Please use the calculator tool to compute 50 * 12 and return the result.' }],
    tools: [
      {
        type: 'function',
        function: {
          name: 'calculator',
          description: 'Performs arithmetic calculations',
          parameters: {
            type: 'object',
            properties: {
              expression: { type: 'string', description: 'Arithmetic expression' },
            },
            required: ['expression'],
          },
        },
      },
    ],
    temperature: 0.7,
  });

  for await (const event of stream) {
    console.log(JSON.stringify(event));
  }
}

run().catch((err) => {
  console.error('ERROR', err);
  process.exit(1);
});