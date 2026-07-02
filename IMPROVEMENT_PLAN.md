# Rencana Perbaikan — AXIST PRO (Life OS)

## Konteks

AXIST PRO adalah aplikasi personal life-management (React 19 + TypeScript 5.8 + Vite 6) yang awalnya di-bootstrap via Google AI Studio dan hanya punya satu commit git awal, tanpa riwayat incremental. Aplikasi menyatukan Academic, Daily, Strategy, Finance, Dashboard/CommandCenter, ZenMode, AlarmManager, Onboarding, dan Settings dalam satu state global (`AppData`), dengan fitur AI (scan struk, parsing jadwal, generate rencana) yang diproxy lewat `server/ai-proxy.mjs` ke Groq (bukan Gemini, meski nama file `services/gemini.ts`).

Karena dibangun cepat lewat AI Studio tanpa iterasi review, project ini belum pernah melalui audit kualitas: tidak ada test, tidak ada lint, TypeScript tidak strict, dan ada beberapa bug fungsional yang lolos (termasuk satu `ReferenceError` yang bisa crash saat AI receipt scan). Dokumen ini memetakan seluruh utang teknis dan menyusun rencana perbaikan bertahap, sehingga project bisa distabilkan sebelum melanjutkan ke roadmap fitur yang sudah direncanakan (lihat `RESPONSIVE-DEVICE-ROADMAP.md`).

---

## Ringkasan Temuan

**Bug fungsional (9 item)** — termasuk 1 `ReferenceError` runtime (`CommandCenter.tsx:367`), 1 pelanggaran Rules of Hooks (`Daily.tsx:36`), fitur AI palsu yang cuma simulasi (`Strategy.tsx:78-88`), 6 tombol Settings tanpa handler, data finansial palsu yang bisa silently tersimpan saat AI gagal (`services/gemini.ts`), dan lainnya.

**Tooling & type-safety** — `tsconfig.json` tidak strict sama sekali, ~22 penggunaan `any`, 1 `@ts-ignore`, nol test framework, nol ESLint/Prettier, nol CI, dependency `@google/genai` terpasang tapi tidak pernah dipakai.

**Keamanan (`server/ai-proxy.mjs`)** — permukaan prompt-injection di endpoint generate-routine/strategy (tanpa batas atas panjang), rate limiter percaya `X-Forwarded-For` mentah tanpa validasi, tidak ada deployment artifact untuk produksi. (Catatan: app ini personal/single-user by design — tidak direkomendasikan menambah auth/login.)

**Arsitektur & duplikasi** — file monolitik (`App.tsx` 929 baris, `Settings.tsx` 926 baris, `Dashboard.tsx` 625, `CommandCenter.tsx` 608, `Finance.tsx` 531, `Daily.tsx` 500, `Strategy.tsx` 431), duplikasi `Intl.NumberFormat` ~12x, 5 array nav-tab paralel di `Layout.tsx`, dead code/dead fields, tidak ada validasi schema saat load data dari `localStorage`.

**Roadmap yang sudah ada** — `RESPONSIVE-DEVICE-ROADMAP.md` sudah mendesain arsitektur device-native (phone/tablet/desktop) tapi belum ada satu pun implementasinya di kode.

Layer paling sehat di codebase: `selectors/*.ts` (date, finance, schedule, strategy, tasks) — pure functions, well-typed, tanpa `any`. Ini jadi model/pattern acuan untuk refactor bagian lain.

---

## Rencana Bertahap

Urutan fase mengikuti dependency teknis, bukan sekadar prioritas subjektif: bug fix dulu (stabilisasi), lalu tooling (safety net wajib sebelum refactor besar), lalu security (independen, bisa paralel), lalu refactor arsitektur besar, baru roadmap fitur baru, dan terakhir polish non-urgent.

```
Fase 0 (bug fix)  ──┐
                     ├──►  Fase 1 (tooling) ──► Fase 3 (refactor) ──► Fase 4 (responsive roadmap) ──► Fase 5 (polish)
Fase 2 (security)  ──┘         (bisa paralel dgn Fase 2)
```

### Fase 0 — Perbaikan Bug Kritis (quick win, risiko rendah)

Tujuan: hentikan crash & dead UI tanpa mengubah struktur file. Setiap item independen, bisa jadi commit terpisah.

| # | Item | File | Effort |
|---|---|---|---|
| 0.1 | Fix `ReferenceError`: `data` dipakai di CommandCenter tapi tidak ada di Props / tidak di-pass dari App.tsx | `components/CommandCenter.tsx:367`, `:11-17`; `App.tsx:796-807` | Kecil |
| 0.2 | Fix pelanggaran Rules of Hooks (`return null` sebelum `useState`) | `components/Daily.tsx:36-45` | Kecil |
| 0.3 | Ganti simulasi palsu "AI Plan Generation" dengan panggilan nyata `generateStrategicPlan()` | `components/Strategy.tsx:78-88`, `services/gemini.ts` | Sedang |
| 0.4 | Sambungkan handler tombol Settings yang mati (Export/Import JSON, Cek Pembaruan, Changelog, Lapor Bug, Import .ics) — atau disable eksplisit dengan tooltip jika belum bisa diimplementasi penuh | `components/Settings.tsx:577-579, 677-682, 716-724` | Sedang |
| 0.5 | Hitung storage usage sungguhan, bukan angka hardcode | `components/Settings.tsx:658-674` | Kecil |
| 0.6 | Fix opsi theme `'auto'` yang silently jatuh ke light | `App.tsx:126-134` | Kecil |
| 0.7 | Sambungkan `productivitySettings.pomodoro` ke timer Academic (saat ini hardcode 25/5 menit) | `components/Academic.tsx:55` | Kecil |
| 0.8 | **(prioritas tertinggi dari sisi dampak)** Jangan silently fallback ke MOCK data finansial/jadwal palsu saat AI gagal — bedakan error dev-mode vs runtime, beri sinyal jelas ke user | `services/gemini.ts:219-253` (`MOCK_RECEIPT_DATA`/`MOCK_SCHEDULE_DATA` di baris 41-56) | Sedang |
| 0.9 | Satukan instance ZenMode/AlarmManager ganda (Dashboard lokal vs App global) | `components/Dashboard.tsx:157-165` | Sedang |

**Verifikasi**: manual regression per item (belum ada test framework) — AI receipt scan end-to-end, buka Daily saat `data` null→terisi, klik semua tombol Settings yang disebut, ganti theme ke auto + ubah preferensi OS, ubah pomodoro duration lalu cek timer, matikan AI proxy lalu coba scan struk dan pastikan user diberi tahu jelas.

### Fase 1 — Fondasi Tooling (wajib sebelum Fase 3)

Tujuan: bangun safety net agar refactor besar tidak mengulang kelas bug yang sama. Tidak mengubah behavior aplikasi.

- **1.1** Aktifkan TypeScript strict bertahap (`strict`, `noImplicitAny`, `noUnusedLocals`, `noUnusedParameters` di `tsconfig.json`), prioritaskan file yang kena bug Fase 0 dulu. Effort: sedang-besar.
- **1.2** Bersihkan ~22 penggunaan `any` file-per-file, mulai dari `App.tsx`/`CommandCenter.tsx`; pakai tipe dari `types.ts`. Effort: besar (dicicil).
- **1.3** Hapus `@ts-ignore` di `Daily.tsx:97`, perbaiki akar masalah tipe. Effort: kecil-sedang.
- **1.4** Setup ESLint (+`eslint-plugin-react-hooks` agar bug 0.2 tertangkap otomatis di masa depan) + Prettier + script `lint`/`format`. Effort: sedang.
- **1.5** Setup Vitest + React Testing Library; prioritas: unit test penuh untuk `selectors/*.ts` (pure functions, 0% coverage saat ini), plus regression test untuk bug Fase 0. Effort: sedang.
- **1.6** Setup CI dasar (GitHub Actions): `lint` → `tsc --noEmit` → `test` → `build`. Effort: kecil-sedang.
- **1.7** (opsional) Hapus dependency `@google/genai` yang tidak terpakai; rename `services/gemini.ts` → nama yang mencerminkan Groq. Effort: kecil.

**Kenapa harus sebelum Fase 3**: tanpa strict TS + lint + test selectors, memecah `App.tsx` jadi custom hooks (`useAlarmEngine`, `useGamification`, dst.) berisiko regresi silent karena logic itu saat ini tidak strongly-typed dan tidak punya test sama sekali.

**Verifikasi**: CI hijau end-to-end sebagai definisi selesai; `tsc --noEmit` error count berkurang monoton; coverage `selectors/*.ts` mendekati 100%.

### Fase 2 — Security Hardening Proxy (bisa paralel dengan Fase 1)

Konteks: app personal/single-user — **tidak** direkomendasikan menambah auth/login.

- **2.1** Tambah batas atas panjang input + sanitasi dasar di endpoint `generate-routine`/`generate-strategy`. `server/ai-proxy.mjs:239,253,270,284`. Effort: kecil-sedang.
- **2.2** Perkuat rate limiter agar tidak percaya `X-Forwarded-For` mentah tanpa reverse-proxy tepercaya di depannya (fallback ke `req.socket.remoteAddress`). `server/ai-proxy.mjs:65-68`. Effort: sedang.
- **2.3** Dokumentasikan eksplisit asumsi model keamanan (CORS + rate-limit per-IP dianggap cukup untuk local/trusted network, bukan public-facing). Effort: kecil.
- **2.4** (kondisional) Deployment artifact (Dockerfile) hanya jika proxy akan di-deploy di luar local dev — validasi dulu kebutuhan ini sebelum dikerjakan. Effort: sedang.

**Verifikasi**: kirim `goal` >10.000 karakter → harus ditolak 4xx; kirim `X-Forwarded-For` palsu berulang dari IP sama → rate-limit tetap efektif.

### Fase 3 — Refactor Arsitektur, Dedup, Dead Code

**3a (dulu — risiko rendah, effort kecil):**
- Ekstrak `formatCurrency(user)` menggantikan ~12 duplikasi `Intl.NumberFormat` (`Finance.tsx` 8x, `Dashboard.tsx` 3x, `CommandCenter.tsx` 1x).
- Satukan konstanta `monthlyBudget` (duplikat di `Finance.tsx:44` & `selectors/finance.ts:16`).
- Import storage key constants dari `services/storage.ts` alih-alih string literal duplikat (`Settings.tsx:156-157`).
- Hapus dead code: field deprecated `types.ts:249-256`, komponen `PlusIcon` di `Strategy.tsx:424-429`.
- Ganti icon notifikasi CDN eksternal dengan asset lokal (`services/notifications.ts:26`).

**3b (setelah 3a — effort besar, satu per commit/PR):**
- Refactor `App.tsx` → custom hooks: `useAlarmEngine`, `useNotificationDigest`, `useGamification`, `useOnboardingMigration`, masing-masing dengan unit test.
- Refactor `Settings.tsx` → sub-komponen per section (`AppearanceSection`, `ProductivitySection`, `DataSection`, `DangerZoneModal`, dst.) — kerjakan setelah 0.4/0.5 selesai.
- Refactor `CommandCenter.tsx` → config-driven form builder (6 mode) — kerjakan setelah 0.1 & formatCurrency (3a) selesai.
- Refactor `Dashboard.tsx`, `Daily.tsx`, `Finance.tsx`, `Strategy.tsx` dengan pola ekstraksi sub-komponen serupa (prioritas lebih rendah).
- Konsolidasi 5 array nav-tab paralel di `Layout.tsx:23-57` jadi satu config bersama metadata `showOn` per breakpoint — **prasyarat penting untuk Fase 4**.

**3c (independen, penting untuk data integrity):**
- Tambah runtime schema validation di `services/storage.ts` `loadData()` (saat ini hanya `JSON.parse` + spread tanpa validasi shape).
- Tambah Error Boundary per-tab di sekitar `React.lazy`/`Suspense` (`App.tsx:730-808`) agar 1 tab gagal tidak crash seluruh app.

**Verifikasi**: setiap ekstraksi wajib disertai unit test baru; full manual regression pass per tab setelah tiap sub-fase besar; CI tetap hijau di setiap PR.

### Fase 4 — Implementasi Responsive Device Roadmap

Mengikuti struktur yang sudah didesain di `RESPONSIVE-DEVICE-ROADMAP.md` (Foundation → Phone-first → Tablet dedicated → Cross-device quality/a11y/perf). **Prasyarat**: Fase 1 (tooling) selesai, dan minimal 3b.5 (nav config) selesai — supaya komponen baru per-device (`components/mobile`, `components/tablet`, `components/desktop`, `components/shared`) tidak mewarisi pola duplikasi nav lama.

### Fase 5 — Polish Non-Urgent (backlog)

- Tulis README yang layak (arsitektur, fitur, cara run dev/proxy) — kerjakan setelah Fase 3 supaya mencerminkan struktur final.
- Evaluasi debounce penuh untuk save-to-localStorage (saat ini hanya sebagian di Settings appearance).
- Rename `services/gemini.ts` jika belum dilakukan di 1.7.

---

## Critical Files

- `App.tsx` — state store + gamification + alarm/notification scheduler + routing (kandidat pemecahan hook terbesar)
- `components/CommandCenter.tsx` — bug `data` undefined, form universal 6-mode
- `components/Daily.tsx` — pelanggaran Rules of Hooks, `@ts-ignore`
- `components/Settings.tsx` — file terbesar, dead UI, dead settings
- `services/gemini.ts` — AI client (sebenarnya Groq), mock fallback berbahaya
- `server/ai-proxy.mjs` — proxy AI, target hardening keamanan
- `tsconfig.json` — titik masuk strict mode
- `components/Layout.tsx` — duplikasi nav-tab array, prasyarat Fase 4
- `selectors/` — layer paling sehat, jadi model pola & target test coverage pertama
- `RESPONSIVE-DEVICE-ROADMAP.md` — roadmap fitur yang sudah ada, jadi dasar Fase 4
