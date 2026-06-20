import fetch from 'node-fetch';

const base = 'http://localhost:3001';

async function testSummarize() {
  const res = await fetch(`${base}/api/chat/summarize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: [{ role: 'user', content: 'Hello, can you summarize this chat?' }],
    }),
  });

  const text = await res.text();
  console.log('summarize status', res.status);
  console.log('summarize body', text);
}

async function testStream() {
  const res = await fetch(`${base}/api/chat/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: [{ role: 'user', content: 'What is the weather today?' }],
    }),
  });

  console.log('stream status', res.status);
  const text = await res.text();
  console.log('stream response:', text);
}

(async () => {
  try {
    await testSummarize();
  } catch (error) {
    console.error('summarize failed', error);
  }

  try {
    await testStream();
  } catch (error) {
    console.error('stream failed', error);
  }
})();
