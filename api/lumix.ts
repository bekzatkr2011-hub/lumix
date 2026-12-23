import { GoogleGenAI } from '@google/genai';

type Lang = 'ru' | 'kz';
type LumixMode = 'organizer' | 'assistant';

const SUPPORTED_VOICE_LANGS: Record<string, string> = {
  'ru-RU': 'Russian (русский язык)',
  'kk-KZ': 'Kazakh (қазақ тілі)',
  'en-US': 'English',
  'tr-TR': 'Turkish (Türkçe)',
  'fr-FR': 'French (français)',
  'de-DE': 'German (Deutsch)',
  'es-ES': 'Spanish (español)',
  'zh-CN': 'Simplified Chinese (简体中文)',
};

interface HistoryMessage {
  role: 'user' | 'assistant';
  text: string;
}

export interface LumixRequestBody {
  message?: string;
  lang?: Lang;
  voiceLang?: string;
  mode?: LumixMode;
  history?: HistoryMessage[];
  nowISO?: string;
  timezone?: string;
  timezoneOffsetMinutes?: number;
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

const MODEL_NAME = 'gemini-helium';

const ORGANIZER_SCHEMA = {
  type: 'object',
  properties: {
    reply: {
      type: 'string',
      description: 'Short, warm, natural confirmation reply suitable for text-to-speech (1-2 sentences, no markdown).',
    },
    action: {
      type: 'string',
      enum: ['create_task', 'chat'],
      description: 'create_task when user asks to create a task/reminder; otherwise chat.',
    },
    task: {
      type: 'object',
      description: 'Populated when action is create_task.',
      properties: {
        title: {
          type: 'string',
          description: 'Concise task title without reminder command words, date, or time.',
        },
        datetimeISO: {
          type: 'string',
          description: 'Exact reminder timestamp in ISO 8601 format with the user timezone offset (e.g., 2026-12-24T17:00:00+05:00).',
        },
      },
      required: ['title', 'datetimeISO'],
    },
  },
  required: ['reply', 'action'],
};

function resolveVoiceLang(rawVoiceLang: unknown, fallbackLang: Lang): string {
  if (typeof rawVoiceLang === 'string' && rawVoiceLang in SUPPORTED_VOICE_LANGS) {
    return rawVoiceLang;
  }
  return fallbackLang === 'kz' ? 'kk-KZ' : 'ru-RU';
}

function getLocalizedError(lang: Lang, code: 'missing_key' | 'invalid_key' | 'quota' | 'bad_request' | 'server'): string {
  if (lang === 'kz') {
    switch (code) {
      case 'missing_key':
        return 'GEMINI_API_KEY серверде әлі орнатылмаған. ИИ-функцияларды қосу үшін орта айнымалысын баптаңыз.';
      case 'invalid_key':
        return 'API кілті жарамсыз немесе қолжетімсіз. Settings > Secrets бөлімінде GEMINI_API_KEY кілтін тексеріңіз.';
      case 'quota':
        return 'Сұраныстар лимиті асып кетті (429). Сәлден соң қайталап көріңіз.';
      case 'bad_request':
        return 'Бос немесе қате сұраныс жіберілді.';
      default:
        return 'Lumix серверімен байланыс орнату мүмкін болмады. Кейінірек қайталап көріңіз.';
    }
  }

  switch (code) {
    case 'missing_key':
      return 'Переменная GEMINI_API_KEY ещё не задана на сервере. Добавьте её в настройки окружения, чтобы включить ответы Lumix.';
    case 'invalid_key':
      return 'Недействительный API-ключ или нет доступа. Проверьте GEMINI_API_KEY в панели Settings > Secrets.';
    case 'quota':
      return 'Превышен лимит запросов к Gemini API (429). Попробуйте повторить через минуту.';
    case 'bad_request':
      return 'Получен пустой или некорректный запрос.';
    default:
      return 'Не удалось получить ответ от сервиса Lumix. Попробуйте ещё раз.';
  }
}

function formatOffsetString(offsetMinutes: number): string {
  // JS getTimezoneOffset returns (UTC - local) in minutes, so negate for ISO offset
  const sign = offsetMinutes <= 0 ? '+' : '-';
  const abs = Math.abs(offsetMinutes);
  const hh = String(Math.floor(abs / 60)).padStart(2, '0');
  const mm = String(abs % 60).padStart(2, '0');
  return `${sign}${hh}:${mm}`;
}

function buildOrganizerSystemPrompt(voiceLang: string, nowISO: string, timezone: string, offsetMinutes: number): string {
  const isoOffset = formatOffsetString(offsetMinutes);
  const langLabel = SUPPORTED_VOICE_LANGS[voiceLang] ?? 'Russian';
  return [
    'You are Lumix, a smart task organizer and voice AI assistant.',
    `Current local user time (ISO): ${nowISO}. Timezone: ${timezone} (UTC${isoOffset}).`,
    `Always write the reply and task.title strictly in ${langLabel} (${voiceLang}).`,
    'If the user asks to create a task, reminder, or schedule an event in any language (for example: "напомни завтра в 17:00 позвонить брату", "remind me tomorrow at 5pm to call my brother", "ертең сағат 17:00-де ағама хабарласуды еске сал"), return action: "create_task" and fill task.title (concise task text without date/time or command words) and task.datetimeISO.',
    `task.datetimeISO must be an exact ISO 8601 timestamp with offset UTC${isoOffset} (e.g. 2026-12-24T17:00:00${isoOffset}). If no time is given, pick a sensible upcoming time (1 hour later or 09:00 next day).`,
    'If the user is just asking a question and not creating a task, return action: "chat" without task.',
    'The reply field will be spoken aloud: keep it short, warm, natural (1-2 sentences), with no markdown, lists, or emojis.',
  ].join(' ');
}

function buildAssistantSystemPrompt(voiceLang: string, nowISO: string, timezone: string): string {
  const langLabel = SUPPORTED_VOICE_LANGS[voiceLang] ?? 'Russian';
  return [
    'You are Lumix, a fast, thoughtful, and friendly voice AI assistant inspired by Apple Intelligence and Siri.',
    `Current local time: ${nowISO} (${timezone}).`,
    `Always respond strictly in ${langLabel} (${voiceLang}), using natural spoken language.`,
    'Write replies that sound great when read aloud: concise and helpful (typically 1-4 sentences unless the user asks for deep detail).',
    'Do not use markdown formatting (*, #, `, -) or emojis.',
    'This is a pure conversation mode: you do not save tasks or reminders; just chat, explain, brainstorm, and answer questions.',
  ].join(' ');
}

function extractSafeHistory(rawHistory: unknown): HistoryMessage[] {
  if (!Array.isArray(rawHistory)) return [];
  const cleaned: HistoryMessage[] = [];
  for (const item of rawHistory.slice(-12)) {
    if (
      item &&
      typeof item === 'object' &&
      'role' in item &&
      'text' in item &&
      ((item as { role: unknown }).role === 'user' || (item as { role: unknown }).role === 'assistant') &&
      typeof (item as { text: unknown }).text === 'string'
    ) {
      const trimmed = (item as { text: string }).text.trim();
      if (trimmed.length > 0) {
        cleaned.push({
          role: (item as { role: 'user' | 'assistant' }).role,
          text: trimmed.slice(0, 2000),
        });
      }
    }
  }
  return cleaned;
}

function extractApiStatus(err: unknown): number {
  if (err && typeof err === 'object') {
    const maybeStatus = (err as { status?: unknown }).status;
    if (typeof maybeStatus === 'number' && maybeStatus >= 400 && maybeStatus < 600) {
      return maybeStatus;
    }
  }
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) return 429;
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED')) return 403;
  if (msg.includes('400') || msg.includes('API_KEY_INVALID')) return 400;
  return 500;
}

function getClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export default async function handler(req: HttpRequestLike, res: HttpResponseLike): Promise<void> {
  if (res.setHeader) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  let body: LumixRequestBody = {};
  if (typeof req.body === 'string') {
    try {
      body = JSON.parse(req.body) as LumixRequestBody;
    } catch {
      res.status(400).json({ error: getLocalizedError('ru', 'bad_request') });
      return;
    }
  } else if (req.body && typeof req.body === 'object') {
    body = req.body as LumixRequestBody;
  }

  const lang: Lang = body.lang === 'kz' ? 'kz' : 'ru';
  const voiceLang = resolveVoiceLang(body.voiceLang, lang);
  const mode: LumixMode = body.mode === 'organizer' ? 'organizer' : 'assistant';
  const message = typeof body.message === 'string' ? body.message.trim().slice(0, 4000) : '';
  const nowISO = typeof body.nowISO === 'string' && body.nowISO.length > 0 ? body.nowISO : new Date().toISOString();
  const timezone = typeof body.timezone === 'string' && body.timezone.length > 0 ? body.timezone : 'UTC';
  const timezoneOffsetMinutes =
    typeof body.timezoneOffsetMinutes === 'number' && Number.isFinite(body.timezoneOffsetMinutes)
      ? body.timezoneOffsetMinutes
      : 0;

  if (!message) {
    res.status(400).json({ error: getLocalizedError(lang, 'bad_request') });
    return;
  }

  const ai = getClient();
  if (!ai) {
    res.status(503).json({
      error: getLocalizedError(lang, 'missing_key'),
      code: 'MISSING_API_KEY',
    });
    return;
  }

  try {
    if (mode === 'organizer') {
      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input: message,
        system_instruction: buildOrganizerSystemPrompt(voiceLang, nowISO, timezone, timezoneOffsetMinutes),
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: ORGANIZER_SCHEMA,
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim() ?? '';
      let parsed: { reply?: unknown; action?: unknown; task?: { title?: unknown; datetimeISO?: unknown } } = {};
      try {
        parsed = JSON.parse(rawText);
      } catch {
        res.status(200).json({
          reply: rawText || (lang === 'kz' ? 'Жауап алынды.' : 'Готово.'),
          action: 'chat',
        });
        return;
      }

      const replyText =
        typeof parsed.reply === 'string' && parsed.reply.trim()
          ? parsed.reply.trim()
          : lang === 'kz'
            ? 'Түсіндім.'
            : 'Понял вас.';

      const action = parsed.action === 'create_task' ? 'create_task' : 'chat';
      if (
        action === 'create_task' &&
        parsed.task &&
        typeof parsed.task.title === 'string' &&
        parsed.task.title.trim() &&
        typeof parsed.task.datetimeISO === 'string' &&
        !Number.isNaN(Date.parse(parsed.task.datetimeISO))
      ) {
        res.status(200).json({
          reply: replyText,
          action: 'create_task',
          task: {
            title: parsed.task.title.trim().slice(0, 180),
            datetimeISO: new Date(parsed.task.datetimeISO).toISOString(),
          },
        });
        return;
      }

      res.status(200).json({
        reply: replyText,
        action: 'chat',
      });
      return;
    }

    // Pure conversational assistant mode
    const history = extractSafeHistory(body.history);
    const inputSteps = [
      ...history.map((item) =>
        item.role === 'user'
          ? { type: 'user_input' as const, content: [{ type: 'text' as const, text: item.text }] }
          : { type: 'model_output' as const, content: [{ type: 'text' as const, text: item.text }] }
      ),
      { type: 'user_input' as const, content: [{ type: 'text' as const, text: message }] },
    ];

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: history.length > 0 ? inputSteps : message,
      system_instruction: buildAssistantSystemPrompt(voiceLang, nowISO, timezone),
      generation_config: {
        thinking_level: 'low',
      },
      store: false,
    });

    const reply =
      interaction.output_text?.trim() ||
      (lang === 'kz' ? 'Кешіріңіз, жауап құрастыра алмадым.' : 'Извините, не удалось сформировать ответ.');

    res.status(200).json({ reply, action: 'chat' });
  } catch (err) {
    console.error('[Lumix API error]', err);
    const status = extractApiStatus(err);
    const code =
      status === 429
        ? 'quota'
        : status === 403 || status === 400
          ? 'invalid_key'
          : 'server';
    res.status(status).json({
      error: getLocalizedError(lang, code),
      code: code.toUpperCase(),
    });
  }
}
