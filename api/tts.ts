import { GoogleGenAI } from '@google/genai';

type VoicePersona = 'orbit' | 'ember';

interface TtsRequestBody {
  text?: string;
  voice?: string;
  lang?: string;
}

interface HttpRequestLike {
  method?: string;
  body?: unknown;
}

interface HttpResponseLike {
  status: (code: number) => HttpResponseLike;
  json: (payload: unknown) => void;
  setHeader?: (name: string, value: string) => void;
}

const TTS_MODEL = 'gemini-3.8-flash-lite-tts';

const SUPPORTED_TTS_LANGS = new Set([
  'ru-RU',
  'kk-KZ',
  'en-US',
  'tr-TR',
  'fr-FR',
  'de-DE',
  'es-ES',
  'zh-CN',
]);

const VOICE_PRESETS: Record<VoicePersona, { geminiVoice: string; style: string }> = {
  orbit: {
    geminiVoice: 'Charon',
    style:
      'Говори естественно, как живой человек в спокойном разговоре, без интонации диктора. Мягкая, чистая, дружелюбная и уверенная подача.',
  },
  ember: {
    geminiVoice: 'Fenrir',
    style:
      'Говори естественно, как живой человек в тёплом разговоре, без интонации диктора. Живая, энергичная, выразительная и доброжелательная подача.',
  },
};

// Module-scope v1beta client for Gemini TTS (required for speech_config / speech_metadata).
let cachedAudioClient: GoogleGenAI | null = null;
let cachedApiKey = '';

function getAudioClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  if (!cachedAudioClient || cachedApiKey !== apiKey) {
    cachedAudioClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedApiKey = apiKey;
  }
  return cachedAudioClient;
}

function normalizeLang(rawLang: unknown): string {
  if (typeof rawLang !== 'string') return 'ru-RU';
  const trimmed = rawLang.trim();
  if (trimmed === 'ru') return 'ru-RU';
  if (trimmed === 'kz' || trimmed === 'kk') return 'kk-KZ';
  if (SUPPORTED_TTS_LANGS.has(trimmed)) return trimmed;
  return 'ru-RU';
}

function normalizeVoice(rawVoice: unknown): VoicePersona {
  if (typeof rawVoice === 'string' && rawVoice.trim().toLowerCase() === 'ember') {
    return 'ember';
  }
  return 'orbit';
}

export default async function handler(req: HttpRequestLike, res: HttpResponseLike): Promise<void> {
  if (res.setHeader) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  let body: TtsRequestBody = {};
  if (typeof req.body === 'string') {
    try {
      body = JSON.parse(req.body) as TtsRequestBody;
    } catch {
      res.status(400).json({ error: 'Invalid JSON body' });
      return;
    }
  } else if (req.body && typeof req.body === 'object') {
    body = req.body as TtsRequestBody;
  }

  const text = typeof body.text === 'string' ? body.text.replace(/[*_`#>]/g, '').trim().slice(0, 1200) : '';
  if (!text) {
    res.status(400).json({ error: 'Text is required' });
    return;
  }

  const voice = normalizeVoice(body.voice);
  const language = normalizeLang(body.lang);
  const preset = VOICE_PRESETS[voice];

  const audioAi = getAudioClient();
  if (!audioAi) {
    res.status(503).json({
      error: 'GEMINI_API_KEY is not configured on the server.',
      code: 'MISSING_API_KEY',
    });
    return;
  }

  try {
    const interaction = await audioAi.interactions.create({
      model: TTS_MODEL,
      input: [
        {
          type: 'text',
          text,
          annotations: [
            {
              type: 'speech_metadata',
              style: preset.style,
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language,
            voice: preset.geminiVoice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({
        error: 'Gemini TTS returned empty audio output.',
        code: 'EMPTY_AUDIO',
      });
      return;
    }

    res.status(200).json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || 'audio/wav',
      voice,
      geminiVoice: preset.geminiVoice,
    });
  } catch (err) {
    console.error('[Lumix TTS error]', err);
    res.status(502).json({
      error: err instanceof Error ? err.message : 'TTS generation failed',
      code: 'TTS_FAILED',
    });
  }
}
