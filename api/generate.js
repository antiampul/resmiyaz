const MODEL = process.env.MODEL_NAME || 'claude-sonnet-5-5';
const MAX_PROMPT_CHARS = 6000;

export default async function handler(req, res) {
  // Site ve API aynı domain'de olduğu için CORS gerekmez.
  // Başka bir domain'den çağıracaksan Vercel'de ALLOWED_ORIGIN tanımla.
  if (process.env.ALLOWED_ORIGIN) {
    res.setHeader('Access-Control-Allow-Origin', process.env.ALLOWED_ORIGIN);
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const prompt = req.body && req.body.prompt;
  if (!prompt || typeof prompt !== 'string') {
    return res.status(400).json({ error: 'Prompt gerekli' });
  }
  if (prompt.length > MAX_PROMPT_CHARS) {
    return res.status(413).json({ error: 'Metin çok uzun' });
  }

  const apiKey = process.env.ANTHROPIC_KEY;
  if (!apiKey) return res.status(500).json({ error: 'API key yapılandırılmamış' });

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 1500,
        messages: [{ role: 'user', content: prompt }]
      })
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      // Gerçek hatayı yalnızca sunucu loguna yaz (kullanıcı metnini loglama).
      console.error('Anthropic API hatası:', response.status, err.error?.type, err.error?.message);
      return res.status(response.status).json({ error: 'Şu an dilekçe oluşturulamadı, lütfen tekrar deneyin.' });
    }

    const data = await response.json();
    const textBlock = (data.content || []).find((b) => b.type === 'text');
    if (!textBlock) {
      return res.status(502).json({ error: 'Boş yanıt alındı, lütfen tekrar deneyin.' });
    }
    return res.status(200).json({ result: textBlock.text });
  } catch (err) {
    console.error('Sunucu hatası:', err.message);
    return res.status(500).json({ error: 'Bir hata oluştu, lütfen tekrar deneyin.' });
  }
}
