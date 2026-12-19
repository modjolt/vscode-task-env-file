// Starts the built VS Code's own web server with a throwaway profile and opens a folder in headless Chrome. The
// folder's tasks.json has a shell task, the default build task, that writes $GREETING,$PORT,$OVERRIDE to out.txt.
// The check runs it with "Tasks: Run Build Task" from the Command Palette, as a person would, and reads out.txt.
// Tasks run on the server, so the check runs on Linux and macOS (not Windows: the task is a POSIX shell command).
//
//   node envfile.mjs stock     no envFile: the task gets OVERRIDE from "env" only: ",,from-env"  (guard)
//   node envfile.mjs file      "envFile": "${workspaceFolder}/.env" with GREETING, PORT and OVERRIDE: the task gets
//                              the file's values, and OVERRIDE from "env" wins: "hello world,8080,from-env"  (proof)
//   node envfile.mjs relative  "envFile": "config/dev.env", relative to the working directory: "from relative,9090,from-env"
//                              (proof)
//   node envfile.mjs missing   "envFile" names a file that does not exist: a warning names it, and the task still
//                              runs with "env": ",,from-env"  (proof)
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";

const mode = process.argv[2];
if (!["stock", "file", "relative", "missing"].includes(mode)) {
  console.error("usage: node envfile.mjs stock|file|relative|missing");
  process.exit(2);
}
const app = process.cwd();
const main = path.join(app, "out/server-main.js");
if (!fs.existsSync(main)) {
  console.error("no built VS Code in " + app + " (run the build first)");
  process.exit(2);
}
const browser = [
  process.env.CHROME,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser",
].find((c) => c && fs.existsSync(c));
if (!browser) {
  console.error("no Chrome/Chromium found; set CHROME");
  process.exit(2);
}

// inside the app's own ignored build folder: a short path, which the server needs for its sockets
fs.mkdirSync(path.join(app, ".build"), { recursive: true });
const dir = fs.mkdtempSync(path.join(app, ".build", "ef-"));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "ef-chrome-"));
const settings = path.join(dir, "data/data/Machine/settings.json");
// the folder and the shared settings beside it: in the temporary folder, outside the app
const root = fs.mkdtempSync(path.join(os.tmpdir(), "ef-ws-"));
const work = path.join(root, "work");
fs.mkdirSync(path.dirname(settings), { recursive: true });
fs.mkdirSync(work);
const json = (file, value) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value, null, 2)); };
const base = {
  "workbench.startupEditor": "none", "telemetry.telemetryLevel": "off", "extensions.autoCheckUpdates": false,
  "workbench.secondarySideBar.defaultVisibility": "hidden", "chat.disableAIFeatures": true, "git.enabled": false,
  "security.workspace.trust.enabled": false, "task.problemMatchers.neverPrompt": true, "task.quickOpen.skip": true,
};
json(settings, { ...base, "window.title": "envfile ${activeEditorShort}" });
// a comment, an export prefix and quotes, as .env files have them
fs.writeFileSync(path.join(work, ".env"), '# local settings\nGREETING="hello world"\nexport PORT=8080\nOVERRIDE=from-file\n');
fs.mkdirSync(path.join(work, "config"));
fs.writeFileSync(path.join(work, "config", "dev.env"), "GREETING=from relative\nPORT=9090\n");
const envFile = { stock: undefined, file: "${workspaceFolder}/.env", relative: "config/dev.env", missing: "${workspaceFolder}/no-such.env" }[mode];
json(path.join(work, ".vscode", "tasks.json"), { version: "2.0.0", tasks: [{
  label: "write env", type: "shell", command: `printf '%s,%s,%s' "$GREETING" "$PORT" "$OVERRIDE" > out.txt`,
  options: { env: { OVERRIDE: "from-env" }, ...(envFile ? { envFile } : {}) },
  group: { kind: "build", isDefault: true }, problemMatcher: [], presentation: { reveal: "silent" },
}] });
fs.writeFileSync(path.join(work, "readme.txt"), "envfile check\n");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let log = "";
const start = (command, args, env = {}) => {
  const child = spawn(command, args, { cwd: app, env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"] });
  child.stdout.on("data", (d) => (log += d));
  child.stderr.on("data", (d) => (log += d));
  return child;
};
const server = start(process.execPath, [main, "--host", "127.0.0.1", "--port", "0", "--without-connection-token", "--accept-server-license-terms", "--disable-workspace-trust",
  "--server-data-dir", path.join(dir, "data"), "--telemetry-level", "off"], { NODE_ENV: "development", VSCODE_DEV: "1" });
// --no-sandbox: a browser cannot start its own sandbox inside the operating-system sandbox this check runs in
const chrome = start(browser, ["--headless=new", "--no-sandbox", "--disable-gpu", "--disable-crash-reporter", "--disable-breakpad",
  "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--disable-background-networking", "--disable-sync",
  "--window-size=1280,800", "--user-data-dir=" + profile, "--remote-debugging-port=0", "about:blank"]);
const end = async (code) => {
  for (const child of [chrome, server]) { try { child.kill("SIGKILL"); } catch {} }
  await sleep(1500);
  for (const d of [dir, profile, root]) { try { fs.rmSync(d, { recursive: true, force: true, maxRetries: 5 }); } catch {} }
  process.exit(code);
};
const fail = (message) => { console.error("FAIL: " + message); return end(1); };
const until = async (what, seconds, f) => {
  for (let i = 0; i < seconds * 4; i++) { const v = await f().catch(() => null); if (v) return v; await sleep(250); }
  console.error(log.slice(-1500));
  await fail(what);
};

const web = await until("the VS Code server did not start", 60, async () => /Extension host agent listening on (\d+)/.exec(log)?.[1]);
const port = await until("the browser did not start", 60, async () => /DevTools listening on ws:\/\/[^:]+:(\d+)/.exec(log)?.[1]);
const page = await until("no browser page", 30, async () => (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page"));
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const waiting = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); waiting.get(d.id)?.(d.result ?? {}); waiting.delete(d.id); };
const send = (method, params = {}) => new Promise((r) => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const js = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true })).result?.value;
const file = "vscode-remote://127.0.0.1:" + web + path.join(work, "readme.txt");
await send("Page.enable");
await send("Page.navigate", { url: `http://127.0.0.1:${web}/?folder=${encodeURIComponent(work)}&payload=${encodeURIComponent(JSON.stringify([["openFile", file]]))}` });
await send("DOM.enable");
await send("CSS.enable");
const box = (selector) => js(`(() => { const e = ${selector}; if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; })()`);
const mouse = async (type, x, y, button = "left", clickCount = 1) => send("Input.dispatchMouseEvent", { type, x, y, button, buttons: type === "mouseReleased" ? 0 : (button === "middle" ? 4 : 1), clickCount });
const click = async (b, { button = "left", count = 1 } = {}) => {
  const x = b.x + b.w / 2, y = b.y + b.h / 2;
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
  for (let c = 1; c <= count; c++) { await mouse("mousePressed", x, y, button, c); await mouse("mouseReleased", x, y, button, c); }
};

const title = () => js("document.title");
const key = async (k, code, kc, text) => { await send("Input.dispatchKeyEvent", { type: "keyDown", key: k, code, windowsVirtualKeyCode: kc, ...(text ? { text } : {}) }); await send("Input.dispatchKeyEvent", { type: "keyUp", key: k, code, windowsVirtualKeyCode: kc }); await sleep(150); };
const out = path.join(work, "out.txt");

await until("the file did not open", 90, async () => (await title())?.includes("readme.txt"));
await sleep(2000);
await click(await box(`document.querySelector(".monaco-editor .view-lines")`));
// Command Palette: F1, then the command, then Enter
await key("F1", "F1", 112);
await until("the Command Palette did not open", 10, async () => js(`!!document.querySelector(".quick-input-widget:not([style*='display: none']) input")`));
await send("Input.insertText", { text: "Tasks: Run Build Task" });
await sleep(800);
await key("Enter", "Enter", 13, "\r");
const got = await until("the task did not write out.txt", 60, async () => fs.existsSync(out) ? fs.readFileSync(out, "utf8") : null);
const warning = mode === "missing" ? await until("no warning named the missing envFile", 15, async () => js(`[...document.querySelectorAll(".notifications-toasts .notification-list-item-message, .notifications-center .notification-list-item-message")].map(e => e.textContent).find(t => t.includes("no-such.env")) ?? null`)) : null;

const want = { stock: ",,from-env", file: "hello world,8080,from-env", relative: "from relative,9090,from-env", missing: ",,from-env" }[mode];
if (got !== want) await fail(`out.txt is ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`);
const what = {
  stock: "without envFile the task got OVERRIDE from env only",
  file: "with envFile ${workspaceFolder}/.env the task got GREETING and PORT from the file (quotes, export and a comment handled) and OVERRIDE from env, which wins",
  relative: "with envFile config/dev.env, relative to the working directory, the task got the file's values",
  missing: `with a missing envFile a warning said "${warning}" and the task still ran with env`,
}[mode];
console.log(`OK ${mode}: ${what}: ${JSON.stringify(got)}`);
await end(0);
