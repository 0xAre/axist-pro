import { spawn } from 'node:child_process';

const children = [];
const proxyTarget = process.env.AI_PROXY_TARGET || 'http://127.0.0.1:8787';

const withTimeout = async (promise, ms) => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), ms);

  try {
    const response = await promise(controller.signal);
    return response;
  } finally {
    clearTimeout(timeoutId);
  }
};

const isProxyHealthy = async () => {
  try {
    const base = new URL(proxyTarget);
    const healthUrl = new URL('/health', base).toString();
    const response = await withTimeout((signal) => fetch(healthUrl, { method: 'GET', signal }), 1500);
    return response.ok;
  } catch {
    return false;
  }
};

const run = (label, command, args) => {
  const child = spawn(command, args, {
    stdio: 'inherit',
    shell: true,
    env: process.env,
  });

  child.on('exit', (code) => {
    if (code !== 0) {
      console.error(`[${label}] exited with code ${code}`);
      shutdown(code || 1);
    }
  });

  children.push(child);
  return child;
};

const shutdown = (code = 0) => {
  for (const child of children) {
    if (!child.killed) {
      child.kill('SIGTERM');
    }
  }
  process.exit(code);
};

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

const bootstrap = async () => {
  const proxyOnline = await isProxyHealthy();
  if (!proxyOnline) {
    run('ai-proxy', 'npm', ['run', 'ai:proxy']);
  } else {
    console.log('[dev-secure] proxy already running, skipping spawn');
  }

  run('vite', 'npm', ['run', 'dev:vite']);
};

bootstrap().catch((error) => {
  console.error('[dev-secure] bootstrap failed', error);
  shutdown(1);
});
