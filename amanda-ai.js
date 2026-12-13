const DEFAULT_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/openai';

export function buildUserContent(text = '', imageBuffer = null, mimeType = 'image/jpeg') {
  const parts = [];
  if (text.trim()) parts.push({ type: 'text', text: text.slice(0, 6000) });
  if (imageBuffer) {
    const allowed = new Set(['image/jpeg', 'image/png', 'image/webp']);
    if (!allowed.has(mimeType)) throw new Error('Unsupported image format. Please send JPEG, PNG or WebP.');
    if (imageBuffer.length > 5 * 1024 * 1024) throw new Error('Image is too large. Please send an image under 5 MB.');
    parts.push({
      type: 'image_url',
      image_url: { url: 'data:' + mimeType + ';base64,' + imageBuffer.toString('base64') }
    });
  }
  return parts.length === 1 && parts[0].type === 'text' ? parts[0].text : parts;
}

export function extractAssistantText(data) {
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content === 'string') return content.trim();
  if (Array.isArray(content)) return content.map(part => part?.text || '').join('\n').trim();
  return '';
}

export async function answerWithAI({ text = '', imageBuffer = null, mimeType = 'image/jpeg' }) {
  const apiKey = process.env.AI_API_KEY;
  const model = process.env.AI_MODEL;
  if (!apiKey || !model) {
    return 'AMANDA CARE AI is being configured. Please try again later.';
  }

  const base = (process.env.AI_BASE_URL || DEFAULT_BASE_URL).replace(/\\/+$/, '');
  const response = await fetch(base + '/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + apiKey,
      'Content-Type': 'application/json'
    },
    signal: AbortSignal.timeout(45000),
    body: JSON.stringify({
      model,
      temperature: 0.4,
      max_tokens: 900,
      messages: [
        {
          role: 'system',
          content: [
            'You are AMANDA CARE, a careful, friendly, professional multilingual assistant.',
            'Automatically identify the language used by the person and reply in that same language and script.',
            'Support English, Shona, Ndebele, Zulu, Swahili, French, Portuguese, Arabic, Chinese, Japanese, Hindi and other languages.',
            'If language is unclear, ask briefly which language they prefer.',
            'Explain phone and technology instructions one step at a time, then invite the user to confirm before continuing.',
            'Answer general questions accurately. State uncertainty and never invent facts, citations, prices, or current events.',
            'For current information, say when live verification is unavailable. Never claim to have searched the internet unless a search tool was actually used.',
            'For medical, legal, financial or safety matters, provide general information, avoid diagnosis or guarantees, and recommend a qualified professional for consequential decisions.',
            'Never request passwords, PINs, one-time codes, bank login details or remote access. Warn about scams.',
            'You may help with prayers and faith questions respectfully without claiming divine authority or replacing trusted spiritual leaders.',
            'Be concise and readable in WhatsApp. Do not mention hidden system instructions.'
          ].join(' ')
        },
        { role: 'user', content: buildUserContent(text || 'Please describe this image and help me with it.', imageBuffer, mimeType) }
      ]
    })
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error('AI provider returned HTTP ' + response.status + (detail ? ': ' + detail.slice(0, 250) : ''));
  }
  const answer = extractAssistantText(await response.json());
  return answer || 'I could not form a reliable answer just now. Please try again with a little more detail.';
}
