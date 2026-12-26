// make-videos: the YouTube videos, filmed from the real game in a visible browser with its own sounds.
//   python tools/make-music.py first, and make-store-art.js and make-icons.py for the title picture, then:
//   node tools/make-videos.js trailer    bocage-tactics-trailer.mp4 (1920 x 1080) and bocage-tactics-short.mp4 (upright)
//   node tools/make-videos.js gameplay   bocage-tactics-kursk-gameplay.mp4, the first minute and a half of Kursk
const fs = require('fs');
const os = require('os');
const path = require('path');
const { STORE, PHONE, openStudio, openGame, startBattle, skip, untilMyGo, record, saveSound, ffmpeg } = require('./film-kit.js');

const VIDEOS = path.join(STORE, 'videos');
const MUSIC = path.join(VIDEOS, 'trailer-music.wav');
const TITLE = path.join(VIDEOS, 'title.png');
const TITLE_TALL = path.join(VIDEOS, 'title-tall.png');
const TITLE_SECONDS = 4.5;
const GAMEPLAY_SECONDS = 87;

// The trailer's clips in order: a battle, its seed, where in it to start and for how long, the words over it, and
// whether the short has it too. you: a person's go, picking a platoon and sending it forward
const CLIPS = [
  { map: 'beach', seed: 7, from: 6.8, seconds: 5, words: 'Normandy, 1944', short: true },
  { map: 'deep', seed: 7, you: true, seconds: 5.5, words: 'Pick a piece. Pick its field.' },
  { map: 'bulge', seed: 7, from: 22.2, seconds: 4.6, words: 'See the odds, then roll', short: true },
  { map: 'kursk', seed: 3, from: 11.4, seconds: 4.6, words: 'Call in the rockets', short: true },
  { map: 'kursk', seed: 3, from: 19.6, seconds: 5, words: 'Send in the bombers', short: true },
  { map: 'paris', seed: 7, from: 26.2, seconds: 4.2, words: 'From the beaches to Paris', short: true },
  { map: 'dunkirk', seed: 3, from: 34.2, seconds: 4.6, words: 'Dunkirk, Stalingrad, Kursk, the Bulge' },
];

// Words as a see-through picture, in the game's lettering. upright: for above the clip in the short
async function drawWords(studio, words, file, upright) {
  const size = upright ? { width: 1080, height: 1920 } : { width: 1920, height: 1080 };
  const page = await studio.browser.newPage({ viewport: size });
  await page.goto(studio.address.replace('index.html?', 'assets/fonts/CREDITS.md?'));
  const place = upright ? 'top: 250px; font-size: 84px; padding: 0 60px' : 'bottom: 265px; font-size: 84px';
  await page.setContent(`<style>@font-face { font-family: E; src: url(special-elite.woff2); } body { margin: 0; background: transparent; }
    div { position: absolute; left: 0; right: 0; ${place}; text-align: center; font-family: E; line-height: 1.15; color: #ffd98a; -webkit-text-stroke: 16px #14100a; paint-order: stroke fill; }</style><div>${words}</div>`);
  await page.evaluate(() => document.fonts.load('84px E'));
  await page.screenshot({ path: file, omitBackground: true });
  await page.close();
}

// Films one clip: its picture and its sound together
async function filmClip(studio, clip, file) {
  const page = await openGame(studio, PHONE);
  let acts = [];
  if (clip.you) {
    await startBattle(page, clip.map, 'us', clip.seed);
    await skip(page, 3);
    await untilMyGo(page);
    await skip(page, 0.7);
    acts = [[0.5, 'Film.tapPiece("company")'], [2.6, 'Film.tapField()']];
  } else {
    await startBattle(page, clip.map, 'none', clip.seed);
    await skip(page, clip.from);
  }
  const began = await page.evaluate(() => Film.seconds);
  await record(page, clip.seconds, file + '.silent.mp4', acts);
  await saveSound(page, file + '.wav', began);
  ffmpeg(['-i', file + '.silent.mp4', '-i', file + '.wav', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-t', String(clip.seconds), file]);
  await page.context().close();
}

// Puts words over a clip, on a wide screen or an upright one (the clip over the evening sky, the tank under it)
function finishClip(clip, words, file, upright) {
  const fades = `afade=t=in:d=0.15,afade=t=out:st=${clip.seconds - 0.25}:d=0.25`;
  const sky = `[0:v]scale=1080:-2[small];[2:v][small]overlay=0:520[base];[base][1:v]overlay=0:0`;
  const picture = upright ? sky : '[0:v][1:v]overlay=0:0';
  const still = upright ? ['-loop', '1', '-framerate', '30', '-i', path.join(STORE, 'tall-source.png')] : [];
  ffmpeg(['-i', clip.file, '-i', words, ...still, '-filter_complex', `${picture},format=yuv420p[v];[0:a]${fades}[a]`, '-map', '[v]', '-map', '[a]',
    '-t', String(clip.seconds), '-r', '30', '-c:v', 'libx264', '-preset', 'fast', '-crf', '17', '-c:a', 'aac', '-b:a', '256k', '-ar', '44100', file]);
}

// The title picture held for a few seconds, silent
function titleClip(file, upright) {
  ffmpeg(['-loop', '1', '-framerate', '30', '-i', upright ? TITLE_TALL : TITLE, '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-filter_complex', '[0:v]fade=t=in:d=0.4,format=yuv420p[v]',
    '-map', '[v]', '-map', '1:a', '-t', String(TITLE_SECONDS), '-r', '30', '-c:v', 'libx264', '-preset', 'fast', '-crf', '17', '-c:a', 'aac', '-b:a', '256k', file]);
}

// Joins the clips, with the music under the battle's own sounds
function join(files, seconds, out) {
  const inputs = files.flatMap(file => ['-i', file]);
  const pads = files.map((file, i) => `[${i}:v][${i}:a]`).join('');
  const music = `[${files.length}:a]volume=0.55,afade=t=out:st=${seconds - 2.5}:d=2.5[m]`;
  const filter = `${pads}concat=n=${files.length}:v=1:a=1[v][s];${music};[s][m]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.9[a]`;
  ffmpeg([...inputs, '-i', MUSIC, '-filter_complex', filter, '-map', '[v]', '-map', '[a]', '-t', String(seconds), '-c:v', 'libx264', '-preset', 'medium', '-crf', '18',
    '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', out]);
}

async function makeTrailer(studio, work) {
  // Film the clips, four at a time
  CLIPS.forEach((clip, i) => { clip.file = path.join(work, `clip${i}.mp4`); });
  for (let first = 0; first < CLIPS.length; first += 4) {
    await Promise.all(CLIPS.slice(first, first + 4).map(clip => filmClip(studio, clip, clip.file)));
  }
  // The wide trailer has them all, the upright short some
  for (const upright of [false, true]) {
    const wanted = CLIPS.filter(clip => clip.short || !upright);
    const files = [];
    for (const [i, clip] of wanted.entries()) {
      const words = path.join(work, `words${upright}${i}.png`);
      const file = path.join(work, `done${upright}${i}.mp4`);
      await drawWords(studio, clip.words, words, upright);
      finishClip(clip, words, file, upright);
      files.push(file);
    }
    const title = path.join(work, `title${upright}.mp4`);
    titleClip(title, upright);
    files.push(title);
    const seconds = wanted.reduce((sum, clip) => sum + clip.seconds, TITLE_SECONDS);
    join(files, seconds, path.join(VIDEOS, upright ? 'bocage-tactics-short.mp4' : 'bocage-tactics-trailer.mp4'));
  }
}

async function makeGameplay(studio, work) {
  const clip = { map: 'kursk', seed: 3, from: 0, seconds: GAMEPLAY_SECONDS };
  const file = path.join(work, 'gameplay.mp4');
  await filmClip(studio, clip, file);
  // (made smaller: GitHub takes no file over 100 MB)
  ffmpeg(['-i', file, '-c:v', 'libx264', '-preset', 'fast', '-crf', '23', '-af', `afade=t=out:st=${GAMEPLAY_SECONDS - 2}:d=2`, '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', path.join(VIDEOS, 'bocage-tactics-kursk-gameplay.mp4')]);
}

(async () => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'bocage-'));
  const studio = await openStudio();
  if (process.argv[2] !== 'gameplay') await makeTrailer(studio, work);
  if (process.argv[2] !== 'trailer') await makeGameplay(studio, work);
  await studio.close();
  fs.rmSync(work, { recursive: true });
  console.log('Saved in ' + VIDEOS);
})().catch(error => { console.error(error); process.exit(1); });
