import { GoogleGenAI } from '@google/genai';

type Lang = 'ru' | 'kz';
type LumixMode = 'organizer' | 'assistant';

interface HistoryMessage {
  role: 'user' | 'assistant';
  text: string;
}

export interface LumixRequestBody {
  message?: string;
  lang?: Lang;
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
      description: 'Краткий, естественный и дружелюбный ответ пользователю для озвучивания (1-2 предложения, без markdown).',
    },
    action: {
      type: 'string',
      enum: ['create_task', 'chat'],
      description: 'create_task — если пользователь просит создать задачу/напоминание; иначе chat.',
    },
    task: {
      type: 'object',
      description: 'Заполняется, когда action равен create_task.',
      properties: {
        title: {
          type: 'string',
          description: 'Короткий и понятный текст задачи без слов "напомни", "создай задачу", времени и даты.',
        },
        datetimeISO: {
          type: 'string',
          description: 'Точная дата и время напоминания в формате ISO 8601 со смещением часового пояса пользователя (например, 2026-12-24T17:00:00+05:00). Если время не указано, поставь ближайшее разумное время (через 1 час или 09:00 следующего дня).',
        },
      },
      required: ['title', 'datetimeISO'],
    },
  },
  required: ['reply', 'action'],
};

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

function buildOrganizerSystemPrompt(lang: Lang, nowISO: string, timezone: string, offsetMinutes: number): string {
  const isoOffset = formatOffsetString(offsetMinutes);
  if (lang === 'kz') {
    return [
      'Сен — Lumix, пайдаланушының ақылды тапсырмалар органайзері мен дауыстық көмекшісісің.',
      `Қазіргі уақыт (ISO): ${nowISO}. Уақыт белдеуі: ${timezone} (UTC${isoOffset}).`,
      'Тек қазақ тілінде жауап бер.',
      'Егер пайдаланушы тапсырма қосуды, еске салуды немесе бір істі жоспарлауды сұраса (мысалы: "ертең сағат 17:00-де ағама хабарласуды еске сал"), action мәнін "create_task" деп қойып, task.title және task.datetimeISO өрістерін нақты толтыр.',
      `datetimeISO міндетті түрде UTC${isoOffset} ығысуымен ISO 8601 форматында болуы тиіс (мысалы: 2026-12-24T17:00:00${isoOffset}).`,
      'Егер пайдаланушы жай сұрақ қойса, action мәнін "chat" деп қойып, task өрісін қоспа.',
      'reply өрісі дауыстап оқуға арналған: қысқа, табиғи, 1-2 сөйлем, markdown және эмодзисіз жаз.',
    ].join(' ');
  }

  return [
    'Ты — Lumix, умный органайзер задач и голосовой ИИ-ассистент.',
    `Текущее локальное время пользователя (ISO): ${nowISO}. Часовой пояс: ${timezone} (UTC${isoOffset}).`,
    'Отвечай строго на русском языке.',
    'Если пользователь просит создать задачу, напоминание или запланировать дело (например: «напомни завтра в 17:00 позвонить брату», «встреча в пятницу в 14:30», «купить молоко через час»), верни action: "create_task" и заполни task.title (краткая суть дела) и task.datetimeISO.',
    `task.datetimeISO должен быть точным моментом в формате ISO 8601 со смещением пользователя UTC${isoOffset} (например: 2026-12-24T17:00:00${isoOffset}).`,
    'Если пользователь не просит создавать задачу, верни action: "chat" без объекта task.',
    'Поле reply предназначено для озвучки голосом: коротко, тепло, естественно, 1-2 предложения, без markdown, списков и эмодзи.',
  ].join(' ');
}

function buildAssistantSystemPrompt(lang: Lang, nowISO: string, timezone: string): string {
  if (lang === 'kz') {
    return [
      'Сен — Lumix, Apple Intelligence / Siri стиліндегі жылдам, сыпайы және ақылды дауыстық ИИ-ассистентсің.',
      `Қазіргі уақыт: ${nowISO} (${timezone}).`,
      'Тек қазақ тілінде, табиғи ауызекі стильде жауап бер.',
      'Жауаптарыңды қысқа, нақты және дауыстап оқуға ыңғайлы етіп жаз (әдетте 1-4 сөйлем, егер пайдаланушы толық түсіндіруді сұрамаса).',
      'Markdown белгілерін (*, #, `, -) және эмодзилерді қолданба.',
      'Бұл таза сұхбат режимі: тапсырмаларды сақтамайсың, тек сұрақтарға жауап бересің, ой бөлісесің және көмектесесің.',
    ].join(' ');
  }

  return [
    'Ты — Lumix, быстрый, умный и доброжелательный голосовой ИИ-ассистент в духе Siri и Apple Intelligence.',
    `Текущее локальное время: ${nowISO} (${timezone}).`,
    'Отвечай строго на русском языке, живым естественным языком.',
    'Пиши ответы так, чтобы их было приятно слушать вслух: лаконично и по делу (обычно 1-4 предложения, если пользователь явно не просит подробный разбор).',
    'Не используй markdown-разметку (*, #, `, -) и эмодзи.',
    'Это режим чистого диалога: ты не сохраняешь задачи и напоминания, а просто общаешься, объясняешь, придумываешь идеи и помогаешь с вопросами.',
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
        system_instruction: buildOrganizerSystemPrompt(lang, nowISO, timezone, timezoneOffsetMinutes),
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
      system_instruction: buildAssistantSystemPrompt(lang, nowISO, timezone),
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
