import { createClient, SupabaseClient, Session } from '@supabase/supabase-js';
import { AppData } from '../types';

// Pola akses env sama dengan services/gemini.ts — aman untuk tsc tanpa vite/client types
const env = (typeof import.meta !== 'undefined' ? (import.meta as any).env : undefined) || {};
const SUPABASE_URL: string = env.VITE_SUPABASE_URL || '';
const SUPABASE_ANON_KEY: string = env.VITE_SUPABASE_ANON_KEY || '';

export const isCloudConfigured = (): boolean => Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

let client: SupabaseClient | null = null;

/** Singleton null-safe: return null saat env belum diisi — app tidak boleh crash. */
export const getSupabase = (): SupabaseClient | null => {
    if (!isCloudConfigured()) return null;
    if (!client) client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    return client;
};

const NOT_CONFIGURED = 'Cloud belum dikonfigurasi. Isi VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY di .env.local.';
const NETWORK_HINT = 'Gagal terhubung ke Supabase. Cek koneksi internet — atau project mungkin di-pause (buka dashboard Supabase untuk resume).';

// ============ AUTH ============

export const signUp = async (email: string, password: string): Promise<{ error: string | null }> => {
    const sb = getSupabase();
    if (!sb) return { error: NOT_CONFIGURED };
    try {
        const { error } = await sb.auth.signUp({ email, password });
        return { error: error ? error.message : null };
    } catch {
        return { error: NETWORK_HINT };
    }
};

export const signIn = async (email: string, password: string): Promise<{ error: string | null }> => {
    const sb = getSupabase();
    if (!sb) return { error: NOT_CONFIGURED };
    try {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        return { error: error ? error.message : null };
    } catch {
        return { error: NETWORK_HINT };
    }
};

export const signOut = async (): Promise<void> => {
    const sb = getSupabase();
    if (sb) await sb.auth.signOut();
};

export const getSession = async (): Promise<Session | null> => {
    const sb = getSupabase();
    if (!sb) return null;
    try {
        const { data } = await sb.auth.getSession();
        return data.session;
    } catch {
        return null;
    }
};

/** Subscribe perubahan auth; return fungsi unsubscribe. */
export const onAuthChange = (cb: (session: Session | null) => void): (() => void) => {
    const sb = getSupabase();
    if (!sb) return () => {};
    const { data } = sb.auth.onAuthStateChange((_event, session) => cb(session));
    return () => data.subscription.unsubscribe();
};

// ============ BACKUP (tabel: backups) ============

export const pushBackup = async (appData: AppData): Promise<{ updatedAt: string | null; error: string | null }> => {
    const sb = getSupabase();
    if (!sb) return { updatedAt: null, error: NOT_CONFIGURED };
    try {
        const { data: sessionData } = await sb.auth.getSession();
        const userId = sessionData.session?.user.id;
        if (!userId) return { updatedAt: null, error: 'Belum login.' };

        const { data, error } = await sb
            .from('backups')
            .upsert({ user_id: userId, data: appData, updated_at: new Date().toISOString() }, { onConflict: 'user_id' })
            .select('updated_at')
            .single();

        if (error) return { updatedAt: null, error: error.message };
        return { updatedAt: data?.updated_at ?? null, error: null };
    } catch {
        return { updatedAt: null, error: NETWORK_HINT };
    }
};

export type PullResult =
    | { data: unknown; updatedAt: string; error: null }
    | { data: null; updatedAt: null; error: string | null };  // error null = belum ada backup

export const pullBackup = async (): Promise<PullResult> => {
    const sb = getSupabase();
    if (!sb) return { data: null, updatedAt: null, error: NOT_CONFIGURED };
    try {
        const { data, error } = await sb.from('backups').select('data, updated_at').maybeSingle();
        if (error) return { data: null, updatedAt: null, error: error.message };
        if (!data) return { data: null, updatedAt: null, error: null };  // belum ada backup
        return { data: data.data, updatedAt: data.updated_at, error: null };
    } catch {
        return { data: null, updatedAt: null, error: NETWORK_HINT };
    }
};

// ============ SYNC META (localStorage, di luar AppData) ============

export const CLOUD_META_KEY = 'AXIST_CLOUD_META_V1';

export interface CloudMeta {
    lastPushAt?: string;
    lastPullAt?: string;
}

export const getCloudMeta = (): CloudMeta => {
    try {
        return JSON.parse(localStorage.getItem(CLOUD_META_KEY) || '{}');
    } catch {
        return {};
    }
};

export const setCloudMeta = (patch: Partial<CloudMeta>): CloudMeta => {
    const merged = { ...getCloudMeta(), ...patch };
    localStorage.setItem(CLOUD_META_KEY, JSON.stringify(merged));
    return merged;
};

// ============ FILES (bucket: user-files, path: {userId}/{nama}) ============

const BUCKET = 'user-files';
export const STORAGE_QUOTA_BYTES = 1024 ** 3; // 1 GB free tier (perkiraan)

export interface CloudFile {
    name: string;       // nama tampilan
    path: string;       // path lengkap untuk operasi
    size: number;
    updatedAt: string;
}

const sanitizeFilename = (name: string): string =>
    name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 150);

export const listFiles = async (): Promise<{ files: CloudFile[]; error: string | null }> => {
    const sb = getSupabase();
    if (!sb) return { files: [], error: NOT_CONFIGURED };
    try {
        const { data: sessionData } = await sb.auth.getSession();
        const userId = sessionData.session?.user.id;
        if (!userId) return { files: [], error: 'Belum login.' };

        const { data, error } = await sb.storage.from(BUCKET).list(userId, {
            sortBy: { column: 'updated_at', order: 'desc' },
        });
        if (error) return { files: [], error: error.message };

        const files: CloudFile[] = (data || [])
            .filter(item => item.id !== null)  // exclude folder placeholder
            .map(item => ({
                name: item.name,
                path: `${userId}/${item.name}`,
                size: (item.metadata as any)?.size || 0,
                updatedAt: item.updated_at || item.created_at || '',
            }));
        return { files, error: null };
    } catch {
        return { files: [], error: NETWORK_HINT };
    }
};

export const uploadFile = async (file: File): Promise<{ error: string | null }> => {
    const sb = getSupabase();
    if (!sb) return { error: NOT_CONFIGURED };
    try {
        const { data: sessionData } = await sb.auth.getSession();
        const userId = sessionData.session?.user.id;
        if (!userId) return { error: 'Belum login.' };

        const path = `${userId}/${Date.now()}-${sanitizeFilename(file.name)}`;
        const { error } = await sb.storage.from(BUCKET).upload(path, file, { upsert: false });
        return { error: error ? error.message : null };
    } catch {
        return { error: NETWORK_HINT };
    }
};

export const getSignedUrl = async (path: string): Promise<string | null> => {
    const sb = getSupabase();
    if (!sb) return null;
    try {
        const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(path, 60);
        if (error) return null;
        return data.signedUrl;
    } catch {
        return null;
    }
};

export const deleteFile = async (path: string): Promise<{ error: string | null }> => {
    const sb = getSupabase();
    if (!sb) return { error: NOT_CONFIGURED };
    try {
        const { error } = await sb.storage.from(BUCKET).remove([path]);
        return { error: error ? error.message : null };
    } catch {
        return { error: NETWORK_HINT };
    }
};
