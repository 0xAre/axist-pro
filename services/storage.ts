
import { AppData, Holiday, UnifiedTask, UserState, Alarm, AlarmSettings } from '../types';

export const STORAGE_KEY = 'AXIST_PRO_DATA_V6';
export const OLD_STORAGE_KEY = 'AXIST_PRO_DATA_V5';

// --- DATA SEED: HOLIDAYS (2025 & 2026 from SKB PDF) ---
const SEED_HOLIDAYS: Holiday[] = [
    // --- 2026 (NEW - FROM PDF SKB) ---
    { id: 'h26-1', date: '2026-01-01', name: 'Tahun Baru 2026', type: 'national', category: 'civic' },
    { id: 'h26-2', date: '2026-01-16', name: 'Isra Mikraj', type: 'national', category: 'religious' },
    { id: 'cb26-1', date: '2026-02-16', name: 'Cuti Bersama: Imlek', type: 'cuti', category: 'cultural' },
    { id: 'h26-3', date: '2026-02-17', name: 'Tahun Baru Imlek 2577', type: 'national', category: 'cultural' },
    { id: 'cb26-2', date: '2026-03-18', name: 'Cuti Bersama: Nyepi', type: 'cuti', category: 'religious' },
    { id: 'h26-4', date: '2026-03-19', name: 'Hari Suci Nyepi 1948', type: 'national', category: 'religious' },
    { id: 'cb26-3', date: '2026-03-20', name: 'Cuti Bersama: Idul Fitri', type: 'cuti', category: 'religious' },
    { id: 'h26-5', date: '2026-03-21', name: 'Idul Fitri 1447H', type: 'national', category: 'religious' },
    { id: 'h26-6', date: '2026-03-22', name: 'Idul Fitri 1447H', type: 'national', category: 'religious' },
    { id: 'cb26-4', date: '2026-03-23', name: 'Cuti Bersama: Idul Fitri', type: 'cuti', category: 'religious' },
    { id: 'cb26-5', date: '2026-03-24', name: 'Cuti Bersama: Idul Fitri', type: 'cuti', category: 'religious' },
    { id: 'h26-7', date: '2026-04-03', name: 'Wafat Yesus Kristus', type: 'national', category: 'religious' },
    { id: 'h26-8', date: '2026-04-05', name: 'Paskah', type: 'national', category: 'religious' },
    { id: 'h26-9', date: '2026-05-01', name: 'Hari Buruh', type: 'national', category: 'civic' },
    { id: 'h26-10', date: '2026-05-14', name: 'Kenaikan Yesus Kristus', type: 'national', category: 'religious' },
    { id: 'cb26-6', date: '2026-05-15', name: 'Cuti Bersama: Kenaikan Yesus', type: 'cuti', category: 'religious' },
    { id: 'h26-11', date: '2026-05-27', name: 'Idul Adha 1447H', type: 'national', category: 'religious' },
    { id: 'cb26-7', date: '2026-05-28', name: 'Cuti Bersama: Idul Adha', type: 'cuti', category: 'religious' },
    { id: 'h26-12', date: '2026-05-31', name: 'Waisak 2570 BE', type: 'national', category: 'religious' },
    { id: 'h26-13', date: '2026-06-01', name: 'Hari Lahir Pancasila', type: 'national', category: 'civic' },
    { id: 'h26-14', date: '2026-06-16', name: '1 Muharam 1448H', type: 'national', category: 'religious' },
    { id: 'h26-15', date: '2026-08-17', name: 'HUT RI ke-81', type: 'national', category: 'civic' },
    { id: 'h26-16', date: '2026-08-25', name: 'Maulid Nabi', type: 'national', category: 'religious' },
    { id: 'cb26-8', date: '2026-12-24', name: 'Cuti Bersama: Natal', type: 'cuti', category: 'religious' },
    { id: 'h26-17', date: '2026-12-25', name: 'Hari Raya Natal', type: 'national', category: 'religious' },
];

const DEFAULT_USER: UserState = {
    name: '',
    rank: 'Novice Strategist',
    avatar: 'Shadow',
    avatarCollection: 'personas',
    xp: 0,
    level: 1,
    streak: 0,
    lastActive: new Date().toISOString(),
    balance: { academic: 50, business: 50, spiritual: 50, health: 50, financial: 50, personal: 50 },
    theme: 'auto',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta'
};

const DEFAULT_ALARM_SETTINGS: AlarmSettings = {
    volume: 80,
    snoozeDuration: 5,
    autoDismiss: 0,
    vibrate: true,
    quietHours: {
        enabled: false,
        start: '22:00',
        end: '07:00',
        allowHighPriority: true
    },
    notificationBatching: {
        enabled: true,
        windowMinutes: 10,
        maxItemsPerDigest: 5
    }
};

const DEFAULT_STATE: AppData = {
    version: 6,
    tasks: [],
    schedule: [],
    holidays: SEED_HOLIDAYS,
    assets: [],
    transactions: [],
    alarms: [],
    alarmSettings: DEFAULT_ALARM_SETTINGS,
    user: DEFAULT_USER,
    musicLinks: [],
    projects: [],
    health: [],
    setupComplete: false
};

// --- MIGRATION LOGIC ---

const migrateV5toV6 = (oldData: any): AppData => {
    console.log("Starting Migration: V5 -> V6");
    const unifiedTasks: UnifiedTask[] = [];
    const now = new Date().toISOString();

    // 1. Migrate Tasks (One-Time)
    if (Array.isArray(oldData.tasks)) {
        oldData.tasks.forEach((t: any) => {
            unifiedTasks.push({
                id: t.id || `mig-task-${Math.random()}`,
                title: t.title,
                type: 'one-time',
                category: t.category || 'personal',
                priority: t.priority || 'medium',
                completed: t.completed || false,
                streak: 0,
                completionHistory: t.completed ? [now.split('T')[0]] : [],
                dueDate: t.dueDate || now,
                reminder: t.reminder,
                createdAt: now,
                updatedAt: now
            });
        });
    }

    // 2. Migrate Routines -> Tasks (Type: Routine)
    if (Array.isArray(oldData.routines)) {
        oldData.routines.forEach((r: any) => {
            unifiedTasks.push({
                id: r.id || `mig-routine-${Math.random()}`,
                title: r.title,
                type: 'routine',
                category: r.category || 'personal',
                priority: 'medium', // Routines usually imply commitment
                completed: false, // Reset state for unified view logic (calculated dynamically)
                streak: r.streak || 0,
                completionHistory: r.completedHistory || [],
                lastCompleted: r.lastCompleted,
                recurrence: {
                    type: r.frequency || 'daily',
                    days: r.days || [] // 0-6
                },
                createdAt: now,
                updatedAt: now
            });
        });
    }

    // 3. Migrate Assignments -> Tasks (Type: Assignment)
    if (Array.isArray(oldData.assignments)) {
        oldData.assignments.forEach((a: any) => {
            unifiedTasks.push({
                id: a.id || `mig-asg-${Math.random()}`,
                title: a.title,
                type: 'assignment',
                category: 'academic',
                priority: a.priority || 'high',
                completed: a.status === 'completed' || a.status === 'graded',
                streak: 0,
                completionHistory: [],
                dueDate: a.deadline || now,
                academic: {
                    subject: a.subject || 'General',
                    examType: a.examType
                },
                reminder: a.reminder,
                createdAt: now,
                updatedAt: now
            });
        });
    }

    return {
        version: 6,
        tasks: unifiedTasks,
        schedule: oldData.schedule || [],
        holidays: SEED_HOLIDAYS, // Override old object-based holidays
        assets: oldData.assets || [],
        transactions: oldData.transactions || [],
        alarms: oldData.alarms || [],
        alarmSettings: {
            ...DEFAULT_ALARM_SETTINGS,
            ...(oldData.alarmSettings || {}),
            quietHours: {
                ...DEFAULT_ALARM_SETTINGS.quietHours,
                ...(oldData.alarmSettings?.quietHours || {})
            },
            notificationBatching: {
                ...DEFAULT_ALARM_SETTINGS.notificationBatching,
                ...(oldData.alarmSettings?.notificationBatching || {})
            }
        },
        user: { ...DEFAULT_USER, ...oldData.user }, // Merge user data
        musicLinks: [],
        projects: [],
        health: [],
        setupComplete: oldData.setupComplete || false
    };
};

/**
 * Validasi + normalisasi AppData dari sumber eksternal (cloud pull / import file).
 * Return null jika bentuknya bukan AppData yang valid — mencegah payload rusak mem-brick app.
 */
export const normalizeExternalData = (raw: unknown): AppData | null => {
    if (!raw || typeof raw !== 'object') return null;
    const parsed = raw as any;
    if (!parsed.user || typeof parsed.user !== 'object') return null;
    if (!Array.isArray(parsed.tasks)) return null;

    return {
        ...DEFAULT_STATE,
        ...parsed,
        version: 6,
        holidays: SEED_HOLIDAYS,
        alarmSettings: {
            ...DEFAULT_ALARM_SETTINGS,
            ...(parsed.alarmSettings || {}),
            quietHours: {
                ...DEFAULT_ALARM_SETTINGS.quietHours,
                ...(parsed.alarmSettings?.quietHours || {})
            },
            notificationBatching: {
                ...DEFAULT_ALARM_SETTINGS.notificationBatching,
                ...(parsed.alarmSettings?.notificationBatching || {})
            }
        },
        user: { ...DEFAULT_USER, ...parsed.user },
        musicLinks: Array.isArray(parsed.musicLinks) ? parsed.musicLinks : [],
        projects: Array.isArray(parsed.projects) ? parsed.projects : [],
        health: Array.isArray(parsed.health) ? parsed.health : [],
    };
};

export const loadData = (): AppData => {
    try {
        // 1. Try Load V6
        const v6Data = localStorage.getItem(STORAGE_KEY);
        if (v6Data) {
            const parsed = JSON.parse(v6Data);
            // Ensure holidays are up to date even if data exists
            return {
                ...DEFAULT_STATE,
                ...parsed,
                holidays: SEED_HOLIDAYS,
                alarmSettings: {
                    ...DEFAULT_ALARM_SETTINGS,
                    ...(parsed.alarmSettings || {}),
                    quietHours: {
                        ...DEFAULT_ALARM_SETTINGS.quietHours,
                        ...(parsed.alarmSettings?.quietHours || {})
                    },
                    notificationBatching: {
                        ...DEFAULT_ALARM_SETTINGS.notificationBatching,
                        ...(parsed.alarmSettings?.notificationBatching || {})
                    }
                }
            };
        }

        // 2. Try Load V5 (Legacy)
        const v5Data = localStorage.getItem(OLD_STORAGE_KEY);
        if (v5Data) {
            const parsed = JSON.parse(v5Data);
            const migrated = migrateV5toV6(parsed);
            saveData(migrated); // Save to new key
            // Optional: localStorage.removeItem(OLD_STORAGE_KEY); // Keep for backup for now
            return migrated;
        }

        return DEFAULT_STATE;
    } catch (e) {
        console.error("Data Load Failed:", e);
        return DEFAULT_STATE;
    }
};

export const saveData = (data: AppData): boolean => {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        return true;
    } catch (e) {
        console.error("Data Save Failed:", e);
        return false;
    }
};
