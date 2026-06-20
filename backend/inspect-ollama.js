import { createChatCompletion, createChatCompletionStream } from './src/providers/llmProvider.js';

async function inspect() {
  const messages = [{ role: 'user', content: 'Please use the calculator tool to compute 50 * 12 and return only the function call.' }];
  try {
    const resp = await createChatCompletion({
      model: process.env.LLM_MODEL || 'llama3.2:latest',
      messages,
      temperature: 0.7,
      tools: [
        {
          name: 'calculator',
          description: 'Evaluate mathematical expressions safely.',
          parameters: {
            type: 'object',
            properties: {
              expression: { type: 'string' },
            },
            required: ['expression'],
          },
        },
      ],
    });
    console.log(JSON.stringify(resp, null, 2));
  } catch (err) {
    console.error('error', err);
  }
}

inspect();
