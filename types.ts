
export type NavigationTab = 'dashboard' | 'academic' | 'daily' | 'strategy' | 'analysis' | 'finance' | 'settings' | 'cloud' | 'music' | 'health' | 'projects';

// --- MUSIC (Fase 6) ---
export interface MusicLink {
  id: string;
  title: string;
  url: string;               // URL asli yang di-paste user
  type: 'spotify' | 'youtube';
  embedUrl: string;          // src iframe hasil parse
  kind: 'track' | 'album' | 'playlist' | 'video' | 'episode' | 'show' | 'artist';
  addedAt: string;           // ISO date
}

/** Player global (Fase 7) — state transient di App, TIDAK disimpan ke AppData. */
export interface NowPlaying {
  source: 'embed' | 'local' | 'bundled';
  id: string;                // linkId (embed) / trackId (local) / path file (bundled)
  title: string;
  subtitle?: string;
  embedUrl?: string;         // hanya embed
  audioUrl?: string;         // bundled: /music/nama.mp3 (local di-resolve player dari IndexedDB)
}

// --- PROJECTS (Fase 7) ---
export interface ProjectItem {
  id: string;
  title: string;
  done: boolean;
}

export interface Project {
  id: string;
  name: string;
  description?: string;
  status: 'active' | 'hold' | 'done';
  deadline?: string;         // YYYY-MM-DD
  items: ProjectItem[];
  createdAt: string;
  updatedAt: string;
}

// --- HEALTH (Fase 7) ---
export interface HealthEntry {
  id: string;
  date: string;              // YYYY-MM-DD
  type: 'run' | 'ride' | 'walk' | 'swim' | 'workout' | 'other';
  title: string;
  durationMin: number;
  distanceKm?: number;
  calories?: number;
  notes?: string;
  source: 'manual' | 'strava';
  stravaId?: number;         // dedupe saat sync Strava
}

// --- ENHANCED HOLIDAY SYSTEM ---
export interface Holiday {
  id: string;
  date: string; // YYYY-MM-DD
  name: string;
  type: 'national' | 'cuti' | 'custom';
  category?: 'religious' | 'civic' | 'cultural';
  description?: string;
}

export interface ReminderConfig {
    enabled: boolean;
    date: string; // ISO string
    sound: 'ping' | 'orbit' | 'system';
    notified: boolean;
}

// --- UNIFIED TASK SYSTEM (Phase 1 Core) ---
export interface UnifiedTask {
  // Core Identifiers
  id: string;
  title: string;
  description?: string;
  
  // Classification
  type: 'one-time' | 'routine' | 'assignment';
  category: 'academic' | 'business' | 'personal' | 'health' | 'spiritual' | 'financial';
  
  // Scheduling & Timing
  dueDate?: string; // ISO string for one-time/assignments
  recurrence?: {
    type: 'daily' | 'weekly' | 'monthly';
    days?: number[]; // 0=Sun, 1=Mon...
    interval?: number;
  };
  
  // Academic Specific (formerly Assignment)
  academic?: {
    subject: string;
    classId?: string;
    examType?: string;
  };

  // Tracking & Gamification
  completed: boolean;
  completionHistory: string[]; // ISO Date strings (YYYY-MM-DD)
  streak: number;
  lastCompleted?: string;
  
  // Metadata
  priority: 'high' | 'medium' | 'low';
  
  // Integrated Reminder (No separate Reminder entity needed)
  reminder?: ReminderConfig;
  
  // Sub-items (Checklist or Transaction details if unified)
  items?: { name: string; qty: number; price: number }[];

  // Timestamps
  createdAt: string;
  updatedAt: string;
}

// Aliases for legacy/compatibility
export type Task = UnifiedTask;
export type Assignment = UnifiedTask;

// --- SUPPORTING TYPES ---

export interface ScheduleItem {
  id: string;
  day: number; // 0=Sun, 1=Mon...
  time: string; // HH:MM
  name: string;
  room: string;
  building?: string; // Added for compatibility
  type: 'Lecture' | 'Self-Study' | 'Seminar' | 'Exam';
  duration?: number; // minutes
  category?: string;
  endTime?: string;
  professor?: string;
  credits?: number;
}

export interface LifeBalance {
  academic: number;
  business: number;
  spiritual: number;
  health: number;
  financial: number;
  personal: number;
}

export interface UserState {
  name: string;
  rank: string;
  avatar: string;
  telegramChatId?: string;   // Fase 7 — untuk pengingat tugas via Telegram (edge function) 
  avatarCollection: string;
  xp: number;
  level: number;
  streak: number;
  lastActive: string;
  balance: LifeBalance;
  theme: 'dark' | 'light' | 'auto';
  timezone: string;
  density?: 'compact' | 'comfortable' | 'spacious';
  
  // Profile & Config
  onboardingCompleted?: boolean;
  primaryFocus?: 'academic' | 'career' | 'personal' | 'health' | 'balanced';
  gpaTarget?: number;
  email?: string;
  phone?: string;
  bio?: string;
  studentId?: string;
  institution?: string;
  currency?: string;
  dateFormat?: string;
  language?: string; // Added
  
  // Settings Objects
  accentColor?: string;
  fontSize?: 'small' | 'medium' | 'large' | 'xl';
  notifications?: NotificationPreferences;
  academicSettings?: AcademicPreferences;
  productivitySettings?: ProductivityPreferences;
}

export interface NotificationPreferences {
    master: boolean;
    tasks: { enabled: boolean; timing: string };
    classes: { enabled: boolean; timing: string; location: boolean };
    assignments: { enabled: boolean; timing: string[] };
    streak: { enabled: boolean; message: string };
    // Expanded for settings
    browser?: boolean;
    system?: boolean;
    exams?: { enabled: boolean; timing: string };
    dailySummary?: { enabled: boolean; time: string; content: string[] };
    weeklyReview?: { enabled: boolean; day: string; time: string };
    achievements?: { enabled: boolean; animation: string };
}

export interface AcademicPreferences {
    gpaScale: string;
    totalCredits: number;
    targetCredits: number;
    classDuration: number;
    // Expanded for settings
    currentSemester?: string;
    gradingSystem?: string;
    gradeMapping?: any[];
    academicYearStart?: string;
    academicYearEnd?: string;
    breakDuration?: number;
    studySessionDuration?: number;
    autoSchedule?: boolean;
    syncCalendar?: boolean;
}

export interface ProductivityPreferences {
    pomodoro: { enabled: boolean; work: number; break: number; longBreak: number; longBreakAfter: number };
    streak: { countWeekends: boolean; minDaily?: number; resetTime?: string; freeze?: boolean };
    // Expanded for settings
    autoStart?: boolean;
    sound?: string;
    focusMode?: { enabled: boolean; blocked: string; whitelist: string; autoEnable: boolean };
    quickCapture?: { shortcut: string; templates: string; voice: boolean };
}

export interface Asset {
  id: string;
  symbol: string;
  amount: number;
  entryPrice: number;
  currentPrice: number;
  type: 'crypto' | 'stock' | 'other';
}

export interface Transaction {
    id: string;
    title: string;
    amount: number;
    type: 'income' | 'expense';
    category: string;
    date: string;
    items?: { name: string; qty: number; price: number }[];
}

export interface Alarm {
    id: string;
    time: string;
    label: string;
    active: boolean;
    repeat: 'once' | 'daily' | 'weekdays' | 'weekends' | 'custom';
    customDays: number[];
    ringtone: string;
    isCustomRingtone: boolean;
    snoozedUntil?: string;
}

export interface AlarmSettings {
    volume: number;
    snoozeDuration: number;
    autoDismiss: number;
    vibrate: boolean;
  quietHours?: {
    enabled: boolean;
    start: string; // HH:MM
    end: string; // HH:MM
    allowHighPriority: boolean;
  };
  notificationBatching?: {
    enabled: boolean;
    windowMinutes: number;
    maxItemsPerDigest: number;
  };
}

// --- ROOT STATE (V6) ---
export interface AppData {
  version: 6; // Explicit versioning for migration
  
  // Core Unified Data
  tasks: UnifiedTask[]; 
  
  // Calendar & Schedule
  schedule: ScheduleItem[];
  holidays: Holiday[]; // New structured holidays
  
  // Finance Module
  assets: Asset[];
  transactions: Transaction[];
  
  // System Modules
  alarms: Alarm[];
  alarmSettings: AlarmSettings;
  
  // User State
  user: UserState;

  // Music (Fase 6) — playlist link Spotify/YouTube, ikut ter-backup ke cloud
  musicLinks: MusicLink[];

  // Fase 7 — Projects & Health, ikut ter-backup ke cloud
  projects: Project[];
  health: HealthEntry[];

  // Legacy/Transient fields (maintained for now, cleaned in Phase 5)
  setupComplete: boolean;
  
  // Deprecated or Transient
  routines?: any[]; 
  assignments?: any[];
  reminders?: any[];
  weeklyTargets?: any[];
  monthlyTargets?: any[];
  dailyTasks?: any[];
  events?: any[];
  habitHistory?: any;
}

// --- AI HELPER TYPES ---
export interface GeneratedActivity {
    title: string;
    category: 'academic' | 'business' | 'personal' | 'health' | 'spiritual' | 'financial';
    duration: number;
    timeSlot: 'morning' | 'afternoon' | 'evening' | 'night';
    description: string;
}
