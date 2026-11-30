export async function executeOpenAiRequest(params: {
  apiKey: string;
  model?: string;
  prompt: string;
  systemInstruction?: string;
}) {
  const { apiKey, model = 'gpt-4o-mini', prompt, systemInstruction } = params;
  if (!apiKey) {
    throw new Error('OpenAI API key is required.');
  }

  const messages: Array<{ role: string; content: string }> = [];
  if (systemInstruction) {
    messages.push({ role: 'system', content: systemInstruction });
  }
  messages.push({ role: 'user', content: prompt });

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.7
    })
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    throw new Error(`OpenAI API Error (${res.status}): ${errBody || res.statusText}`);
  }

  const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const text = data.choices?.[0]?.message?.content || '';

  return {
    text,
    candidates: []
  };
}
