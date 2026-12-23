export type Lang = 'ru' | 'kz';

export type TaskFilter = 'all' | 'active' | 'done';

export type OrbState = 'idle' | 'listening' | 'thinking' | 'speaking' | 'wake';

export interface TaskItem {
  id: string;
  title: string;
  datetimeISO: string;
  completed: boolean;
  notified: boolean;
  createdAt: string;
  source: 'manual' | 'voice';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  isError?: boolean;
}

export interface LumixApiResponse {
  reply?: string;
  action?: 'create_task' | 'chat';
  task?: {
    title: string;
    datetimeISO: string;
  };
  error?: string;
  code?: string;
}
