import { HealthEntry } from '../types';

/**
 * Strava client (Fase 7 — Health).
 * Alur OAuth: build auth URL (client_id dari proxy) → user approve di strava.com →
 * redirect balik dengan ?code → exchange via proxy (secret hanya di server) →
 * token disimpan di localStorage → aktivitas diambil via proxy (Strava tanpa CORS).
 */

const TOKENS_KEY = 'AXIST_STRAVA_TOKENS_V1';

export interface StravaTokens {
    accessToken: string;
    refreshToken: string;
    expiresAt: number;      // unix seconds
    athleteName?: string;
}

interface StravaActivity {
    id: number;
    name: string;
    type: string;
    startDate: string;
    movingTimeSec: number;
    distanceM: number;
    calories?: number;
}

const postProxy = async <T>(path: string, payload: unknown): Promise<T | null> => {
    try {
        const res = await fetch(path, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        });
        if (!res.ok) return null;
        const raw = await res.json();
        return raw?.ok ? (raw.data as T) : null;
    } catch {
        return null;
    }
};

// ===== Config & Auth URL =====

export const getStravaConfig = async (): Promise<{ configured: boolean; clientId: string | null }> => {
    try {
        const res = await fetch('/api/strava/config');
        const raw = await res.json();
        return raw?.data || { configured: false, clientId: null };
    } catch {
        return { configured: false, clientId: null };
    }
};

export const buildAuthUrl = (clientId: string): string => {
    const redirectUri = `${window.location.origin}/`;
    const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        approval_prompt: 'auto',
        scope: 'read,activity:read_all',
        state: 'strava-auth',
    });
    return `https://www.strava.com/oauth/authorize?${params.toString()}`;
};

// ===== Tokens =====

export const getTokens = (): StravaTokens | null => {
    try {
        const raw = localStorage.getItem(TOKENS_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
};

export const saveTokens = (tokens: StravaTokens): void => {
    localStorage.setItem(TOKENS_KEY, JSON.stringify(tokens));
};

export const clearTokens = (): void => {
    localStorage.removeItem(TOKENS_KEY);
};

export const isConnected = (): boolean => getTokens() !== null;

export const exchangeCode = async (code: string): Promise<StravaTokens | null> => {
    const data = await postProxy<{ accessToken: string; refreshToken: string; expiresAt: number; athlete: { name: string } | null }>(
        '/api/strava/exchange', { code }
    );
    if (!data) return null;
    const tokens: StravaTokens = {
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        expiresAt: data.expiresAt,
        athleteName: data.athlete?.name,
    };
    saveTokens(tokens);
    return tokens;
};

/** Return access token valid; refresh otomatis jika hampir expired. */
const getValidAccessToken = async (): Promise<string | null> => {
    const tokens = getTokens();
    if (!tokens) return null;

    const nowSec = Math.floor(Date.now() / 1000);
    if (tokens.expiresAt - nowSec > 300) return tokens.accessToken;

    const refreshed = await postProxy<{ accessToken: string; refreshToken: string; expiresAt: number }>(
        '/api/strava/refresh', { refreshToken: tokens.refreshToken }
    );
    if (!refreshed) return null;
    saveTokens({ ...tokens, ...refreshed });
    return refreshed.accessToken;
};

// ===== Activities =====

const TYPE_MAP: Record<string, HealthEntry['type']> = {
    Run: 'run', TrailRun: 'run', VirtualRun: 'run',
    Ride: 'ride', MountainBikeRide: 'ride', GravelRide: 'ride', VirtualRide: 'ride', EBikeRide: 'ride',
    Walk: 'walk', Hike: 'walk',
    Swim: 'swim',
    WeightTraining: 'workout', Workout: 'workout', Crossfit: 'workout', Yoga: 'workout',
};

export const fetchStravaEntries = async (): Promise<{ entries: HealthEntry[]; error: string | null }> => {
    const accessToken = await getValidAccessToken();
    if (!accessToken) {
        return { entries: [], error: 'Sesi Strava berakhir — hubungkan ulang.' };
    }

    const data = await postProxy<{ activities: StravaActivity[] }>('/api/strava/activities', { accessToken });
    if (!data) {
        return { entries: [], error: 'Gagal mengambil aktivitas dari Strava.' };
    }

    const entries: HealthEntry[] = data.activities.map(a => ({
        id: `strava-${a.id}`,
        date: (a.startDate || '').slice(0, 10),
        type: TYPE_MAP[a.type] || 'other',
        title: a.name || a.type,
        durationMin: Math.round((a.movingTimeSec || 0) / 60),
        distanceKm: a.distanceM ? Math.round((a.distanceM / 1000) * 100) / 100 : undefined,
        calories: a.calories,
        source: 'strava',
        stravaId: a.id,
    }));

    return { entries, error: null };
};

// ===== AI Insight =====

export const getHealthInsight = async (summary: string): Promise<string | null> => {
    const data = await postProxy<{ insight: string }>('/api/ai/health-insight', { summary });
    return data?.insight || null;
};
