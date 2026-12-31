// Drives the Chrome that is already on this computer, through the debugging connection built into it.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = [
  process.env.CHROME, '/usr/bin/google-chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find((path) => path && existsSync(path));

// "pretend" maps web addresses to answers, such as { 'https://example.com': async (path) => ({ type, body }) }.
// Apart from those and this computer, the browser cannot reach anything, so that tests never touch the internet.
export async function openBrowser() {
  const profile = mkdtempSync(join(tmpdir(), 'edgecase-'));
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-sandbox', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const address = await new Promise((resolve, reject) => {
    let text = '';
    chrome.stderr.on('data', (part) => {
      text += part;
      const [, found] = text.match(/listening on (ws:\S+)/) ?? [];
      if (found) resolve(found);
    });
    chrome.once('exit', () => reject(new Error(`Chrome stopped: ${text.slice(-500)}`)));
  });

  const socket = new WebSocket(address);
  await new Promise((resolve) => socket.addEventListener('open', resolve, { once: true }));
  const waiting = new Map();
  const listeners = new Set();
  let last = 0;
  socket.addEventListener('message', ({ data }) => {
    const { id, error, result, method, params, sessionId } = JSON.parse(data);
    if (method) return listeners.forEach((listen) => listen(sessionId, method, params));
    const { resolve, reject } = waiting.get(id);
    waiting.delete(id);
    if (error) reject(new Error(error.message));
    else resolve(result);
  });
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    waiting.set(++last, { resolve, reject });
    socket.send(JSON.stringify({ id: last, method, params, sessionId }));
  });

  return {
    // A new tab that shares nothing with the others, like another person's phone.
    async newPhone({ width = 360, height = 740, scale = 2, languages, pretend = {} } = {}) {
      const { browserContextId } = await send('Target.createBrowserContext');
      const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
      const ask = (method, params) => send(method, params, sessionId);
      const problems = [];
      const requests = [];
      listeners.add((from, method, params) => {
        if (from !== sessionId) return;
        if (method === 'Network.requestWillBeSent') requests.push(params.request.url);
        if (method === 'Fetch.requestPaused') {
          const { origin, pathname } = new URL(params.request.url);
          pretend[origin](pathname).then(({ type, body }) => ask('Fetch.fulfillRequest', { requestId: params.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: type }], body: Buffer.from(body).toString('base64') }));
        }
        if (method === 'Runtime.exceptionThrown') problems.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text);
        if (method === 'Log.entryAdded' && params.entry.level === 'error') problems.push(`${params.entry.text} ${params.entry.url ?? ''}`);
      });
      await Promise.all([ask('Page.enable'), ask('Runtime.enable'), ask('Log.enable'), ask('Network.enable')]);
      if (Object.keys(pretend).length) await ask('Fetch.enable', { patterns: Object.keys(pretend).map((origin) => ({ urlPattern: `${origin}/*` })) });
      await ask('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: true });
      if (languages) await ask('Emulation.setUserAgentOverride', { userAgent: 'test', acceptLanguage: languages });

      const run = async (code) => {
        const { result, exceptionDetails } = await ask('Runtime.evaluate', { expression: `(async () => { ${code} })()`, awaitPromise: true, returnByValue: true, userGesture: true });
        if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
        return result.value;
      };
      const visit = async (url) => {
        const loaded = new Promise((resolve) => {
          const listen = (from, method) => {
            if (from !== sessionId || method !== 'Page.loadEventFired') return;
            listeners.delete(listen);
            resolve();
          };
          listeners.add(listen);
        });
        await (url ? ask('Page.navigate', { url }) : ask('Page.reload'));
        await loaded;
      };
      return {
        problems, requests, run, ask,
        async open(url) {
          await visit('about:blank'); // so that a new "#..." is a new visit too
          await visit(url);
          await run('await document.fonts.ready');
        },
        async reload() {
          await visit(null);
          await run('await document.fonts.ready');
        },
        async screenshot(whole = true) {
          const { data } = await ask('Page.captureScreenshot', { captureBeyondViewport: whole, ...(whole && { clip: { x: 0, y: 0, scale: 1, ...(await run('return { width: innerWidth, height: document.documentElement.scrollHeight }')) } }) });
          return Buffer.from(data, 'base64');
        },
      };
    },
    async close() {
      const ended = new Promise((resolve) => chrome.once('exit', resolve));
      await send('Browser.close').catch(() => {});
      await ended;
      try {
        rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
      } catch {
        // Windows can hold on to these files for a moment. They are in the temporary folder.
      }
    },
  };
}
