import fs from 'fs';

async function run() {
  const base = 'http://localhost:3001';
  const results = [];

  const healthRes = await fetch(`${base}/health`);
  results.push({ test: 'health', status: healthRes.status, body: await healthRes.text() });

  try {
    const frontendRes = await fetch('http://localhost:3000');
    results.push({ test: 'frontend', status: frontendRes.status, body: (await frontendRes.text()).slice(0, 200) });
  } catch (err) {
    results.push({ test: 'frontend', error: err.message });
  }

  const tokenRes = await fetch(`${base}/api/tokens/count`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: 'Hello world' }),
  });
  results.push({ test: 'token_count', status: tokenRes.status, body: await tokenRes.json() });

  const summarizeRes = await fetch(`${base}/api/chat/summarize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: [{ role: 'user', content: 'Hello, summarize this single message.' }] }),
  });
  results.push({ test: 'summarize', status: summarizeRes.status, body: await summarizeRes.json() });

  const streamPrompt = 'Please use the calculator tool to compute 50 * 12 and return the result.';
  const streamRes = await fetch(`${base}/api/chat/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: [{ role: 'user', content: streamPrompt }] }),
  });
  const streamText = await streamRes.text();
  results.push({ test: 'stream', status: streamRes.status, body: streamText.slice(0, 2000) });
  results.push({ test: 'stream_contains_tool_call', value: streamText.includes('event: tool_call_start') && streamText.includes('event: tool_result') });

  console.log(JSON.stringify(results, null, 2));
}

run().catch(err => {
  console.error('runtime error', err);
  process.exit(1);
});
