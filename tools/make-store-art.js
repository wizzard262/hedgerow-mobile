// make-store-art: takes the icon's and banner's pictures (tools/store-art.html) in a visible browser, into store/.
//   node tools/make-store-art.js, then python tools/make-icons.py
const path = require('path');
const { STORE, openStudio } = require('./film-kit.js');

// Each picture, its size, and pixels to a point (title-source: the trailer's last picture; tall: behind the upright video)
const PICTURES = [
  { name: 'icon', width: 512, height: 512, scale: 2 },
  { name: 'banner', width: 1024, height: 500, scale: 1 },
  { name: 'banner', file: 'title-source', width: 960, height: 540, scale: 2 },
  { name: 'tall', width: 540, height: 960, scale: 2 },
];

(async () => {
  const studio = await openStudio();
  const art = studio.address.replace(/index\.html.*/, 'tools/store-art.html?');
  for (const picture of PICTURES) {
    const page = await studio.browser.newPage({ viewport: { width: picture.width, height: picture.height }, deviceScaleFactor: picture.scale });
    await page.goto(art + picture.name);
    await page.waitForFunction(() => document.title === 'ready');
    await page.screenshot({ path: path.join(STORE, (picture.file || picture.name + '-source') + '.png') });
  }
  await studio.close();
  console.log('Saved in ' + STORE);
})().catch(error => { console.error(error); process.exit(1); });
