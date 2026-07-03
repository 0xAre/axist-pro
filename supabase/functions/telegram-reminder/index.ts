// Supabase Edge Function — Pengingat Tugas via Telegram (Fase 7)
// Deploy:  supabase functions deploy telegram-reminder
// Jadwal:  atur cron di Dashboard → Edge Functions → Schedules (mis. tiap hari 01:00 UTC = 08:00 WIB)
// Secret:  supabase secrets set TELEGRAM_BOT_TOKEN=xxxx  (token dari @BotFather)
//
// Cara kerja: baca semua backup user dari tabel `backups`, cari tugas yang
// deadline-nya hari ini / besok / lewat & belum selesai, kirim ke telegramChatId user.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

interface UnifiedTask {
  title: string;
  completed?: boolean;
  dueDate?: string;
  priority?: string;
  type?: string;
}

interface AppData {
  tasks?: UnifiedTask[];
  user?: { name?: string; telegramChatId?: string };
}

const BOT_TOKEN = Deno.env.get('TELEGRAM_BOT_TOKEN') || '';
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const isoDate = (d: Date) => d.toISOString().slice(0, 10);

const sendTelegram = async (chatId: string, text: string) => {
  const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML' }),
  });
  return res.ok;
};

Deno.serve(async () => {
  if (!BOT_TOKEN) {
    return new Response(JSON.stringify({ error: 'TELEGRAM_BOT_TOKEN belum di-set' }), { status: 500 });
  }

  const supabase = createClient(SUPABASE_URL, SERVICE_KEY);
  const { data: backups, error } = await supabase.from('backups').select('data');
  if (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }

  const today = isoDate(new Date());
  const tomorrow = isoDate(new Date(Date.now() + 86400000));
  let sent = 0;

  for (const row of backups || []) {
    const appData = row.data as AppData;
    const chatId = appData?.user?.telegramChatId;
    if (!chatId) continue;

    const tasks = (appData.tasks || []).filter(t => {
      if (t.completed || !t.dueDate) return false;
      const due = t.dueDate.slice(0, 10);
      return due <= tomorrow; // lewat, hari ini, atau besok
    });

    if (tasks.length === 0) continue;

    const lines = tasks.slice(0, 15).map(t => {
      const due = t.dueDate!.slice(0, 10);
      const label = due < today ? '🔴 LEWAT' : due === today ? '🟠 HARI INI' : '🟡 BESOK';
      const prio = t.priority === 'high' ? '❗' : '';
      return `${label} ${prio} ${t.title}`;
    });

    const name = appData.user?.name || 'kamu';
    const msg = `⏰ <b>Pengingat Tugas AXIST</b>\n\nHai ${name}, ada <b>${tasks.length}</b> tugas yang perlu perhatian:\n\n${lines.join('\n')}\n\n<i>Semangat! Buka AXIST untuk detailnya.</i>`;

    if (await sendTelegram(chatId, msg)) sent++;
  }

  return new Response(JSON.stringify({ ok: true, usersSent: sent }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
