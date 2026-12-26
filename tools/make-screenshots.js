// make-screenshots: the Google Play screenshots, taken from the real game in a visible browser. Saved in store/:
//   phone-1.png to phone-8.png       1920 x 1080
//   tablet7-1.png to tablet7-8.png   1920 x 1080, laid out as on a 7-inch tablet
//   tablet10-1.png to tablet10-8.png 2560 x 1440, laid out as on a 10-inch tablet
//   node tools/make-screenshots.js [phone|tablet7|tablet10]
const path = require('path');
const { STORE, PHONE, TABLET7, TABLET10, openStudio, openGame, startBattle, skip, untilMyGo } = require('./film-kit.js');

const SCREENS = { phone: PHONE, tablet7: TABLET7, tablet10: TABLET10 };

// The eight pictures, in store order. Each is a battle (its map, who plays it, its seed) and the seconds in to take it;
// tap: a piece the person picks on their first go, to show where it can move and shoot
const PICTURES = [
  { map: 'bulge', seed: 7, at: 23 },
  { map: 'deep', seed: 7, tap: 'company' },
  { map: 'kursk', seed: 3, at: 15 },
  { map: 'beach', seed: 7, at: 37 },
  { list: true },
  { map: 'paris', seed: 7, at: 21 },
  { map: 'kursk', seed: 3, at: 43 },
  { map: 'dunkirk', seed: 3, at: 28 },
];

async function takePicture(studio, screen, picture, file) {
  const page = await openGame(studio, screen);
  if (picture.list) {
    // The list of battles, on Beach landing
    await page.evaluate(() => document.querySelector('#map-beach').click());
    await page.waitForTimeout(1200);
  } else if (picture.tap) {
    await startBattle(page, picture.map, 'us', picture.seed);
    await skip(page, 3);
    await untilMyGo(page);
    await skip(page, 0.7);
    const picked = await page.evaluate(kind => Film.tapPiece(kind), picture.tap);
    if (!picked) throw new Error(`no ${picture.tap} to pick in ${picture.map}`);
    await skip(page, 1.5);
  } else {
    await startBattle(page, picture.map, 'none', picture.seed);
    await skip(page, picture.at);
  }
  await page.screenshot({ path: file });
  if (page.errors.length) throw new Error(page.errors.join('; '));
  await page.context().close();
}

(async () => {
  const wanted = process.argv[2] ? [process.argv[2]] : Object.keys(SCREENS);
  const studio = await openStudio();
  for (const name of wanted) {
    // (four at a time)
    for (let first = 0; first < PICTURES.length; first += 4) {
      const some = PICTURES.slice(first, first + 4);
      await Promise.all(some.map((picture, i) => takePicture(studio, SCREENS[name], picture, path.join(STORE, `${name}-${first + i + 1}.png`))));
    }
  }
  await studio.close();
  console.log('Saved in ' + STORE);
})().catch(error => { console.error(error); process.exit(1); });
