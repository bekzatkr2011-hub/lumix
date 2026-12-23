import type { ChatMessage, Lang, LumixApiResponse, VoiceLangCode } from '../types';

interface SendLumixParams {
  message: string;
  lang: Lang;
  voiceLang?: VoiceLangCode;
  mode: 'organizer' | 'assistant';
  history?: ChatMessage[];
}

export async function sendToLumix({
  message,
  lang,
  voiceLang,
  mode,
  history = [],
}: SendLumixParams): Promise<LumixApiResponse> {
  const now = new Date();
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const timezoneOffsetMinutes = now.getTimezoneOffset();

  const payload = {
    message,
    lang,
    voiceLang,
    mode,
    nowISO: now.toISOString(),
    timezone,
    timezoneOffsetMinutes,
    history:
      mode === 'assistant'
        ? history
            .filter((m) => !m.isError)
            .slice(-10)
            .map((m) => ({ role: m.role, text: m.text }))
        : [],
  };

  const response = await fetch('/api/lumix', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  let data: LumixApiResponse = {};
  try {
    data = (await response.json()) as LumixApiResponse;
  } catch {
    data = {};
  }

  if (!response.ok) {
    throw new Error(
      data.error ||
        (lang === 'kz'
          ? 'Серверден жауап алу мүмкін болмады.'
          : 'Не удалось получить ответ от сервера.')
    );
  }

  return data;
}
