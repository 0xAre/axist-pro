# PRD — AXIST PRO: Stabilisasi Fase 0 & Arah Produk

**Versi:** 1.0
**Tanggal:** 2026-07-03
**Status:** Fase 0 selesai (lokal, belum di-push) · Fase 1–5 direncanakan
**Dokumen terkait:** [IMPROVEMENT_PLAN.md](./IMPROVEMENT_PLAN.md) (audit teknis), [RESPONSIVE-DEVICE-ROADMAP.md](./RESPONSIVE-DEVICE-ROADMAP.md) (roadmap fitur)

---

## 1. Ringkasan Produk

AXIST PRO adalah **Life OS personal** — satu dashboard yang menyatukan task akademik, jadwal kuliah, target strategis, keuangan harian, dan mode fokus. Dibangun dengan React 19 + TypeScript 5.8 + Vite 6.

**Prinsip desain yang dipertahankan:**
- **Local-first tetap default** — localStorage adalah source of truth; **login & cloud bersifat opsional** (Fase 6), aplikasi 100% fungsional tanpa akun
- **Single-user** — dibangun untuk dipakai sendiri, bukan multi-tenant
- **AI lewat proxy sendiri** — API key tidak pernah masuk bundle client (`server/ai-proxy.mjs` → Groq)

## 2. Masalah yang Diselesaikan (Fase 0)

Project awalnya di-bootstrap cepat via AI Studio tanpa iterasi review, sehingga lolos 9 bug fungsional — termasuk crash runtime, fitur yang berpura-pura bekerja, dan data palsu yang tersimpan diam-diam. Fase 0 menstabilkan aplikasi **tanpa mengubah struktur file** agar fondasi aman sebelum refactor besar.

### Hasil Perbaikan

| # | Masalah (sebelum) | Solusi (sesudah) | Commit |
|---|---|---|---|
| 0.1 | `ReferenceError: data is not defined` — crash saat menampilkan rincian barang transaksi | Prop `user: UserState` dikirim dari App → format mata uang berfungsi | `bb984f4` |
| 0.2 | `return null` sebelum `useState` di Daily.tsx — pelanggaran Rules of Hooks, risiko state corruption | Guard dipindah ke setelah semua hooks; selector dibuat null-safe | `50b49a4` |
| 0.3 | Tombol "GENERATE PLAN" hanya `setTimeout` 2 detik + alert "sukses" palsu | Panggilan nyata `generateStrategicPlan()` → hasil rencana dirender sebagai list, tiap item bisa ditambahkan sebagai task via Command Center; error state eksplisit jika proxy mati | `2b2788a` |
| 0.4 | 6 tombol Settings mati (Export/Import JSON, Cek Pembaruan, Changelog, Lapor Bug, Import .ics) | Export JSON → download backup; Import JSON → validasi + restore dengan konfirmasi; Changelog & Lapor Bug → link GitHub; sisanya disabled eksplisit dengan tooltip | `731c954` |
| 0.5 | Storage bar hardcode "~2.4 MB" | Kalkulasi localStorage sungguhan per kategori (Data Utama / Cache AXIST / Lainnya) | `731c954` |
| 0.6 | Theme `auto` diam-diam jatuh ke light | Mengikuti `prefers-color-scheme` OS secara live (listener `change`) | `731c954` |
| 0.7 | Timer pomodoro hardcode 25/5 menit, setting user diabaikan | Timer membaca `productivitySettings.pomodoro.work/break` | `6b6af72` |
| 0.8 | **(dampak tertinggi)** AI gagal → diam-diam mengembalikan data MOCK palsu; transaksi Rp0 fiktif dan jadwal kuliah palsu bisa tersimpan tanpa disadari | `analyzeReceipt`/`parseScheduleDocument` mengembalikan `null` saat gagal; semua caller menampilkan pesan gagal yang jujur | `6b6af72` |
| 0.9 | Dua instance ZenMode (App global + Dashboard lokal tanpa prop `tasks`) | Single instance di App level; Dashboard membuka via `onOpenZen` | `6b6af72` |

### Verifikasi

| Pemeriksaan | Hasil |
|---|---|
| `tsc --noEmit` | ✅ 0 error |
| `npm run build` (Vite production) | ✅ sukses (49.9s) |
| Dev server + AI proxy | ✅ berjalan (:3000 / :8787) |
| Regression manual per item | ⏳ menunggu review pemilik produk di browser |

> Catatan: belum ada test framework (menyusul di Fase 1) — verifikasi Fase 0 adalah type-check + build + uji manual, sesuai rencana di IMPROVEMENT_PLAN.

## 3. Perubahan Perilaku yang Perlu Disepakati

Perubahan berikut mengubah perilaku yang terlihat user — pemilik produk (0xAre) perlu aware:

1. **Scan struk/jadwal yang gagal kini terasa "gagal"** — sebelumnya selalu "berhasil" (dengan data palsu). Ini penurunan kenyamanan semu demi integritas data.
2. **Import JSON me-reload aplikasi** setelah restore — trade-off kesederhanaan vs seamless (acceptable untuk operasi darurat/backup).
3. **Tombol yang belum diimplementasi kini disabled** (bukan clickable-tanpa-efek) — kejujuran UI.
4. **Kredit hasil AI plan** — item rencana strategis tidak auto-tersimpan; user menambahkannya per item lewat Command Center (kontrol penuh di user).

## 4. Non-Goals (Fase 0)

- ❌ Tidak menambah fitur baru di luar perbaikan bug
- ❌ Tidak refactor struktur file (App.tsx 929 baris tetap — itu Fase 3)
- ❌ Tidak menambah auth/login (bertentangan dengan desain single-user)
- ❌ Tidak menyentuh security proxy (Fase 2)

## 5. Rencana Rilis Berikutnya

Mengikuti urutan dependency di IMPROVEMENT_PLAN:

| Fase | Isi | Prasyarat | Effort |
|---|---|---|---|
| **1 — Tooling** | TS strict bertahap, bersihkan ~22 `any`, ESLint + react-hooks plugin, Vitest + test `selectors/*`, CI GitHub Actions | Fase 0 ✅ | Sedang–besar |
| **2 — Security proxy** | Batas panjang input, rate-limit tanpa percaya `X-Forwarded-For` mentah, dokumentasi model keamanan | Independen (bisa paralel dgn 1) | Kecil–sedang |
| **3 — Refactor** | `formatCurrency` bersama, pecah App/Settings/CommandCenter, schema validation `loadData`, Error Boundary per-tab | Fase 1 selesai | Besar |
| **4 — Responsive** | Implementasi RESPONSIVE-DEVICE-ROADMAP (phone/tablet/desktop) | Fase 1 + nav config (3b.5) | Besar |
| **5 — Polish** | README final, debounce save, rename gemini.ts | Fase 3 | Kecil |
| **6 — Cloud & Music** ✅ | Supabase backup/file storage opsional + tab musik embed (lihat bagian Fase 6 di bawah) | Fase 0 ✅ | Sedang |

## 5b. Fase 6 — Cloud & Music (Opsional) ✅ DIIMPLEMENTASIKAN

### Latar Belakang
Data localStorage hilang saat browser di-clear dan tidak bisa diakses dari device lain. User juga ingin memutar musik dari dalam app tanpa pindah tab browser.

### User Stories
1. *Sebagai pemilik, saya ingin backup seluruh data app ke cloud* agar aman saat ganti device atau clear browser.
2. *Saya ingin menyimpan file/dokumen kuliah (PDF, gambar) di cloud* dan membukanya dari app.
3. *Saya ingin menempel link Spotify/YouTube dan memutarnya di dalam app* sambil bekerja.

### Scope
| Fitur | Implementasi |
|---|---|
| Backend | **Supabase free tier** (500MB DB + 1GB storage + auth) — dipilih karena gratis & online 24/7 |
| Login | Email/password via Supabase Auth — **opsional**; tanpa login semua fitur lama utuh |
| Backup | Push/Pull **manual** dengan timestamp terakhir sync; last-write-wins, 1 row per user (tabel `backups`, jsonb + RLS) |
| Proteksi Pull | Modal konfirmasi "timpa data lokal" + tombol download backup lokal dulu + validasi `normalizeExternalData` (payload rusak ditolak, data lokal tak tersentuh) |
| File | Bucket `user-files` private, folder per-user + RLS, maks 10MB/file; upload/list/open (signed URL 60 detik)/delete + usage bar vs 1GB |
| Musik | Tab **Music**: paste link → embed player resmi (Spotify track/album/playlist/podcast; YouTube video/shorts/playlist via youtube-nocookie) |
| Playlist | Tersimpan di `AppData.musicLinks` → otomatis ikut backup cloud |
| Bundle | Supabase SDK hanya di chunk lazy `Cloud` (~60KB gzip) — user tanpa cloud tidak terbebani |

### Non-Goals
- ❌ Auto-sync / resolusi konflik (manual, last-write-wins — auto-sync = follow-up)
- ❌ Multi-user / sharing antar akun
- ❌ Upload/hosting file musik atau MP3 player
- ❌ OAuth providers (Google/GitHub login)
- ❌ Enkripsi end-to-end payload backup

### File Baru/Berubah
`services/cloud.ts`, `components/Cloud.tsx`, `components/Music.tsx`, `selectors/music.ts`, `supabase/schema.sql` (baru); `types.ts`, `services/storage.ts`, `App.tsx`, `components/Layout.tsx`, `.env.example` (modifikasi)

### Setup yang Harus Dilakukan Pemilik (sekali)
1. Buat project gratis di supabase.com (region Singapore)
2. SQL Editor → jalankan `supabase/schema.sql`
3. Storage → buat bucket `user-files` (private, limit 10MB)
4. Authentication → Email → **matikan "Confirm email"**
5. Salin Project URL + anon key ke `.env.local` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`)

### Risiko yang Didokumentasikan
- **Supabase free tier pause setelah ~7 hari idle** — resume 1 klik di dashboard; pesan error app mengarahkan ke sana
- **Anon key publik by design** — keamanan sepenuhnya bergantung RLS; `schema.sql` WAJIB dijalankan sebelum dipakai
- **Spotify embed** = preview 30 detik kecuali browser login ke open.spotify.com; sebagian video YouTube menolak embed
- **Player berhenti saat pindah tab** (iframe unmount) — keterbatasan v1; docked player global = upgrade path v1.1
- `Reset Semua Data` (localStorage.clear) ikut menghapus session cloud — perlu login ulang

## 6. Definisi Sukses

- **Fase 0 diterima** jika: pemilik produk mengonfirmasi 9 skenario uji manual di browser tanpa regresi, lalu commit di-push ke `0xAre/axist-pro`.
- **Jangka menengah**: CI hijau di setiap PR (Fase 1), zero silent-failure di seluruh alur AI, `selectors/` coverage mendekati 100%.

## 7. Cara Menjalankan (Review Lokal)

```bash
npm install
npm run dev
# → buka http://localhost:3000
# AI proxy ikut jalan di :8787; isi AI_PROXY_API_KEY di .env.local untuk fitur AI
```

**Checklist uji manual untuk reviewer:**
- [ ] Command Center → Transaction → tambah rincian barang → harga terformat, tidak crash
- [ ] Tab Daily terbuka normal saat pertama load
- [ ] Strategy → ARCHITECT → generate → hasil muncul (dengan API key) / error jujur (tanpa key)
- [ ] Settings → Data: storage bar angka nyata; Export JSON terdownload; Import JSON memulihkan
- [ ] Settings → theme Auto mengikuti OS
- [ ] Ubah pomodoro di Settings → timer Academic ikut berubah
- [ ] Scan struk tanpa API key → pesan gagal, TIDAK ada transaksi Rp0 tersimpan
- [ ] Dashboard → Zen membuka ZenMode global

**Checklist Fase 6 (Cloud & Music):**
- [ ] Tanpa env Supabase: tab Cloud menampilkan instruksi setup, app tidak crash
- [ ] Music: paste link Spotify track & YouTube video → embed muncul & bisa diputar
- [ ] Music: URL tidak valid → pesan error jujur; link tersimpan tetap ada setelah reload
- [ ] Cloud: daftar → login → Push → clear localStorage → reload → login → Pull → data kembali identik (termasuk playlist musik)
- [ ] Cloud: upload PDF → muncul di list → Open (tab baru) → Delete
- [ ] Logout → aksi backup/file tersembunyi; fitur lokal tetap normal
