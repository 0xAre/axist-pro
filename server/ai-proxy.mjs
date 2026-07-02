import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';

const ROOT = process.cwd();
const ENV_FILE = path.join(ROOT, '.env.local');

const parseEnvFile = (filePath) => {
  if (!fs.existsSync(filePath)) return {};
  const raw = fs.readFileSync(filePath, 'utf8');
  const out = {};

  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf('=');
    if (idx === -1) continue;

    const key = trimmed.slice(0, idx).trim();
    let value = trimmed.slice(idx + 1).trim();

    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }

    out[key] = value;
  }

  return out;
};

const mergedEnv = {
  ...parseEnvFile(ENV_FILE),
  ...process.env,
};

const PORT = Number(mergedEnv.AI_PROXY_PORT || 8787);
const API_KEY = mergedEnv.AI_PROXY_API_KEY || '';
const MODEL_TEXT = mergedEnv.AI_PROXY_MODEL_TEXT || 'openai/gpt-oss-120b';
const MODEL_VISION = mergedEnv.AI_PROXY_MODEL_VISION || 'meta-llama/llama-4-scout-17b-16e-instruct';
const ALLOWED_ORIGINS = (mergedEnv.AI_PROXY_ALLOWED_ORIGINS || 'http://localhost:3000,http://127.0.0.1:3000')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const MAX_BODY_BYTES = Math.max(1_000_000, Number(mergedEnv.AI_PROXY_MAX_BODY_BYTES || 12_000_000));
const RATE_LIMIT_WINDOW_MS = Math.max(10_000, Number(mergedEnv.AI_PROXY_RATE_WINDOW_MS || 60_000));
const RATE_LIMIT_MAX = Math.max(5, Number(mergedEnv.AI_PROXY_RATE_MAX || 30));

const requestLogs = new Map();

const jsonResponse = (res, status, payload, extraHeaders = {}) => {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    ...extraHeaders,
  });
  res.end(body);
};

const getClientIp = (req) => {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
};

const checkRateLimit = (ip) => {
  const now = Date.now();
  const logs = requestLogs.get(ip) || [];
  const active = logs.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);

  if (active.length >= RATE_LIMIT_MAX) {
    requestLogs.set(ip, active);
    return false;
  }

  active.push(now);
  requestLogs.set(ip, active);
  return true;
};

const parseJsonBody = (req) => {
  return new Promise((resolve, reject) => {
    let size = 0;
    let chunks = '';

    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('Request too large'));
        req.destroy();
        return;
      }
      chunks += chunk.toString('utf8');
    });

    req.on('end', () => {
      if (!chunks) {
        resolve({});
        return;
      }

      try {
        resolve(JSON.parse(chunks));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });

    req.on('error', (error) => reject(error));
  });
};

const callGroq = async ({ model, messages, maxTokens = 900 }) => {
  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${API_KEY}`,
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.2,
      max_tokens: maxTokens,
      response_format: { type: 'json_object' },
    }),
  });

  const text = await response.text();
  if (!response.ok) {
    throw new Error(`Provider error ${response.status}: ${text.slice(0, 240)}`);
  }

  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Provider returned invalid JSON payload');
  }

  const content = parsed?.choices?.[0]?.message?.content;
  if (!content || typeof content !== 'string') {
    throw new Error('Provider returned empty content');
  }

  try {
    return JSON.parse(content);
  } catch {
    const fenced = content.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced?.[1]) return JSON.parse(fenced[1]);
    throw new Error('Provider content is not JSON');
  }
};

const readDataUrl = (value) => {
  const raw = String(value || '');
  const matched = raw.match(/^data:([^;]+);base64,(.+)$/);
  if (!matched) {
    throw new Error('Invalid base64 data URL');
  }
  return { mimeType: matched[1], data: matched[2], asUrl: raw };
};

const routeHandlers = {
  '/api/ai/analyze-receipt': async (body) => {
    const image = readDataUrl(body.base64Image);
    const output = await callGroq({
      model: MODEL_VISION,
      messages: [
        {
          role: 'system',
          content:
            'You are a strict JSON extractor. Return only JSON object with: merchant(string), amount(number), date(YYYY-MM-DD), category(food|transport|entertainment|bills|other), items(array of {name,qty,price}).',
        },
        {
          role: 'user',
          content: [
            { type: 'text', text: 'Analyze this receipt and extract structured data.' },
            { type: 'image_url', image_url: { url: image.asUrl } },
          ],
        },
      ],
      maxTokens: 1200,
    });

    return {
      merchant: String(output.merchant || 'Unknown Merchant'),
      amount: Number(output.amount || 0),
      date: String(output.date || new Date().toISOString().slice(0, 10)),
      category: ['food', 'transport', 'entertainment', 'bills', 'other'].includes(output.category)
        ? output.category
        : 'other',
      items: Array.isArray(output.items)
        ? output.items.map((item) => ({
            name: String(item?.name || 'Item'),
            qty: Number(item?.qty || 1),
            price: Number(item?.price || 0),
          }))
        : [],
    };
  },

  '/api/ai/parse-schedule': async (body) => {
    const image = readDataUrl(body.base64Data);
    const output = await callGroq({
      model: MODEL_VISION,
      messages: [
        {
          role: 'system',
          content:
            'Return strict JSON object with keys: classes, exams, tasks. classes:[{name,day(0-6),time(HH:MM),room}], exams:[{name,date(YYYY-MM-DD),time,room}], tasks:[{title,date(YYYY-MM-DD)}]. If unknown return empty arrays.',
        },
        {
          role: 'user',
          content: [
            { type: 'text', text: 'Extract schedule/calendar data into strict JSON.' },
            { type: 'image_url', image_url: { url: image.asUrl } },
          ],
        },
      ],
      maxTokens: 1500,
    });

    return {
      classes: Array.isArray(output.classes) ? output.classes : [],
      exams: Array.isArray(output.exams) ? output.exams : [],
      tasks: Array.isArray(output.tasks) ? output.tasks : [],
    };
  },

  '/api/ai/generate-routine': async (body) => {
    const goal = String(body.goal || '').trim();
    if (goal.length < 5) {
      throw new Error('Goal is too short');
    }

    const output = await callGroq({
      model: MODEL_TEXT,
      messages: [
        {
          role: 'system',
          content:
            'Return strict JSON object with key activities containing array of 5-8 items. Each item must include title, category(academic|business|personal|health|spiritual|financial), duration(number in minutes), timeSlot(morning|afternoon|evening|night), description.',
        },
        {
          role: 'user',
          content: `Create a realistic daily routine for this goal: ${goal}`,
        },
      ],
      maxTokens: 1300,
    });

    return {
      activities: Array.isArray(output.activities)
        ? output.activities
        : Array.isArray(output)
          ? output
          : [],
    };
  },

  '/api/ai/generate-strategy': async (body) => {
    const objective = String(body.objective || '').trim();
    if (objective.length < 5) {
      throw new Error('Objective is too short');
    }

    const output = await callGroq({
      model: MODEL_TEXT,
      messages: [
        {
          role: 'system',
          content:
            'Return strict JSON object with key plan containing array of 4-6 items. Each item: title, deadline(YYYY-MM-DD), type(milestone|task), priority(high|medium).',
        },
        {
          role: 'user',
          content: `Break this objective into milestones for the next 3 months: ${objective}`,
        },
      ],
      maxTokens: 1200,
    });

    return {
      plan: Array.isArray(output.plan)
        ? output.plan
        : Array.isArray(output)
          ? output
          : [],
    };
  },
};

const handleCors = (req, res) => {
  const origin = req.headers.origin;
  if (!origin) return {};

  const allowed = ALLOWED_ORIGINS.includes(origin);
  if (!allowed) {
    return { blocked: true };
  }

  const headers = {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST,OPTIONS,GET',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  };

  if (req.method === 'OPTIONS') {
    res.writeHead(204, headers);
    res.end();
    return { preflight: true };
  }

  return { headers };
};

const server = http.createServer(async (req, res) => {
  try {
    const url = req.url || '/';

    const cors = handleCors(req, res);
    if (cors.blocked) {
      jsonResponse(res, 403, { error: 'Origin is not allowed' });
      return;
    }
    if (cors.preflight) return;

    if (url === '/health' && req.method === 'GET') {
      jsonResponse(
        res,
        API_KEY ? 200 : 503,
        {
          ok: Boolean(API_KEY),
          provider: 'groq',
          modelText: MODEL_TEXT,
          modelVision: MODEL_VISION,
        },
        cors.headers || {}
      );
      return;
    }

    if (req.method !== 'POST') {
      jsonResponse(res, 405, { error: 'Method not allowed' }, cors.headers || {});
      return;
    }

    const handler = routeHandlers[url];
    if (!handler) {
      jsonResponse(res, 404, { error: 'Not found' }, cors.headers || {});
      return;
    }

    if (!API_KEY) {
      jsonResponse(res, 503, { error: 'AI proxy key is not configured' }, cors.headers || {});
      return;
    }

    const ip = getClientIp(req);
    if (!checkRateLimit(ip)) {
      jsonResponse(res, 429, { error: 'Too many requests' }, cors.headers || {});
      return;
    }

    const body = await parseJsonBody(req);
    const data = await handler(body);
    jsonResponse(res, 200, { ok: true, data }, cors.headers || {});
  } catch (error) {
    jsonResponse(res, 500, { error: 'AI proxy error' });
  }
});

server.listen(PORT, () => {
  console.log(`[ai-proxy] running on http://127.0.0.1:${PORT}`);
  if (!API_KEY) {
    console.warn('[ai-proxy] WARNING: AI_PROXY_API_KEY is missing');
  }
});
