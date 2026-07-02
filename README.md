<div align="center">

# AXIST PRO

**Life OS pribadi: akademik, jadwal, keuangan, dan fokus — dalam satu dashboard.**

[![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)](https://vitejs.dev)
[![Status](https://img.shields.io/badge/status-active%20development-orange)](./IMPROVEMENT_PLAN.md)

</div>

---

AXIST PRO menyatukan hal-hal yang biasanya tersebar di lima aplikasi berbeda — task akademik, jadwal kuliah, target strategis, keuangan harian, dan fokus kerja — jadi satu command center. Semua data tersimpan lokal di browser kamu, dan fitur AI (scan struk, parsing jadwal, generate rencana) berjalan lewat proxy sendiri, bukan lewat SDK pihak ketiga yang menyimpan API key di client.

Dibangun untuk dipakai sendiri, bukan untuk banyak tenant — tidak ada login, tidak ada server database. Kamu buka browser, kamu mulai pakai.

## Kenapa ada

Kebanyakan life-management app memaksa kamu memilih: mau financial tracker, mau task manager, atau mau study planner. AXIST PRO menyatukan ketiganya di satu tempat, dengan satu sumber data, supaya insight lintas domain (misalnya "berapa banyak waktu belajar minggu ini vs. target strategis bulanan") tidak hilang di tab yang berbeda-beda.

## Fitur Utama

- **Command Center** — dashboard terpusat untuk menambah task, kelas, aset, atau transaksi lewat satu form universal.
- **Daily** — task harian dengan Eisenhower Matrix (urgent vs. important) supaya prioritas tidak asal-asalan.
- **Academic** — tracking tugas kuliah plus Pomodoro timer bawaan.
- **Strategy** — target jangka panjang, dengan bantuan AI untuk menyusun rencana strategis dari satu kalimat goal.
- **Finance** — pencatatan transaksi dan aset, lengkap dengan **AI receipt scanner** — foto struk, transaksi terisi otomatis.
- **Analysis** — visualisasi tren lintas domain (recharts) supaya progres terlihat, bukan cuma tercatat.
- **ZenMode** — mode fokus dengan white/pink/rain noise generator bawaan, tanpa perlu tab lain.
- **Alarm Manager** — alarm dengan quiet hours, supaya notifikasi tidak berisik di jam istirahat.

## Cara Kerja AI-nya

Fitur AI (scan struk, parsing jadwal, generate rencana) tidak memanggil API pihak ketiga langsung dari browser. Alurnya:

```
Browser  ──/api/ai/*──▶  server/ai-proxy.mjs  ──▶  Groq API
(tanpa API key)          (API key di sini saja)     (model teks & vision)
```

`npm run dev` menjalankan proxy ini berbarengan dengan Vite dev server — API key kamu tidak pernah masuk ke bundle client. Kalau proxy mati atau gagal, AXIST PRO memberi tahu secara eksplisit, bukan diam-diam menyimpan data palsu (lihat [`IMPROVEMENT_PLAN.md`](./IMPROVEMENT_PLAN.md) untuk status perbaikan terkait ini).

## Quick Start

**Prasyarat:** Node.js 18+

```bash
# 1. Install dependencies
npm install

# 2. Siapkan environment variable
cp .env.example .env.local
# lalu isi AI_PROXY_API_KEY dengan Groq API key kamu di .env.local

# 3. Jalankan (proxy + dev server sekaligus)
npm run dev
```

Buka `http://localhost:3000` — dashboard AXIST PRO langsung terisi data contoh dari `localStorage`.

### Script lain yang tersedia

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Proxy AI + Vite dev server, direkomendasikan untuk kerja sehari-hari |
| `npm run dev:vite` | Vite dev server saja, tanpa proxy (fitur AI tidak akan jalan) |
| `npm run ai:proxy` | Jalankan proxy AI saja (`server/ai-proxy.mjs`) |
| `npm run build` | Build production ke `dist/` |
| `npm run preview` | Preview hasil build |
| `npm run ai:usage` | Laporan pemakaian fungsi AI di codebase |

## Stack

React 19 · TypeScript 5.8 · Vite 6 · Tailwind (utility classes) · [lucide-react](https://lucide.dev) · [recharts](https://recharts.org) — tanpa router atau state-management library eksternal; state global dipegang lewat `useState` + layer `selectors/` untuk derivasi data.

## Catatan Keamanan

- API key Groq hanya hidup di `server/ai-proxy.mjs`, tidak pernah di-inject ke bundle frontend.
- `.env.local` diabaikan git (`*.local` di `.gitignore`) — jangan commit key kamu.
- Semua data pribadi (task, transaksi, jadwal) tersimpan di `localStorage` browser, tidak dikirim ke server mana pun selain permintaan AI yang eksplisit kamu picu (scan struk, generate rencana, dll).
- Proxy membatasi origin (CORS allow-list) dan rate-limit per-IP secara default — lihat `server/ai-proxy.mjs` dan `.env.example` untuk konfigurasinya.

## Status Proyek & Kontribusi

Proyek ini baru saja melalui audit kualitas menyeluruh. Temuan bug, utang teknis, dan rencana perbaikan bertahap (dari bug fix, setup testing/lint, hardening keamanan, sampai refactor arsitektur) didokumentasikan di [`IMPROVEMENT_PLAN.md`](./IMPROVEMENT_PLAN.md) — mulai dari situ kalau kamu mau kontribusi.

Belum ada test suite, linter, atau CI — itu justru salah satu prioritas Fase 1 di rencana perbaikan. Kalau kamu tertarik membantu menegakkan fondasi itu, itu titik masuk yang bagus.

**Mau kontribusi?**
1. Baca [`IMPROVEMENT_PLAN.md`](./IMPROVEMENT_PLAN.md) untuk lihat apa yang sudah dipetakan.
2. Fork/branch, kerjakan satu item per commit supaya mudah di-review.
3. Jalankan `npm run dev` dan verifikasi manual dulu sebelum PR — belum ada CI yang menjaring otomatis.
4. Buka PR dengan deskripsi singkat: apa yang berubah dan kenapa.
