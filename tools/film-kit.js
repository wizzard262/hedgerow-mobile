// film-kit: opens the real game in a visible browser with a pretend clock (tools/film-page.js) and saves pictures and
// films of it, with the game's own sounds. Used by make-store-art.js, make-screenshots.js and make-videos.js.
// Borrows Playwright from ..\harrier-carrier-playwright-tests, and ffmpeg from Python's imageio-ffmpeg
// (python -m pip install --user imageio-ffmpeg), or set FFMPEG to your own copy
const fs = require('fs');
const http = require('http');
const path = require('path');
const { spawn, execFileSync } = require('child_process');
const { chromium } = require(path.join(__dirname, '..', '..', 'harrier-carrier-playwright-tests', 'node_modules', 'playwright'));

const ROOT = path.join(__dirname, '..');
const STORE = path.join(ROOT, 'store');
const FPS = 30;
const FRAME_MS = 1000 / FPS;

// The screens, width by height and how many real pixels to each: a phone held sideways as 1920 x 1080, and two tablets
const PHONE = { width: 896, height: 504, scale: 15 / 7 };
const TABLET7 = { width: 1024, height: 576, scale: 1.875 };
const TABLET10 = { width: 1280, height: 720, scale: 2 };

// Hides the version number
const TIDY = '#ver { display: none !important; }';

// What kind of file each ending is
const KINDS = { '.html': 'text/html', '.md': 'text/plain', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };

function ffmpegPath() {
  if (process.env.FFMPEG) return process.env.FFMPEG;
  return execFileSync('python', ['-c', 'import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())']).toString().trim();
}
function ffmpeg(args) {
  execFileSync(ffmpegPath(), ['-y', '-loglevel', 'error', ...args], { stdio: ['ignore', 'inherit', 'inherit'] });
}

// Serves the game on a free port, to this computer only
function serve() {
  const server = http.createServer((request, response) => {
    const name = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const file = path.join(ROOT, name);
    const ours = file.startsWith(ROOT) && fs.existsSync(file) && fs.statSync(file).isFile();
    if (!ours) { response.writeHead(404); response.end(); return; }
    response.writeHead(200, { 'Content-Type': KINDS[path.extname(file)] || 'application/octet-stream' });
    response.end(fs.readFileSync(file));
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server)));
}

// A visible browser that keeps drawing even when its window is covered
async function openStudio() {
  const server = await serve();
  const flags = ['--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'];
  const browser = await chromium.launch({ headless: false, args: flags });
  const address = `http://127.0.0.1:${server.address().port}/index.html?desktop&app`;
  const close = async () => { await browser.close(); server.close(); };
  return { browser, address, close };
}

// Opens the game on a screen, with New game showing
async function openGame(studio, screen) {
  const context = await studio.browser.newContext({ viewport: { width: screen.width, height: screen.height }, deviceScaleFactor: screen.scale, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  page.errors = [];
  page.on('pageerror', error => page.errors.push(error.message));
  await page.addInitScript({ path: path.join(__dirname, 'film-page.js') });
  await page.goto(studio.address);
  await page.addStyleTag({ content: TIDY });
  await page.evaluate(async () => {
    document.documentElement.requestFullscreen = null;
    if (Board.graphicsTier() !== 'detailed') document.querySelector('#gfx-btn').click();
    await document.fonts.load('20px "Special Elite"');
    Sound.wake();
  });
  // The recordings load in real time
  await page.waitForTimeout(1200);
  await skip(page, 1);
  return page;
}

// Starts a battle. mode: who a person plays: 'us', 'de', or 'none' for two computers
async function startBattle(page, map, mode, seed) {
  await page.evaluate(([map, mode, seed]) => {
    document.querySelector('#newgame').hidden = true;
    Game.restart(seed, mode, map);
  }, [map, mode, seed]);
}

// Goes on this many seconds with no pictures, a bit at a time so the browser stays responsive
async function skip(page, seconds) {
  let left = Math.round(seconds * FPS);
  while (left > 0) {
    const some = Math.min(30, left);
    await page.evaluate(([count, ms]) => { for (let i = 0; i < count; i++) Film.tick(ms); }, [some, FRAME_MS]);
    left -= some;
  }
}

// Goes on until it is the person's go (the computer's turns pass with no pictures)
async function untilMyGo(page) {
  for (let seconds = 0; seconds < 120; seconds += 0.5) {
    if (await page.evaluate(() => Film.myGo())) return;
    await skip(page, 0.5);
  }
  throw new Error('no go came');
}

// Films this many seconds into a silent clip. acts: things to do on the way, [seconds in, what to do]
async function record(page, seconds, file, acts = []) {
  const count = Math.round(seconds * FPS);
  const encoder = spawn(ffmpegPath(), ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-vf', 'scale=1920:1080:out_color_matrix=bt709:out_range=tv', '-c:v', 'libx264', '-preset', 'fast', '-crf', '16', '-pix_fmt', 'yuv420p',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', file]);
  let trouble = '';
  encoder.stderr.on('data', words => { trouble += words; });
  const finished = new Promise(resolve => encoder.on('close', resolve));
  const cdp = await page.context().newCDPSession(page);
  // For each frame: move the game on, take its picture, hand it to ffmpeg
  for (let n = 0; n < count; n++) {
    for (const [at, act] of acts) if (Math.round(at * FPS) === n) await page.evaluate(act);
    await page.evaluate(ms => Film.tick(ms), FRAME_MS);
    const shot = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 94, optimizeForSpeed: true });
    const room = encoder.stdin.write(Buffer.from(shot.data, 'base64'));
    if (!room) await new Promise(resolve => encoder.stdin.once('drain', resolve));
  }
  encoder.stdin.end();
  if (await finished !== 0) throw new Error('ffmpeg: ' + trouble);
  if (page.errors.length) throw new Error('page: ' + page.errors.join('; '));
}

// Everything heard since the page opened, saved as a WAV. from: seconds to leave off its start
async function saveSound(page, file, from = 0) {
  const text = await page.evaluate(() => Film.soundtrack());
  const raw = file + '.raw';
  fs.writeFileSync(raw, Buffer.from(text, 'base64'));
  ffmpeg(['-f', 's16le', '-ar', '44100', '-ac', '2', '-ss', String(from), '-i', raw, file]);
  fs.unlinkSync(raw);
}

module.exports = { ROOT, STORE, FPS, PHONE, TABLET7, TABLET10, openStudio, openGame, startBattle, skip, untilMyGo, record, saveSound, ffmpeg };
