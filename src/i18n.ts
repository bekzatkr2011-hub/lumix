import type { Lang, VoiceLangCode } from './types';

export interface VoiceLanguageOption {
  code: VoiceLangCode;
  name: string;
  shortCode: string;
  englishName: string;
  samplePhrase: string;
  wakeGreeting: string;
}

export const VOICE_LANGUAGES: VoiceLanguageOption[] = [
  {
    code: 'ru-RU',
    name: 'Русский',
    shortCode: 'RU',
    englishName: 'Russian',
    samplePhrase: 'Привет! Я Lumix. Громкость и голос настроены отлично.',
    wakeGreeting: 'Да, чем могу помочь?',
  },
  {
    code: 'kk-KZ',
    name: 'Қазақша',
    shortCode: 'KZ',
    englishName: 'Kazakh',
    samplePhrase: 'Сәлем! Мен Lumix. Дауыс пен дыбыс деңгейі дайын.',
    wakeGreeting: 'Иә, немен көмектесе аламын?',
  },
  {
    code: 'en-US',
    name: 'English',
    shortCode: 'EN',
    englishName: 'English',
    samplePhrase: 'Hi! I am Lumix. Your voice and volume settings are ready.',
    wakeGreeting: 'Yes, how can I help?',
  },
  {
    code: 'tr-TR',
    name: 'Türkçe',
    shortCode: 'TR',
    englishName: 'Turkish',
    samplePhrase: 'Merhaba! Ben Lumix. Ses ve ses seviyesi ayarlandı.',
    wakeGreeting: 'Evet, nasıl yardımcı olabilirim?',
  },
  {
    code: 'fr-FR',
    name: 'Français',
    shortCode: 'FR',
    englishName: 'French',
    samplePhrase: 'Bonjour ! Je suis Lumix. Votre voix et le volume sont prêts.',
    wakeGreeting: 'Oui, comment puis-je vous aider ?',
  },
  {
    code: 'de-DE',
    name: 'Deutsch',
    shortCode: 'DE',
    englishName: 'German',
    samplePhrase: 'Hallo! Ich bin Lumix. Stimme und Lautstärke sind eingestellt.',
    wakeGreeting: 'Ja, wie kann ich helfen?',
  },
  {
    code: 'es-ES',
    name: 'Español',
    shortCode: 'ES',
    englishName: 'Spanish',
    samplePhrase: '¡Hola! Soy Lumix. La voz y el volumen están listos.',
    wakeGreeting: 'Sí, ¿en qué puedo ayudarte?',
  },
  {
    code: 'zh-CN',
    name: '中文',
    shortCode: 'ZH',
    englishName: 'Chinese',
    samplePhrase: '你好！我是 Lumix。语音和音量已准备就绪。',
    wakeGreeting: '在的，有什么可以帮您？',
  },
];

export function getVoiceLanguageMeta(code: VoiceLangCode): VoiceLanguageOption {
  return VOICE_LANGUAGES.find((item) => item.code === code) ?? VOICE_LANGUAGES[0];
}

export interface Translations {
  localeTag: string;
  appSubtitle: string;
  askLumix: string;
  installApp: string;
  installIOS: string;
  iosGuideTitle: string;
  iosGuideStep1: string;
  iosGuideStep2: string;
  close: string;
  offlineBanner: string;

  // Organizer
  organizerTitle: string;
  organizerHint: string;
  taskInputPlaceholder: string;
  dateTimeLabel: string;
  addTask: string;
  voiceAddTitle: string;
  voiceListening: string;
  voiceProcessing: string;
  voiceStop: string;
  filterAll: string;
  filterActive: string;
  filterDone: string;
  tasksCountActive: (n: number) => string;
  tasksCountDone: (n: number) => string;
  emptyTitle: string;
  emptySubtitle: string;
  examplesLabel: string;
  quickExamples: string[];
  markDone: string;
  markUndone: string;
  deleteTask: string;
  overdue: string;
  today: string;
  tomorrow: string;
  taskCreatedToast: string;
  clearCompleted: string;

  // Notifications
  notificationsEnable: string;
  notificationsOn: string;
  notificationsBlocked: string;
  notificationsUnsupported: string;
  notificationTitle: string;
  notificationPromptText: string;

  // Pure Assistant Overlay
  backToTasks: string;
  clearChat: string;
  wakeWordToggleLabel: string;
  wakeWordToggleHint: string;
  wakeWordGreeting: string;
  wakeWordUnsupported: string;
  stateIdle: string;
  stateWake: string;
  stateListening: string;
  stateThinking: string;
  stateSpeaking: string;
  assistantEmptyTitle: string;
  assistantEmptyHint: string;
  assistantSuggestions: string[];
  assistantInputPlaceholder: string;
  sendMessage: string;
  startMic: string;
  stopMic: string;
  repeatSpeech: string;
  stopSpeech: string;
  speechUnsupported: string;
  micPermissionDenied: string;
  networkError: string;
  noVoiceDetected: string;
  interimLabel: string;

  // Settings Modal
  settingsOpen: string;
  settingsTitle: string;
  settingsSubtitle: string;
  voicePersonaLabel: string;
  orbitTitle: string;
  orbitStyle: string;
  orbitDesc: string;
  emberTitle: string;
  emberStyle: string;
  emberDesc: string;
  voiceLangLabel: string;
  voiceSelectLabel: string;
  voiceAutoOption: string;
  voiceSingleHint: string;
  voiceUnavailableHint: string;
  volumeLabel: string;
  testSound: string;
  testSoundLoading: string;
  testSoundStop: string;
  fallbackNotice: string;
}

const RU: Translations = {
  localeTag: 'ru-RU',
  appSubtitle: 'Задачи и напоминания',
  askLumix: 'Спросить Lumix',
  installApp: 'Установить',
  installIOS: 'На экран',
  iosGuideTitle: 'Добавить Lumix на экран',
  iosGuideStep1: 'Нажмите кнопку «Поделиться» в панели Safari.',
  iosGuideStep2: 'Выберите «На экран „Домой“».',
  close: 'Закрыть',
  offlineBanner: 'Нет сети — локальные задачи доступны',

  organizerTitle: 'Сегодня и далее',
  organizerHint: 'Добавьте дело вручную или продиктуйте голосом',
  taskInputPlaceholder: 'Например: позвонить брату завтра в 17:00',
  dateTimeLabel: 'Дата и время',
  addTask: 'Добавить',
  voiceAddTitle: 'Добавить задачу голосом',
  voiceListening: 'Слушаю команду...',
  voiceProcessing: 'Lumix разбирает задачу...',
  voiceStop: 'Остановить',
  filterAll: 'Все',
  filterActive: 'Активные',
  filterDone: 'Готовые',
  tasksCountActive: (n) => `${n} активных`,
  tasksCountDone: (n) => `${n} выполнено`,
  emptyTitle: 'Список пока пуст',
  emptySubtitle: 'Скажите: «Напомни завтра в 17:00 позвонить брату» или введите задачу вручную.',
  examplesLabel: 'Попробуйте сказать или нажать',
  quickExamples: [
    'Напомни завтра в 17:00 позвонить брату',
    'Сегодня в 20:00 тренировка',
    'Через 30 минут проверить почту',
  ],
  markDone: 'Отметить выполненной',
  markUndone: 'Вернуть в активные',
  deleteTask: 'Удалить задачу',
  overdue: 'Просрочено',
  today: 'Сегодня',
  tomorrow: 'Завтра',
  taskCreatedToast: 'Задача добавлена',
  clearCompleted: 'Очистить готовые',

  notificationsEnable: 'Включить уведомления',
  notificationsOn: 'Уведомления активны',
  notificationsBlocked: 'Уведомления запрещены в браузере',
  notificationsUnsupported: 'Уведомления не поддерживаются',
  notificationTitle: 'Напоминание Lumix',
  notificationPromptText: 'Пора выполнить задачу',

  backToTasks: 'Назад к задачам',
  clearChat: 'Очистить',
  wakeWordToggleLabel: 'Активация по слову «Люмикс»',
  wakeWordToggleHint: 'Работает, пока вкладка открыта',
  wakeWordGreeting: 'Да, чем могу помочь?',
  wakeWordUnsupported: 'Распознавание речи не поддерживается в этом браузере',
  stateIdle: 'Нажмите на сферу или задайте вопрос',
  stateWake: 'Жду слово «Люмикс»...',
  stateListening: 'Слушаю вас...',
  stateThinking: 'Думаю...',
  stateSpeaking: 'Говорю...',
  assistantEmptyTitle: 'Чем могу помочь?',
  assistantEmptyHint: 'Живой диалог без сохранения задач. Спросите о чём угодно голосом или текстом.',
  assistantSuggestions: [
    'Объясни простыми словами, как работает квантовый компьютер',
    'Придумай быстрый ужин за 20 минут',
    'Как лучше подготовиться к собеседованию?',
  ],
  assistantInputPlaceholder: 'Спросите Lumix о чём угодно...',
  sendMessage: 'Отправить',
  startMic: 'Говорить',
  stopMic: 'Стоп',
  repeatSpeech: 'Повторить озвучку',
  stopSpeech: 'Остановить озвучку',
  speechUnsupported: 'Этот браузер не поддерживает голосовой ввод (Web Speech API).',
  micPermissionDenied: 'Доступ к микрофону запрещён. Разрешите его в настройках браузера.',
  networkError: 'Ошибка соединения с сервером. Проверьте интернет и попробуйте снова.',
  noVoiceDetected: 'Речь не распознана. Попробуйте ещё раз чуть громче.',
  interimLabel: 'Вы говорите',

  settingsOpen: 'Настройки',
  settingsTitle: 'Настройки Lumix',
  settingsSubtitle: 'Выберите живой голос, язык и громкость',
  voicePersonaLabel: 'Голос Lumix',
  orbitTitle: 'Orbit',
  orbitStyle: 'Стиль Gemini',
  orbitDesc: 'Спокойный, чистый и естественный собеседник',
  emberTitle: 'Ember',
  emberStyle: 'Стиль ChatGPT',
  emberDesc: 'Энергичный, выразительный и тёплый живой голос',
  voiceLangLabel: 'Язык речи и диалога',
  voiceSelectLabel: 'Резервный голос браузера',
  voiceAutoOption: 'Автоматический подбор',
  voiceSingleHint: 'Доступен стандартный голос системы для этого языка.',
  voiceUnavailableHint: 'В браузере нет отдельного голоса — при недоступности сервера сработает системный.',
  volumeLabel: 'Громкость голоса',
  testSound: 'Прослушать голос',
  testSoundLoading: 'Генерация...',
  testSoundStop: 'Остановить',
  fallbackNotice: 'Серверная озвучка недоступна — использован локальный голос.',
};

const KZ: Translations = {
  localeTag: 'kk-KZ',
  appSubtitle: 'Тапсырмалар мен еске салулар',
  askLumix: 'Lumix-тен сұрау',
  installApp: 'Орнату',
  installIOS: 'Экранға',
  iosGuideTitle: 'Lumix-ті басты экранға қосу',
  iosGuideStep1: 'Safari панеліндегі «Бөлісу» батырмасын басыңыз.',
  iosGuideStep2: '«Басты экранға қосу» тармағын таңдаңыз.',
  close: 'Жабу',
  offlineBanner: 'Интернет жоқ — жергілікті тапсырмалар қолжетімді',

  organizerTitle: 'Бүгін және алда',
  organizerHint: 'Тапсырманы қолмен қосыңыз немесе дауыспен айтыңыз',
  taskInputPlaceholder: 'Мысалы: ертең сағат 17:00-де ағама хабарласу',
  dateTimeLabel: 'Күні мен уақыты',
  addTask: 'Қосу',
  voiceAddTitle: 'Тапсырманы дауыспен қосу',
  voiceListening: 'Тыңдап тұрмын...',
  voiceProcessing: 'Lumix тапсырманы өңдеуде...',
  voiceStop: 'Тоқтату',
  filterAll: 'Барлығы',
  filterActive: 'Белсенді',
  filterDone: 'Аяқталған',
  tasksCountActive: (n) => `${n} белсенді`,
  tasksCountDone: (n) => `${n} орындалды`,
  emptyTitle: 'Тізім әзірге бос',
  emptySubtitle: 'Айтыңыз: «Ертең сағат 17:00-де ағама хабарласуды еске сал» немесе қолмен жазыңыз.',
  examplesLabel: 'Байқап көріңіз',
  quickExamples: [
    'Ертең сағат 17:00-де ағама хабарласуды еске сал',
    'Бүгін сағат 20:00-де жаттығу',
    '30 минуттан кейін поштаны тексеру',
  ],
  markDone: 'Орындалды деп белгілеу',
  markUndone: 'Белсендіге қайтару',
  deleteTask: 'Тапсырманы жою',
  overdue: 'Уақыты өткен',
  today: 'Бүгін',
  tomorrow: 'Ертең',
  taskCreatedToast: 'Тапсырма қосылды',
  clearCompleted: 'Аяқталғандарды тазалау',

  notificationsEnable: 'Хабарламаларды қосу',
  notificationsOn: 'Хабарламалар қосулы',
  notificationsBlocked: 'Браузерде хабарламаларға тыйым салынған',
  notificationsUnsupported: 'Хабарламаларға қолдау көрсетілмейді',
  notificationTitle: 'Lumix еске салуы',
  notificationPromptText: 'Тапсырманы орындау уақыты келді',

  backToTasks: 'Тапсырмаларға оралу',
  clearChat: 'Тазалау',
  wakeWordToggleLabel: '«Люмикс» сөзімен іске қосу',
  wakeWordToggleHint: 'Қойынды ашық тұрғанда жұмыс істейді',
  wakeWordGreeting: 'Иә, немен көмектесе аламын?',
  wakeWordUnsupported: 'Бұл браузерде дауысты тану қолжетімсіз',
  stateIdle: 'Сфераны басыңыз немесе сұрақ қойыңыз',
  stateWake: '«Люмикс» сөзін күтіп тұрмын...',
  stateListening: 'Сізді тыңдап тұрмын...',
  stateThinking: 'Ойланудамын...',
  stateSpeaking: 'Сөйлеп тұрмын...',
  assistantEmptyTitle: 'Немен көмектесе аламын?',
  assistantEmptyHint: 'Тапсырма сақтамайтын таза сұхбат. Дауыспен немесе жазбаша кез келген сұрақ қойыңыз.',
  assistantSuggestions: [
    'Кванттық компьютер қалай жұмыс істейтінін қарапайым тілмен түсіндір',
    '20 минутта дайындалатын жеңіл кешкі ас ұсын',
    'Сұхбатқа қалай жақсы дайындалуға болады?',
  ],
  assistantInputPlaceholder: 'Lumix-тен кез келген нәрсе сұраңыз...',
  sendMessage: 'Жіберу',
  startMic: 'Сөйлеу',
  stopMic: 'Тоқтату',
  repeatSpeech: 'Қайта тыңдау',
  stopSpeech: 'Дауысты тоқтату',
  speechUnsupported: 'Бұл браузер дауыспен енгізуді қолдамайды (Web Speech API).',
  micPermissionDenied: 'Микрофонға рұқсат жоқ. Браузер баптауларынан рұқсат беріңіз.',
  networkError: 'Сервермен байланыс үзілді. Интернетті тексеріп қайталап көріңіз.',
  noVoiceDetected: 'Дауыс танылмады. Анығырақ қайталап көріңіз.',
  interimLabel: 'Сіз айтып жатырсыз',

  settingsOpen: 'Баптаулар',
  settingsTitle: 'Lumix баптаулары',
  settingsSubtitle: 'Тірі дауысты, тілді және дыбыс деңгейін таңдаңыз',
  voicePersonaLabel: 'Lumix дауысы',
  orbitTitle: 'Orbit',
  orbitStyle: 'Gemini стилі',
  orbitDesc: 'Сабырлы, таза әрі табиғи сұхбаттас',
  emberTitle: 'Ember',
  emberStyle: 'ChatGPT стилі',
  emberDesc: 'Жігерлі, әсерлі әрі жылы тірі дауыс',
  voiceLangLabel: 'Сөйлеу және сұхбат тілі',
  voiceSelectLabel: 'Браузердің қосалқы дауысы',
  voiceAutoOption: 'Автоматты таңдау',
  voiceSingleHint: 'Бұл тіл үшін жүйенің стандартты дауысы қолжетімді.',
  voiceUnavailableHint: 'Браузерде бөлек дауыс пакеті жоқ — жүйелік дауыс қолданылады.',
  volumeLabel: 'Дауыс деңгейі',
  testSound: 'Дауысты тыңдау',
  testSoundLoading: 'Дайындалуда...',
  testSoundStop: 'Тоқтату',
  fallbackNotice: 'Серверлік дыбыстау қолжетімсіз — жергілікті дауыс қолданылды.',
};

export const I18N: Record<Lang, Translations> = { ru: RU, kz: KZ };

export function getLocaleCode(lang: Lang): string {
  return lang === 'kz' ? 'kk-KZ' : 'ru-RU';
}

export function formatTaskDateTime(iso: string, lang: Lang): { label: string; isOverdue: boolean } {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return { label: '', isOverdue: false };
  }

  const now = new Date();
  const isOverdue = date.getTime() < now.getTime();
  const locale = lang === 'kz' ? 'kk-KZ' : 'ru-RU';
  const t = I18N[lang];

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfTarget = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((startOfTarget - startOfToday) / 86_400_000);

  const timeStr = date.toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  if (diffDays === 0) {
    return { label: `${t.today}, ${timeStr}`, isOverdue };
  }
  if (diffDays === 1) {
    return { label: `${t.tomorrow}, ${timeStr}`, isOverdue };
  }

  const dateStr = date.toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
  });
  return { label: `${dateStr}, ${timeStr}`, isOverdue };
}

export function getDefaultDateTimeLocal(): string {
  const d = new Date();
  d.setHours(d.getHours() + 1, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
