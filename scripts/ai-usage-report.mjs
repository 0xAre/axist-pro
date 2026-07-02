import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const TARGET_EXT = new Set(['.ts', '.tsx', '.js', '.jsx']);
const IGNORED_DIRS = new Set(['node_modules', 'dist', 'build', '.git', '.vite']);
const AI_SERVICE_SUFFIX = `${path.sep}services${path.sep}gemini.ts`;

const AI_METHODS = [
  'analyzeReceipt',
  'parseScheduleDocument',
  'generateRoutinePlan',
  'generateStrategicPlan',
  'generateDailyQuote',
  'getAIMode',
];

const walkFiles = (dir) => {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      files.push(...walkFiles(fullPath));
      continue;
    }

    if (!TARGET_EXT.has(path.extname(entry.name))) continue;
    files.push(fullPath);
  }

  return files;
};

const toRelative = (filePath) => path.relative(ROOT, filePath).replaceAll('\\', '/');

const files = walkFiles(ROOT);
const report = {
  serviceFile: null,
  importers: {},
  calls: {},
  directSDKUsage: [],
  summary: {
    aiFiles: 0,
    totalCalls: 0,
  },
};

for (const method of AI_METHODS) {
  report.importers[method] = [];
  report.calls[method] = [];
}

for (const filePath of files) {
  const relative = toRelative(filePath);
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split(/\r?\n/);

  if (filePath.endsWith(AI_SERVICE_SUFFIX)) {
    report.serviceFile = relative;
  }

  if (/from\s+['"][^'"]*services\/gemini['"]/.test(content)) {
    const statements = content.match(/import[\s\S]*?;/gm) || [];
    for (const statement of statements) {
      if (!/from\s+['"][^'"]*services\/gemini['"]/.test(statement)) continue;

      const namedPart = statement.match(/\{([\s\S]*?)\}/);
      if (!namedPart?.[1]) continue;

      const imported = namedPart[1]
        .split(',')
        .map((v) => v.trim().split(/\s+as\s+/i)[0])
        .filter(Boolean);

      for (const name of imported) {
        if (!AI_METHODS.includes(name)) continue;
        report.importers[name].push(relative);
      }
    }
  }

  if (relative !== report.serviceFile && /GoogleGenAI|models\.generateContent/.test(content)) {
    report.directSDKUsage.push(relative);
  }

  for (const method of AI_METHODS) {
    const callPattern = new RegExp(`\\b${method}\\s*\\(`);
    lines.forEach((line, idx) => {
      const trimmed = line.trim();
      if (!callPattern.test(line)) return;
      if (trimmed.startsWith('import ')) return;
      if (trimmed.startsWith(`export const ${method}`)) return;

      report.calls[method].push({
        file: relative,
        line: idx + 1,
        code: trimmed,
      });
      report.summary.totalCalls += 1;
    });
  }
}

const usedMethods = AI_METHODS.filter((method) => report.calls[method].length > 0);
report.summary.aiFiles = new Set(
  usedMethods.flatMap((method) => report.calls[method].map((entry) => entry.file))
).size;

console.log('=== AI Usage Report ===');
console.log(`Generated at: ${new Date().toISOString()}`);
console.log(`Workspace: ${ROOT}`);
console.log(`AI service file: ${report.serviceFile || 'not found'}`);
console.log('');

console.log('--- Method Usage ---');
for (const method of AI_METHODS) {
  const callCount = report.calls[method].length;
  const importerCount = new Set(report.importers[method]).size;
  console.log(`${method.padEnd(22)} calls=${String(callCount).padStart(2)} importers=${String(importerCount).padStart(2)}`);
}

console.log('');
console.log('--- Hotspots (Top Calls) ---');
const flatCalls = Object.entries(report.calls)
  .flatMap(([method, entries]) => entries.map((entry) => ({ method, ...entry })))
  .sort((a, b) => (a.file + a.line).localeCompare(b.file + b.line));

if (flatCalls.length === 0) {
  console.log('No AI callsites found.');
} else {
  for (const entry of flatCalls) {
    console.log(`${entry.file}:${entry.line}  ${entry.method}()`);
  }
}

console.log('');
console.log('--- Efficiency Hints ---');
if (report.calls.parseScheduleDocument.length > 1) {
  console.log('- parseScheduleDocument dipakai di beberapa halaman. Pastikan dedup + cache aktif untuk menghindari scan file yang sama berulang.');
}
if (report.calls.analyzeReceipt.length > 1) {
  console.log('- analyzeReceipt dipanggil dari upload dan kamera. Gunakan hash-based cache agar gambar yang sama tidak menembak API dua kali.');
}
if (report.calls.generateRoutinePlan.length > 0) {
  console.log('- generateRoutinePlan sebaiknya dibatasi dan di-cache per prompt untuk menekan token usage saat user menekan tombol berulang.');
}
if (report.directSDKUsage.length > 0) {
  console.log('- Ditemukan pemanggilan SDK langsung di luar service. Pertimbangkan sentralisasi agar observability dan cache konsisten.');
  report.directSDKUsage.forEach((file) => console.log(`  * ${file}`));
} else {
  console.log('- Semua pemanggilan SDK sudah tersentral di service AI.');
}

console.log('');
console.log('--- Summary ---');
console.log(`AI methods used       : ${usedMethods.length}/${AI_METHODS.length}`);
console.log(`Files with AI callsite: ${report.summary.aiFiles}`);
console.log(`Total AI callsites    : ${report.summary.totalCalls}`);
