import { GeneratedActivity } from '../types';
import { getIsoDate, getTodayIsoDate } from '../selectors/date';

const API_PREFIX = '/api/ai';
const CACHE_PREFIX = 'AXIST_AI_CACHE::';

const CACHE_TTL = {
  receipt: 12 * 60 * 60 * 1000,
  schedule: 12 * 60 * 60 * 1000,
  routine: 30 * 60 * 1000,
  strategic: 30 * 60 * 1000,
} as const;

const REQUEST_TIMEOUT_MS = 35_000;
const RETRY_DELAYS_MS = [500, 1200];

const memoryCache = new Map<string, { expiresAt: number; value: unknown }>();
const inFlightRequests = new Map<string, Promise<unknown>>();

export interface ReceiptData {
  merchant: string;
  amount: number;
  date: string;
  category: 'food' | 'transport' | 'entertainment' | 'bills' | 'other';
  items?: { name: string; qty: number; price: number }[];
}

export interface ParsedSchedule {
  classes: { name: string; day: number; time: string; room: string }[];
  exams: { name: string; date: string; time: string; room: string }[];
  tasks: { title: string; date: string }[];
}

export interface StrategicItem {
  title: string;
  deadline: string;
  type: 'milestone' | 'task';
  priority: 'high' | 'medium';
}

const MOCK_RECEIPT_DATA: ReceiptData = {
  merchant: 'Receipt Scanner (Fallback)',
  amount: 0,
  date: getTodayIsoDate(),
  category: 'other',
  items: [],
};

const MOCK_SCHEDULE_DATA: ParsedSchedule = {
  classes: [
    { name: 'Artificial Intelligence', day: 1, time: '08:00', room: 'B-101' },
    { name: 'Software Engineering', day: 1, time: '10:35', room: 'Lab 2' },
  ],
  exams: [],
  tasks: [{ title: 'Complete Lab Report', date: getIsoDate(new Date(Date.now() + 86400000 * 2)) }],
};

export const getAIMode = (): { fallback: boolean; reason: string } => {
  const enabled =
    (typeof import.meta !== 'undefined' ? (import.meta as any).env?.VITE_AI_PROXY_ENABLED : undefined) !== 'false';

  if (!enabled) {
    return { fallback: true, reason: 'AI proxy disabled by configuration.' };
  }

  return { fallback: false, reason: 'Connected via secured AI proxy.' };
};

const now = (): number => Date.now();

const hashString = (input: string): string => {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
  }
  return (hash >>> 0).toString(36);
};

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const splitDataUrl = (raw: string, fallbackMime = 'image/jpeg'): { mimeType: string; data: string } => {
  const matched = raw.match(/^data:([^;]+);base64,(.+)$/);
  if (!matched) {
    return {
      mimeType: fallbackMime,
      data: raw.replace(/^data:image\/(png|jpg|jpeg|webp);base64,/, ''),
    };
  }
  return {
    mimeType: matched[1] || fallbackMime,
    data: matched[2] || '',
  };
};

const toDataUrl = (base64: string, mimeType = 'image/jpeg'): string => {
  if (/^data:[^;]+;base64,/.test(base64)) return base64;
  return `data:${mimeType};base64,${base64}`;
};

const getCacheStorage = (): Storage | null => {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  return window.localStorage;
};

const getCachedValue = <T>(key: string): T | null => {
  const mem = memoryCache.get(key);
  if (mem && mem.expiresAt > now()) {
    return mem.value as T;
  }
  if (mem) {
    memoryCache.delete(key);
  }

  const storage = getCacheStorage();
  if (!storage) return null;

  try {
    const raw = storage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as { expiresAt: number; value: T };
    if (!parsed || parsed.expiresAt <= now()) {
      storage.removeItem(CACHE_PREFIX + key);
      return null;
    }

    memoryCache.set(key, { expiresAt: parsed.expiresAt, value: parsed.value });
    return parsed.value;
  } catch {
    return null;
  }
};

const setCachedValue = <T>(key: string, value: T, ttlMs: number): void => {
  const expiresAt = now() + ttlMs;
  memoryCache.set(key, { expiresAt, value });

  const storage = getCacheStorage();
  if (!storage) return;

  try {
    storage.setItem(CACHE_PREFIX + key, JSON.stringify({ expiresAt, value }));
  } catch {
    // Ignore localStorage failures.
  }
};

const isRetryableStatus = (status: number): boolean => status === 408 || status === 429 || status >= 500;

const runCached = async <T>(key: string, ttlMs: number, run: () => Promise<T | null>): Promise<T | null> => {
  const cached = getCachedValue<T>(key);
  if (cached !== null) return cached;

  const existing = inFlightRequests.get(key);
  if (existing) {
    return existing as Promise<T | null>;
  }

  const request = (async () => {
    try {
      const result = await run();
      if (result !== null) {
        setCachedValue(key, result, ttlMs);
      }
      return result;
    } finally {
      inFlightRequests.delete(key);
    }
  })();

  inFlightRequests.set(key, request as Promise<unknown>);
  return request;
};

const postProxy = async <T>(route: string, payload: unknown): Promise<T | null> => {
  const endpoint = `${API_PREFIX}${route}`;

  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        if (attempt < RETRY_DELAYS_MS.length && isRetryableStatus(response.status)) {
          await sleep(RETRY_DELAYS_MS[attempt]);
          continue;
        }
        return null;
      }

      const raw = (await response.json()) as { ok?: boolean; data?: T };
      if (!raw?.ok) return null;
      return raw.data ?? null;
    } catch {
      clearTimeout(timeoutId);
      if (attempt < RETRY_DELAYS_MS.length) {
        await sleep(RETRY_DELAYS_MS[attempt]);
        continue;
      }
      return null;
    }
  }

  return null;
};

export const analyzeReceipt = async (base64Image: string): Promise<ReceiptData | null> => {
  try {
    const payload = splitDataUrl(base64Image);
    const normalizedDataUrl = toDataUrl(payload.data, payload.mimeType);
    const cacheKey = `receipt:${hashString(payload.data)}`;

    const result = await runCached<ReceiptData>(cacheKey, CACHE_TTL.receipt, () =>
      postProxy<ReceiptData>('/analyze-receipt', {
        base64Image: normalizedDataUrl,
      })
    );

    return result || MOCK_RECEIPT_DATA;
  } catch {
    return MOCK_RECEIPT_DATA;
  }
};

export const parseScheduleDocument = async (base64Data: string): Promise<ParsedSchedule | null> => {
  try {
    const payload = splitDataUrl(base64Data);
    const normalizedDataUrl = toDataUrl(payload.data, payload.mimeType);
    const cacheKey = `schedule:${hashString(payload.data)}`;

    const result = await runCached<ParsedSchedule>(cacheKey, CACHE_TTL.schedule, () =>
      postProxy<ParsedSchedule>('/parse-schedule', {
        base64Data: normalizedDataUrl,
      })
    );

    return result || MOCK_SCHEDULE_DATA;
  } catch {
    return MOCK_SCHEDULE_DATA;
  }
};

export const generateRoutinePlan = async (goal: string): Promise<GeneratedActivity[] | null> => {
  const normalizedGoal = goal.trim();
  if (normalizedGoal.length < 5) return null;

  const cacheKey = `routine:${hashString(normalizedGoal.toLowerCase())}`;

  const result = await runCached<GeneratedActivity[]>(cacheKey, CACHE_TTL.routine, async () => {
    const payload = await postProxy<{ activities: GeneratedActivity[] }>('/generate-routine', {
      goal: normalizedGoal,
    });

    if (!payload || !Array.isArray(payload.activities)) return null;
    return payload.activities;
  });

  return result;
};

export const generateStrategicPlan = async (objective: string): Promise<StrategicItem[] | null> => {
  const normalizedObjective = objective.trim();
  if (normalizedObjective.length < 5) return null;

  const cacheKey = `strategy:${hashString(normalizedObjective.toLowerCase())}`;

  const result = await runCached<StrategicItem[]>(cacheKey, CACHE_TTL.strategic, async () => {
    const payload = await postProxy<{ plan: StrategicItem[] }>('/generate-strategy', {
      objective: normalizedObjective,
    });

    if (!payload || !Array.isArray(payload.plan)) return null;
    return payload.plan;
  });

  return result;
};

export const generateDailyQuote = async (): Promise<string> => {
  const LOCAL_QUOTES = [
    'The obstacle is the way. - Marcus Aurelius',
    'Focus on what you can control. - Epictetus',
    'Discipline is freedom. - Jocko Willink',
    'Well begun is half done. - Aristotle',
    'Action is the foundational key to all success. - Pablo Picasso',
    'We suffer more often in imagination than in reality. - Seneca',
  ];

  return LOCAL_QUOTES[Math.floor(Math.random() * LOCAL_QUOTES.length)];
};
