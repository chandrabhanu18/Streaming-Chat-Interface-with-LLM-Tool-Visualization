import fetch from 'node-fetch';

async function main() {
  const baseUrl = process.env.LLM_BASE_URL || 'http://host.docker.internal:11434';
  const body = {
    model: 'llama3.2:latest',
    messages: [
      { role: 'user', content: 'Please use the calculator tool to compute 50 * 12 and return the result.' },
    ],
    functions: [
      {
        name: 'calculator',
        description: 'Performs arithmetic calculations',
        parameters: {
          type: 'object',
          properties: {
            expression: {
              type: 'string',
              description: 'Arithmetic expression',
            },
          },
          required: ['expression'],
        },
      },
    ],
    function_call: 'auto',
  };

  const resp = await fetch(`${baseUrl.replace(/\/$/, '')}/v1/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await resp.text();
  console.log('status', resp.status);
  console.log(text);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});