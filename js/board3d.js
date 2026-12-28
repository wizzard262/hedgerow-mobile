// Hedgerow: the board as a wargame table in 3D. The whole board sits on the table, seen from one slanted camera.
// Fields are 1 unit square: field (x, y) covers x..x+1 across and y..y+1 into the table (three.js z)

const Board = (() => {
  const T = THREE, { at } = Models;
  const MEN = 2.45;     // the men are 1:54 models...
  const TANKS = 1.6;    // ...the tanks 1:76, so the men look big beside them, as on a real table
  let fxMarks, marksReady = false, shadowStale = true, wasBusy = true, pulsers = [];
  let renderer, scene, camera, el, hedgeGroup = null, hedgeKey = '', marks, pieces = {}, tokens = {}, built = null;
  let lamp = null;                   // the lamp over the table: the one light that casts shadows
  let onTierChange = null;           // told when the tier changes by itself (the page's ⚡ button shows it)
  const ray = new T.Raycaster(), table = new T.Plane(new T.Vector3(0, 1, 0), 0);

  // ---------- Detailed or Fast graphics (Steve, v248: it has to play well on slower machines; see GRAPHICS in data.js) ----------
  // (in the phone frame on a computer, phone.html: its own choice, starting on Fast as a phone does, Steve 2026-12-13)
  const inPhoneFrame = new URLSearchParams(location.search).has('phone');
  const PHONE_RATIO = 3;             // pixels to a point on an iPhone 14
  const GRAPHICS_KEY = inPhoneFrame ? 'hedgerow.graphics.phone' : 'hedgerow.graphics';
  let tier = 'detailed', graphics = GRAPHICS.detailed;
  // The graphics chip's name, if the browser will say
  function chipName(gl) {
    const info = gl && gl.getExtension('WEBGL_debug_renderer_info');
    return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '';
  }
  // The tier to start in: as the player last set it, or else a guess from this machine
  function startingTier() {
    let saved = null;
    try { saved = localStorage.getItem(GRAPHICS_KEY); } catch (e) { /* no storage: guess every time */ }
    if (GRAPHICS[saved]) return saved;
    if (inPhoneFrame) return 'fast';
    const probe = document.createElement('canvas').getContext('webgl');          // a throwaway drawing, just to ask its chip
    return graphicsGuess(chipName(probe), navigator.hardwareConcurrency, navigator.userAgent);
  }
  // Does this model cast a shadow in the tier? (Fast: the men don't; tanks, lorries, guns and bunkers do)
  function castsShadow(u) {
    return graphics.menShadows || Sim.isTank(u) || Sim.isLorry(u) || !!PIECES[u.kind].atGun || !!PIECES[u.kind].bunker;
  }
  // Swap to the other tier now, and remember it. Smoothed edges only change on the next visit
  function setGraphics(want, remember = true) {
    if (!GRAPHICS[want]) return tier;
    tier = want;
    graphics = GRAPHICS[want];
    if (remember) { try { localStorage.setItem(GRAPHICS_KEY, want); } catch (e) { /* not remembered: this visit only */ } }
    // Pixels: start again from this tier's budget
    pixelBudget = graphics.pixels;
    frameGaps = [];
    if (shownW) setResolution();
    // The shadow: its size and its edges; every material is made again to match
    lamp.shadow.mapSize.set(graphics.shadowMap, graphics.shadowMap);
    if (lamp.shadow.map) { lamp.shadow.map.dispose(); lamp.shadow.map = null; }
    renderer.shadowMap.type = graphics.softShadows ? T.PCFSoftShadowMap : T.PCFShadowMap;
    scene.traverse(o => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; });
    // Which pieces cast shadows; and the surfaces, plain or as made
    for (const id of Object.keys(pieces)) shadowsFor(id);
    materialsStale = true;
    shadowStale = true;
    return tier;
  }
  // Surfaces. Detailed: as made, lit at every pixel with their roughness and shine. Fast: a plain matt stand-in for each,
  // lit at its corners, much quicker to draw on a small graphics chip (Steve, v248). Each stand-in is made once and shared
  const plainOf = new Map();         // a detailed material's id → its plain stand-in
  const detailedOf = new Map();      // a stand-in's id → the detailed material it stands in for
  let materialsStale = true;         // the tier changed: every surface to be looked at again
  function plain(m) {
    if (!m || !m.isMeshStandardMaterial) return m;
    if (!plainOf.has(m.uuid)) {
      const p = new T.MeshLambertMaterial({
        color: m.color, map: m.map, emissive: m.emissive, emissiveMap: m.emissiveMap, emissiveIntensity: m.emissiveIntensity,
        vertexColors: m.vertexColors, transparent: m.transparent, opacity: m.opacity, alphaTest: m.alphaTest,
        side: m.side, depthWrite: m.depthWrite, depthTest: m.depthTest, visible: m.visible, blending: m.blending,
      });
      plainOf.set(m.uuid, p);
      detailedOf.set(p.uuid, m);
    }
    return plainOf.get(m.uuid);
  }
  const detailed = m => (m && detailedOf.get(m.uuid)) || m;
  // Every surface on the table to match the tier
  function matchMaterials() {
    const swap = tier === 'fast' ? plain : detailed;
    scene.traverse(o => {
      if (!o.material || o.isSprite || o.isLine || o.isPoints) return;
      o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material);
    });
    materialsStale = false;
  }
  // A piece's shadow, on or off for the tier
  function shadowsFor(id) {
    const g = pieces[id], u = g && g.userData.unit;
    if (!u) return;
    const on = castsShadow(u);
    g.traverse(o => { if (o.isMesh) o.castShadow = on && o.userData.castsShadow !== false; });
  }

  function init(container) {
    el = container;
    Models.materials();
    tier = startingTier();
    graphics = GRAPHICS[tier];
    pixelBudget = graphics.pixels;
    renderer = new T.WebGLRenderer({ antialias: graphics.antialias });
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = graphics.softShadows ? T.PCFSoftShadowMap : T.PCFShadowMap;
    // Shadows are only worked out again when something on the table has moved (see render)
    renderer.shadowMap.autoUpdate = false;
    renderer.outputEncoding = T.sRGBEncoding; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
    el.appendChild(renderer.domElement);
    scene = new T.Scene();
    scene.background = new T.Color('#1f1b15');
    // A warm lamp above the top left of the table, a cool fill from the window, the room's bounce
    scene.add(new T.HemisphereLight(0xfff4e0, 0x3a2a18, 0.45));
    lamp = new T.DirectionalLight(0xffe8c8, 1.6);
    lamp.position.set(-3, 9, -4); lamp.target.position.set(COLS / 2, 0, ROWS / 2);
    lamp.castShadow = true; lamp.shadow.mapSize.set(graphics.shadowMap, graphics.shadowMap); lamp.shadow.radius = 4; lamp.shadow.bias = -0.0004;
    Object.assign(lamp.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30 });
    scene.add(lamp, lamp.target);
    const fill = new T.DirectionalLight(0xcfe0ff, 0.2); fill.position.set(COLS + 6, 5, ROWS + 6); scene.add(fill);
    // (nothing is ever nearer the camera than NEAREST: the further off that starts, the more exactly the card can tell
    // which of two close surfaces is in front, and thin trims on a roof or wall don't flash through each other)
    camera = new T.PerspectiveCamera(34, 16 / 9, NEAREST, 80);
    marks = new T.Group(); scene.add(marks);
    fxMarks = new T.Group(); scene.add(fxMarks);
  }

  const NEAREST = 1;                 // in fields, from the camera
  // How finely the table is drawn (Steve: a low-power laptop on a 4K screen ran poorly, and well in a smaller window). The
  // canvas always fills its box; on a big screen it is drawn with fewer pixels and stretched. See PIXELS in data.js
  let shownW = 0, shownH = 0, pixelBudget = PIXELS.start, frameGaps = [];
  function setResolution() {
    // The pixels the budget allows on this size of window (and no finer than the tier allows)
    // (in the phone frame on a computer the picture is stretched to the window: drawn as finely as on a phone's sharp screen)
    const screenRatio = inPhoneFrame ? PHONE_RATIO : window.devicePixelRatio || 1;
    renderer.setPixelRatio(pixelRatioFor(shownW, shownH, screenRatio, pixelBudget, graphics.most));
    renderer.setSize(shownW, shownH);
  }
  // Watch how long frames take while the table is being drawn without a break. Still slow after a good sample (the
  // middle frame, so one hard frame doesn't count): draw with fewer pixels, down to a floor. It doesn't come back up, so
  // the picture doesn't keep changing; a new page starts afresh. wanted: the last frame asked for another straight away
  function watchFrames(gap, wanted) {
    // The table was waiting for you (only moving the mouse now and then), or the tab was in the background: not slowness
    if (!wanted || gap > PIXELS.pause) { frameGaps = []; return; }
    frameGaps.push(gap);
    if (frameGaps.length < PIXELS.sample) return;
    const middle = frameGaps.sort((a, b) => a - b)[Math.floor(frameGaps.length / 2)];
    frameGaps = [];
    if (middle <= PIXELS.slowFrame) return;
    // What it draws now, not the budget: a small window may already be well under it
    const drawn = shownW * shownH * Math.pow(renderer.getPixelRatio(), 2);
    // Already at the floor on Detailed and still slow: Fast, by itself (Steve, v248), and remembered
    if (drawn <= graphics.least && tier === 'detailed') { setGraphics('fast'); if (onTierChange) onTierChange(tier); return; }
    if (drawn <= graphics.least) return;
    pixelBudget = Math.max(graphics.least, drawn * PIXELS.step);
    setResolution();
  }

  // Fit the whole table in the box: the camera keeps its slant and backs off until every corner shows
  function resize(w, h) {
    shownW = w; shownH = h;
    setResolution();
    // (every fit from the plain camera: with the last shift still on, a resized window left the board higher up)
    camera.clearViewOffset();
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const centre = new T.Vector3(COLS / 2, 0, ROWS / 2);
    const fits = () => corners.every(c => { const p = c.clone().project(camera); return Math.abs(p.x) < 0.99 && Math.abs(p.y) < 0.99; });
    const place = d => { camera.position.copy(centre).addScaledVector(dir, d); camera.lookAt(centre); camera.updateMatrixWorld(); };
    // (from the far side when the table is flipped, Steve: Stalingrad)
    const dir = new T.Vector3(0, Math.sin(0.92), (flipped ? -1 : 1) * Math.cos(0.92));   // about 53° above the table, from the near side
    // The board's corners with the thinnest edge of table, and the guns and their names off each side
    const board = [[-0.06, -0.06], [COLS + 0.06, -0.06], [-0.06, ROWS + 0.06], [COLS + 0.06, ROWS + 0.06]];
    // (and where the drawn token lands, above each side's artillery)
    const guns = [[-1.75, 2.1], [-1.75, 4.7], [COLS + 1.75, 2.1], [COLS + 1.75, 4.7], [-1.35, 0.9], [-1.35, 1.9], [COLS + 1.35, 0.9], [COLS + 1.35, 1.9]];
    const corners = board.concat(guns).map(([x, z]) => new T.Vector3(x, 0, z));
    // Move the camera in until something would go off the screen; then aim a little further up or down the board so
    // the edges of table above and below come out even, and move in again
    let d = 30;
    for (let round = 0; round < 8; round++) {
      d = 30;
      for (let k = 0; k < 600; k++) { place(d - 0.05); if (!fits()) break; d -= 0.05; }
      place(d);
      const ys = board.map(([x, z]) => new T.Vector3(x, 0, z).project(camera).y);
      const above = 1 - Math.max(...ys), below = 1 + Math.min(...ys);
      if (Math.abs(above - below) < 0.01) break;
      // (seen from the far side, up the screen is the other way along the table)
      centre.z = Math.max(0, Math.min(ROWS, centre.z - screenUp() * (above - below) * ROWS * 0.35));
    }
    // Then the whole picture moved down a little (Steve: the top of the board was just out of sight; losing a little
    // of the table at the bottom doesn't matter). Picking and labels use the same camera, so they move with it
    camera.setViewOffset(w, h, 0, -h * BOARD_DOWN, w, h);
    // The very first fit: the camera starts on the whole board, not on the board's corner (Steve, 2026-12-17)
    const firstFit = !fit;
    if (firstFit) {
      look.x = centre.x;                 // the middle of the board across
      look.z = centre.z;                 // and into it
      look.zoom = 1;                     // right out
    }
    // The whole-board camera, kept: zoom and pan start from it (phone version)
    fit = { centre: centre.clone(), d, dir: dir.clone() };
    fit.seen = seenFrom(fit);
    fit.camera = camera.clone();       // how the whole board is seen, to work out what any nearer view would show (showsAll)
    applyLook();
  }
  const BOARD_DOWN = 0.05;           // how far down the picture moves, as a share of the screen's height

  // ---------- Zoom and pan (phone version, layer 1): pinch or the wheel to zoom, drag to move about ----------
  // most: the furthest in, as times the whole board
  // extraX, extraZ: the table past the board's edge the view can be dragged over, in fields (Steve, 2026-12-12: 5 each
  // side, 4 top and bottom); keep: the share of the screen across (and up) that always has some of the board in it, so
  // a corner of the board never goes out of sight
  // edge: how far in from the edge of the picture a point must be to count as seen (a share of the half-width, 0 to 1)
  // fitX, fitZ: the table seen across and into it on the whole board, in fields; pad: room kept round what is framed
  // homeWait: ms after the last shot and dice before the camera goes back to where it was
  // shot: how far in the camera goes to see a shot land (Steve, 2026-12-12); shotLead: ms before it lands that it starts
  // in; follow: how far in it is while it follows the bomber across the board
  // pick: how far in it goes on a piece picked, a piece moving and a target aimed at, yours and the computer's alike
  // ease: how long a glide takes to settle, in seconds (it sets off gently and stops gently)
  // seen: ms the camera stays on a shot once it has landed, before it goes on with a piece still moving
  // (shot and follow a quarter less than they were, Steve 2026-12-16: 2.4 and 2.2 before)
  // (pick 30% more than it was, Steve 2026-12-19: 1.35 before)
  // behind: a piece looked at stands this share of the picture in from its own side's edge, the rest is the way it is
  // going (Steve, 2026-12-16: pieces always go forward)
  // up: how far up the picture that piece stands, from 0 at the bottom to 1 at the top: its card fills the bottom corner
  // below it (Steve, 2026-12-19)
  // bare: the most of the picture, at its top or bottom, that empty table past the board takes up when the camera goes in
  // somewhere (Steve, 2026-12-16: the top and bottom rows aren't centred, three quarters of the screen stays board)
  const ZOOM = { most: 4, ease: 0.24, pick: 1.75, behind: 0.25, up: 2 / 3, bare: 0.25, seen: 700, extraX: 5, extraZ: 4, keep: 0.25, edge: 0.85, fitX: COLS + 4, fitZ: ROWS + 1.5, pad: 1.5, homeWait: 470, shot: 1.8, shotLead: 550, follow: 1.65 };
  let fit = null;                          // the whole-board camera from resize: { centre, d, dir, seen }
  const look = { zoom: 1, x: 0, z: 0 };    // where the camera looks on the table now, and how far in
  let lookGoal = null;                     // where it is gliding to, or null when it is still
  let lookHome = null;                     // gone in to show a shot: the view to go back to afterwards, or null
  let homeAt = 0;                          // when to go back (performance.now()), once everything has landed
  let shotFocus = null;                    // a shot about to land: { at, x, z, zoom }, the camera goes in on it then
  let followPlane = false;                 // the camera follows the bomber across the board (a drag or pinch stops it)
  let following = null;                    // a piece on the move the camera goes with: { id, from, until }
  let shotSeenAt = 0;                      // when the shot shown close up has landed and been seen (performance.now())
  let byHand = false;                      // you have dragged or pinched the table since the camera last went in somewhere
  let handZoom = 0;                        // how far in you pinched this token, or 0: the camera keeps to it if nearer
  const speed = { x: 0, z: 0, zoom: 0 };   // how fast the camera is gliding each way, so it starts and stops gently

  // How far the whole-board camera sees on the table, from the point it looks at: across the middle of the screen
  // (xMin, xMax) and up and down its middle (zMin, zMax). Nearer by a zoom, the same shrunk by it
  function seenFrom(view) {
    camera.position.copy(view.centre).addScaledVector(view.dir, view.d);
    camera.lookAt(view.centre);
    camera.updateMatrixWorld();
    // The table under a point of the picture (-1 to 1 across and up)
    const under = (x, y) => {
      ray.setFromCamera(new T.Vector2(x, y), camera);
      const p = new T.Vector3();
      return ray.ray.intersectPlane(table, p) ? p : null;
    };
    const left = under(-1, 0), right = under(1, 0), top = under(0, 1), bottom = under(0, -1);
    // (a picture edge past the horizon: as far as the table reaches)
    const far = 40;
    const zs = [top ? top.z : view.centre.z - screenUp() * -far, bottom ? bottom.z : view.centre.z + far * screenUp()];
    // The lines across the picture that empty table may reach in to, from its top and its bottom (ZOOM.bare)
    const line = 1 - 2 * ZOOM.bare;
    const upper = under(0, line), lower = under(0, -line);
    const bares = [upper ? upper.z : zs[0], lower ? lower.z : zs[1]];
    // The line across the picture a piece looked at stands on (ZOOM.up)
    const pieceLine = under(0, ZOOM.up * 2 - 1);
    return {
      pieceZ: pieceLine ? pieceLine.z - view.centre.z : 0,
      bareMin: Math.min(...bares) - view.centre.z,
      bareMax: Math.max(...bares) - view.centre.z,
      xMin: Math.min(left ? left.x : -far, right ? right.x : far) - view.centre.x,
      xMax: Math.max(left ? left.x : -far, right ? right.x : far) - view.centre.x,
      zMin: Math.min(...zs) - view.centre.z,
      zMax: Math.max(...zs) - view.centre.z,
    };
  }

  // Where the middle of the view may go along one way of the table: some of the board always in sight (a share of the
  // screen, so its corner never goes), and the screen's edge no further out than the table spare past the board.
  // lo, hi: what is seen either side of the middle now; size: the board's length that way; extra: the spare table
  function within(v, lo, hi, size, extra) {
    const keep = Math.min(size / 2, (hi - lo) * ZOOM.keep);
    const least = Math.max(keep - hi, -extra - lo);
    const most = Math.min(size - keep - lo, size + extra - hi);
    // (the screen sees more than the spare table allows: kept in the middle of the two)
    if (least > most) return (least + most) / 2;
    return Math.min(most, Math.max(least, v));
  }

  // A view kept in reach: zoomed in no further than ZOOM.most, never out past the whole board, and dragged no further
  // than the spare table round the board, a corner of the board always in sight
  function clampLook(v) {
    if (!fit) return v;
    v.zoom = Math.min(ZOOM.most, Math.max(1, v.zoom));
    const seen = fit.seen;
    v.x = within(v.x, seen.xMin / v.zoom, seen.xMax / v.zoom, COLS, ZOOM.extraX);
    v.z = within(v.z, seen.zMin / v.zoom, seen.zMax / v.zoom, ROWS, ZOOM.extraZ);
    return v;
  }
  // The camera put where the view says: the same slant as the whole board, nearer by the zoom
  function applyLook() {
    if (!fit) return;
    clampLook(look);
    const target = new T.Vector3(look.x, 0, look.z);
    camera.position.copy(target).addScaledVector(fit.dir, fit.d / look.zoom);
    camera.lookAt(target);
    camera.updateMatrixWorld();
  }
  // The point on the table under a point on the screen, or null off the table's plane
  function tableAt(clientX, clientY) {
    const r = renderer.domElement.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2((clientX - r.left) / r.width * 2 - 1, -(clientY - r.top) / r.height * 2 + 1), camera);
    const p = new T.Vector3();
    return ray.ray.intersectPlane(table, p) ? p : null;
  }
  // Zoom by a factor (more than 1: in), keeping the table under the screen point where it is (under the fingers)
  function zoomAt(factor, clientX, clientY) {
    stopGlide();
    byHand = true;
    lookHome = null;
    shotFocus = null;
    followPlane = false;
    following = null;
    const before = tableAt(clientX, clientY);
    look.zoom *= factor;
    applyLook();
    const after = tableAt(clientX, clientY);
    if (!before || !after) return;
    // Slide the view so the same spot is back under the fingers
    look.x += before.x - after.x;
    look.z += before.z - after.z;
    applyLook();
    // Your own choice of how near: kept until the next token
    handZoom = look.zoom;
  }
  // Drag the table: the spot under the finger at the first screen point follows it to the second
  function panFromTo(fromX, fromY, toX, toY) {
    stopGlide();
    byHand = true;
    lookHome = null;
    shotFocus = null;
    followPlane = false;
    following = null;
    const a = tableAt(fromX, fromY), b = tableAt(toX, toY);
    if (!a || !b) return;
    look.x += a.x - b.x;
    look.z += a.z - b.z;
    applyLook();
  }
  // Glide to a view: the middle on the table (x across, z into it) and the zoom
  function glideTo(x, z, zoom) {
    lookGoal = clampLook({ x, z, zoom });
  }
  // A drag or a pinch takes the camera: it stops where it is
  function stopGlide() {
    lookGoal = null;
    speed.x = 0;
    speed.z = 0;
    speed.zoom = 0;
  }
  // How near the camera goes to a piece picked, moving or aimed at: always the same, yours or the computer's (Steve,
  // 2026-12-15), unless you have pinched in nearer this token
  function closeZoom() {
    return Math.max(ZOOM.pick, handZoom);
  }
  // How far ahead of a piece the middle of the view goes, along the table, so the piece stands ZOOM.behind of the picture
  // in from its own side's edge. The 'us' side goes up the table (x growing), the 'de' side down it, on every map
  function leadFor(side, zoom) {
    if (!fit) return 0;
    const across = (fit.seen.xMax - fit.seen.xMin) / zoom;           // the table seen across the picture, in fields
    const lead = across * (0.5 - ZOOM.behind);
    return side === 'us' ? lead : -lead;
  }
  // Glide in on a piece at a spot on the table: most of the picture is what lies ahead of it.
  // fields: every field it could go to or shoot at now; the camera goes no nearer than shows them all (Steve, 2026-12-16)
  function glideToPiece(x, z, side, fields = []) {
    const v = viewOfPiece(x, z, side, fields);
    glideTo(v.x, v.z, v.zoom);
  }
  const ZOOM_OUT_STEP = 0.05;              // how much further out each try is
  function viewOfPiece(x, z, side, fields) {
    // (the piece's own field too, so sliding over to a far shot never loses the piece)
    const all = fields.concat({ x: Math.floor(x), y: Math.floor(z) });
    // As near as it goes to any piece, then further and further out until every one of the fields is in the picture
    for (let zoom = closeZoom(); zoom >= 1; zoom -= ZOOM_OUT_STEP) {
      const v = slideToShow(clampLook({ x: x + leadFor(side, zoom), z: middleFor(z, zoom), zoom }), all, side);
      if (v) return v;
    }
    // Not even then: the whole board
    return { x: fit.centre.x, z: fit.centre.z, zoom: 1 };
  }
  // A view slid along the table just as far as it takes to have all of these fields in the picture, or null when they
  // are too spread out for it at that zoom
  // side: whose piece it is, if it is one: its card covers the bottom of the screen
  const NEAR_ENOUGH = 0.02;                // out of the picture by less than this share of half of it: counts as in
  function slideToShow(v, fields, side) {
    for (let k = 0; k < 16; k++) {
      const over = pastTheEdge(v, fields, side);
      const across = over.right + over.left, upDown = over.top + over.bottom;
      // (each slide only gets nearer to the right spot, never quite there: waiting for exactly 0 gave up on views that
      // did show it all, and left the camera further out than it need be, Steve 2026-12-19)
      if (across + upDown < NEAR_ENOUGH) return v;
      // As much off one side as the other, and off the top as the bottom: no sliding helps. (off both but not evenly, it
      // still may: what slides up the picture gets further off, and smaller)
      const even = Math.abs(over.right - over.left) + Math.abs(over.top - over.bottom) < NEAR_ENOUGH / 2;
      if (even) return null;
      // (never more than it is out by: going past it would put the other edge out, and look like no view could do)
      const halfWide = (fit.seen.xMax - fit.seen.xMin) / 2 / v.zoom, halfDeep = (fit.seen.zMax - fit.seen.zMin) / 2 / v.zoom;
      v.x += screenRight() * (over.right - over.left) * halfWide;
      v.z += screenUp() * (over.top - over.bottom) * halfDeep;
      clampLook(v);
    }
    return null;
  }
  // How far these fields, corner to corner, are past each edge of the picture in a view, as shares of half the picture:
  // 0 for inside. (the camera isn't moved to find out)
  const IN_PICTURE = 0.97;                 // how near the picture's edge still counts as in it, as a share of half of it
  // CARD: how much of the picture's height a picked piece's card covers, right across the bottom (Steve, 2026-12-27)
  const CARD = { up: 0.2 };
  function pastTheEdge(v, fields, side) {
    const over = { left: 0, right: 0, top: 0, bottom: 0 };
    if (!fit) return over;
    // Where a spot on the table is in the picture. A nearer view is the whole board's view with the table grown by the
    // zoom, round the point looked at
    const inPicture = (x, y) => new T.Vector3(fit.centre.x + (x - v.x) * v.zoom, 0, fit.centre.z + (y - v.z) * v.zoom).project(fit.camera);
    const cardTop = CARD.up * 2 - 1;                     // the card's top edge
    for (const f of fields) {
      // Its middle clear of the card, so it can be tapped
      const middle = inPicture(f.x + 0.5, f.y + 0.5);
      const behindCard = side && middle.y < cardTop;
      if (behindCard) over.bottom = Math.max(over.bottom, cardTop - middle.y);
      for (const [right, down] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const seen = inPicture(f.x + right, f.y + down);
        over.left = Math.max(over.left, -IN_PICTURE - seen.x);
        over.right = Math.max(over.right, seen.x - IN_PICTURE);
        over.top = Math.max(over.top, seen.y - IN_PICTURE);
        over.bottom = Math.max(over.bottom, -IN_PICTURE - seen.y);
      }
    }
    return over;
  }
  // The middle of the view up and down the table, moved in from the board's top or bottom edge just enough that empty
  // table takes up no more than ZOOM.bare of the picture there. Further in on the board it stays as it was
  function mostlyBoard(z, zoom) {
    if (!fit) return z;
    // The board's edges may come in as far as these lines across the picture, no further
    const least = -fit.seen.bareMin / zoom;
    const most = ROWS - fit.seen.bareMax / zoom;
    // (so far out that both edges show: the board in the middle)
    if (least > most) return (least + most) / 2;
    return Math.min(most, Math.max(least, z));
  }
  // The middle of the view up and down the table that puts a piece ZOOM.up of the way up the picture. A piece near the
  // bottom of the board has bare table below it, where its card goes; above the board there is never more than ZOOM.bare
  function middleFor(z, zoom) {
    if (!fit) return z;
    const middle = z - fit.seen.pieceZ / zoom;
    // The board's far edge on the screen: its first row, or its last when the table is flipped (Stalingrad)
    if (screenUp() < 0) return Math.max(-fit.seen.bareMin / zoom, middle);
    return Math.min(ROWS - fit.seen.bareMax / zoom, middle);
  }
  // Close in on a spot on the table: the one way in, for both sides' picks and targets.
  // side: whose piece it is, when it is a piece about to go ('us' or 'de'); none for a target, which goes in the middle
  // fields: what that piece could do now, all kept in the picture
  function closeInOn(x, z, side, fields) {
    following = null;
    byHand = false;
    if (side) glideToPiece(x, z, side, fields);
    else glideTo(x, mostlyBoard(z, closeZoom()), closeZoom());
  }
  // Back out to the whole board, gliding
  function wholeBoard() {
    lookHome = null;
    shotFocus = null;
    followPlane = false;
    following = null;
    handZoom = 0;
    if (fit) glideTo(fit.centre.x, fit.centre.z, 1);
  }
  // Straight to the whole board, no glide: a new game starts zoomed right out (Steve, 2026-12-17)
  function wholeBoardNow() {
    wholeBoard();                        // forget every close-up, follow and going back
    stopGlide();                         // no glide left running
    byHand = false;                      // nobody has dragged this game's table yet
    if (!fit) return;                    // (no screen size yet: resize puts it on the whole board)
    look.x = fit.centre.x;               // the middle of the board across
    look.z = fit.centre.z;               // and into it
    look.zoom = 1;                       // right out
    applyLook();                         // the camera there now
  }

  // ---------- Shots from far off (phone version, layer 1): the camera pulls back to show them, then goes back ----------

  // Is a point on the table (x across, z into it) well inside the picture now?
  function inView(p) {
    const q = new T.Vector3(p.x, 0.2, p.z).project(camera);
    return Math.abs(q.x) < ZOOM.edge && Math.abs(q.y) < ZOOM.edge;
  }
  // The view that shows every point: their middle, zoomed out as far as they need (never further in than now)
  function viewFor(points) {
    const xs = points.map(p => p.x), zs = points.map(p => p.z);
    const spanX = Math.max(...xs) - Math.min(...xs), spanZ = Math.max(...zs) - Math.min(...zs);
    // How far in the whole spread still fits, with room round it
    const fits = Math.min(ZOOM.fitX / (spanX + ZOOM.pad), ZOOM.fitZ / (spanZ + ZOOM.pad));
    const middle = { x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2 };
    return clampLook({ x: middle.x, z: middle.z, zoom: Math.max(1, Math.min(look.zoom, fits)) });
  }
  // Show these points (where a shot comes from and where it lands): if any is out of sight, pull back to frame them all,
  // remembering where the camera was so it goes back once everything has landed. Zoomed right out: nothing to do
  function showPoints(points) {
    if (!fit || !zoomedIn() || !points.length || points.every(inView)) return;
    // (the first pull-back remembers where it was; another during it keeps that)
    if (!lookHome) lookHome = { x: look.x, z: look.z, zoom: look.zoom };
    homeAt = 0;
    const v = viewFor(points);
    glideTo(v.x, v.z, v.zoom);
  }
  // ---------- Shots close up (Steve, 2026-12-12): the camera goes in on where a shot lands, just before it lands ----------

  // The view that shows every point close up: their middle, as far in as ZOOM.shot (or nearer if already nearer) while
  // they all still fit with room round them. A mortar or artillery mission: every piece it hits (Steve)
  function closeUpOn(points) {
    const xs = points.map(p => p.x), zs = points.map(p => p.z);
    const spanX = Math.max(...xs) - Math.min(...xs), spanZ = Math.max(...zs) - Math.min(...zs);
    const fits = Math.min(ZOOM.fitX / (spanX + ZOOM.pad), ZOOM.fitZ / (spanZ + ZOOM.pad));
    const zoom = Math.min(fits, Math.max(ZOOM.shot, handZoom));
    const middle = { x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2 };
    return clampLook({ x: middle.x, z: middle.z, zoom });
  }
  // The new shots just started: where each lands and when (ms on performance.now()). The camera goes in on all of them
  // a moment before the first lands. Bombs are seen by following the plane; words off a piece need nothing
  function focusOnShots(fresh) {
    const landings = [];
    for (const { f, t0, land } of fresh) {
      if (['rally', 'say', 'crate', 'embark', 'paradrop', 'flyover', 'bomb'].includes(f.kind)) continue;
      if (!Number.isFinite(f.x) || !Number.isFinite(f.y)) continue;
      // (hand to hand: the whole fight is watched)
      const shows = f.kind === 'melee' ? fightLength(f) * 1000 : 0;
      landings.push({ x: f.x + 0.5, z: f.y + 0.5, at: t0 + land * 1000, over: t0 + land * 1000 + shows });
    }
    if (!landings.length) return;
    const first = Math.min(...landings.map(l => l.at));
    const view = closeUpOn(landings);
    view.z = mostlyBoard(view.z, view.zoom);
    shotFocus = { at: Math.max(performance.now(), first - ZOOM.shotLead), x: view.x, z: view.z, zoom: view.zoom };
    // The last of them landed and seen: a piece still on its way has the camera back then (followMover)
    shotSeenAt = Math.max(...landings.map(l => l.over)) + ZOOM.seen;
  }
  // Each frame: the shot's moment come, the camera goes in (remembering where it was, to go back once all has landed);
  // and while the bomber flies, the camera follows it
  function moveFocus(now) {
    if (shotFocus && now >= shotFocus.at) {
      if (!lookHome) lookHome = { x: look.x, z: look.z, zoom: look.zoom };
      homeAt = 0;
      glideTo(shotFocus.x, shotFocus.z, shotFocus.zoom);
      shotFocus = null;
    }
    if (followPlane && flight) {
      const p = flight.model.position;
      // (as far as the board goes: not out over the empty table with it, Steve 2026-12-16)
      const zoom = Math.max(ZOOM.follow, look.zoom);
      const overBoard = Math.min(COLS, Math.max(0, p.x));
      glideTo(overBoard, mostlyBoard(p.z, zoom), zoom);
    }
    followMover(now);
  }
  // A piece moving (Steve, 2026-12-13): the camera goes with it, field by field, until it stands still
  const FOLLOW = { least: 300, most: 8000 };   // milliseconds: at least that long (it may not have set off yet), at most
  // fields: what it could still shoot at once it is there, all kept in the picture (Steve, 2026-12-16)
  function followPiece(id, fields = []) {
    // (none: stop following)
    if (id === null) { following = null; return; }
    const now = performance.now();
    following = { id, fields, from: now, until: now + FOLLOW.most };
  }
  function followMover(now) {
    if (!following) return;
    const g = pieces[following.id];
    // Gone, or too long: stop
    if (!g || now > following.until) { following = null; return; }
    // A shot shown close up is going on (an ambush on its way, say): it has the camera until it has landed and been seen
    if (shotFocus || now < shotSeenAt) return;
    // (the piece has the camera again from here, so there is no going back to where it was before the shot)
    lookHome = null;
    // Where it is this moment, the camera after it
    const spot = liveCentre(following.id);
    glideToPiece(spot.x, spot.z, g.userData.unit.side, following.fields);
    // Stopped (after the least time): the camera finishes its glide there, and lets go
    const early = now - following.from < FOLLOW.least;
    if (!early && !pieceMoving(g)) following = null;
  }
  // Is a piece still on its way: a route left, or not yet at its last spot
  function pieceMoving(g) {
    const way = g.userData.way;
    if (way && way.length) return true;
    return farToGo(g) > 0.02;
  }
  // How far a piece still has to go to its last spot, in fields: the piece itself to its field, or whichever of its bases
  // has furthest to go inside it (a move to another hedge of the same field)
  function farToGo(g) {
    const togo = o => (o.userData.to ? Math.hypot(o.userData.to.x - o.position.x, o.userData.to.z - o.position.z) : 0);
    const bases = g.userData.bases.filter(b => b.visible).map(togo);
    return Math.max(togo(g), ...bases);
  }
  // The table holds still a moment after a piece has got where it was going, yours or the computer's, before the camera
  // leaves it (Steve, 2026-12-15: it left your piece half way there, and stayed with the computer's)
  const ARRIVED = 470;                     // ms
  let movingSince = 0;                     // when the pieces moving now set off (performance.now()), 0 when all are still
  let stoppedAt = -Infinity;               // when the last of them stopped
  function watchMoves(now) {
    const anyMoving = Object.values(pieces).some(g => g && g.visible && pieceMoving(g));
    if (anyMoving) { if (!movingSince) movingSince = now; return; }
    if (movingSince) { movingSince = 0; stoppedAt = now; }
  }
  // How long until every piece has arrived and been seen there, in ms: 0 when there is nothing to wait for. While they
  // move it isn't known, so a short while to ask again after
  function moveLeft() {
    const now = performance.now();
    // (never held up for ever by a piece that can't get there)
    if (movingSince) return now - movingSince > FOLLOW.most ? 0 : 150;
    return Math.max(0, stoppedAt + ARRIVED - now);
  }
  // Once nothing is flying and the dice are down: back to where the camera was, after a moment. True while waiting
  function goHomeWhenDone(now, busy) {
    if (!lookHome) return false;
    if (busy || lookGoal || shotFocus) { homeAt = 0; return true; }
    if (!homeAt) homeAt = now + ZOOM.homeWait;
    if (now < homeAt) return true;
    glideTo(lookHome.x, lookHome.z, lookHome.zoom);
    lookHome = null;
    homeAt = 0;
    return true;
  }
  // Is the view zoomed in at all?
  const zoomedIn = () => look.zoom > 1.001;
  // One frame of a glide. True while it is still on its way
  function moveLook(dt) {
    if (!lookGoal) return false;
    // Each way on its own, setting off and stopping gently
    for (const way of ['x', 'z', 'zoom']) ease(way, dt);
    // Close enough, and hardly moving: land on it
    const near = Math.abs(lookGoal.x - look.x) < 0.005 && Math.abs(lookGoal.z - look.z) < 0.005 && Math.abs(lookGoal.zoom - look.zoom) < 0.002;
    const slow = Math.abs(speed.x) + Math.abs(speed.z) + Math.abs(speed.zoom) < 0.05;
    const there = near && slow;
    if (there) { Object.assign(look, lookGoal); stopGlide(); }
    applyLook();
    return !there;
  }
  // One frame of the camera's glide one way ('x', 'z' or 'zoom'): pulled towards the goal as by a spring that never
  // overshoots, the same whatever the frame rate. A new goal part way only bends the glide, it never jerks
  function ease(way, dt) {
    const pull = 2 / ZOOM.ease;
    const gap = look[way] - lookGoal[way];
    const fade = Math.exp(-pull * dt);
    const push = (speed[way] + pull * gap) * dt;
    speed[way] = (speed[way] - pull * push) * fade;
    look[way] = lookGoal[way] + (gap + push) * fade;
  }

  // ---------- The table: built once a game, hedges again when one is cut ----------

  // The mortars and artillery of each side, off the board behind its own back line, near the top (Steve): the Americans
  // left of the board, the Germans right. Where each stands, and where its pile of rounds goes (behind it; the artillery's goes in front instead, pileSpot)
  const USUAL_GUNS = {
    us: { artillery: { x: -0.7, z: 2.55, pileX: -1.45, pileZ: 2.3 }, mortars: { x: -0.7, z: 4.05, pileX: -1.45, pileZ: 3.85 }, bomber: { x: -0.6, z: 5.5 } },
    de: { artillery: { x: COLS + 0.7, z: 2.55, pileX: COLS + 1.25, pileZ: 2.3 }, mortars: { x: COLS + 0.7, z: 4.05, pileX: COLS + 1.25, pileZ: 3.85 }, bomber: { x: COLS + 0.5, z: 5.5 } },
  };
  // Dunkirk and the Normandy beach (Steve): the artillery is a warship lying broadside to the shore (no mortars on
  // these maps, and no headland, Steve 2026-11-12). The ship's name sits on the water off its bow, not on the ship, so it can
  // be read, and its shells stand in one line between the name and the bow, so the shots left can be counted (Steve)
  // nameX, nameZ: where its name goes; pileRow: the rounds in a single line, not rows of three.
  // The warship at the bottom of the sea and the bomber above it, so the little ships have the top half of the beach
  // (Steve, 2026-11-12; Dunkirk keeps its boats off the rows behind them, noBoats in data.js)
  const DUNKIRK_GUNS = {
    us: Object.assign({}, USUAL_GUNS.us, {
      // (in towards the shore: the bottom of the screen shows less of the sea)
      artillery: { x: -0.75, z: 6.3, pileX: -1.1, pileZ: 5.1, pileRow: true, nameX: -0.75, nameZ: 4.76 },
      // (the bomber above the warship's name, its own name beside it towards the shore, Steve)
      bomber: { x: -1.25, z: 4.25, nameX: 0.0, nameZ: 4.3 },
    }),
    de: USUAL_GUNS.de,
  };
  let GUNS = USUAL_GUNS;
  // The British at Dunkirk (Steve): their own flag, their destroyer
  let british = false;
  // Whose army the 'us' side is ('us', 'uk', 'su': Sim.armyOf), and the Soviets at Stalingrad (Steve)
  let army = 'us', soviet = false;
  // The table seen from the other side (Steve: Stalingrad, the Germans on the left): the camera turned right round.
  // screenUp: the way along the table (z) that is up the screen; screenRight: the way across (x) that is right
  let flipped = false;
  const screenUp = () => (flipped ? 1 : -1);
  const screenRight = () => (flipped ? -1 : 1);
  // The warship for the 'us' artillery on this map, if it has one (Steve): 'destroyer' or 'battleship'
  let navy = null;
  // (each gun by its name for the time, Steve; see MORTARS and the rest in data.js)
  // A side's gun or bomber by name; the map can rename them (Steve: Dunkirk's destroyers and Blenheim)
  const gunNameOf = (side, which) => (which === 'bomber' ? `${side === 'us' ? (british ? 'RAF' : soviet ? 'Soviet' : 'US') : 'German'} ${Sim.bomberName(side)}` : Sim.gunStats(which, side).name);
  const SUPPORT = ['artillery', 'mortars', 'bomber'];
  const PILE_MAX = 12;
  let support = null;           // side → which → { model, rounds: [] }

  // Facing: towards the board, the Americans' east, the Germans' west
  const gunFacing = side => (side === 'us' ? 0 : Math.PI);
  const gunDir = side => ({ x: side === 'us' ? 1 : -1, z: 0 });

  // Every gun's spot turned end to end along the table (z), for the table seen from the far side
  function mirroredGuns(guns) {
    const out = {};
    for (const side of ['us', 'de']) {
      out[side] = {};
      for (const which of Object.keys(guns[side])) {
        const spot = Object.assign({}, guns[side][which]);
        spot.z = ROWS - spot.z;
        if (spot.pileZ !== undefined) spot.pileZ = ROWS - spot.pileZ;
        if (spot.nameZ !== undefined) spot.nameZ = ROWS - spot.nameZ;
        out[side][which] = spot;
      }
    }
    return out;
  }

  // The artillery's rounds (Steve, 2026-11-14: they couldn't be seen, hidden behind the gun, the Katyusha's above all):
  // a line of them standing in front of the gun on the screen, between it and its name, twice as big, six to a line
  const ARTILLERY_PILE = { down: 0.46, perRow: 6, gap: 0.13, size: TANKS * 1.7 * 2 };
  const ARTILLERY_NAME_DOWN = 0.98;
  // The warship's line of shells (Steve): bigger again, so they can be counted from across the table
  const SHIP_PILE = { perRow: PILE_MAX, gap: 0.16, size: TANKS * 1.7 * 2.2 };
  // The mortar bombs: lying in rows of four behind the mortar
  const MORTAR_PILE = { perRow: 4, gap: 0.075, size: MEN * 1.3 };

  // Where round number k of a gun's pile stands on the table, and how big it is: { x, y, z, size }
  function pileSpot(spot, which, k, side) {
    // The warship: one long line, off its bow, from where the map puts it
    if (spot.pileRow) {
      const x = spot.pileX + k * SHIP_PILE.gap;
      return { x, y: spot.pileY || 0, z: spot.pileZ, size: SHIP_PILE.size };
    }
    // The artillery: lines of six under the gun on the screen, the first line just past its ring; the first rounds
    // either side of the gun's middle, the rest going on towards the board
    if (which === 'artillery') {
      const p = ARTILLERY_PILE;
      // (which line, and where along it: the first round one gap out from the gun's middle)
      const line = Math.floor(k / p.perRow);
      const along = (k % p.perRow) - 1;
      // (along the line is towards the board; each line further down the screen)
      const x = spot.x + gunDir(side).x * along * p.gap;
      const z = spot.z - screenUp() * (p.down + line * p.gap * 1.2);
      return { x, y: 0, z, size: p.size };
    }
    // The mortar bombs: rows of four behind the mortar, a little off the table as they lie on their fins
    const p = MORTAR_PILE;
    const x = spot.pileX + (k % p.perRow) * p.gap;
    const z = spot.pileZ - screenUp() * Math.floor(k / p.perRow) * p.gap;
    return { x, y: (spot.pileY || 0) + 0.02, z, size: p.size };
  }

  function buildSupport(st) {
    // (the guns' places for this map)
    GUNS = st && st.map.navy ? DUNKIRK_GUNS : USUAL_GUNS;
    // Seen from the far side (Steve: Stalingrad): the guns mirrored up and down the table, so they stand on the screen
    // as they always do, the artillery at the top
    if (flipped) GUNS = mirroredGuns(GUNS);
    support = {};
    for (const side of ['us', 'de']) {
      support[side] = {};
      for (const which of SUPPORT) {
        const spot = GUNS[side][which];
        const makers = { artillery: Models.artillery, mortars: Models.mortar, bomber: Models.bomberOnStand };
        const ship = side === 'us' && which === 'artillery' && st && st.map.navy;
        const model = Models.mergeParts(ship ? Models[st.map.navy]() : makers[which](side));
        const sizes = { artillery: TANKS * 1.7, mortars: MEN * 1.3, bomber: 1 };
        model.scale.setScalar(ship ? 1 : sizes[which]);
        built.add(at(model, spot.x, 0, spot.z, 0, gunFacing(side), 0));
        // The pile of rounds beside it, one for each shot left (the bomber carries its own)
        const rounds = [];
        for (let k = 0; k < PILE_MAX && which !== 'bomber'; k++) {
          // (the warship fires shells; each army's artillery its own: shells or rockets)
          // (the warship's matt, Steve: no shine on the destroyer's shells)
          const kind = which === 'artillery' ? (ship ? 'navalShell' : Models.artilleryRound(side)) : 'bomb';
          const r = Models.round(kind);
          // (where this round stands, and how big)
          const place = pileSpot(spot, which, k, side);
          r.scale.setScalar(place.size);
          built.add(at(r, place.x, place.y, place.z));
          rounds.push(r);
        }
        // Its name, small, on the table in front
        const name = word(gunNameOf(side, which), '#efe6d2', false);
        name.scale.multiplyScalar(1.5);
        // (at sea, Dunkirk and the Normandy beach: drawn over the boats sailing past, so it can always be read)
        name.material.depthTest = GUNS !== DUNKIRK_GUNS;
        if (GUNS === DUNKIRK_GUNS) name.renderOrder = 3;
        // (the plane stands near the edge of the screen: its name goes in towards the board)
        const nameOut = which === 'bomber' ? 0 : 0.2;
        // (unless the gun has its own place for it: the warship's, off its bow)
        const nameX = spot.nameX !== undefined ? spot.nameX : spot.x + (side === 'us' ? -nameOut : nameOut);
        // (the artillery's further down, below its line of rounds)
        const nameDown = which === 'artillery' ? ARTILLERY_NAME_DOWN : 0.55;
        const nameZ = spot.nameZ !== undefined ? spot.nameZ : spot.z - screenUp() * nameDown;
        name.position.set(nameX, 0.05, nameZ);
        built.add(name);
        support[side][which] = { model, rounds, name };
      }
    }
  }

  // Which of a side's mortars or artillery is under a point on the page: the model, or the table close round it
  function gunAt(clientX, clientY, side) {
    if (!support) return null;
    const r = renderer.domElement.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2((clientX - r.left) / r.width * 2 - 1, -(clientY - r.top) / r.height * 2 + 1), camera);
    for (const which of SUPPORT) if (support[side][which].model.visible && ray.intersectObject(support[side][which].model, true).length) return which;
    const p = new T.Vector3();
    if (!ray.ray.intersectPlane(table, p)) return null;
    for (const which of SUPPORT) {
      const spot = GUNS[side][which];
      if (support[side][which].model.visible && Math.hypot(p.x - spot.x, p.z - spot.z) < 0.45) return which;
    }
    return null;
  }

  // One ring under a gun off the board
  function gunRing(side, which, colour, outer) {
    const spot = GUNS[side][which];
    const ring = new T.Mesh(new T.RingGeometry(0.3, outer, 48), new T.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.85, depthWrite: false }));
    at(ring, spot.x, 0.006, spot.z, -Math.PI / 2, 0, 0); marks.add(ring);
  }
  // A ring under each of your guns, like the pieces: green if it can still fire this hour, grey if not. White under the
  // one chosen, either side's (chosen: { side, which } or null; Steve, 2026-11-23: the other side's can be looked at)
  function gunRings(state, side, chosen) {
    for (const which of state ? SUPPORT : []) {
      const isChosen = !!chosen && chosen.side === side && chosen.which === which;
      // (phone version: none under a gun that can't fire now, as for the pieces that have moved)
      if (!state[which].present || isChosen || !state[which].ready) continue;
      gunRing(side, which, 0x7fd06a, 0.335);
    }
    // (out of rounds, it isn't on the table)
    if (chosen && support[chosen.side][chosen.which].model.visible) gunRing(chosen.side, chosen.which, 0xfff6dc, 0.36);
  }

  // ---------- The drawn token ----------
  // It lands on the screen, in the top corner on its player's side (phone version, Steve 2026-12-12: see Hud and
  // UI.flyToken), not on the table. So do the coins flying home into the bag at a new round
  const TIMER_HOVER = 1.2;           // how high over the board the bomber's compass hovers
  let deArmy = 'de';
  // A new round (Steve): a small coin flies up off each piece (and gun) a token activated last round and back into the
  // bag in the bar (the first round, every piece's). They fly on the screen, over the bar, not on the table (Steve,
  // 2026-12-18: on the table they went behind the bar): see Hud.flyHome and UI.returnTokens. Here: where each one
  // starts, on the table, side by side in the order they go, then the timer (if it came out)
  function homeSpots(st) {
    const out = [];
    for (const side of ['us', 'de']) homeFrom(st, side).forEach((p, i) => out.push({ side, x: p.x, z: p.z, order: i }));
    // The timer last, from between the two sides' artillery, if it came out last round (or it's the first)
    const back = st.returning || { first: true };
    if (st.bag && st.bag.timer && (back.first || back.timerOut)) {
      const last = out.reduce((n, o) => Math.max(n, o.order + 1), 0);
      out.push({ side: 'timer', x: (GUNS.us.artillery.x + GUNS.de.artillery.x) / 2, z: GUNS.us.artillery.z - 1.15, order: last });
    }
    return out;
  }
  // Where a side's coins fly home from this round (see Sim.tokensHome: only those a token activated, Steve)
  function homeFrom(st, side) {
    const gunAt = which => new T.Vector3(GUNS[side][which].x, 0, GUNS[side][which].z);
    return Sim.tokensHome(st)[side].from.map(w => (w.gun ? gunAt(w.gun) : pieceCentre(Sim.unitById(st, w.id))));
  }

  // The move is over: the token on the screen shrinks away
  function clearToken() { Hud.clearToken(); }

  // The goal in big letters above the board (Steve): Dunkirk's score on the beach (the panel's was too small); every
  // other battle's goal the same way (Steve, 2026-11-15: capture the village or destroy all the other side). One line,
  // as big as the first sign (Steve, 2026-11-15), in the gap between the board's top edge and the top of the screen,
  // never over the board ("Hold La Gare" sat on the board on a smaller window); smaller only when it can't fit
  const EVAC_SIGN = { scale: 1.9, colour: '#f4ead0' };
  let evacSign = null;               // { sign, text }
  function updateEvacSign(st) {
    // Dunkirk's count waits for its boats; every other map has its goal from the start
    if (st.map.evacuate && !st.evac) return;
    // The goal on one line: "Capture X or destroy all Germans", and once taken " · Held: keep it all round N"
    const lines = Sim.goalLines(st);
    const text = lines.slice(0, 2).join(' ') + (lines[2] ? ` · ${lines[2]}` : '');
    // (the same words, still on this table, and the screen the same shape: nothing to do)
    if (evacSign && evacSign.text === text && evacSign.sign.parent === built && evacSign.aspect === camera.aspect) return;
    if (evacSign && evacSign.sign.parent) evacSign.sign.parent.remove(evacSign.sign);
    const sprite = word(text, EVAC_SIGN.colour, true);
    // Over the middle of the board, across the screen
    const x = COLS / 2;
    const fit = signFit(x, sprite.scale.x, sprite.scale.y);
    sprite.scale.multiplyScalar(fit.scale);
    sprite.position.set(x, 0.08, fit.z);
    // (drawn after the surf, so the water's edge never shows through the words)
    sprite.renderOrder = 3;
    built.add(sprite);
    evacSign = { sign: sprite, text, aspect: camera.aspect };
  }

  // Where the goal's line fits above the board: the biggest letters (up to EVAC_SIGN.scale) that clear the board's top
  // edge on the screen and stay on the screen, top and sides; as near the board as that allows. wide, tall: the
  // words' size before scaling. { scale, z }
  const SIGN_SMALLEST = 0.5;
  function signFit(x, wide, tall) {
    // The board's top edge on the screen, under the sign
    const edgeZ = flipped ? ROWS : 0;
    const edgeY = new T.Vector3(x, 0, edgeZ).project(camera).y;
    // Up the screen, and the camera's up and across, in the world
    const away = screenUp();
    const up = new T.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    const right = new T.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    // For each size of letters, biggest first:
    for (let scale = EVAC_SIGN.scale; scale >= SIGN_SMALLEST; scale -= 0.1) {
      const half = tall * scale / 2;
      const across = wide * scale / 2;
      // From the board's edge outwards, the first place where the line clears the board:
      for (let k = 0; k <= 60; k++) {
        const z = edgeZ + away * (0.05 + k * 0.05);
        const middle = new T.Vector3(x, 0.08, z);
        const bottom = middle.clone().addScaledVector(up, -half).project(camera).y;
        if (bottom < edgeY + 0.01) continue;
        // There: off the top or either side of the screen, these letters are too big
        const top = middle.clone().addScaledVector(up, half).project(camera).y;
        const left = middle.clone().addScaledVector(right, -across).project(camera).x;
        const rightEnd = middle.clone().addScaledVector(right, across).project(camera).x;
        if (top > 0.97 || left < -0.97 || rightEnd > 0.97) break;
        return { scale, z };
      }
    }
    // No room at all: the smallest letters, just past the board's edge
    return { scale: SIGN_SMALLEST, z: edgeZ + away * 0.3 };
  }

  // Show as many rounds beside each gun as it has shots left
  function updateSupport(st) {
    if (!support) return;
    for (const side of ['us', 'de']) for (const which of SUPPORT) {
      const gun = support[side][which], n = st.ammo[side][which];
      gun.rounds.forEach((r, k) => { r.visible = k < n; });
      // Out of rounds: the gun isn't on the table (Steve)
      gun.model.visible = n > 0;
      gun.name.visible = n > 0;
      // Fired this round: greyed out like a piece that has moved (Steve)
      greyOut(gun.model, st.fired[side][which] ? movedTint(side) : false);
    }
  }

  // Where a side's mortar or gun fires from: just in front of the model, at the muzzle
  function muzzle(f) {
    const side = f.side === 'de' ? 'de' : 'us', which = f.support === 'artillery' ? 'artillery' : 'mortars';
    const spot = GUNS[side][which], d = gunDir(side), reach = which === 'artillery' ? 0.32 : 0.12;
    return new T.Vector3(spot.x + d.x * reach, which === 'artillery' ? 0.16 : 0.15, spot.z + d.z * reach);
  }

  function build(st) {
    if (built) { scene.remove(built); freeObject(built); }
    army = Sim.armyOf(st);
    british = army === 'uk';
    soviet = army === 'su';
    Models.setArmy(army);
    // The 'de' side's army (Steve: the Finns in the Winter War)
    deArmy = Sim.deArmyOf(st);
    Models.setDeArmy(deArmy);
    // Seen from the other side (Steve: Stalingrad): the camera fits the table again
    const flip = !!st.map.flip;
    if (flip !== flipped) { flipped = flip; if (shownW) resize(shownW, shownH); }
    navy = st.map.navy || null;
    built = new T.Group();
    built.add(Models.table(COLS, ROWS));
    // Dunkirk and the Normandy beach (Steve): the beach runs on past the top and bottom of the board to the table's edge
    if (st.map.evacuate || st.map.landing) addBeachBeyond(st);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const t = Sim.tileType(x, y), seed = x * 7 + y * 13;
      // (Stalingrad, Steve: every field the dust and broken brick of the ruins, every street cobbled)
      const ground = st.map.ruins && t !== 'village' ? 'ruin' : st.map.winter ? (t === 'orchard' ? 'snowwood' : t === 'village' ? t : 'snow') : t;
      // (the steppe at Kursk, Steve: wheat in most fields)
      const wheat = t === 'field' && !st.map.ruins && (st.map.steppe ? seed % 3 !== 0 : seed % 5 === 0);
      built.add(at(Models.field(ground, wheat, seed), x + 0.5, 0, y + 0.5, -Math.PI / 2, 0, 0));
      const cobbled = nearHouses(x, y) || !!st.map.ruins;
      const snowy = !!st.map.winter && !cobbled;
      if (t === 'laneEW' || t === 'crossroads') built.add(at(Models.lane(1, 0.3, cobbled, snowy), x + 0.5, 0.001, y + 0.5, -Math.PI / 2, 0, 0));
      if (t === 'laneNS' || t === 'crossroads') built.add(at(Models.lane(0.3, 1, cobbled, snowy), x + 0.5, 0.0012, y + 0.5, -Math.PI / 2, 0, 0));
      // The river: water down the field, joined to the river or bridge above and below; a bridge carries the lane over
      if (t === 'river' || t === 'bridge') {
        const wet = (xx, yy) => Sim.inside(xx, yy) && ['river', 'bridge'].includes(Sim.tileType(xx, yy));
        const top = wet(x, y - 1) || y === 0 ? 0 : 0.3, bottom = wet(x, y + 1) || y === ROWS - 1 ? 1 : 0.7;
        built.add(at(Models.water(0.42, bottom - top), x + 0.5, 0, y + (top + bottom) / 2));
        if (t === 'bridge') built.add(at(Models.bridge(), x + 0.5, 0, y + 0.5));
        // Reeds along the banks, here and there (Steve)
        if (t === 'river') addReeds(x, y, seed);
      }
      // (in the Ardennes a pine forest, Steve: thick with snowy pines)
      // (Steve picked H, 2026-11-16: tall, airy, feathery pines standing between the men's places: tools/pine-variants.html)
      if (t === 'orchard' && st.map.forest) for (const [ox, oz, size] of Models.forestLayout(seed, 'A')) built.add(at(Models.featherPine(seed * 31 + Math.round(ox * 50 + oz * 70), size, 'H'), x + ox, 0, y + oz));
      else if (t === 'orchard') for (const [ox, oz] of orchardTrees(seed)) built.add(at(Models.tree(seed + ox * 10 + oz * 3, 0.68 + ((ox * 31 + oz * 17) % 1) * 0.15), x + ox, 0, y + oz));
      if (t === 'village' || t === 'hamlet') addHouses(x, y, seed);
    }
    if (st.map.joins) addTracks(st);
    addSea(st);
    for (const f of st.features) addFeature(f);
    addScenery(st);
    // Fields, houses and trees never move: merged, they are drawn in a few goes
    Models.mergeParts(built);
    // (with a sea: the ground drawn before the water, the water before the rest)
    if (sea) groundFirst(built);
    scene.add(built);
    shadowStale = true;
    hedgeKey = '';
  }

  // The beach past the top and bottom of the board, out to the table's edge (Steve)
  const BEYOND_ROWS = [-6, -5, -4, -3, -2, -1, ROWS, ROWS + 1, ROWS + 2, ROWS + 3, ROWS + 4, ROWS + 5];
  function addBeachBeyond(st) {
    // For each row off the board we must:
    for (const y of BEYOND_ROWS) {
      // Dunkirk: the sand, then the coast road down a column of grass
      if (st.map.evacuate) {
        const road = st.map.evacuate.trucks.road;
        for (let x = 0; x < road; x++) built.add(at(Models.field('beach', false, x * 7 + y * 13), x + 0.5, -0.001, y + 0.5, -Math.PI / 2, 0, 0));
        built.add(at(Models.field('field', false, road * 7 + y * 13), road + 0.5, -0.001, y + 0.5, -Math.PI / 2, 0, 0));
        built.add(at(Models.lane(0.3, 1), road + 0.5, 0.0002, y + 0.5, -Math.PI / 2, 0, 0));
        continue;
      }
      // The Normandy beach: the sand as wide as the board's (the sea is drawn by addSea), the sea wall at its top, then a
      // column of grass behind it
      const edgeRow = y < 0 ? 0 : ROWS - 1;
      let land = 0;
      while (land < COLS && ['sea', 'beach'].includes(Sim.tileType(land, edgeRow))) land++;
      for (let x = 0; x < land; x++) {
        if (Sim.tileType(x, edgeRow) !== 'beach') continue;
        built.add(at(Models.field('beach', false, x * 7 + y * 13), x + 0.5, -0.001, y + 0.5, -Math.PI / 2, 0, 0));
      }
      built.add(at(Models.field('field', false, land * 7 + y * 13), land + 0.5, -0.001, y + 0.5, -Math.PI / 2, 0, 0));
      built.add(at(Models.seaWall(1.02, land * 31 + y), land, 0, y + 0.5));
    }
  }

  // Where an orchard's trees stand (Steve: a couple more, staggered at random): six trees, each pushed about its own
  // spot in two loose rows, kept clear of the middle where the pieces stand and of the hedges
  function orchardTrees(seed) {
    const R = seeded(seed * 5 + 3);
    const spots = [[0.18, 0.18], [0.5, 0.14], [0.82, 0.2], [0.2, 0.84], [0.52, 0.86], [0.84, 0.8]];
    return spots.map(([x, z]) => [x + (R() - 0.5) * 0.14, z + (R() - 0.5) * 0.12]);
  }

  // Houses round the square (Steve): small ones, about as tall as a figure, two along each side of the field with gaps
  // between, their fronts facing in. They stand in a band just inside the edge; the pieces keep to the yard inside it
  // (see YARD in arrange), so none stands under a house
  // The things just to look at (see Scenery). Those that would stand in a piece's way go in a group for their field, hidden
  // while a piece is there (see hideSceneryUnderPieces); the rest are part of the table
  let sceneryGroups = [];
  function addScenery(st) {
    for (const g of sceneryGroups) { scene.remove(g); freeObject(g); }
    sceneryGroups = [];
    const byField = new Map();
    for (const item of Scenery.list(st)) {
      if (item.kind === 'crater') { built.add(at(Models.crater(item.seed), item.x, 0, item.y)); continue; }
      if (item.kind === 'lamp') { built.add(at(Models.lampPost(), item.x, 0, item.y)); continue; }
      if (item.kind === 'posters') { built.add(at(Models.posterColumn(item.seed), item.x, 0, item.y)); continue; }
      const MAKERS = { cow: Models.cow, sheep: Models.sheep, stall: Models.marketStall };
      const key = item.field.x + ',' + item.field.y;
      if (!byField.has(key)) {
        const group = new T.Group();
        group.userData.field = item.field;
        byField.set(key, group);
      }
      byField.get(key).add(at(MAKERS[item.kind](item.seed), item.x, 0, item.y, 0, item.turn, 0));
    }
    for (const group of byField.values()) {
      Models.mergeParts(group);
      scene.add(group);
      sceneryGroups.push(group);
    }
  }
  // Animals and stalls move out of the way of a piece in their field
  function hideSceneryUnderPieces(st) {
    for (const g of sceneryGroups) {
      const f = g.userData.field;
      g.visible = !st.units.some(u => u.x === f.x && u.y === f.y);
    }
  }

  // A lane is cobbled where it runs beside a village or a hamlet (Steve: a few cobbled streets on every map); only to look at
  function nearHouses(x, y) {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!Sim.inside(x + dx, y + dy)) continue;
      const near = Sim.tileType(x + dx, y + dy);
      if (near === 'village' || near === 'hamlet') return true;
    }
    return false;
  }

  // Clumps of reeds along each bank of a river field: some of the places along it, not all
  const REEDS = { places: 4, chance: 0.55, bank: 0.25 };
  function addReeds(x, y, seed) {
    const R = (k => () => { k = (k * 16807) % 2147483647; return k / 2147483647; })(seed * 97 + 13);
    for (const bank of [-1, 1]) {
      for (let i = 0; i < REEDS.places; i++) {
        const showing = R() < REEDS.chance;
        const along = (i + 0.2 + R() * 0.6) / REEDS.places, out = R() * 0.03;
        if (!showing) continue;
        built.add(at(Models.reeds(seed * 31 + i * 7 + (bank + 1)), x + 0.5 + bank * (REEDS.bank + out), 0, y + along));
      }
    }
  }

  // ---------- The sea (Steve: the water moving in and out) ----------
  // The sea's own surface over the first column, then the surf: a sheet of shallow water whose edge runs in and out over the
  // sand, uneven along the shore, with a line of foam along that edge and another left behind it as it draws back. The landing
  // craft ride on it. Moved every frame in moveSea
  // from, long: where the shore starts and how long it runs (Dunkirk: the table's whole length)
  const SURF = { shore: 1, steps: 64, in: 0.2, slow: 0.65, from: 0, long: ROWS };
  let sea = null;
  // The order things are drawn in on a map with a sea (Steve, 2026-12-27: the waves cut into bases, boats and words):
  // the flat ground, the water over it, then everything standing on them. The water never hides what is drawn after it
  // (it writes no depth), so nothing on the beach or in a boat can flicker through it, however close to it it lies
  const DRAWN = { ground: -10, deep: -9, wet: -8, sheet: -7, oldFoam: -6, foam: -5 };
  const FLAT = 0.002;                // nothing of a mesh higher than this: it is flat ground
  function groundFirst(group) {
    group.traverse(o => {
      if (!o.isMesh || !o.geometry.attributes.position) return;
      // How high its highest point is, on the table
      const box = new T.Box3().setFromObject(o);
      if (box.max.y < FLAT) o.renderOrder = DRAWN.ground;
    });
  }
  // A see-through paint for the water. three.js draws anything marked transparent last, over the pieces; a blend of its
  // own instead keeps it among the solid things, in the order above
  function waterPaint(Paint, look) {
    return new Paint(Object.assign({ transparent: false, blending: T.CustomBlending, depthWrite: false }, look));
  }
  function ribbon(material, y, order) {
    const geo = new T.PlaneGeometry(1, SURF.long, 1, SURF.steps);
    const mesh = new T.Mesh(geo, material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(0, y, SURF.from + SURF.long / 2);
    mesh.renderOrder = order;
    return mesh;
  }
  function addSea(st) {
    if (sea) { scene.remove(sea.group); freeObject(sea.group); sea = null; }
    // (the beach landing, and Dunkirk's beach, Steve)
    if (!st.map.landing && !st.map.evacuate) return;
    // Dunkirk (Steve): the sea is off the board, from its edge out to the table's; the landing has it in the first column
    const offBoard = !!st.map.evacuate;
    SURF.shore = offBoard ? 0 : 1;
    // (the surf on both runs the table's whole length, past the top and bottom of the board, Steve)
    SURF.from = -6;
    SURF.long = ROWS + 12;
    SURF.steps = 160;
    // The water out to the table's edge (Steve: Dunkirk, and the Normandy beach the same), past the top and bottom too
    const toEdge = offBoard || !!st.map.navy;
    const group = new T.Group();
    const R = seeded(st.seed + 5);
    // The deep water, its ripples drifting back and forth
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#2f5f68'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 90; i++) {
      g.strokeStyle = i % 3 ? 'rgba(170,215,220,.2)' : 'rgba(20,50,60,.35)';
      g.lineWidth = 1 + R() * 2;
      const x = R() * 256, y = R() * 256, tall = 14 + R() * 30;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 6, y + tall / 2, x, y + tall); g.stroke();
    }
    const ripples = new T.CanvasTexture(c);
    ripples.wrapS = ripples.wrapT = T.RepeatWrapping;
    // (out to the table's edge at Dunkirk: the table runs 7 fields past the board, and 6 past its top and bottom)
    const wide = toEdge ? 7 + SURF.shore : SURF.shore, long = toEdge ? ROWS + 12 : ROWS;
    ripples.repeat.set(wide, long);
    ripples.encoding = T.sRGBEncoding;
    const deep = new T.Mesh(new T.PlaneGeometry(wide, long), new T.MeshStandardMaterial({ map: ripples, roughness: 0.2, metalness: 0.15, depthWrite: false }));
    deep.renderOrder = DRAWN.deep;
    deep.rotation.x = -Math.PI / 2;
    deep.position.set(SURF.shore - wide / 2, 0.004, ROWS / 2);
    deep.receiveShadow = true;
    group.add(deep);
    // Sand the water has just left, darker: the whole length of the beach (Steve)
    const wetMat = waterPaint(T.MeshBasicMaterial, { color: 0x4d3f2b, opacity: 0.32 });
    const wet = new T.Mesh(new T.PlaneGeometry(0.42, SURF.long), wetMat);
    wet.renderOrder = DRAWN.wet;
    wet.rotation.x = -Math.PI / 2;
    wet.position.set(SURF.shore + 0.13, 0.0035, SURF.from + SURF.long / 2);
    group.add(wet);
    // The sheet of shallow water, and the two lines of foam
    const sheet = ribbon(waterPaint(T.MeshStandardMaterial, { color: 0x4f8f96, opacity: 0.72, roughness: 0.15, metalness: 0.1 }), 0.006, DRAWN.sheet);
    const foam = ribbon(waterPaint(T.MeshBasicMaterial, { color: 0xf2f4ee, opacity: 0.92 }), 0.0075, DRAWN.foam);
    const oldFoam = ribbon(waterPaint(T.MeshBasicMaterial, { color: 0xe6e8e0, opacity: 0.45 }), 0.007, DRAWN.oldFoam);
    group.add(sheet, foam, oldFoam);
    // A landing craft in each field of the sea
    const craft = [];
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (Sim.tileType(x, y) !== 'sea') continue;
      const m = Models.mergeParts(Models.landingCraft());
      group.add(at(m, x + 0.46, 0.006, y + 0.5));
      craft.push({ mesh: m, phase: R() * 6.28, x, y, boat: false });
    }
    // Dunkirk (Steve): a little ship for each row, a tug or a cabin cruiser, out at sea until a boat comes in off that field
    // of the beach; it sails in, waits, and sails out again with the men aboard shown as icons over it
    if (offBoard) {
      for (let y = 0; y < ROWS; y++) {
        const m = Models.mergeParts(Models.littleShip(st.seed + y * 3));
        // (raised clear of the sea's surface and the surf over it, Steve: level with them, its bottom flickered through)
        group.add(at(m, BOATS.out, BOATS.sit, y + 0.5));
        m.visible = false;
        craft.push({ mesh: m, phase: R() * 6.28, x: 0, y, boat: true, icons: [], load: 0 });
      }
    }
    // Smoke rising from the wrecks
    const plumes = [];
    for (const f of st.features) {
      if (f.kind !== 'hulk') continue;
      for (let i = 0; i < 6; i++) {
        const puff = new T.Sprite(new T.SpriteMaterial({ map: smokeTex(), color: 0x24211e, transparent: true, depthWrite: false }));
        group.add(puff);
        plumes.push({ puff, x: f.x + 0.5, z: f.y + (f.side === 'n' ? 0.2 : 0.8), phase: i / 6, drift: R() * 6.28 });
      }
    }
    scene.add(group);
    sea = { group, ripples, sheet, foam, oldFoam, craft, plumes, st: null };
  }

  // Dunkirk's boats (Steve: we see them move in and out): where one lies off the beach, and where it waits out at sea
  // inwards, alongside, outwards: the turn of a boat heading for the shore, lying along it, heading out to sea;
  // pullUp: how far out it starts to turn alongside; turn: how fast it turns (radians a second)
  const BOATS = { in: -0.45, out: -4.6, speed: 0.9, inwards: -Math.PI / 2, alongside: 0, outwards: Math.PI / 2, pullUp: 0.6, turn: 1.8, sit: 0.012 };
  // The icon over a boat for each section of men aboard (Steve): a khaki disc with a man in a tin hat, made once
  let manIconTex = null;
  function manIcon() {
    if (!manIconTex) {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d');
      g.fillStyle = '#5f5d3c'; g.beginPath(); g.arc(64, 64, 58, 0, Math.PI * 2); g.fill();
      g.lineWidth = 8; g.strokeStyle = '#f2ead2'; g.stroke();
      g.fillStyle = '#f2ead2';
      // The Brodie helmet, the head, the shoulders
      g.beginPath(); g.ellipse(64, 44, 34, 9, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(64, 42, 18, Math.PI, 0); g.fill();
      g.beginPath(); g.arc(64, 60, 12, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.moveTo(32, 108); g.quadraticCurveTo(64, 66, 96, 108); g.fill();
      manIconTex = new T.CanvasTexture(c);
    }
    const s = new T.Sprite(new T.SpriteMaterial({ map: manIconTex, transparent: true, depthTest: false }));
    s.scale.set(0.26, 0.26, 1);
    s.renderOrder = 5;
    return s;
  }
  // The table's view of the boats: which are in this round, and how many sections are aboard each (see moveSea)
  function showBoats(st) {
    if (!sea || !st.evac) return;
    sea.st = st;
  }
  // The lorries left on the beach once their men have sailed (Steve: Dunkirk): a lorry where each one stopped. Only the
  // last one left in a field, and none in a field where a piece stands now (Steve: a solid lorry overlapped the next
  // lorry to drive in there)
  let lorriesLeft = null;
  function leftLorries(st) {
    const shown = shownLeftLorries(st);
    const key = shown.map(l => l.id).join();
    if (lorriesLeft && lorriesLeft.userData.key === key && lorriesLeft.parent === built) return;
    if (lorriesLeft) { if (lorriesLeft.parent) lorriesLeft.parent.remove(lorriesLeft); freeObject(lorriesLeft); }
    lorriesLeft = new T.Group();
    lorriesLeft.userData.key = key;
    for (const l of shown) {
      const m = Models.mergeParts(Models.lorry());
      m.scale.setScalar(TANKS);
      const p = Sim.placeXY(l.at);
      lorriesLeft.add(at(m, l.x + 0.5 + p.x * 0.22, 0, l.y + 0.5 + p.y * 0.22, 0, (l.aim || 0) + Math.PI, 0));
    }
    built.add(lorriesLeft);
  }
  // Which left lorries to draw: those whose men have sailed, the last one in each field, and only where no piece stands
  function shownLeftLorries(st) {
    const left = (st.evac && st.evac.left) || [];
    const gone = left.filter(l => { const u = Sim.unitById(st, l.id); return u && u.saved; });
    const lastInField = {};
    for (const l of gone) lastInField[l.x + ',' + l.y] = l;
    const shown = [];
    for (const l of Object.values(lastInField)) {
      const occupied = st.units.some(u => u.x === l.x && u.y === l.y);
      if (!occupied) shown.push(l);
    }
    return shown;
  }

  // One of Dunkirk's little ships for a frame: in towards the beach while a boat lies off its field this round, out to
  // sea when not; the icons of the sections aboard ride over it, and go out with it when it sails.
  // Steve: it comes in bow first, pulls up sideways to the beach, and leaves bow first again
  function sailBoat(c, t, dt) {
    const st = sea.st;
    const here = !!st && st.evac && st.evac.boats.some(b => b.y === c.y);
    const want = here ? BOATS.in : BOATS.out;
    const dx = want - c.mesh.position.x;
    // Which way it should point: bow to the shore coming in, out to sea going out, along the shore once it lies off it
    const goal = boatHeading(dx);
    if (c.heading === undefined) c.heading = goal;
    // It turns towards that, and goes slowly while it is still turning
    const turn = goal - c.heading;
    c.heading += Math.sign(turn) * Math.min(Math.abs(turn), BOATS.turn * dt);
    const pointing = Math.max(0.25, Math.cos(goal - c.heading));
    const step = BOATS.speed * dt * (0.4 + Math.min(1, Math.abs(dx))) * pointing;
    c.mesh.position.x += Math.sign(dx) * Math.min(Math.abs(dx), step);
    c.mesh.rotation.y = c.heading;
    c.mesh.visible = c.mesh.position.x > BOATS.out + 0.05;
    // (out of sight at sea: ready to come in bow first next time)
    if (!c.mesh.visible) c.heading = BOATS.inwards;
    // The sections aboard, while it lies off the beach (when it sails they have gone from the rules: it keeps the count)
    if (here && st) c.load = st.units.filter(u => u.aboard && u.x === 0 && u.y === c.y).reduce((n, u) => n + u.platoons, 0);
    if (!c.mesh.visible) c.load = 0;
    while (c.icons.length < c.load) { const s = manIcon(); sea.group.add(s); c.icons.push(s); }
    // (the icons in a line along the boat, bow to stern, whichever way it points)
    const alongX = -Math.sin(c.heading), alongZ = -Math.cos(c.heading);
    c.icons.forEach((s, i) => {
      s.visible = i < c.load && c.mesh.visible;
      const d = (i - (c.load - 1) / 2) * 0.27;
      s.position.set(c.mesh.position.x + alongX * d, 0.5 + Math.sin(t * 2 + i) * 0.01, c.y + 0.5 + alongZ * d);
    });
  }
  // A boat's heading for how far it still has to go (dx: + towards the shore): bow first while under way, then
  // broadside on for the last stretch in (the model's bow is to the north at no turn)
  function boatHeading(dx) {
    if (Math.abs(dx) < BOATS.pullUp) return dx > 0 || Math.abs(dx) < 0.01 ? BOATS.alongside : BOATS.outwards;
    return dx > 0 ? BOATS.inwards : BOATS.outwards;
  }

  // Where the water's edge is, along the shore, at a moment (t in seconds): the main surge in and out, with slower and quicker
  // waves running along it so it is never a straight line
  function surfEdge(z, t) {
    const surge = Math.sin(t * SURF.slow) * SURF.in;
    const along = Math.sin(z * 1.3 + t * 0.5) * 0.06 + Math.sin(z * 3.7 - t * 0.9) * 0.03 + Math.sin(z * 9.1 + t * 1.4) * 0.012;
    return SURF.shore + 0.02 + surge + along;
  }
  // Set a ribbon between two lines, each given as x along the shore
  function setRibbon(mesh, inner, outer) {
    const p = mesh.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      // (a plane's vertices come in rows from one end to the other, two to a row: left, then right)
      const row = Math.floor(i / 2), z = SURF.from + (row / SURF.steps) * SURF.long;
      p.setX(i, i % 2 === 0 ? inner(z) : outer(z));
    }
    p.needsUpdate = true;
    mesh.geometry.computeBoundingSphere();
  }
  // One frame of the sea. Returns true if there is a sea
  function moveSea(now) {
    if (!sea) return false;
    const t = now / 1000;
    sea.ripples.offset.x = Math.sin(t * SURF.slow) * 0.06 + t * 0.012;
    const edge = z => surfEdge(z, t);
    // (the line left behind lags: where the water reached a moment ago, as it draws back)
    const left = z => Math.max(surfEdge(z, t - 1.1), surfEdge(z, t)) + 0.006;
    setRibbon(sea.sheet, () => SURF.shore - 0.32, edge);
    setRibbon(sea.foam, z => edge(z) - 0.022 - Math.abs(Math.sin(z * 11 + t)) * 0.012, z => edge(z) + 0.004);
    setRibbon(sea.oldFoam, z => left(z) - 0.008, z => left(z));
    const dt = Math.min(0.1, sea.last ? t - sea.last : 0);
    sea.last = t;
    for (const c of sea.craft) {
      if (c.boat) sailBoat(c, t, dt);
      c.mesh.position.y = 0.006 + Math.sin(t * 0.9 + c.phase) * 0.004;
      c.mesh.rotation.z = Math.sin(t * 0.7 + c.phase) * 0.012;
      c.mesh.rotation.x = Math.sin(t * 0.55 + c.phase * 2) * 0.01;
    }
    for (const p of sea.plumes) {
      const age = (t * 0.14 + p.phase) % 1;
      p.puff.position.set(p.x + Math.sin(p.drift + t * 0.3) * 0.02 + age * 0.12, 0.08 + age * 0.75, p.z - age * 0.05);
      p.puff.scale.setScalar(0.1 + age * 0.34);
      p.puff.material.opacity = (1 - age) * 0.55;
    }
    return true;
  }

  // The railway yard's tracks: one along the north row of each field's areas and one along the south, a buffer stop where one
  // runs up against houses, and pieces of track where they join: within a field, or down to the track of the field below
  const TRACK_ROWS = [0.5 - 1 / 3, 0.5 + 1 / 3];
  function addTracks(st) {
    const isYard = (x, y) => Sim.inside(x, y) && Sim.tileType(x, y) === 'yard';
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (!isYard(x, y)) continue;
      for (const row of TRACK_ROWS) {
        built.add(at(Models.track(1), x + 0.5, 0.002, y + row, -Math.PI / 2, 0, 0));
        if (Sim.inside(x + 1, y) && !isYard(x + 1, y)) built.add(at(Models.bufferStop(), x + 0.96, 0, y + row, 0, Math.PI, 0));
        if (Sim.inside(x - 1, y) && !isYard(x - 1, y)) built.add(at(Models.bufferStop(), x + 0.04, 0, y + row));
      }
    }
    for (const join of st.map.joins) {
      // From the track at one height to the track at the next, slanting across the field
      const upper = join.within ? TRACK_ROWS[0] : TRACK_ROWS[1], lower = join.within ? TRACK_ROWS[1] : 1 + TRACK_ROWS[0];
      const across = 0.7, down = lower - upper;
      const slant = Math.atan2(down, across) * (join.flip ? 1 : -1);
      const piece = Models.track(Math.hypot(across, down));
      piece.rotation.set(-Math.PI / 2, 0, slant);
      piece.position.set(join.x + 0.5, 0.0035, join.y + (upper + lower) / 2);
      built.add(piece);
    }
  }

  // A café, a barn, a fountain or a pond in its field: in the middle of the areas it takes, as long as they are (a third of a
  // field each, less a little), running the way they run, its front facing into the field
  function addFeature(f) {
    const MAKERS = {
      cafe: Models.cafe, barn: Models.barn, fountain: Models.fountain, pond: Models.pond,
      eiffel: Models.eiffel, tanktrap: Models.tankTrap, hulk: Models.hulk, engine: Models.engine, carriage: Models.carriage, wagon: Models.wagon, signalbox: Models.signalbox, signal: Models.signal, watertower: Models.watertower, coal: Models.coal,
    };
    // The tower stands over its whole field, on no areas of its own
    if (f.kind === 'eiffel') { built.add(at(MAKERS.eiffel(), f.x + 0.5, 0, f.y + 0.5)); return; }
    // A strongpoint's sandbags round its field (Steve: Dunkirk)
    if (f.kind === 'strongpoint') { built.add(at(Models.mergeParts(Models.strongpoint(f.seed || 1)), f.x + 0.5, 0, f.y + 0.5)); return; }
    // Stalingrad (Steve): a pile of rubble in its area; a minefield over its whole field
    if (f.kind === 'rubble') { const p = Sim.placeXY(f.areas[0]); built.add(at(Models.rubblePile(f.seed || 1), f.x + 0.5 + p.x / 3, 0, f.y + 0.5 + p.y / 3)); return; }
    if (f.kind === 'minefield') { built.add(at(Models.minefield(f.seed || 1), f.x + 0.5, 0, f.y + 0.5)); return; }
    // A railway line: a length of track along its row of areas (the trains run on it, see drawTrains)
    if (f.kind === 'rail') { if (Sim.tileType(f.x, f.y) !== 'yard') built.add(at(Models.track(1), f.x + 0.5, 0.002, f.y + 0.5 + Sim.placeXY(f.side).y / 3, -Math.PI / 2, 0, 0)); return; }
    const spots = f.areas.map(k => Sim.placeXY(k === 'c' ? null : k));
    const midX = spots.reduce((n, p) => n + p.x, 0) / spots.length, midY = spots.reduce((n, p) => n + p.y, 0) / spots.length;
    const alongX = new Set(spots.map(p => p.y)).size === 1;
    const facing = alongX ? (midY > 0 ? Math.PI : 0) : (midX > 0 ? -Math.PI / 2 : Math.PI / 2);
    const length = f.areas.length / 3 - 0.1;
    built.add(at(MAKERS[f.kind](length, f.seed, f.load), f.x + 0.5 + midX / 3, 0, f.y + 0.5 + midY / 3, 0, facing, 0));
  }

  function addHouses(x, y, seed) {
    // Along each side: which way it runs, which edge, and which way the front faces (into the field)
    const sides = [
      { along: 'x', edge: 0, ry: 0 },               // north side, front facing south
      { along: 'x', edge: 1, ry: Math.PI },         // south side, front facing north
      { along: 'z', edge: 0, ry: Math.PI / 2 },     // west side, front facing east
      { along: 'z', edge: 1, ry: -Math.PI / 2 },    // east side, front facing west
    ];
    // The house is 0.16 deep before scaling: its middle sits half that in from the edge, plus a little gap
    const scaleAcross = 0.75, depth = 0.16 * scaleAcross, inset = 0.015 + depth / 2;
    sides.forEach((sd, i) => {
      for (const a of [0.3, 0.7]) {
        const k = seed + i * 3 + (a > 0.5 ? 1 : 0);
        const h = Models.house(k);
        // A little variety: some houses a touch taller
        h.scale.set(scaleAcross, 1 + (k % 3) * 0.06, scaleAcross);
        // Where it stands: `a` along the side, just inside the edge
        const across = sd.edge === 0 ? inset : 1 - inset;
        const hx = sd.along === 'x' ? x + a : x + across;
        const hz = sd.along === 'x' ? y + across : y + a;
        built.add(at(h, hx, 0, hz, 0, sd.ry, 0));
      }
    });
  }

  // A field's stretch of the sea wall along its west edge; with a bunker built into it, only the wall beyond the bunker
  function addSeaWall(st, x, y) {
    const here = (st.units.some(u => u.x === x && u.y === y && Sim.isBunker(u))) || st.wrecks.some(w => w.x === x && w.y === y && PIECES[w.kind].bunker);
    if (!here) { hedgeGroup.add(at(Models.seaWall(1.02, x * 31 + y), x, 0, y + 0.5)); return; }
    // The bunker covers the field's edge from BUNKER_GAP.from to .to
    hedgeGroup.add(at(Models.seaWall(BUNKER_GAP.from, x * 31 + y), x, 0, y + BUNKER_GAP.from / 2));
    hedgeGroup.add(at(Models.seaWall(1 - BUNKER_GAP.to, x * 31 + y + 500), x, 0, y + (1 + BUNKER_GAP.to) / 2));
  }
  const BUNKER_GAP = { from: 0.06, to: 0.63 };
  // The sea wall a tank has driven through (Steve: a collapsed section, as a trampled hedge): its two outer quarters still
  // standing, its boulders tumbled across the gap between
  function addBrokenSeaWall(x, y) {
    hedgeGroup.add(at(Models.seaWall(0.25, x * 31 + y), x, 0, y + 0.125));
    hedgeGroup.add(at(Models.seaWall(0.25, x * 31 + y + 500), x, 0, y + 0.875));
    hedgeGroup.add(at(Models.seaWallRubble(0.5, x * 31 + y), x, 0, y + 0.5));
  }

  // Hedges: every lump of foam on the table drawn as one instanced mesh (one for dark foam, one for light, one for the bases),
  // so the whole board stays quick to draw. Rebuilt when a hedge is cut
  function buildHedges(st) {
    const trampled = st.trampled || {};
    const key = Object.keys(st.hedges).sort().join(';') + '/' + Object.keys(st.wire).sort().join(';') + '/' + Object.keys(trampled).sort().join(';');
    if (key === hedgeKey) return;
    if (hedgeGroup) scene.remove(hedgeGroup);
    shadowStale = true;
    hedgeGroup = new T.Group();
    const runs = [];
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (x + 1 < COLS && Sim.hedge(st, x, y, x + 1, y)) {
        // Where the sand meets the land it is the sea wall, not a hedge
        if (Sim.tileType(x, y) === 'beach') addSeaWall(st, x + 1, y);
        else runs.push({ cx: x + 1, cz: y + 0.5, along: 'z', seed: x * 31 + y });
      }
      if (y + 1 < ROWS && Sim.hedge(st, x, y, x, y + 1)) runs.push({ cx: x + 0.5, cz: y + 1, along: 'x', seed: x * 17 + y * 5 + 3 });
      // A hedge a tank has driven through (Steve): still there, its middle half trampled flat
      if (x + 1 < COLS && trampled[Sim.edgeKey(x, y, x + 1, y)]) {
        if (Sim.tileType(x, y) === 'beach') addBrokenSeaWall(x + 1, y);
        else runs.push({ cx: x + 1, cz: y + 0.5, along: 'z', seed: x * 31 + y, trampled: true });
      }
      if (y + 1 < ROWS && trampled[Sim.edgeKey(x, y, x, y + 1)]) runs.push({ cx: x + 0.5, cz: y + 1, along: 'x', seed: x * 17 + y * 5 + 3, trampled: true });
    }
    // Stalingrad (Steve): the "hedges" are the walls of ruined buildings, or lines of rubble, with tall corners where
    // walls meet; one a tank has driven through is a heap of rubble with its two ends still standing
    if (st.map.ruins) {
      ruinWalls(runs, st.map);
      runs.length = 0;
    }
    // Paris (Steve, 2026-11-13): the "hedges" are rows of buildings, with corner buildings where rows meet
    if (st.map.blocks) {
      parisWalls(runs, st);
      runs.length = 0;
    }
    const lumps = [[], []], bases = [];
    const m = new T.Matrix4(), q = new T.Quaternion(), sc = new T.Vector3(), pos = new T.Vector3();
    // A point `a` along a run and `side` across it, `h` up
    const along = (r, a, side, h) => pos.set(r.along === 'x' ? r.cx + a : r.cx + side, h, r.along === 'x' ? r.cz + side : r.cz + a);
    const turned = r => new T.Quaternion().setFromEuler(new T.Euler(0, r.along === 'z' ? Math.PI / 2 : 0, 0));
    for (const r of runs) {
      const R = seeded(r.seed);
      // The bank under it: the whole length, or (trampled) only its two outer quarters
      if (!r.trampled) bases.push(new T.Matrix4().compose(new T.Vector3(r.cx, 0.006, r.cz), turned(r), new T.Vector3(1, 1, 1)));
      else for (const end of [-1, 1]) bases.push(new T.Matrix4().compose(along(r, end * 0.375, 0, 0.006).clone(), turned(r), new T.Vector3(0.25, 1, 1)));
      for (let k = 0; k < 70; k++) {
        // (drawn in the same order as always, so the hedges look as they did)
        const a = -0.5 + R(), side = (R() - 0.5) * 0.07, rad = 0.035 + R() * 0.03, h = 0.05 + R() * 0.07, tall = 0.9 + R() * 0.4, light = R() < 0.25;
        // Trampled: the middle half crushed flat, lumps squashed low and spread a little wider
        // (only a few bits of it left, pressed into the ground, so the gap shows clearly)
        const crushed = r.trampled && Math.abs(a) < 0.25;
        if (crushed && k % 3) continue;
        along(r, a, crushed ? side * 2.2 : side, crushed ? 0.004 : h);
        if (crushed) sc.set(rad * 0.9, rad * 0.15, rad * 0.9);
        else sc.set(rad, rad * tall, rad);
        m.compose(pos, q, sc);
        lumps[light ? 1 : 0].push(m.clone());
      }
    }
    const ball = new T.SphereGeometry(1, 7, 5);
    [Models.M.foam, Models.M.foamLight].forEach((mat, i) => {
      // (a map may have no hedges at all)
      if (!lumps[i].length) return;
      const im = new T.InstancedMesh(ball, mat, lumps[i].length);
      lumps[i].forEach((mm, k) => im.setMatrixAt(k, mm));
      im.castShadow = im.receiveShadow = true;
      hedgeGroup.add(im);
    });
    const bm = new T.InstancedMesh(new T.BoxGeometry(1, 0.014, 0.12), Models.M.hedgeBase, bases.length);
    bases.forEach((mm, k) => bm.setMatrixAt(k, mm));
    bm.receiveShadow = true;
    hedgeGroup.add(bm);
    // Barbed-wire fences: wooden posts, two twisted strands with barbs, and a coil of concertina wire along the foot
    const posts = [], strands = [];
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      for (const [dx, dy] of [[1, 0], [0, 1]]) {
        if (!Sim.inside(x + dx, y + dy) || !Sim.wire(st, x, y, x + dx, y + dy)) continue;
        fence(x, y, dx, dy, posts, strands);
      }
    }
    if (posts.length) {
      const pm = new T.InstancedMesh(new T.CylinderGeometry(0.004, 0.005, 0.09, 6), Models.M.wood, posts.length);
      posts.forEach((mm, k) => pm.setMatrixAt(k, mm)); pm.castShadow = true;
      hedgeGroup.add(pm);
      hedgeGroup.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(strands), new T.LineBasicMaterial({ color: 0x5e5e58 })));
    }
    scene.add(hedgeGroup);
    hedgeKey = key;
  }

  // The ruins standing on the edges between fields (Steve: Stalingrad). For each run we must:
  //   choose a building front or a line of rubble (by its seed), and how tall a front stands: the walls running up the
  //   screen two to four storeys, those running across it one to three (they would hide what is behind them);
  //   draw it broken, ends only, if a tank has gone through
  // then put a tall corner wherever two walls meet at right angles
  const RUIN_LOOK = { rubble: 0.25, across: [2, 3], upward: [3, 5], corner: [5, 7], storeAcross: [3, 4], storeUp: [5, 5] };
  // Is a run on the outside of the map's courtyard: one of its two fields in it, the other not
  function edgeOfCourtyard(r, map) {
    if (!map.courtyard) return false;
    const a = r.along === 'z' ? [r.cx - 1, Math.floor(r.cz)] : [Math.floor(r.cx), r.cz - 1];
    const b = r.along === 'z' ? [r.cx, Math.floor(r.cz)] : [Math.floor(r.cx), r.cz];
    return Sim.inCourtyard(map, a[0], a[1]) !== Sim.inCourtyard(map, b[0], b[1]);
  }
  function ruinWalls(runs, map) {
    const ruins = new T.Group();
    const ends = new Map();
    for (const r of runs) {
      const R = seeded(r.seed * 3 + 7);
      const turn = r.along === 'z' ? Math.PI / 2 : 0;
      // The store's outside walls (Steve: the Univermag's courtyard) are always building fronts, and tall
      const store = edgeOfCourtyard(r, map);
      const rubble = !store && R() < RUIN_LOOK.rubble;
      const [lo, hi] = store ? (r.along === 'z' ? RUIN_LOOK.storeUp : RUIN_LOOK.storeAcross) : r.along === 'z' ? RUIN_LOOK.upward : RUIN_LOOK.across;
      const storeys = lo + Math.floor(R() * (hi - lo + 1));
      if (r.trampled) {
        // Driven through: rubble across the middle, the two ends still standing
        ruins.add(at(Models.rubbleLine(0.5, r.seed), r.cx, 0, r.cz, 0, turn, 0));
        for (const end of [-1, 1]) {
          const piece = rubble ? Models.rubbleLine(0.25, r.seed + end) : Models.ruinWall(0.25, storeys, r.seed + end);
          ruins.add(at(piece, r.along === 'x' ? r.cx + end * 0.375 : r.cx, 0, r.along === 'z' ? r.cz + end * 0.375 : r.cz, 0, turn, 0));
        }
        continue;
      }
      ruins.add(at(rubble ? Models.rubbleLine(1, r.seed) : Models.ruinWall(1, storeys, r.seed), r.cx, 0, r.cz, 0, turn, 0));
      if (rubble) continue;
      // Its two ends, where it may meet another wall
      for (const end of [-0.5, 0.5]) {
        const px = r.along === 'x' ? r.cx + end : r.cx, pz = r.along === 'z' ? r.cz + end : r.cz;
        const key = px + ',' + pz;
        if (!ends.has(key)) ends.set(key, { x: px, z: pz, arms: [] });
        ends.get(key).arms.push(r.along === 'x' ? (end < 0 ? 'e' : 'w') : (end < 0 ? 's' : 'n'));
      }
    }
    // A tall corner where walls running both ways meet
    for (const p of ends.values()) {
      const across = p.arms.some(a => a === 'e' || a === 'w'), upward = p.arms.some(a => a === 'n' || a === 's');
      if (!across || !upward) continue;
      const R = seeded(Math.round(p.x * 31 + p.z * 17));
      const [lo, hi] = RUIN_LOOK.corner;
      ruins.add(at(Models.ruinCorner(lo + Math.floor(R() * (hi - lo + 1)), p.arms, Math.round(p.x * 7 + p.z * 13)), p.x, 0, p.z));
    }
    hedgeGroup.add(Models.mergeParts(ruins));
  }

  // Paris's rows of buildings on the edges between the streets and the courtyards (Steve, 2026-11-13). For each run we must:
  //   find its courtyard side and its street side; the street face looks onto the street
  //   take its look: one of the four for each row of a block (the same along a row, by the game's seed)
  //   choose its height: rows running across the screen lower than those running up it (they would hide what is behind)
  //   draw it broken, rubble across the middle and its ends still standing, if a tank has gone through
  // then put a corner building wherever rows running both ways meet: a dome on a Haussmann block's outer corners
  const PARIS_FLOORS = { across: { haussmann: 3, block: 3, old: 2, boulevard: 3 }, upward: { haussmann: 4, block: 4, old: 3, boulevard: 4 } };
  function parisWalls(runs, st) {
    const city = new T.Group();
    const isCourt = (x, y) => Sim.inside(x, y) && Sim.tileType(x, y) === 'court';
    const blockOf = parisBlocks(isCourt);
    const ends = new Map();
    // (and round the edge of the board, where a courtyard reaches it, so every block is closed: only to look at, as
    // nothing crosses the board's edge anyway)
    const border = [];
    for (let x = 0; x < COLS; x++) {
      if (isCourt(x, 0)) border.push({ cx: x + 0.5, cz: 0, along: 'x', seed: 900 + x });
      if (isCourt(x, ROWS - 1)) border.push({ cx: x + 0.5, cz: ROWS, along: 'x', seed: 950 + x });
    }
    for (let y = 0; y < ROWS; y++) {
      if (isCourt(0, y)) border.push({ cx: 0, cz: y + 0.5, along: 'z', seed: 1000 + y });
      if (isCourt(COLS - 1, y)) border.push({ cx: COLS, cz: y + 0.5, along: 'z', seed: 1050 + y });
    }
    for (const r of runs.concat(border)) {
      // The two fields either side: west and east of a run along z, north and south of one along x
      const a = r.along === 'z' ? [r.cx - 1, Math.floor(r.cz)] : [Math.floor(r.cx), r.cz - 1];
      const b = r.along === 'z' ? [r.cx, Math.floor(r.cz)] : [Math.floor(r.cx), r.cz];
      const courtFirst = isCourt(a[0], a[1]);
      const court = courtFirst ? a : b;
      // Turned so the street face (+z on the model) looks away from the courtyard
      const turn = r.along === 'x' ? (courtFirst ? 0 : Math.PI) : (courtFirst ? Math.PI / 2 : -Math.PI / 2);
      const line = r.along === 'x' ? r.cz : r.cx;
      const look = rowLook(st, blockOf.get(court.join()), r.along, line, courtFirst);
      const floors = PARIS_FLOORS[r.along === 'x' ? 'across' : 'upward'][look];
      if (r.trampled) {
        city.add(at(Models.rubbleLine(0.5, r.seed), r.cx, 0, r.cz, 0, r.along === 'z' ? Math.PI / 2 : 0, 0));
        for (const end of [-1, 1]) {
          const piece = Models.parisFront(look, 0.25, floors, r.seed + end);
          city.add(at(piece, r.along === 'x' ? r.cx + end * 0.375 : r.cx, 0, r.along === 'z' ? r.cz + end * 0.375 : r.cz, 0, turn, 0));
        }
        continue;
      }
      city.add(at(Models.parisFront(look, 1, floors, r.seed), r.cx, 0, r.cz, 0, turn, 0));
      // Its two ends, where it may meet another row
      for (const end of [-0.5, 0.5]) {
        const px = r.along === 'x' ? r.cx + end : r.cx, pz = r.along === 'z' ? r.cz + end : r.cz;
        const key = px + ',' + pz;
        if (!ends.has(key)) ends.set(key, { x: px, z: pz, across: false, upward: false, floors: 0, look });
        const p = ends.get(key);
        p[r.along === 'x' ? 'across' : 'upward'] = true;
        p.floors = Math.max(p.floors, floors);
      }
    }
    for (const p of ends.values()) {
      if (!p.across || !p.upward) continue;
      // An outer corner of a block: one of the four fields round the point a courtyard, the other three not
      const courts = [[p.x - 1, p.z - 1], [p.x, p.z - 1], [p.x - 1, p.z], [p.x, p.z]].filter(([x, y]) => isCourt(x, y));
      city.add(at(Models.parisCorner(p.look, p.floors, Math.round(p.x * 7 + p.z * 13), courts.length === 1), p.x, 0, p.z));
    }
    hedgeGroup.add(Models.mergeParts(city));
  }
  // Each block of courtyards (fields joined side by side), numbered: 'x,y' to its number
  function parisBlocks(isCourt) {
    const blocks = new Map();
    let count = 0;
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (!isCourt(x, y) || blocks.has(x + ',' + y)) continue;
      count++;
      // Every courtyard joined to this one is in the same block
      const open = [[x, y]];
      blocks.set(x + ',' + y, count);
      while (open.length) {
        const [cx, cy] = open.pop();
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cx + dx, ny = cy + dy;
          if (!isCourt(nx, ny) || blocks.has(nx + ',' + ny)) continue;
          blocks.set(nx + ',' + ny, count);
          open.push([nx, ny]);
        }
      }
    }
    return blocks;
  }
  // The look of one row of a block: its block, which way it runs, the line it stands on and which side its courtyard is,
  // with the game's seed, pick one of the four
  function rowLook(st, block, along, line, courtFirst) {
    const R = seeded(st.seed * 7 + block * 131 + line * 17 + (along === 'x' ? 3 : 5) + (courtFirst ? 7919 : 0));
    return Models.PARIS_LOOKS[Math.floor(R() * Models.PARIS_LOOKS.length)];
  }

  // One barbed-wire fence on the edge from field x, y to the next one dx, dy along: its posts (as placings) and the lines of
  // its strands and coil, added to the lists given. Used for the fences standing, and for wire a tank is just reaching
  function fence(x, y, dx, dy, posts, strands) {
    const along = dx ? 'z' : 'x', cx = dx ? x + 1 : x + 0.5, cz = dx ? y + 0.5 : y + 1;
    // A point `a` along the fence, `h` up, `s` to one side
    const pt = (a, h, s = 0) => (along === 'z' ? new T.Vector3(cx + s, h, cz + a) : new T.Vector3(cx + a, h, cz + s));
    for (let a = -0.45; a <= 0.46; a += 0.15) posts.push(new T.Matrix4().compose(pt(a, 0.045), new T.Quaternion(), new T.Vector3(1, 1, 1)));
    // Each strand kinks and wanders, with a barb (a little cross) every few steps
    for (const h of [0.055, 0.075]) {
      let prev = pt(-0.45, h);
      for (let k = 1; k <= 90; k++) {
        const a = -0.45 + k * 0.01;
        const next = pt(a, h + 0.005 * Math.sin(k * 1.7 + h * 100), 0.005 * Math.cos(k * 1.3));
        strands.push(prev, next);
        prev = next;
        if (k % 4 === 0) strands.push(pt(a, h - 0.005, -0.004), pt(a, h + 0.005, 0.004), pt(a, h + 0.005, -0.004), pt(a, h - 0.005, 0.004));
      }
    }
    // The concertina (Steve: big loose loops, not a tight coil): about eight wide loops rolled along the foot of the
    // fence, each a little different in size, leaning back and forth so they overlap
    const LOOPS = 8, STEPS = 48, RADIUS = 0.06;
    const wobble = seeded(x * 31 + y * 17 + dx * 7);
    const sizes = [...Array(LOOPS + 1)].map(() => RADIUS * (0.8 + wobble() * 0.4));
    let prev = null;
    for (let i = 0; i <= LOOPS * STEPS; i++) {
      const turn = i * Math.PI * 2 / STEPS;
      const loop = Math.floor(i / STEPS);
      // (each loop's size eases into the next one's)
      const r = sizes[loop] + (sizes[Math.min(LOOPS, loop + 1)] - sizes[loop]) * ((i % STEPS) / STEPS);
      const a = -0.45 + i * (0.9 / (LOOPS * STEPS)) + 0.045 * Math.sin(turn);
      const next = pt(a, r + 0.004 + r * Math.cos(turn), r * Math.sin(turn));
      if (prev) strands.push(prev, next);
      prev = next;
    }
  }

  function seeded(n) { let a = (n * 2654435761) >>> 0; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; }

  // ---------- Pieces ----------

  // A bunker: its concrete, with who is in it kept apart, as they go when it is knocked out
  function bunkerBase(gun) {
    const walls = Models.mergeParts(Models.bunker(gun));
    markerSpots(walls);
    walls.userData.crew = Models.mergeParts(Models.bunkerCrew(gun));
    walls.add(walls.userData.crew);
    return walls;
  }

  // The model for a piece, made the first time it is needed
  // The models that make up a piece, each a base on the table, scaled: a rifle platoon's three section bases, a tank
  // (one to a unit, Steve), or a team's (or the captain's) one base. Used for the table and for the panel's picture
  function buildBases(side, kind, elite = false, arms = '') {
    // (a new piece borrows another's model until it has its own, Steve: Dunkirk's 1940 pieces)
    if (PIECES[kind] && PIECES[kind].look) kind = PIECES[kind].look;
    if (kind === 'company') {
      // One base a section; the bases are shown or hidden as sections are lost. Elite: in camouflage (Steve)
      // (submachine gunners carry their PPSh or MP 40, Steve)
      return [0, 1, 2].map(() => { const s = Models.mergeParts(Models.squad(side, elite, arms)); markerSpots(s); s.scale.setScalar(MEN); return s; });
    }
    if (PIECES[kind].tank) {
      const make = { sherman: () => Models.sherman(Models.M.olive), firefly: () => Models.sherman(Models.M.olive, true), pz4: Models.panzer4, panther: Models.panther, m8: Models.greyhound, stuart: Models.stuart, puma: Models.puma,
        // Dunkirk, 1940 (Steve)
        matilda: Models.matilda, carrier: Models.carrier, pz1: Models.panzer1, pz2: Models.panzer2, pz3: Models.panzer3, sdkfz231: Models.sdkfz231,
        // Stalingrad, 1942 (Steve)
        t34: Models.t34, kv2: Models.kv2,
        // Stalingrad's round 3 reinforcements (Steve, 2026-11-15)
        t35: Models.t35, stug3: Models.stug3,
        // Stalingrad's Panzer IV F2: grey, no skirts, the round muzzle brake (Steve picked it, 2026-11-15)
        pz4f2: () => Models.panzer4('B'),
        // The Battle of the Bulge (Steve, 2026-11-16)
        kingtiger: Models.kingTiger, m10: Models.m10, m36: Models.m36,
        // More tanks (Steve, 2026-11-16)
        pz38t: Models.panzer38t, jagdpanther: Models.jagdpanther, hetzer: Models.hetzer, m18: Models.m18, jumbo: Models.jumbo, m24: Models.m24,
        // The Winter War (Steve, 2026-11-16)
        t26: Models.t26, t28: Models.t28, t38: Models.t38, aerosan: Models.aerosan, vickers6t: Models.vickers6t,
        // Kursk (Steve, 2026-11-16): the T-34 in summer green
        tiger1: Models.tiger1, ferdinand: Models.ferdinand, t70: Models.t70, kv1: Models.kv1, t34s: () => Models.t34('A') }[kind];
      return [0].map(() => { const m = Models.mergeParts(make()); markerSpots(m); m.scale.setScalar(TANKS); m.userData.slowTurn = true; return m; });
    }
    if (PIECES[kind].bunker) return [bunkerBase(kind === 'bunker_gun')];
    // A lorry-load of men (Steve: Dunkirk): the lorry, at the tanks' scale
    if (PIECES[kind].lorry) { const m = Models.mergeParts(Models.lorry()); markerSpots(m); m.scale.setScalar(TANKS); m.userData.slowTurn = true; return [m]; }
    // (the British captain carries the Union Jack, the Soviet one the red banner, Steve)
    const flag = side === 'us' && army !== 'us' ? army : side === 'de' && deArmy !== 'de' ? deArmy : '';
    const gunModel = { pak: Models.pak, flak88: Models.flak88, bofors37: Models.bofors37 }[kind];
    const m = Models.mergeParts(kind === 'captain' ? Models.captain(side, flag) : gunModel ? gunModel() : Models.team(side, kind));
    markerSpots(m);
    // (the 88 a quarter bigger again, Steve)
    m.scale.setScalar(kind === 'pak' ? TANKS * 1.3 : kind === 'flak88' ? TANKS * 1.15 * 1.25 : MEN);
    // The PaK (and the 88) swings round onto its target before it fires, as a tank does (Steve)
    if (PIECES[kind].atGun) m.userData.slowTurn = true;
    return [m];
  }

  function model(u) {
    if (pieces[u.id]) return pieces[u.id];
    const g = new T.Group();
    g.userData.bases = buildBases(u.side, u.kind, u.quality === 'elite', u.arms);
    for (const b of g.userData.bases) g.add(b);
    // Elite, yours or theirs (Steve): a gold band round the edge of every base
    if (u.quality === 'elite') for (const b of g.userData.bases) Models.eliteBand(b);
    // A tank drives (Steve): it turns towards where it is going and goes forward, in curves, instead of sliding
    if (Sim.isTank(u) || Sim.isLorry(u)) g.userData.drives = g.userData.bases[0];
    g.userData.tank = Sim.isTank(u);    // its tracks are heard while it drives (tankDriving)
    g.userData.unit = { kind: u.kind, side: u.side };   // what it is, for its shadow (shadowsFor)
    // A reinforcement (Steve: Stalingrad, round 3) drives on from off its side's edge of the board
    if (u.enter && u.x !== null) {
      g.position.set(u.x + u.enter * 1.6, 0, u.y);
      g.userData.placed = true;
    }
    if (Sim.isLorry(u)) {
      g.position.set(u.x + 0.5, 0, -0.9);
      g.userData.bases[0].rotation.y = -Math.PI / 2;
      g.userData.placed = true;
    }
    // The Germans face west
    g.userData.face = u.side === 'us' ? 0 : Math.PI;
    scene.add(g);
    pieces[u.id] = g;
    // (a model part made not to cast a shadow keeps it that way, whichever the tier)
    g.traverse(o => { if (o.isMesh && !o.castShadow) o.userData.castsShadow = false; });
    shadowsFor(u.id);
    return g;
  }

  // Where things stand in a field: the company's three bases down the left, the pair of tanks on the right,
  // captains and teams along the back. Groups keep a loose formation that shuffles each time they move to a new field
  // Each piece stands at its place in the field (Steve): a corner, the middle of an edge, or the centre. A platoon's three
  // bases cluster round it, a tank pair side by side, a team on its own; loose, shuffled each time they move
  // How far from the middle of the field a piece stands at the edge of its place: in an open field, and in the yard
  // inside a field's houses (platoon: its centre; spread: how loosely its bases cluster; tank: the pair's centre;
  // small: a team or the captain)
  // (Steve: nine areas a field) A piece stands at the middle of its areas: an area's middle is a third of the field
  // from the field's middle
  const OPEN = { platoon: 0.31, spread: 0.85, tank: 0.31, small: 0.31 };
  const YARD = { platoon: 0.2, spread: 0.7, tank: 0.2, small: 0.2 };
  // A yard with a wreck in it: a platoon pushes on out to the far corner, to clear the hull
  const YARD_WITH_WRECK = { platoon: 0.31, spread: 0.7, tank: 0.2, small: 0.2 };
  function arrange(st, x, y) {
    // (a lorry whose men are aboard stays where it stopped, Steve: Dunkirk)
    const here = st.units.filter(u => u.x === x && u.y === y);
    const loose = (u, k) => { const R = seeded(u.id.length * 977 + x * 131 + y * 71 + k * 7 + u.id.charCodeAt(0)); return [(R() - 0.5) * 0.05, (R() - 0.5) * 0.05, (R() - 0.5) * 0.5]; };
    // A field with houses round it: the pieces keep to the yard inside the houses (Steve: never under a house), so they
    // stand closer to the middle and closer together
    const houses = ['village', 'hamlet'].includes(Sim.tileType(x, y));
    const reach = !houses ? OPEN : Sim.wreckAt(st, x, y) ? YARD_WITH_WRECK : YARD;
    for (const u of here) {
      const g = model(u);
      // A piece being shot stays where it stands until the shot lands (Steve: a platoon down to one section takes one area
      // at the hedge, and it went there before the shot arrived)
      const field = x + ',' + y;
      const keepsPlace = holding(u.id) && g.userData.spotField === field && g.userData.spot;
      const p = keepsPlace ? g.userData.spot : Sim.spotXY(u);
      g.userData.spot = p;
      g.userData.spotField = field;
      if (u.kind === 'company') {
        // Pulled in a little from the edge, so the bases sit just inside the hedge
        const cx = 0.5 + p.x * reach.platoon, cz = 0.5 + p.y * reach.platoon;
        const spread = [[-0.11, -0.09], [0.11, -0.07], [0, 0.11]].map(([sx, sz]) => [sx * reach.spread, sz * reach.spread]);
        // (facing what it last fired at, until it moves, Steve 2026-11-21)
        const facing = footFacing(u, g);
        g.userData.bases.forEach((b, i) => { const [jx, jz, jr] = loose(u, i); b.visible = i < shownStrength(u); aim(b, cx + spread[i][0] + jx, cz + spread[i][1] + jz, facing + jr); });
      } else if (Sim.isTank(u)) {
        let cx = 0.5 + p.x * reach.tank, cz = 0.5 + p.y * reach.tank;
        // Snagged in wire (Steve): half way through the edge it crossed, the wire dragged round it in a V (see drawSnags)
        // (in the middle of the edge, so the wire runs in from both end posts alike)
        // (not across the edge that the railway runs along: the train would run through it, so there it stays in its field)
        const railEdge = u.snag && Sim.lineSideOf(st, y, u.snag.y);
        if (u.snag && !railEdge) {
          if (u.snag.x !== x) { cx = u.snag.x < x ? 0.03 : 0.97; cz = 0.5; }
          if (u.snag.y !== y) { cz = u.snag.y < y ? 0.03 : 0.97; cx = 0.5; }
        }
        let facing = u.aim !== undefined ? u.aim : g.userData.face;
        // A long tank (Steve: the T-35) lies along its 3 by 2 areas: whichever end of them is nearer the way it would face
        if (Sim.sizeOf(u) === 6) facing = alongItsAreas(u, facing);
        // Side by side across the way they face, far enough apart that they never overlap (Steve); one left: in the middle
        const shown = shownStrength(u);
        const half = (g.userData.bases[0].userData.halfWidth || 0.08) * TANKS;
        const apart = shown > 1 ? half + 0.02 : 0;
        // Square to the way they face: facing angle a points along (cos a, -sin a) on the table, so across is (sin a, cos a)
        const acrossX = Math.sin(facing), acrossZ = Math.cos(facing);
        g.userData.bases.forEach((b, i) => {
          const [jx, jz, jr] = loose(u, i);
          b.visible = i < shown;
          const s = i ? 1 : -1;
          // Only a little shuffle, and both turned nearly the same way, so they stay clear of each other
          aim(b, cx + s * apart * acrossX + jx * 0.3, cz + s * apart * acrossZ + jz * 0.3, facing + jr * 0.1);
        });
      } else {
        // The PaK faces the way it last fired (Steve: it turns to shoot); everyone else the enemy's side
        // (a team on foot, the MG, the sniper, the captain: what it last fired at, Steve 2026-11-21)
        const facing = Sim.isAtGun(u) && u.aim !== undefined ? u.aim : footFacing(u, g);
        // (the 88 stands dead in the middle of its crossroads, Steve, whatever areas it takes)
        const centred = Sim.isEmplaced(u);
        aim(g.userData.bases[0], centred ? 0.5 : 0.5 + p.x * reach.small, centred ? 0.5 : 0.5 + p.y * reach.small, facing);
      }
      aim(g, x, y, 0);
      // On a bridge it stands up on the road
      g.userData.to.y = standsAt(x, y);
    }
  }
  // The way a piece on foot faces: towards what it last fired at, until it moves (Sim.facesItsShot); otherwise the
  // enemy's side of the table
  function footFacing(u, g) {
    const firedAt = Sim.facesItsShot(u) && typeof u.faceTo === 'number';
    return firedAt ? u.faceTo : g.userData.face;
  }

  // The way a long tank points: along the half of the field it lies in (n or s: east or west; e or w: north or south),
  // the end nearer the way it would otherwise face
  function alongItsAreas(u, facing) {
    const half = Sim.footprint(u)[1];
    const across = half === 'n' || half === 's';
    const ends = across ? [0, Math.PI] : [Math.PI / 2, -Math.PI / 2];
    const off = a => Math.abs(Math.atan2(Math.sin(a - facing), Math.cos(a - facing)));
    return off(ends[0]) <= off(ends[1]) ? ends[0] : ends[1];
  }

  // Wire a tank has hit (Steve: it goes from straight to stretched). Each half of the fence, from its end post, is dragged
  // the way the tank went: while a tank is snagged in it, in to the tank's front corners, a V with the tank at its point;
  // once the tank has gone on (or went straight through), pulled aside, leaving a gap in the middle that stops nobody
  let snagGroup = null, snagSt = null;
  const SNAG_WIRE = new T.LineBasicMaterial({ color: 0x5e5e58 });
  // (Steve: no wire opens until the tank pushes it open) The torn edges the tank that tore them has reached on the table;
  // until it gets there the fence still stands, and it opens as the tank comes to it (see openWireReached)
  let wireOpened = new Set(), wireGame = '';
  // Has the tank that tore this wire reached it on the table yet: its middle up to the edge (or the tank gone)
  function tankAtWire(st, key, open) {
    if (wireOpened.has(key)) return true;
    const u = open.by && Sim.unitById(st, open.by), g = u && pieces[u.id];
    const base = g && g.userData.bases.find(b => b.visible);
    let there = !u || u.x === null || !base;
    if (!there) {
      const way = { x: open.to.x - open.from.x, z: open.to.y - open.from.y };
      const edge = way.x ? Math.max(open.from.x, open.to.x) : Math.max(open.from.y, open.to.y);
      const at = way.x ? g.position.x + base.position.x : g.position.z + base.position.z;
      // How far past the edge it is, the way it was going
      there = (at - edge) * (way.x || way.z) > -0.12;
    }
    if (there) wireOpened.add(key);
    return there;
  }
  // One frame: any torn wire whose tank has now reached it opens (the wire on the table is drawn again)
  function openWireReached() {
    const st = snagSt;
    if (!st || !st.openWire) return;
    let changed = false;
    for (const [key, open] of Object.entries(st.openWire)) if (!wireOpened.has(key) && tankAtWire(st, key, open)) changed = true;
    if (changed) drawSnags(st);
  }
  function drawSnags(st) {
    snagSt = st;
    // A new game: nothing opened yet
    const game = st.seed + '/' + st.map.id;
    if (game !== wireGame) { wireOpened = new Set(); wireGame = game; }
    if (snagGroup) { scene.remove(snagGroup); freeObject(snagGroup); }
    snagGroup = new T.Group();
    const points = [], posts = [];
    // Torn wire the tank has not reached yet: still the standing fence
    const notYet = new Set();
    for (const [key, open] of Object.entries(st.openWire || {})) {
      if (tankAtWire(st, key, open)) continue;
      notYet.add(key);
      const x = Math.min(open.from.x, open.to.x), y = Math.min(open.from.y, open.to.y);
      fence(x, y, open.to.x !== open.from.x ? 1 : 0, open.to.y !== open.from.y ? 1 : 0, posts, points);
    }
    // One half of the fence, dragged from its post to a point: two strands and a stretched coil, its loops getting smaller
    const dragged = (post, end) => {
      posts.push(new T.Matrix4().compose(new T.Vector3(post.x, 0.045, post.z), new T.Quaternion(), new T.Vector3(1, 1, 1)));
      // Two taut strands
      for (const h of [0.055, 0.075]) points.push(new T.Vector3(post.x, h, post.z), new T.Vector3(end.x, h * 0.7, end.z));
      const LOOPS = 5, STEPS = 32;
      const len = Math.hypot(end.x - post.x, end.z - post.z) || 1;
      // (the coil's loops stand across the line it is dragged along)
      const nx = -(end.z - post.z) / len, nz = (end.x - post.x) / len;
      let prev = null;
      for (let i = 0; i <= LOOPS * STEPS; i++) {
        const t = i / (LOOPS * STEPS), turn = i * Math.PI * 2 / STEPS;
        const r = 0.045 * (1 - t * 0.6);
        const cx = post.x + (end.x - post.x) * t, cz = post.z + (end.z - post.z) * t;
        const next = new T.Vector3(cx + nx * r * Math.sin(turn), r + 0.004 + r * Math.cos(turn), cz + nz * r * Math.sin(turn));
        if (prev) points.push(prev, next);
        prev = next;
      }
    };
    // The edge a tank went over: the way it went, across that, and the middle of the edge
    const edgeOf = (from, to) => {
      const way = { x: to.x - from.x, z: to.y - from.y };
      const across = { x: way.z !== 0 ? 1 : 0, z: way.x !== 0 ? 1 : 0 };
      const mid = { x: way.x ? Math.max(from.x, to.x) : to.x + 0.5, z: way.z ? Math.max(from.y, to.y) : to.y + 0.5 };
      return { way, across, mid };
    };
    // Snagged tanks: the V round each
    const held = new Set();
    for (const u of st.units) {
      if (!u.snag || u.x === null || !Sim.isTank(u)) continue;
      // (caught on the railway's side of its field: it stands clear of the line, the wire left torn open, see arrange)
      if (Sim.lineSideOf(st, u.y, u.snag.y)) continue;
      const g = pieces[u.id];
      if (!g || !g.userData.bases[0]) continue;
      if (notYet.has(Sim.edgeKey(u.snag.x, u.snag.y, u.x, u.y))) continue;
      held.add(Sim.edgeKey(u.snag.x, u.snag.y, u.x, u.y));
      const { way, across, mid } = edgeOf(u.snag, u);
      // Where the tank stands (the first one shown)
      const b = g.userData.bases[0].userData.to;
      const tank = { x: u.x + b.x, z: u.y + b.z };
      for (const side of [-1, 1]) {
        const post = { x: mid.x + across.x * side * 0.45, z: mid.z + across.z * side * 0.45 };
        const corner = { x: tank.x + way.x * 0.17 + across.x * side * 0.09, z: tank.z + way.z * 0.17 + across.z * side * 0.09 };
        dragged(post, corner);
      }
    }
    // Wire a tank has torn open and gone on from: each half pulled aside the way it went, a gap in the middle
    for (const [key, open] of Object.entries(st.openWire || {})) {
      if (held.has(key) || notYet.has(key)) continue;
      const { way, across, mid } = edgeOf(open.from, open.to);
      for (const side of [-1, 1]) {
        const post = { x: mid.x + across.x * side * 0.45, z: mid.z + across.z * side * 0.45 };
        const end = { x: mid.x + way.x * 0.22 + across.x * side * 0.2, z: mid.z + way.z * 0.22 + across.z * side * 0.2 };
        dragged(post, end);
      }
    }
    if (points.length) snagGroup.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(points), SNAG_WIRE));
    if (posts.length) {
      const pm = new T.InstancedMesh(new T.CylinderGeometry(0.004, 0.005, 0.09, 6), Models.M.wood, posts.length);
      posts.forEach((m, k) => pm.setMatrixAt(k, m));
      snagGroup.add(pm);
    }
    scene.add(snagGroup);
  }

  // The trains (Steve: Open farmland): a group for each, the engine at the front, its four carriages behind, a field each.
  // Each round it runs on to where it now is at a steady speed; cars off either end of the board are hidden
  let trainGroups = new Map(), trainGame = '';
  const TRAIN_SPEED = 1.6;            // fields a second
  function drawTrains(st) {
    // A new game: none of the old ones
    const game = st.seed + '/' + st.map.id;
    if (game !== trainGame) { for (const g of trainGroups.values()) { scene.remove(g); freeObject(g); } trainGroups = new Map(); trainGame = game; }
    if (!st.map.trains) return;
    const live = new Set();
    for (const t of st.trains) {
      live.add(t.id);
      let g = trainGroups.get(t.id);
      if (!g) {
        // Made once: the engine and its cars behind it, facing the way the line runs; then it comes on from off the board
        const line = st.map.trains[t.line];
        const z = line.row + 0.5 + Sim.placeXY(line.side).y / 3;
        g = new T.Group();
        g.userData.dir = t.dir;
        g.rotation.y = t.dir > 0 ? 0 : Math.PI;
        for (let k = 0; k <= t.cars; k++) {
          // The engine, then each car as the train is made up: a carriage, or a wagon with its load
          const spec = k > 0 && t.consist ? t.consist[k - 1] : { kind: 'carriage' };
          const car = k === 0 ? Models.engine(0.9, t.id * 7) : spec.kind === 'wagon' ? Models.wagon(0.9, t.id * 7 + k, spec.load) : Models.carriage(0.9, t.id * 7 + k);
          g.add(at(car, -k, 0, 0));
        }
        g.position.set(t.head + 0.5 - t.dir, 0, z);
        scene.add(g);
        trainGroups.set(t.id, g);
      }
      g.userData.trainTo = t.head + 0.5;
    }
    // Gone off the board
    for (const [id, g] of trainGroups) if (!live.has(id)) { scene.remove(g); freeObject(g); trainGroups.delete(id); }
  }
  // One frame of the trains: each on towards where it should be; a car shows only while it is over the board. Returns true
  // while one is moving
  function moveTrains(dt) {
    let moving = false;
    for (const g of trainGroups.values()) {
      const to = g.userData.trainTo;
      if (to === undefined) continue;
      const gap = to - g.position.x;
      if (Math.abs(gap) > 0.001) { g.position.x += Math.sign(gap) * Math.min(Math.abs(gap), TRAIN_SPEED * dt); moving = true; }
      g.children.forEach((car, k) => { const x = g.position.x - k * (g.userData.dir || 1); car.visible = x > 0.1 && x < COLS - 0.1; });
    }
    if (moving) shadowStale = true;
    return moving;
  }

  // Parachutes coming down on a field (Steve: airdrops): three paratroopers, or the supply crate, each under a big
  // olive drab canopy that swings on the way down (Steve picked C in tools/chute-variants.html; the shape and the
  // swing are in js/chute.js). They are made once a drop and kept until it is over, not made again every frame
  const chuteDrops = new Map();   // the airdrop effect → its parachutes on the table
  let chuteGroup = null;
  // Where the three paratroopers of a field come down (across, up the board), one after another
  const PARA_SPOTS = [[-0.22, -0.15], [0.2, -0.05], [-0.02, 0.2]];
  // When the drop now coming down is on the table (0: none coming). Until then its piece or crate is not on the board
  // (Steve: they showed before the drop had landed)
  let dropUntil = 0;
  // How many parachutes a drop has: three men, or the one crate
  const chutesIn = f => (f.what === 'paras' ? PARA_SPOTS.length : 1);

  // One parachute: the canopy (its points worked out every frame), its lines, and a man or the crate under it
  function makeChute(load) {
    const sys = new T.Group();       // swings about the canopy's middle
    const spinner = new T.Group();   // turns slowly
    sys.add(spinner);
    const shape = Chute.shape(Math.random);
    const canopy = new T.Mesh(canopyGeometry(), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: T.DoubleSide, transparent: true }));
    canopy.castShadow = true;
    spinner.add(canopy);
    const lines = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ color: 0x8f8a76, transparent: true, opacity: 0.8 }));
    spinner.add(lines);
    // The man, at much the size of the platoon he lands as, or the crate without the parachute it has on the table
    const model = load === 'crate' ? Models.supplyCrate() : Models.soldier('us', 0, false);
    if (load === 'crate') model.children[model.children.length - 1].visible = false;
    model.scale.setScalar(Chute.HANG[load]);
    // (his own materials, so he can fade away without fading every man on the table)
    model.traverse(c => { if (c.isMesh) { c.material = c.material.clone(); c.material.transparent = true; } });
    // The risers: from where the lines meet down to his shoulders (or the crate's lid)
    const top = Chute.HANG.lines - Chute.HANG.riser[load];
    model.position.y = top - Chute.LOAD_TOP[load] * Chute.HANG[load];
    spinner.add(model);
    return { sys, spinner, shape, canopy, lines, model, load, top };
  }

  // The canopy's grid of points, every other panel a shade darker (the points themselves are placed every frame)
  function canopyGeometry() {
    const { RINGS, SEGS, LOOK } = Chute;
    const count = (RINGS + 1) * (SEGS + 1);
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(new Float32Array(count * 3), 3));
    const colours = new Float32Array(count * 3);
    const base = new T.Color(LOOK.colour);
    for (let i = 0; i <= RINGS; i++) {
      for (let j = 0; j <= SEGS; j++) {
        // (four points a panel)
        const dark = Math.floor((j + 0.5) / 4) % 2 === 1;
        const shade = dark ? 1 - LOOK.panels : 1;
        const n = (i * (SEGS + 1) + j) * 3;
        colours[n] = base.r * shade;
        colours[n + 1] = base.g * shade;
        colours[n + 2] = base.b * shade;
      }
    }
    geo.setAttribute('color', new T.BufferAttribute(colours, 3));
    // Two triangles for every little square of the grid
    const index = [];
    for (let i = 0; i < RINGS; i++) {
      for (let j = 0; j < SEGS; j++) {
        const a = i * (SEGS + 1) + j;
        const b = a + SEGS + 1;
        index.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    geo.setIndex(index);
    return geo;
  }

  // One parachute t seconds into its fall, at x, z on the table
  function placeChute(c, x, z, t) {
    const { RINGS, SEGS, LOOK } = Chute;
    // Where it is: coming down, swinging, drifting with the wind, turning
    const height = Chute.height(t, c.load);
    const swing = Chute.swing(c.shape, t);
    c.sys.position.set(x + LOOK.drift * (Chute.progress(t) - 0.5), height, z);
    c.sys.rotation.set(swing.across, 0, swing.along);
    c.spinner.rotation.y = LOOK.spin * t;
    // The canopy's shape this moment
    const pos = c.canopy.geometry.attributes.position;
    for (let i = 0; i <= RINGS; i++) {
      for (let j = 0; j <= SEGS; j++) pos.setXYZ(i * (SEGS + 1) + j, ...Chute.point(c.shape, i, j, t));
    }
    pos.needsUpdate = true;
    c.canopy.geometry.computeVertexNormals();
    // The lines: from every panel's corner on the hem to one point, then two risers to the shoulders
    const meet = new T.Vector3(0, Chute.HANG.lines, 0);
    const pts = [];
    for (let g = 0; g < LOOK.gores; g++) pts.push(new T.Vector3(...Chute.point(c.shape, RINGS, g * 4, t)), meet);
    pts.push(meet, new T.Vector3(0.03, c.top, 0.03), meet, new T.Vector3(-0.03, c.top, -0.03));
    c.lines.geometry.dispose();
    c.lines.geometry = new T.BufferGeometry().setFromPoints(pts);
    // Landed: the canopy falls over downwind and flattens, its lines go slack (not drawn), then it all fades
    const over = Chute.over(t);
    c.canopy.rotation.set(0, 0, -over * 1.25);
    c.canopy.position.set(over * LOOK.R * 1.1, -over * (height - 0.02) * 0.85, 0);
    c.canopy.scale.set(1, 1 - over * 0.8, 1);
    c.lines.visible = over === 0;
    const fade = Chute.opacity(t);
    c.canopy.material.opacity = fade;
    c.model.traverse(o => { if (o.isMesh) o.material.opacity = fade; });
  }

  // Every parachute of a drop, t seconds after the plane passed over its field
  function drawChutes(f, t) {
    const spots = f.what === 'paras' ? PARA_SPOTS : [[0, 0]];
    // Over: take them off the table
    if (t > Chute.lasts(spots.length)) { removeChutes(f); return; }
    // The first frame: make them
    if (!chuteDrops.has(f)) {
      if (!chuteGroup) { chuteGroup = new T.Group(); scene.add(chuteGroup); }
      const made = spots.map(() => makeChute(f.what === 'crate' ? 'crate' : 'man'));
      made.forEach(c => chuteGroup.add(c.sys));
      chuteDrops.set(f, made);
    }
    // All down: the piece (or the crate) is on the board now, so the men under the canopies go, leaving the canopies
    // to fall over and fade
    const allDown = t >= Chute.landed(spots.length);
    // Each one in its place, the men landing one after another (not shown before their turn)
    chuteDrops.get(f).forEach((c, k) => {
      const own = t - k * Chute.TIME.apart;
      c.sys.visible = own >= 0;
      c.model.visible = !allDown;
      if (own >= 0) placeChute(c, f.x + 0.5 + spots[k][0], f.y + 0.5 + spots[k][1], own);
    });
    shadowStale = true;
  }
  function removeChutes(f) {
    const made = chuteDrops.get(f);
    if (!made) return;
    made.forEach(c => { chuteGroup.remove(c.sys); freeObject(c.sys); });
    chuteDrops.delete(f);
    shadowStale = true;
  }
  // Drops no longer playing (a new game, or cleared early): their parachutes go too
  function tidyChutes() {
    const playing = new Set(shots.map(s => s.f));
    for (const f of [...chuteDrops.keys()]) if (!playing.has(f)) removeChutes(f);
  }

  // The supply crate on the table while nobody has taken it (Steve)
  let crateModel = null, crateAt = '';
  function drawCrate(st) {
    const want = st.crate && !st.crate.taken ? `${st.seed}/${st.crate.x},${st.crate.y}` : '';
    // A different crate (or none): the old one goes and the new one is made
    if (want !== crateAt) buildCrate(st, want);
    // Not on the table while it is still coming down on its parachute (Steve)
    if (crateModel) crateModel.visible = !dropUntil;
  }
  // The crate's model, made for its field (want: '' for no crate)
  function buildCrate(st, want) {
    // The old one off the table
    if (crateModel) { scene.remove(crateModel); freeObject(crateModel); crateModel = null; }
    crateAt = want;
    // No crate now: nothing more to do
    if (!want) return;
    crateModel = at(Models.supplyCrate(), st.crate.x + 0.5, 0, st.crate.y + 0.5);
    // (a little larger than life, so it is easy to spot from across the table)
    crateModel.scale.setScalar(1.8);
    scene.add(crateModel);
    shadowStale = true;
  }

  // How high a piece stands in a field: on the road over a bridge, otherwise on the table
  const standsAt = (x, y) => (Sim.inside(x, y) && Sim.tileType(x, y) === 'bridge' ? Models.BRIDGE_DECK : 0);

  // The bomber's compass (Steve): sixteen points on a card hovering flat over the middle of the board, where the timer
  // token stops, its needle spinning round and stopping on the way the bomber will fly. The card lies flat, so the needle
  // points that way across the board too. Once the needle has stopped it stays a moment, then fades away, so it hides
  // nothing while the line is aimed (Steve: it disappears when set)
  const COMPASS = { x: COLS / 2, y: TIMER_HOVER, z: ROWS / 2, radius: 0.8, spin: 1700, turns: 3, hold: 800, fade: 500 };
  let compass = null;                // { group, card, needle, parts, t0, to }: built the first time it is needed
  let compassShown = false;
  function compassCard() {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const g = c.getContext('2d');
    // The card
    g.fillStyle = '#efe6d2';
    g.beginPath(); g.arc(256, 256, 250, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#2a2017'; g.lineWidth = 8; g.stroke();
    // A tick for each of the points: long on the four main ones, shorter on the rest
    for (let k = 0; k < BOMBER.directions; k++) {
      const a = k * 2 * Math.PI / BOMBER.directions, main = k % 4 === 0, half = k % 2 === 0;
      const inner = main ? 150 : half ? 180 : 200;
      g.lineWidth = main ? 9 : half ? 6 : 4;
      g.beginPath();
      g.moveTo(256 + Math.sin(a) * inner, 256 - Math.cos(a) * inner);
      g.lineTo(256 + Math.sin(a) * 236, 256 - Math.cos(a) * 236);
      g.stroke();
    }
    // The four main letters
    g.fillStyle = '#2a2017'; g.font = 'bold 56px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    [['N', 0], ['E', 1], ['S', 2], ['W', 3]].forEach(([letter, k]) => {
      const a = k * Math.PI / 2;
      g.fillText(letter, 256 + Math.sin(a) * 112, 256 - Math.cos(a) * 112);
    });
    return new T.CanvasTexture(c);
  }
  function buildCompass() {
    const group = new T.Group();
    // (drawn over everything, so nothing on the board shows through it; transparent, so it can fade)
    const cardMat = new T.MeshBasicMaterial({ map: compassCard(), transparent: true, depthTest: false });
    const card = new T.Mesh(new T.CircleGeometry(COMPASS.radius, 48), cardMat);
    card.renderOrder = 20;
    group.add(at(card, 0, 0, 0, -Math.PI / 2, 0, 0));
    // The needle: a long red arrow, its point on the way it flies (drawn after the card, so on top of it)
    const r = COMPASS.radius;
    const shape = new T.Shape();
    shape.moveTo(0, r * 0.82); shape.lineTo(r * 0.11, -r * 0.28); shape.lineTo(0, -r * 0.14); shape.lineTo(-r * 0.11, -r * 0.28); shape.closePath();
    const needleMat = new T.MeshBasicMaterial({ color: 0xc8261c, transparent: true, depthTest: false });
    const arrow = new T.Mesh(new T.ShapeGeometry(shape), needleMat);
    arrow.renderOrder = 21;
    const needle = new T.Group();
    needle.add(at(arrow, 0, 0, 0, -Math.PI / 2, 0, 0));
    needle.position.y = 0.01;
    group.add(needle);
    group.position.set(COMPASS.x, COMPASS.y, COMPASS.z);
    scene.add(group);
    compass = { group, card, needle, parts: [cardMat, needleMat], t0: 0, to: 0 };
  }
  // Show the compass while heading is a number, hide it when null. Each time it comes up it spins, then fades away
  function setCompass(heading) {
    if (heading === null || heading === undefined) {
      compassShown = false;
      if (compass) compass.group.visible = false;
      return;
    }
    if (compassShown) return;
    compassShown = true;
    if (!compass) buildCompass();
    // North at the top of the screen, whichever side the table is seen from (Steve, 2026-12-28); the needle is not turned
    compass.card.rotation.z = flipped ? Math.PI : 0;
    compass.group.visible = true;
    for (const m of compass.parts) m.opacity = 1;
    compass.t0 = performance.now();
    compass.to = -heading * 2 * Math.PI / BOMBER.directions;
  }
  // Picked again while showing: it spins again next time the marks are built
  function respinCompass() { compassShown = false; }
  // One frame of the compass: the spin, fast and slowing to a stop on the way; a moment still; then fading out. Returns
  // true while it is still moving or fading
  function moveCompass(now) {
    if (!compass || !compass.group.visible) return false;
    const age = now - compass.t0;
    // The spin
    const p = Math.min(1, age / COMPASS.spin);
    const slowing = 1 - Math.pow(1 - p, 3);
    compass.needle.rotation.y = compass.to + (1 - slowing) * COMPASS.turns * 2 * Math.PI;
    // Set: after the moment still, it fades, and then it is gone (until it is picked again)
    const fading = (age - COMPASS.spin - COMPASS.hold) / COMPASS.fade;
    const opacity = Math.max(0, Math.min(1, 1 - fading));
    for (const m of compass.parts) m.opacity = opacity;
    if (opacity <= 0) { compass.group.visible = false; return false; }
    return true;
  }

  // The bomber's line on the table: a red strip along it, across the whole board
  function markFlightLine(run) {
    const line = Sim.bomberLine(run.x, run.y, run.heading);
    const angle = run.heading * 2 * Math.PI / BOMBER.directions;
    const dir = { x: Math.sin(angle), z: -Math.cos(angle) };
    const from = line[0].t - 0.5, to = line[line.length - 1].t + 0.5;
    const middle = (from + to) / 2;
    const strip = new T.Mesh(new T.PlaneGeometry(to - from, 0.05), new T.MeshBasicMaterial({ color: 0xe8352a, transparent: true, opacity: 0.8, depthWrite: false }));
    at(strip, run.x + 0.5 + dir.x * middle, 0.012, run.y + 0.5 + dir.z * middle, -Math.PI / 2, 0, Math.atan2(-dir.z, dir.x));
    marks.add(strip);
  }

  // The bomber in the air (Steve): in from off the screen, straight along its line and off the screen the other side
  // slow: its speed as it passes over a piece it bombs, in fields a second, so each bomb is seen to land (Steve,
  // 2026-12-16); before, after: how far either side of the piece it stays slow, in fields; ramp: how far it takes to slow
  const FLIGHT = { speed: 6.5, lead: 8, height: 0.8, fall: 0.5, size: 1.25, slow: 1.1, before: 0.3, after: 1.1, ramp: 1.2 };
  let flight = null;                 // { model, centre, dir, length, plan, t0 }
  let flightUntil = 0;               // when it has gone: the page waits for that before the next token
  function endFlight() {
    if (flight) { scene.remove(flight.model); freeObject(flight.model); }
    flight = null;
    followPlane = false;
  }
  // When the plane is where along its line: from `start` to `end` in fields, slowing over each of the `drops` (how far
  // along the line each piece it bombs is). { length: seconds in all, timeAt(along), alongAt(seconds) }
  function flightPlan(start, end, drops) {
    const STEP = 0.02;                                               // fields: worked out in small steps
    // How fast it goes at a place: slow by a piece, faster and faster away from it, up to its full speed
    const speedAt = along => {
      let away = Infinity;
      for (const d of drops) away = Math.min(away, along < d - FLIGHT.before ? d - FLIGHT.before - along : Math.max(0, along - d - FLIGHT.after));
      const share = Math.min(1, away / FLIGHT.ramp);
      return FLIGHT.slow + (FLIGHT.speed - FLIGHT.slow) * share;
    };
    const steps = Math.max(1, Math.ceil((end - start) / STEP)), size = (end - start) / steps;
    // The time it gets to each step
    const times = [0];
    for (let k = 0; k < steps; k++) times.push(times[k] + size / speedAt(start + (k + 0.5) * size));
    const length = times[steps];
    const timeAt = along => {
      const at = Math.max(0, Math.min(steps, (along - start) / size)), k = Math.min(steps - 1, Math.floor(at));
      return times[k] + (times[k + 1] - times[k]) * (at - k);
    };
    const alongAt = t => {
      let low = 0, high = steps;
      // (halving the steps between until the one it is in is found)
      while (high - low > 1) { const mid = (low + high) >> 1; if (times[mid] <= t) low = mid; else high = mid; }
      const share = Math.min(1, Math.max(0, (t - times[low]) / (times[high] - times[low])));
      return start + (low + share) * size;
    };
    return { length, timeAt, alongAt };
  }
  // bombs: what it drops on this flight (the bomb fx), none for a plane with parachutes
  function startFlight(f, bombs = []) {
    endFlight();
    const angle = f.heading * 2 * Math.PI / BOMBER.directions;
    const dir = { x: Math.sin(angle), z: -Math.cos(angle) };
    // From before the first field under it to after the last, measured from the chosen field
    const start = f.line[0].t - FLIGHT.lead, end = f.line[f.line.length - 1].t + FLIGHT.lead;
    // (the paratroopers and the crate come in a C-47, Steve)
    const model = Models.mergeParts(f.plane === 'c47' ? Models.c47() : Models.bomber(f.side));
    model.rotation.y = -Math.atan2(dir.z, dir.x);
    model.scale.setScalar(FLIGHT.size);
    scene.add(model);
    const plan = flightPlan(start, end, bombs.map(b => b.along));
    const length = plan.length;
    flight = { model, centre: { x: f.x + 0.5, z: f.y + 0.5 }, dir, length, plan, t0: performance.now() };
    flightUntil = flight.t0 + length * 1000;
    f.length = length;
    // (phone version, Steve 2026-12-12) The camera follows it across the board, close in, and goes back after
    if (!lookHome) lookHome = { x: look.x, z: look.z, zoom: look.zoom };
    followPlane = true;
    Sound.play('bomberPass', 0, false, length);
    moveFlight(0);
  }
  // Where it is t seconds into its flight; off the far side it has gone
  function moveFlight(t) {
    if (!flight) return;
    if (t > flight.length) { endFlight(); return; }
    const along = flight.plan.alongAt(t);
    flight.model.position.set(flight.centre.x + flight.dir.x * along, FLIGHT.height, flight.centre.z + flight.dir.z * along);
  }

  // A piece picked hops up a little and drops back down (Steve), yours or the Germans', and so do the mortars and
  // artillery off the board when they are picked
  const HOP = { height: 0.09, time: 340 };
  let hop = null;                    // { obj, t0 }: the model hopping now
  function bounce(u) {
    if (u && pieces[u.id]) hop = { obj: pieces[u.id], t0: performance.now() };
  }
  function bounceGun(side, which) {
    const gun = support && support[side] && support[side][which];
    if (gun) hop = { obj: gun.model, t0: performance.now() };
  }
  // Lift the hopping model for this frame (after the glide); returns true while it is still in the air
  function moveHop(now) {
    if (!hop) return false;
    const g = hop.obj;
    const p = (now - hop.t0) / HOP.time;
    // (from where it stands: on a bridge, that is up on the road)
    const ground = g && g.userData.to && g.userData.to.y ? g.userData.to.y : 0;
    // Landed (or gone): back on the table
    if (!g || p >= 1) { if (g) g.position.y = ground; hop = null; return false; }
    g.position.y = ground + HOP.height * Math.sin(Math.PI * p);
    return true;
  }

  // Set where an object should be; it glides there over a moment (snap: put it there at once)
  function aim(o, x, z, ry, snap = false) {
    o.userData.to = { x, z, ry };
    if (snap || o.userData.placed !== true) { o.position.set(x, 0, z); o.rotation.y = ry; o.userData.placed = true; }
  }

  // Move everything a step towards where it should be. Returns true while anything is still moving
  function glide(dt) {
    let moving = false;
    const k = 1 - Math.exp(-dt * 6);
    // Tanks turn at a steadier pace (Steve: medium speed), so you see them swing round onto a target before they fire
    const kTurn = 1 - Math.exp(-dt * TANK_TURN_RATE);
    scene.traverse(o => {
      // On a longer move, through each field of the way in turn
      const way = o.userData.way;
      // (an ambush shot on the way: it waits at that point until the shot has landed)
      const waiting = way && way.length && way[0].holdUntil && performance.now() < way[0].holdUntil;
      if (waiting) moving = true;
      if (way && way.length && !waiting && Math.hypot(way[0].x - o.position.x, way[0].z - o.position.z) < 0.12) way.shift();
      const to = way && way.length ? Object.assign({}, way[0], { ry: o.userData.to.ry }) : o.userData.to;
      if (!to) return;
      // A tank drives there instead of sliding
      if (o.userData.drives) { if (drive(o, to, dt)) moving = true; return; }
      // The short way round (Steve: tanks spun a whole turn when the angles were a full turn apart)
      const dr = shortTurn(to.ry - o.rotation.y);
      const dx = to.x - o.position.x, dz = to.z - o.position.z, dy = (to.y || 0) - o.position.y;
      if (Math.abs(dx) + Math.abs(dz) + Math.abs(dr) + Math.abs(dy) < 0.002) { o.position.x = to.x; o.position.z = to.z; o.position.y = to.y || 0; o.rotation.y = to.ry; return; }
      o.position.x += dx * k; o.position.z += dz * k; o.position.y += dy * Math.min(1, k * 2.5);
      // A tank driving does its own turning (see drive); otherwise it turns onto the way it should face
      if (!o.userData.driving) o.rotation.y += dr * (o.userData.slowTurn ? kTurn : k);
      moving = true;
    });
    return moving;
  }

  // Are any men running across the table now? Not a tank or a lorry, not one stopped by an ambush, nor one only
  // settling into its place
  const RUNNING = 0.06;              // fields still to go, for it to count
  function menRunning() {
    for (const g of Object.values(pieces)) {
      if (!g || !g.visible || g.userData.drives || !g.userData.to) continue;
      const way = g.userData.way || [];
      const held = way.length > 0 && way[0].holdUntil && performance.now() < way[0].holdUntil;
      if (held) continue;
      if (way.length || farToGo(g) > RUNNING) return true;
    }
    return false;
  }
  // Is any tank driving across the table right now? (not just turning on the spot)
  function tankDriving() {
    for (const g of Object.values(pieces)) {
      if (g && g.userData.tank && g.userData.drives && g.userData.drives.userData.driving) return true;
    }
    return false;
  }

  // An angle brought into -π..π, so a turn always goes the short way round
  function shortTurn(a) {
    return Math.atan2(Math.sin(a), Math.cos(a));
  }

  // A tank driving to a point (Steve: in normal driving curves): it turns towards it a little at a time and goes forward
  // the way it is facing, slower while it is still turning and on the spot if the point is behind it. Once there, it
  // stops driving and turns to the way it should face (as any piece does, in glide). Returns true while it is moving
  const TANK_SPEED = 2.2;            // fields a second, flat out
  const TANK_STEER = 3.5;            // how fast it can turn while driving, in radians a second
  function drive(g, to, dt) {
    const tank = g.userData.drives;
    const dx = to.x - g.position.x, dz = to.z - g.position.z, dy = (to.y || 0) - g.position.y;
    const far = Math.hypot(dx, dz);
    // The hop when it is picked still lifts it
    g.position.y += dy * Math.min(1, (1 - Math.exp(-dt * 6)) * 2.5);
    // There: it stops driving
    if (far < 0.01) {
      g.position.x = to.x; g.position.z = to.z;
      tank.userData.driving = false;
      return Math.abs(dy) > 0.002;
    }
    tank.userData.driving = true;
    // The way to go, and how far off its heading that is (facing angle a points along cos a, -sin a on the table)
    const want = Math.atan2(-dz, dx);
    const off = shortTurn(want - tank.rotation.y);
    // Steer towards it
    const steer = Math.max(-TANK_STEER * dt, Math.min(TANK_STEER * dt, off));
    tank.rotation.y += steer;
    // Forward along its heading: full speed when facing the way, slowing as it turns, never past the point
    const speed = TANK_SPEED * Math.max(0, Math.cos(off));
    const step = Math.min(far, speed * dt);
    g.position.x += Math.cos(tank.rotation.y) * step;
    g.position.z -= Math.sin(tank.rotation.y) * step;
    return true;
  }

  // Markers on a piece (Steve): the red shaken token sits on the back edge of its (first) base, or on a tank's back
  // deck. It rides on the base, so it moves with it. (Elite pieces have a gold band round their bases instead, see model)
  function marker(u, key, colour, label, show, where) {
    const id = u.id + key, base = pieces[u.id].userData.bases[0];
    if (!tokens[id]) {
      const t = Models.token(colour, label);
      // About the same size on the table whatever the model's scale
      const size = (Sim.isTank(u) ? 0.045 : 0.04) / (0.03 * base.scale.x);
      t.scale.setScalar(size);
      // Its colour stays when the piece is greyed out
      t.traverse(c => { c.userData.keep = true; });
      const spot = base.userData[where];
      t.position.set(spot.x, spot.y, spot.z);
      base.add(t);
      tokens[id] = t;
    }
    tokens[id].visible = show && u.x !== null;
  }

  // Where on a model the markers sit, found once when it is made (before it is scaled): the top of whatever is at the
  // back of it (the base's rim, or a tank's back deck), and the top of its side edge
  const downRay = new T.Raycaster();
  function markerSpots(m) {
    m.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(m);
    // The height of the model's top surface at a point, looking straight down
    const topAt = (x, z) => {
      downRay.set(new T.Vector3(x, 2, z), new T.Vector3(0, -1, 0));
      const hit = downRay.intersectObject(m, true)[0];
      return hit ? hit.point.y + 0.001 : 0.009;
    };
    const backX = box.min.x * 0.85, sideZ = box.max.z * 0.85;
    m.userData.back = { x: backX, y: topAt(backX, 0), z: 0 };
    m.userData.side = { x: box.min.x * 0.3, y: topAt(box.min.x * 0.3, sideZ), z: sideZ };
    // Half its width (across the way it faces), so a tank pair can stand side by side without overlapping
    m.userData.halfWidth = (box.max.z - box.min.z) / 2;
  }

  // A piece that has had its move this hour is greyed out: every material swapped for a dull grey copy, and back again
  const greyCache = {};
  // tint: false (its own colours), 'grey' (a German that has moved, or a gun that has fired) or 'green' (one of yours that
  // has moved: light green, Steve, so yours and the Germans' are told apart)
  // or 'dim' (a Finn that has moved: its own colours, darker and solid, Steve 2026-12-17: greyed and see-through on the
  // snow, the green Vickers looked white, like the Soviets' whitewashed tanks)
  // The tint for a side's piece that has had its go: Americans (and whoever plays that side) light green, the Finns
  // dimmed, the Germans grey, and their tanks a pale ash (Steve, 2026-12-28: panzer grey turned grey hardly showed)
  function movedTint(side, tank = false) {
    if (side === 'us') return 'green';
    if (deArmy === 'fi') return 'dim';
    return tank ? 'ash' : 'grey';
  }
  // A colour in the tint: how light it is, kept, in grey or a pale green; dimmed, its own colour darker.
  // Returns [red, green, blue]
  const DIM = 0.55;                  // how much of its own colour a dimmed piece keeps
  const DIM_BASE = 0.2;              // the plain grey its base goes (Steve, 2026-12-28: a moved Finn's base stayed brown)
  function tinted(r, g, b, tint) {
    if (tint === 'dim') return [r * DIM, g * DIM, b * DIM];
    const l = r * 0.3 + g * 0.59 + b * 0.11;
    if (tint === 'green') return [0.32 + l * 0.35, 0.58 + l * 0.35, 0.28 + l * 0.3];
    // (ash: pale all over, the camouflaged tanks and the plain grey ones much alike)
    const grey = tint === 'ash' ? 0.3 + Math.min(l, 0.3) * 0.3 : l * 0.8 + 0.06;
    return [grey, grey, grey];
  }
  // A painted mesh's colours (on its points, see Models.mergeParts) in the tint, or its own with none. Each tint is
  // worked out once for the mesh and kept
  function tintPoints(c, tint) {
    const geometry = c.geometry;
    // Its own colours, kept the first time it is tinted
    if (!c.userData.ownColours) c.userData.ownColours = geometry.attributes.color;
    if (!tint) { geometry.setAttribute('color', c.userData.ownColours); return; }
    c.userData.tints = c.userData.tints || {};
    if (!c.userData.tints[tint]) {
      // Every point's colour, tinted
      const own = c.userData.ownColours.array, out = new Float32Array(own.length);
      for (let i = 0; i < own.length; i += 3) out.set(tinted(own[i], own[i + 1], own[i + 2], tint), i);
      c.userData.tints[tint] = new T.BufferAttribute(out, 3);
    }
    geometry.setAttribute('color', c.userData.tints[tint]);
  }
  function greyOut(g, tint) {
    if (g.userData.greyed === tint) return;
    g.userData.greyed = tint;
    g.traverse(c => {
      // Markers (the shaken token, the elite band) keep their colours
      if (!c.isMesh || c.userData.keep) return;
      // Back to its own colours first
      if (c.userData.orig) { c.material = c.userData.orig; c.userData.orig = null; }
      // A painted mesh: its colours are on its points
      if (c.userData.painted) tintPoints(c, tint);
      if (!tint) return;
      c.userData.orig = c.material;
      // (only a flocked base has several materials: its top, its edge, its underside)
      const isBase = Array.isArray(c.material);
      const swap = m => {
        const key = m.uuid + tint + (isBase ? 'base' : '');
        if (!greyCache[key]) {
          const k = m.clone();
          // (a painted mesh's material stays white: its points carry the tint)
          if (k.color && !c.userData.painted) k.color.setRGB(...tinted(k.color.r, k.color.g, k.color.b, tint));
          // Dimmed: a base plain grey, the flock off it
          if (tint === 'dim' && isBase) { k.map = null; k.color.setRGB(DIM_BASE, DIM_BASE, DIM_BASE); }
          // The rest its own look, pattern and all; solid (see-through on snow it looks white)
          if (tint === 'dim') { greyCache[key] = k; return k; }
          if (k.map) k.map = null;
          k.transparent = true; k.opacity = 0.75;
          greyCache[key] = k;
        }
        return greyCache[key];
      };
      c.material = isBase ? c.material.map(swap) : swap(c.material);
    });
  }

  function updatePieces(st) {
    for (const u of st.units) {
      const g = u.x === null ? pieces[u.id] : model(u);
      const h = holding(u.id);
      // Tinted only once its move is complete (Steve): not while its token is still in play (a German making its move,
      // one of yours with a shot or a rally still to come), nor while its fight or shot is still being shown
      const movingNow = st.computer && st.computer.move && st.computer.move.id === u.id;
      const activeNow = st.drawn === st.human && st.activeId === u.id;
      // (in ambush it hasn't finished: it goes light green or grey once it has fired, Steve)
      const done = u.acted && !u.ambush && !movingNow && !activeNow && !h;
      // Moved this round: Americans light green, Germans grey (Steve), whichever side the player has
      const tint = done && u.x !== null ? movedTint(u.side, Sim.isTank(u)) : false;
      // A knocked-out tank stays on the table as its wreck (see updateWrecks)
      const wrecked = u.x === null && st.wrecks.some(w => w.id === u.id);
      if (g) { g.visible = h ? h.visible : u.x !== null || wrecked; greyOut(g, tint); }
      // A piece lost in hand to hand is no longer arranged in a field: its bases drop away blow by blow here
      if (g && u.x === null && h) g.userData.bases.forEach((b, i) => { b.visible = i < shownStrength(u); });
      // Taking cover: every figure crouches (tanks stay as they are)
      if (g && !Sim.isTank(u)) for (const b of g.userData.bases) b.scale.y = b.scale.x * (u.down ? 0.6 : 1);
      // A piece that has changed field: the way it goes (men and tanks are heard for as long as they move: menRunning, tankDriving)
      const where = u.x === null ? null : u.x + ',' + u.y;
      if (g && g.userData.field !== undefined && g.userData.field !== where && where) { g.userData.newTrail = u.trail || []; g.userData.fromField = g.userData.field; }
      if (g) g.userData.field = where;
    }
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) arrange(st, x, y);
    drawSnags(st);
    drawTrains(st);
    drawCrate(st);
    hideSceneryUnderPieces(st);
    // The way a piece that just moved goes: through each field it passed, keeping its place in the field
    for (const u of st.units) {
      const g = pieces[u.id];
      if (!g || !g.userData.newTrail || u.x === null) continue;
      const offX = g.userData.to.x - u.x, offZ = g.userData.to.z - u.y;
      // Every field of the way; where men cross a hedge they hop up over it (Steve)
      const [fx, fy] = (g.userData.fromField || '').split(',').map(Number);
      const fields = [{ x: fx, y: fy }, ...g.userData.newTrail, { x: u.x, y: u.y }];
      const way = [];
      for (let i = 1; i < fields.length; i++) {
        const a = fields[i - 1], b = fields[i];
        const climbs = !Sim.isTank(u) && Number.isFinite(a.x) && Sim.adjacent(a, b) && Sim.hedge(st, a.x, a.y, b.x, b.y);
        if (climbs) {
          const ex = (a.x + b.x) / 2 + offX, ez = (a.y + b.y) / 2 + offZ, dx = (b.x - a.x) * 0.12, dz = (b.y - a.y) * 0.12;
          way.push({ x: ex - dx, z: ez - dz, y: 0.14 }, { x: ex + dx, z: ez + dz, y: 0.14 });
        }
        if (i < fields.length - 1) way.push({ x: b.x + offX, z: b.y + offZ, y: standsAt(b.x, b.y) });
      }
      g.userData.way = way;
      g.userData.newTrail = null;
      // Where an ambush shoots it on the way, it stops until the shot lands: where it set off, or a field it passes
      for (const stop of g.userData.stops || []) {
        if (stop.n === 0) { way.unshift({ x: g.position.x, z: g.position.z, y: 0, holdUntil: stop.until }); continue; }
        const entry = way.find(w => Math.abs(w.x - (stop.x + offX)) < 1e-6 && Math.abs(w.z - (stop.y + offZ)) < 1e-6);
        if (entry) entry.holdUntil = Math.max(entry.holdUntil || 0, stop.until);
      }
    }
    // (used, or for a piece that never set off)
    for (const u of st.units) if (pieces[u.id]) pieces[u.id].userData.stops = null;
    // An attacker in hand to hand runs in among the other side for the fight (Steve, 2026-11-22)
    for (const u of st.units) if (pieces[u.id] && pieces[u.id].userData.engage) runInToFight(st, pieces[u.id]);
    for (const u of st.units) {
      if (!pieces[u.id]) continue;
      // Shaken: its red marker waits until the shot that shook it (or rallied it) has landed (Steve, 2026-11-21: it
      // showed before the shot was fired)
      const h = holding(u.id);
      const shaken = h && h.shocked !== undefined ? h.shocked : u.shocked;
      marker(u, ':shock', '#9b2a22', '!', shaken, 'back');
    }
    updateWrecks(st);
    showBoats(st);
    leftLorries(st);
  }

  // ---------- Wrecks (Steve): a knocked-out tank burns where it died, black and scorched, and stays ----------

  // Where a wreck's hull sits from the middle of its field, towards its corner: along the way it points and across it.
  // It has to clear the hedges in a field, or the houses round a yard, and leave room for a platoon opposite
  const WRECK_OPEN = { along: 0.16, across: 0.22 };
  const WRECK_YARD = { along: 0.04, across: 0.18 };
  // The fires on the table: piece id → { fire, x, y }
  const wreckFires = {};

  // Bring the table up to date with the wrecks in the game: a new one once the shot that killed it has landed, and any
  // older one a newer one has cleared away. Its look is set just the once
  function updateWrecks(st) {
    for (const w of st.wrecks) {
      const g = pieces[w.id];
      if (!g || wreckFires[w.id] || holding(w.id)) continue;
      wreckFires[w.id] = { fire: setWreck(st, w, g) };
      shadowStale = true;
    }
    for (const id of Object.keys(wreckFires)) {
      if (!st.wrecks.some(w => w.id === id)) removeFire(id);
    }
  }

  // A bunker knocked out: it stays where it stands, scorched and burning, with nobody in it. Returns the fire
  function setBunkerWreck(w, g, hull) {
    g.userData.way = null;
    hull.visible = true;
    hull.userData.crew.visible = false;
    Fire.scorch(hull);
    const fire = Fire.make(Math.PI);
    fire.position.set(w.x + hull.position.x, 0, w.y + hull.position.z);
    fire.userData.wreck = w;
    scene.add(fire);
    return fire;
  }

  // Scorch the hull, set it down in its corner, and light it. Returns the fire
  function setWreck(st, w, g) {
    const hull = g.userData.bases[0];
    if (PIECES[w.kind].bunker) return setBunkerWreck(w, g, hull);
    // Square to the field: the way it faced, to the nearest quarter turn
    const quarter = Math.round(hull.rotation.y / (Math.PI / 2));
    const facing = quarter * (Math.PI / 2);
    // A tank's length runs the way it faces: east-west on an even quarter turn, north-south on an odd one
    const eastWest = Math.abs(quarter) % 2 === 0;
    const houses = ['village', 'hamlet'].includes(Sim.tileType(w.x, w.y));
    const reach = houses ? WRECK_YARD : WRECK_OPEN;
    const offX = eastWest ? reach.along : reach.across;
    const offZ = eastWest ? reach.across : reach.along;
    // Towards its corner, from the middle of the field
    const cx = 0.5 + (w.corner.includes('e') ? offX : -offX);
    const cz = 0.5 + (w.corner.includes('s') ? offZ : -offZ);
    // Stops dead there, a little askew and down on one side
    g.userData.way = null;
    aim(g, w.x, w.y, 0, true);
    hull.visible = true;
    const askew = (w.x * 7 + w.y * 13) % 2 ? 0.09 : -0.09;
    aim(hull, cx, cz, facing + askew, true);
    hull.rotation.z = 0.03;
    hull.rotation.x = askew * 0.35;
    Fire.scorch(hull);
    // The fire on the hull
    const fire = Fire.make(facing);
    fire.position.set(w.x + cx, 0, w.y + cz);
    fire.userData.wreck = w;
    scene.add(fire);
    return fire;
  }

  function removeFire(id) {
    scene.remove(wreckFires[id].fire);
    Fire.free(wreckFires[id].fire);
    delete wreckFires[id];
    // The hull goes when the piece isn't drawn (see updatePieces), the patch and flames with the fire
  }

  // One frame of the fires: burning hard to the end of the next round, then just smouldering. Returns true if any is lit
  function burnWrecks(st, now, dt) {
    const ids = Object.keys(wreckFires);
    for (const id of ids) {
      const { fire } = wreckFires[id];
      Fire.burn(fire, now, dt, st.turn <= fire.userData.wreck.turn + 1 ? 1 : 0.3);
    }
    return ids.length > 0;
  }

  // ---------- Highlights on the table ----------
  // Red diagonal hatching for the fields a Move & shoot can go to (fire from there)
  const hatchTex = {};
  // Diagonal stripes: red for Move & shoot, blue for the village to take. crossed: stripes both ways, for a Move & shoot
  // to where it has a shot at close range (Steve). HAIL_MARY_RED: weaker red, where its only shot would be a Hail Mary (Steve)
  const HAIL_MARY_RED = 'rgba(232,53,42,.32)';
  function hatch(colour = 'rgba(232,53,42,.85)', crossed = false) {
    const key = colour + (crossed ? '/crossed' : '');
    if (!hatchTex[key]) {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d');
      g.strokeStyle = colour; g.lineWidth = 10;
      for (let k = -128; k < 256; k += 32) { g.beginPath(); g.moveTo(k, 128); g.lineTo(k + 128, 0); g.stroke(); }
      if (crossed) for (let k = -128; k < 256; k += 32) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 128, 128); g.stroke(); }
      hatchTex[key] = new T.CanvasTexture(c);
      hatchTex[key].wrapS = hatchTex[key].wrapT = T.RepeatWrapping;
    }
    return hatchTex[key];
  }
  const MARK = { hatch: '#e8352a', goal: '#3c96ff', assault: '#ff2a1a', cover: '#7dff5a', line: '#7dff5a', move: '#7fc6e0', charge: '#fff6dc', shoot: '#e6c95a', rally: '#8fd47a', fire: '#e8a05a', breach: '#c9a46a', attach: '#b9a0e0', select: '#fff6dc', hover: '#ffffff', blast: '#ff5a1e', splash: '#ff9a3c', reach: '#8fd47a' };

  // A coloured square of light on a field, with a brighter rim
  // spot: a Move & shoot field's cells (Steve: only the areas it can fire from are hatched; the rest a Charge's wash if
  // it can charge there)
  function mark(x, y, kind, inset = 0.05, spot = null) {
    // (a field that takes a click but shows nothing: the bomber's aim)
    if (kind === 'unlit') return;
    const c = new T.Color(MARK[kind]);
    if (spot && spot.cells && kind === 'hatch') { markCells(x, y, spot); return; }
    const striped = kind === 'hatch' || kind === 'goal';
    const wash = { hover: 0.06, reach: 0.22, blast: 0.4, assault: 0.32, splash: 0.32, rally: 0.32 }[kind] || 0.2;
    const plane = new T.Mesh(new T.PlaneGeometry(1 - inset * 2, 1 - inset * 2), striped
      ? new T.MeshBasicMaterial({ map: hatch(kind === 'goal' ? 'rgba(60,150,255,.9)' : undefined), transparent: true, opacity: 0.8, depthWrite: false })
      : new T.MeshBasicMaterial({ color: c, transparent: true, opacity: wash, depthWrite: false }));
    at(plane, x + 0.5, 0.004, y + 0.5, -Math.PI / 2, 0, 0); marks.add(plane);
    // The pointer's field and the captain's reach are a plain wash, no rim
    if (kind === 'hover' || kind === 'reach') return;
    border(x, y, inset, MARK[kind]);
  }

  // A thick border round a field, just inside it: a bright band with a dark one either side, so it stands out on any
  // ground, pale sand and snow as much as grass (Steve, 2026-12-19: a thin line was lost on the beach; twice this was
  // too thick)
  const BORDER = { bright: 0.027, dark: 0.014, darkColour: '#1c1206' };   // widths in fields
  function border(x, y, inset, colour, opacity = 1) {
    const outside = 0.5 - inset;                                         // from the field's middle to the border's outside
    const inside = outside - BORDER.bright - BORDER.dark * 2;            // and to its inside
    // The dark band first, the bright one on top of its middle
    squareBand(x, y, outside, inside, BORDER.darkColour, opacity * 0.8, 1);
    squareBand(x, y, outside - BORDER.dark, inside + BORDER.dark, colour, opacity, 2);
  }
  // A flat square band on a field, between two distances from its middle. order: which is drawn on top
  function squareBand(x, y, outside, inside, colour, opacity, order) {
    // (a ring of four sides, turned an eighth so they run along the field's edges; its corners are √2 further out)
    const shape = new T.RingGeometry(inside * Math.SQRT2, outside * Math.SQRT2, 4, 1, Math.PI / 4);
    // (toneMapped off: the colour as written, not washed out by the lamp's exposure)
    const trueColour = new T.Color(colour).convertSRGBToLinear();
    const paint = new T.MeshBasicMaterial({ color: trueColour, transparent: true, opacity, depthWrite: false, toneMapped: false });
    const band = new T.Mesh(shape, paint);
    band.renderOrder = order;
    at(band, x + 0.5, 0.006, y + 0.5, -Math.PI / 2, 0, 0); marks.add(band);
  }

  // A Move & shoot field area by area: red hatching on each area it could fire from, a Charge's wash on the others if it
  // can charge there, and the field's red rim
  function markCells(x, y, spot) {
    for (const k of ['nw', 'n', 'ne', 'w', 'c', 'e', 'sw', 's', 'se']) {
      const p = Sim.placeXY(k === 'c' ? null : k), cx = x + 0.5 + p.x / 3, cz = y + 0.5 + p.y / 3;
      const shoots = spot.cells.includes(k);
      if (!shoots && !spot.canCharge) continue;
      // A Hail Mary is only ever pale, one way (Steve: pale and crossed was confusing), even at close range
      const hailMary = shoots && (spot.hailCells || []).includes(k);
      const close = shoots && !hailMary && (spot.closeCells || []).includes(k);
      const material = shoots
        ? new T.MeshBasicMaterial({ map: hatch(hailMary ? HAIL_MARY_RED : undefined, close), transparent: true, opacity: close ? 0.95 : 0.8, depthWrite: false })
        : new T.MeshBasicMaterial({ color: new T.Color(MARK.charge), transparent: true, opacity: 0.2, depthWrite: false });
      const cell = new T.Mesh(new T.PlaneGeometry(1 / 3 - 0.02, 1 / 3 - 0.02), material);
      at(cell, cx, 0.004, cz, -Math.PI / 2, 0, 0); marks.add(cell);
    }
    // (the rim as weak as the hatching, if nothing better than a Hail Mary is to be had anywhere in the field)
    const onlyHail = spot.cells.length > 0 && spot.cells.every(k => (spot.hailCells || []).includes(k));
    border(x, y, 0.05, MARK.hatch, onlyHail ? 0.5 : 1);
  }

  // Over a field a piece can move to: where it would stand (by the hedge under the pointer, or in the open), and
  // whether that is cover: a bright green bar along a hedge it would line, the field outlined green in houses or trees
  function showStand(st, view) {
    const h = view.hover;
    const spot = h && (view.spots || []).find(s => s.x === h.x && s.y === h.y && ['charge', 'hatch', 'line', 'goal'].includes(s.kind));
    if (!spot) return;
    const type = Sim.tileType(h.x, h.y);
    const inCover = ['village', 'hamlet', 'orchard'].includes(type);
    const green = new T.MeshBasicMaterial({ color: 0x7dff5a, transparent: true, opacity: 0.85, depthWrite: false, depthTest: false });
    // A bar along each hedge it would line (two in a corner where both edges have one)
    let byHedge = false;
    for (const d of (h.side || '').split('')) {
      const v = Sim.DIRS[d];
      if (!Sim.inside(h.x + v[0], h.y + v[1]) || !Sim.hedge(st, h.x, h.y, h.x + v[0], h.y + v[1])) continue;
      // (Paris's buildings give no cover: nobody sees across them at all, Steve)
      if (st.map.blocks) continue;
      byHedge = true;
      const along = d === 'n' || d === 's';
      const bar = new T.Mesh(new T.PlaneGeometry(along ? 0.9 : 0.11, along ? 0.11 : 0.9), green);
      at(bar, h.x + 0.5 + v[0] * 0.36, 0.02, h.y + 0.5 + v[1] * 0.36, -Math.PI / 2, 0, 0); marks.add(bar);
    }
    // A bar along each burnt-out landing craft it would be right beside (Steve: cover like a hedge, shown like one)
    const wrecks = Sim.wrecksBeside(st, h.x, h.y, [h.side || 'c']);
    for (const { feature: f, way } of wrecks) {
      // The wreck's middle, then out past its edge towards the piece
      const mid = Sim.placeXY(f.side);
      const cx = f.x + 0.5 + mid.x / 3 + way.x * 0.22, cz = f.y + 0.5 + mid.y / 3 + way.y * 0.22;
      const along = f.side === 'n' || f.side === 's';
      const bar = new T.Mesh(new T.PlaneGeometry(along ? 0.9 : 0.12, along ? 0.12 : 0.9), green);
      // (drawn after the wreck, so its hull never hides it)
      bar.renderOrder = 10;
      at(bar, cx, 0.02, cz, -Math.PI / 2, 0, 0); marks.add(bar);
    }
    const byWreck = wrecks.length > 0;
    // A ring where it would stand
    const p = Sim.placeXY(h.side);
    const ring = new T.Mesh(new T.RingGeometry(0.1, 0.14, 32), new T.MeshBasicMaterial({ color: 0xfff6dc, transparent: true, opacity: 0.9, depthWrite: false, depthTest: false }));
    at(ring, h.x + 0.5 + p.x * 0.3, 0.02, h.y + 0.5 + p.y * 0.3, -Math.PI / 2, 0, 0); marks.add(ring);
    if (inCover) mark(h.x, h.y, 'cover', 0.08);
    const text = byHedge ? `Cover: ${Sim.hedgeWord()}` : inCover ? `Cover: ${type === 'orchard' ? 'trees' : 'houses'}` : byWreck ? 'Cover: wreck' : 'In the open';
    const w = word(text, byHedge || inCover || byWreck ? '#9dff7a' : '#f0e8d6', false);
    w.position.set(h.x + 0.5 + p.x * 0.2, 0.32, h.y + 0.5 + p.y * 0.2);
    marks.add(w);
  }

  // Thin red lines from the shooter to each target in sight, the one under the pointer brighter
  function sightLines(shooter, list, hot) {
    const from = pieceCentre(shooter);
    for (const t of list) {
      const to = pieceCentre(t), lit = hot && hot.id === t.id;
      const pts = [new T.Vector3(from.x, 0.16, from.z), new T.Vector3(to.x, 0.16, to.z)];
      const line = new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineDashedMaterial({ color: lit ? 0xff5a40 : 0xe8352a, dashSize: 0.06, gapSize: 0.04, transparent: true, opacity: lit ? 1 : 0.7, depthTest: false }));
      line.computeLineDistances();
      marks.add(line);
    }
  }

  // ---------- Red targets over the pieces that can be shot ----------
  // A red ring and cross-hairs floating over the piece, always facing the camera, and a red ring on the table under it
  const reticleTex = {};
  function reticle(colour = '#e8352a') {
    if (!reticleTex[colour]) {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d');
      g.strokeStyle = colour; g.lineWidth = 9; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 6;
      g.beginPath(); g.arc(64, 64, 42, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 7;
      for (const [x1, y1, x2, y2] of [[64, 6, 64, 36], [64, 92, 64, 122], [6, 64, 36, 64], [92, 64, 122, 64]]) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
      g.fillStyle = colour; g.beginPath(); g.arc(64, 64, 7, 0, Math.PI * 2); g.fill();
      reticleTex[colour] = new T.CanvasTexture(c);
    }
    return new T.Sprite(new T.SpriteMaterial({ map: reticleTex[colour], depthTest: false, transparent: true }));
  }

  // Where a piece is on the table: the middle of its bases
  function pieceCentre(u) {
    const g = pieces[u.id], c = new T.Vector3(), n = { k: 0 };
    if (!g) return new T.Vector3(u.x + 0.5, 0, u.y + 0.5);
    for (const b of g.userData.bases) if (b.visible) { c.x += (b.userData.to ? b.userData.to.x : b.position.x); c.z += (b.userData.to ? b.userData.to.z : b.position.z); n.k++; }
    const to = g.userData.to || { x: g.position.x, z: g.position.z };
    return n.k ? new T.Vector3(to.x + c.x / n.k, 0, to.z + c.z / n.k) : new T.Vector3(u.x + 0.5, 0, u.y + 0.5);
  }

  // The score each die needs, in a red label that reads top to bottom (Steve): "3+", "+1 small target", "+1 long range",
  // then the total, "5+", in big figures
  const labelTex = {};
  // A word bubble: why, row by row, the score in big figures under it, and a pointed tail at the bottom (tailDown) or
  // top, towards the target. The sprite's anchor is the tip of the tail
  function needLabel(n, why = [], tailDown = true) {
    const key = n + '|' + why.join(',') + '|' + tailDown;
    if (!labelTex[key]) {
      const c = document.createElement('canvas'), g = c.getContext('2d');
      // One row for each modifier (Steve: stacked, not all on one line), then the score
      g.font = 'bold 30px Georgia, serif';
      // (no tail of its own, Steve: the long arrow to the target comes out from behind the bubble)
      const tail = 0, row = 36, big = 64, boxH = big + why.length * row + (why.length ? 10 : 0);
      const widest = Math.max(0, ...why.map(w => g.measureText(w).width));
      // Past 6: a Hail Mary (Steve), in words instead of a score
      const hailMary = n > MAX_NEED, scoreText = hailMary ? 'HAIL MARY' : n + '+', scoreFont = hailMary ? 'bold 36px Georgia, serif' : 'bold 48px Georgia, serif';
      g.font = scoreFont;
      const scoreWide = g.measureText(scoreText).width;
      g.font = 'bold 30px Georgia, serif';
      c.width = Math.max(128, Math.ceil(Math.max(widest, scoreWide)) + 36); c.height = boxH + tail + 8;
      const top = tailDown ? 4 : tail + 4, mid = c.width / 2;
      // The bubble and its tail in one shape, with a pale outline
      g.beginPath();
      g.roundRect(4, top, c.width - 8, boxH, 16);
      g.fillStyle = 'rgba(150,25,20,.94)'; g.fill();
      g.lineWidth = 3; g.strokeStyle = 'rgba(255,230,200,.85)'; g.stroke();
      g.textAlign = 'center'; g.textBaseline = 'middle';
      // The rows: the 3+ start, then each +1 (or −1 elite)
      g.font = 'bold 30px Georgia, serif'; g.fillStyle = '#ffd9a0';
      why.forEach((w, k) => g.fillText(w, mid, top + 10 + row / 2 + k * row));
      // A line under them, then the score in big figures
      const scoreY = top + (why.length ? 10 + why.length * row : 0) + big / 2;
      if (why.length) { g.fillStyle = 'rgba(255,230,200,.6)'; g.fillRect(16, scoreY - big / 2 - 2, c.width - 32, 2); }
      g.fillStyle = '#fff4e8'; g.font = scoreFont;
      g.fillText(scoreText, mid, scoreY);
      labelTex[key] = { map: new T.CanvasTexture(c), w: c.width, h: c.height };
    }
    const t = labelTex[key];
    const s = new T.Sprite(new T.SpriteMaterial({ map: t.map, transparent: true, depthTest: false }));
    s.scale.set(0.45 * t.w / 128, 0.45 * t.h / 128, 1);
    s.center.set(0.5, tailDown ? 0 : 1);
    return s;
  }

  // A mortar or artillery line of fire (Steve: an arc): a dashed curve from the gun off the board, the way its rounds fly
  function fireArc(f, target, lit) {
    const to = pieceCentre(target);
    const pts = [];
    for (let k = 0; k <= 30; k++) pts.push(shellAt(f, to, k / 30));
    const arc = new T.Group();
    const line = new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineDashedMaterial({ color: lit ? 0xff5a40 : 0xe8352a, dashSize: 0.08, gapSize: 0.05, transparent: true, opacity: lit ? 1 : 0.75, depthTest: false }));
    line.computeLineDistances();
    arc.add(line);
    // (no beads of light along it now, Steve 2026-12-18: just the dashed line)
    return arc;
  }

  // A word bubble's arrow (Steve: pointy, a triangle, not a line): wide where it leaves the bubble, a point at the target
  function wedge(from, to, width, colour) {
    const dx = to.x - from.x, dz = to.z - from.z, len = Math.hypot(dx, dz) || 1;
    const px = -dz / len * width / 2, pz = dx / len * width / 2;
    const g = new T.BufferGeometry().setFromPoints([new T.Vector3(from.x + px, from.y, from.z + pz), new T.Vector3(from.x - px, from.y, from.z - pz), to]);
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: colour, side: T.DoubleSide, transparent: true, opacity: 0.94, depthTest: false }));
    m.renderOrder = 5;
    return m;
  }

  // Where a target's red cross-hair floats
  const reticleHome = u => { const p = pieceCentre(u), big = u.kind === 'company' || Sim.isTank(u); return new T.Vector3(p.x, big ? 0.62 : 0.5, p.z); };
  // (nudged clear of the cross-hair beside it when two would overlap, Steve: see placeLabels)
  let reticleNudges = new Map();     // target id: how far it is moved, on the table
  const reticleSpot = u => { const home = reticleHome(u), nudge = reticleNudges.get(u.id); return nudge ? home.add(nudge) : home; };

  // The red target nearest the pointer on the screen, within easy reach (a cross-hair over a house can be clicked)
  // reach: how far from a cross-hair, in pixels, a click still picks it
  function targetAt(list, clientX, clientY, reach = 70) {
    const r = renderer.domElement.getBoundingClientRect();
    let best = null, bestD = reach;
    for (const u of list) {
      const p = reticleSpot(u).project(camera);
      const d = Math.hypot(r.left + (p.x + 1) / 2 * r.width - clientX, r.top + (1 - p.y) / 2 * r.height - clientY);
      if (d < bestD) { bestD = d; best = u; }
    }
    return best;
  }

  // The pieces the chosen captain can rally (Steve): a blue ring and a blue cross-hair on each, himself too; a click rallies
  function markRallies(list) {
    for (const u of list) {
      if (!pieces[u.id]) continue;
      const p = pieceCentre(u), big = u.kind === 'company' || Sim.isTank(u);
      const ring = new T.Mesh(new T.RingGeometry(big ? 0.26 : 0.17, big ? 0.32 : 0.22, 48), new T.MeshBasicMaterial({ color: 0x3f8cff, transparent: true, opacity: 0.9, depthWrite: false }));
      at(ring, p.x, 0.008, p.z, -Math.PI / 2, 0, 0); marks.add(ring);
      const r = reticle('#3f8cff'); r.scale.setScalar(big ? 0.62 : 0.5); r.position.copy(reticleSpot(u)); marks.add(r);
    }
  }

  // others: the boxes on the page the score bubbles keep clear of (the grey word bubble, the dice's tags)
  function markTargets(list, hot, others = []) {
    const pulse = 1 + 0.08 * Math.sin(performance.now() / 180);
    // Where each score bubble goes, all together, so none covers another target or another bubble (Steve)
    labelled = list.filter(u => u.needNow);
    placeLabels(labelled, others);
    for (const u of list) {
      const p = pieceCentre(u), big = u.kind === 'company' || Sim.isTank(u), lit = hot && hot.id === u.id;
      const ring = new T.Mesh(new T.RingGeometry(big ? 0.26 : 0.17, big ? 0.32 : 0.22, 48), new T.MeshBasicMaterial({ color: 0xe8352a, transparent: true, opacity: 0.9, depthWrite: false }));
      at(ring, p.x, 0.008, p.z, -Math.PI / 2, 0, 0); marks.add(ring);
      // The cross-hair, bigger under the pointer
      const r = reticle(); r.scale.setScalar((big ? 0.62 : 0.5) * pulse * (lit ? 1.45 : 1)); r.position.copy(reticleSpot(u)); marks.add(r);
      pulsers.push({ sprite: r, size: (big ? 0.62 : 0.5) * (lit ? 1.45 : 1) });
      // Nudged off its piece: a thin red line back down to it, so it is clear whose it is
      if (reticleNudges.has(u.id)) marks.add(new T.Line(new T.BufferGeometry().setFromPoints([reticleSpot(u), new T.Vector3(p.x, 0.02, p.z)]), new T.LineBasicMaterial({ color: 0xe8352a, transparent: true, opacity: 0.8, depthTest: false })));
      // The score and why in a word bubble about three fields away (Steve), so it hides nothing near the target: up the
      // board for a target in the near half, down it for one in the far half, with a line from the tail to the cross-hair
      if (u.needNow) {
        const { farHalf, anchor } = labelAnchor(u);
        const l = needLabel(u.needNow, u.needWhy || [], !farHalf);
        l.position.copy(anchor); l.renderOrder = 6; marks.add(l);
        // The arrow starts behind the middle of the bubble, so it seems to come out of it (Steve)
        marks.add(wedge(bubbleMiddle(l, anchor, farHalf), reticleSpot(u), 0.22, lit ? 0xc0261c : 0x961914));
      }
    }
  }

  // Where a target's score bubble sits: wherever placeLabels put it this frame, otherwise about three fields up the board
  // from a target in the near half, down it in the far half
  let labelPlaces = new Map();       // target id → { anchor, farHalf }
  function labelAnchor(u) {
    if (labelPlaces.has(u.id)) return labelPlaces.get(u.id);
    const p = pieceCentre(u), farHalf = u.y < ROWS / 2;
    return { farHalf, anchor: new T.Vector3(p.x, 0.3, Math.max(0.4, Math.min(ROWS - 0.4, p.z + (farHalf ? 2.6 : -2.6)))) };
  }

  // The middle of a bubble on the table, from its anchor (the edge nearest its target)
  function bubbleMiddle(l, anchor, farHalf) {
    camera.updateMatrixWorld();
    const up = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    return anchor.clone().addScaledVector(up, l.scale.y * 0.5 * (farHalf ? -1 : 1));
  }

  // The box a word bubble or a tag covers on the page. It faces the camera: it spreads along the camera's right and up
  // from its position, which is its `center` (0 to 1 across and up it)
  function spriteBox(sprite) {
    camera.updateMatrixWorld();
    const right = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), up = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    const corners = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => {
      const across = (a - sprite.center.x) * sprite.scale.x;
      const high = (b - sprite.center.y) * sprite.scale.y;
      return sprite.position.clone().addScaledVector(right, across).addScaledVector(up, high);
    });
    const pts = corners.map(v => screenPoint(v.x, v.z, v.y));
    const xs = pts.map(q => q.x), ys = pts.map(q => q.y);
    return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  }

  // The box a score bubble covers on the page, from its tail's spot (farHalf: the bubble hangs below its tail)
  function bubbleBox(u, anchor, farHalf) {
    const l = needLabel(u.needNow, u.needWhy || [], !farHalf);
    l.position.copy(anchor);
    const box = spriteBox(l);
    l.material.dispose();
    return box;
  }

  // The targets whose red score bubbles are on the table now, so the menu and the hover box can keep clear of them
  let labelled = [];
  const shownLabels = () => labelled.filter(u => u.x !== null);

  // The dice on the screen (Steve: their tags covered the red bubbles): a box for each throw
  function diceTagBoxes() {
    return Hud.boxes();
  }

  // The box a target's score bubble covers on the page, so the piece menu can keep clear of it
  function labelBox(u) {
    const { farHalf, anchor } = labelAnchor(u);
    return bubbleBox(u, anchor, farHalf);
  }

  // Place every target's bubble so neither it nor its arrow covers another target (Steve), no two arrows cross and it
  // stays on the screen (see Labels). The spots to try ring each target, near first. Worked out once for each set of
  // targets, not every frame
  const LABEL_RINGS = [1.1, 1.6, 2.2, 2.9, 3.6];
  const LABEL_ANGLES = 16;
  let labelKey = '', labelReport = null;
  function placeLabels(list, others = []) {
    if (!list.length) { labelPlaces = new Map(); reticleNudges = new Map(); labelKey = ''; labelReport = null; return; }
    const r = renderer.domElement.getBoundingClientRect();
    const key = [r.width, r.height, ...list.map(u => { const p = pieceCentre(u); return [u.id, p.x.toFixed(2), p.z.toFixed(2), u.needNow, (u.needWhy || []).join('/')].join(':'); }), ...others.map(b => [b.x, b.y, b.w, b.h].map(Math.round).join(','))].join('|');
    if (key === labelKey) return;
    labelKey = key;
    camera.updateMatrixWorld();
    const right = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), up = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    // First the cross-hairs, nudged apart where they would overlap (see Labels.spread)
    reticleNudges = new Map();
    const sized = list.map(u => {
      const spot = reticleHome(u), p = pieceCentre(u), big = u.kind === 'company' || Sim.isTank(u), world = big ? 0.3 : 0.24;
      const aim = screenPoint(spot.x, spot.z, spot.y), across = spot.clone().addScaledVector(right, world), edge = screenPoint(across.x, across.z, across.y);
      const radius = Math.hypot(edge.x - aim.x, edge.y - aim.y), base = screenPoint(p.x, p.z, 0);
      return { x: aim.x, y: aim.y, r: radius, base: { x: base.x, y: base.y, r: radius }, perPixel: world / radius };
    });
    Labels.spread(sized).forEach((m, i) => {
      if (Math.hypot(m.dx, m.dy) < 0.5) return;
      // Pixels on the page to a move on the table: across and up the screen (the page's y runs down)
      reticleNudges.set(list[i].id, right.clone().multiplyScalar(m.dx * sized[i].perPixel).addScaledVector(up, -m.dy * sized[i].perPixel));
    });
    const items = list.map((u, n) => {
      const p = pieceCentre(u), spot = reticleSpot(u), radius = sized[n].r;
      const aim = screenPoint(spot.x, spot.z, spot.y);
      // The target on the page: its cross-hair and the ring round its base, each a circle
      const base = sized[n].base;
      const circles = [{ x: aim.x, y: aim.y, r: radius }, { x: base.x, y: base.y, r: radius }];
      // The spots round it
      const options = [];
      for (const ring of LABEL_RINGS) for (let k = 0; k < LABEL_ANGLES; k++) {
        const angle = k / LABEL_ANGLES * Math.PI * 2;
        const anchor = new T.Vector3(Math.max(-0.6, Math.min(COLS + 0.6, p.x + ring * Math.cos(angle))), 0.3, Math.max(-0.9, Math.min(ROWS - 0.2, p.z + ring * Math.sin(angle))));
        // (a bubble below its target on the screen hangs down from its edge, one above stands on it)
        const farHalf = anchor.z > p.z;
        const box = bubbleBox(u, anchor, farHalf);
        options.push({ anchor, farHalf, box, mid: { x: box.x + box.w / 2, y: box.y + box.h / 2 } });
      }
      return { id: u.id, aim, circles, options };
    });
    const chosen = Labels.place(items, { x: r.left, y: r.top, w: r.width, h: r.height }, others);
    labelPlaces = new Map();
    items.forEach((item, i) => { const o = item.options[chosen[i]]; labelPlaces.set(item.id, { anchor: o.anchor, farHalf: o.farHalf }); });
    labelReport = Labels.problems(items, chosen);
  }

  // ---------- Shooting on the table ----------
  // Each new shot plays once: a muzzle flash at the shooter, then tracers (rifles a few, machine guns a stream) or one
  // glowing shell (tanks and guns) or a rocket trail flying to the target; where it lands, dust and sparks for bullets,
  // a bright strike on armour, or a high-explosive burst with smoke when a gun fires on men. Artillery and mortars burst only
  // ---------- Fireworks (Steve: Paris liberated) ----------
  // Rockets going up over the Eiffel Tower and bursting into stars in the colours of the French flag, then falling and
  // fading. Each rocket: when it goes up, where it bursts, its stars flying out
  let fireworks = null;
  const FIREWORK = { rise: 1.1, burstHigh: [3.2, 4.2], stars: 36, starLife: 1.8, speed: 0.9, fall: 0.6, every: 0.6 };
  const FIREWORK_COLOURS = ['rgba(60,110,255,1)', 'rgba(255,255,255,1)', 'rgba(255,60,50,1)', 'rgba(255,215,90,1)'];
  function startFireworks(x, z, seconds) {
    endFireworks();
    const group = new T.Group();
    scene.add(group);
    const t0 = performance.now() / 1000;
    const rockets = [];
    for (let k = 0; k < seconds / FIREWORK.every; k++) {
      const colour = FIREWORK_COLOURS[k % FIREWORK_COLOURS.length];
      const burst = new T.Vector3(x + (Math.random() - 0.5) * 2.4, FIREWORK.burstHigh[0] + Math.random() * (FIREWORK.burstHigh[1] - FIREWORK.burstHigh[0]), z + (Math.random() - 0.5) * 1.2);
      const trail = glow('rgba(255,220,150,1)');
      trail.scale.setScalar(0.12);
      trail.visible = false;
      group.add(trail);
      const stars = [];
      for (let i = 0; i < FIREWORK.stars; i++) {
        // A direction on a sphere
        const up = Math.random() * 2 - 1, round = Math.random() * Math.PI * 2, flat = Math.sqrt(1 - up * up);
        const s = glow(colour);
        s.visible = false;
        group.add(s);
        stars.push({ sprite: s, dir: new T.Vector3(flat * Math.cos(round), up, flat * Math.sin(round)).multiplyScalar(FIREWORK.speed * (0.7 + Math.random() * 0.3)) });
      }
      rockets.push({ start: t0 + k * FIREWORK.every + Math.random() * 0.3, from: new T.Vector3(x, 0.2, z), burst, trail, stars });
    }
    fireworks = { group, rockets, until: t0 + seconds + FIREWORK.rise + FIREWORK.starLife };
  }
  function endFireworks() {
    if (!fireworks) return;
    scene.remove(fireworks.group);
    freeObject(fireworks.group);
    fireworks = null;
  }
  // Move them on; true while any are still in the sky
  function moveFireworks(now) {
    if (!fireworks) return false;
    const t = now / 1000;
    if (t > fireworks.until) { endFireworks(); return false; }
    for (const r of fireworks.rockets) {
      const age = t - r.start;
      // Going up: a spark on its way to where it bursts
      const rising = age >= 0 && age < FIREWORK.rise;
      r.trail.visible = rising;
      if (rising) r.trail.position.lerpVectors(r.from, r.burst, age / FIREWORK.rise);
      // Burst: the stars fly out, drop and fade
      const after = age - FIREWORK.rise;
      const shining = after >= 0 && after < FIREWORK.starLife;
      for (const s of r.stars) {
        s.sprite.visible = shining;
        if (!shining) continue;
        const slow = 1 - Math.exp(-after * 2.2);
        s.sprite.position.copy(r.burst).addScaledVector(s.dir, slow);
        s.sprite.position.y -= FIREWORK.fall * after * after;
        const fade = 1 - after / FIREWORK.starLife;
        s.sprite.material.opacity = fade;
        s.sprite.scale.setScalar(0.09 + 0.05 * fade);
      }
    }
    return true;
  }

  const glowTex = {};
  function glow(colour) {
    if (!glowTex[colour]) {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, colour); r.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = r; g.fillRect(0, 0, 64, 64);
      glowTex[colour] = new T.CanvasTexture(c);
    }
    return new T.Sprite(new T.SpriteMaterial({ map: glowTex[colour], transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
  }
  const smokeTex = (() => { let t = null; return () => {
    if (!t) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 4, 32, 32, 32); r.addColorStop(0, 'rgba(110,104,96,.9)'); r.addColorStop(1, 'rgba(110,104,96,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); t = new T.CanvasTexture(c); }
    return t; }; })();

  // Words floating up off a target: a canvas label on a sprite, drawn once for each word and colour
  const wordTex = {};
  function word(text, colour, big) {
    const key = text + colour + big;
    if (!wordTex[key]) {
      // The canvas as wide as the words need (long ones like "Tank knocked out" were clipped), never narrower than 512
      const font = `bold ${big ? 74 : 60}px Georgia, serif`;
      const c = document.createElement('canvas'), g = c.getContext('2d');
      g.font = font;
      c.width = Math.max(512, Math.ceil(g.measureText(text).width) + 40); c.height = 128;
      g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 12; g.strokeStyle = 'rgba(20,14,8,.85)'; g.strokeText(text, c.width / 2, 66);
      g.fillStyle = colour; g.fillText(text, c.width / 2, 66);
      wordTex[key] = { map: new T.CanvasTexture(c), wide: c.width / 512 };
    }
    const t = wordTex[key], size = big ? 1.05 : 0.78;
    const s = new T.Sprite(new T.SpriteMaterial({ map: t.map, transparent: true, depthTest: false }));
    s.scale.set(size * t.wide, size / 4, 1);
    return s;
  }
  // Words about a piece: how long they show (seconds) and their colour
  const SAY_FOR = 2.6;
  const SAY_READ = 1000;             // ms before anything else happens, so they can be read
  const SAY_COLOUR = { ambush: '#ffe45c', cover: '#8fd3ff', skip: '#d8d2c4', hold: '#d8d2c4', stuck: '#ffb04a' };
  let wordsReadAt = -Infinity;       // words that came up before this have been read (performance.now())
  // How long until the words on the table have been read, in ms (a rally's too)
  function wordsLeft() {
    const started = shots.filter(s => s.f.kind === 'say' || s.f.kind === 'rally').map(s => s.t0).filter(t0 => t0 > wordsReadAt);
    if (!started.length) return 0;
    return Math.max(0, Math.max(...started) + SAY_READ - performance.now());
  }
  // Where words about a piece, or a gun off the board, stand this moment
  function sayingSpot(f) {
    if (f.gun) return new T.Vector3(GUNS[f.side][f.gun].x, 0, GUNS[f.side][f.gun].z);
    return liveCentre(f.to.id);
  }
  // Words about a piece out of sight (the captain rallying one a few fields away): the camera goes over to it
  function bringIntoView(f) {
    // Going with a piece on the move already, or the piece isn't on the table
    if (following || (!f.gun && !pieces[f.to.id])) return;
    const spot = sayingSpot(f);
    if (!inView(spot)) closeInOn(spot.x, spot.z);
  }
  // One frame of them: over the piece as it is now (still on its way, they go with it), rising slowly, fading at the end
  function sayOver(add, f, t) {
    // Where the piece (or the gun) stands this moment
    const spot = sayingSpot(f);
    // The words, in the colour for what they say
    const w = add(word(f.text, SAY_COLOUR[f.what] || '#f0e8d6', true));
    // Full strength until the last half second
    w.material.opacity = Math.min(1, 2 * (SAY_FOR - t));
    // A little over the piece, rising. Under fire they go higher, clear of the words for the shot
    const height = f.underFire ? 1.05 : 0.5;
    w.position.set(spot.x, height + t * 0.15, spot.z);
  }
  // The middle of a piece where it is drawn this moment (pieceCentre gives where it is going)
  function liveCentre(id) {
    const g = pieces[id];
    // Its bases' middle, from the piece's own place
    const bases = g.userData.bases.filter(b => b.visible);
    const sum = bases.reduce((c, b) => ({ x: c.x + b.position.x, z: c.z + b.position.z }), { x: 0, z: 0 });
    const n = Math.max(1, bases.length);
    return new T.Vector3(g.position.x + sum.x / n, 0, g.position.z + sum.z / n);
  }
  const RESULT_COLOUR = { 'Missed': '#d8d2c4', 'No effect': '#e6d29a', 'Shaken': '#ffb04a', 'Section lost': '#ff6a50', 'Tank knocked out': '#ff6a50', 'Wiped out': '#ff3b2e', 'Destroyed': '#ff3b2e' };

  let shots = [];              // effects playing: { fx, t0 }
  // A piece hit keeps its look until the shot at it lands (Steve): piece id → { until, count, visible }
  const held = {};
  function holding(id) {
    const h = held[id];
    if (!h) return null;
    if (performance.now() < h.until) return h;
    delete held[id];
    return null;
  }
  // How many bases of a piece to show: what it had until the shot lands, then what it has. In hand to hand, a base
  // goes at each blow that takes it (steps: the times they go)
  const shownStrength = u => {
    const h = holding(u.id);
    if (!h) return u.platoons;
    const now = performance.now();
    const gone = h.steps ? h.steps.filter(t => now >= t).length : 0;
    return Math.max(0, h.count - gone);
  };

  // Hand to hand on the table (Steve): each blow in turn, MELEE_BLOW seconds apart. The striking side's bases lunge at
  // the other side, Hit! or Miss rises over the other side for each die, and each base a hit takes drops away
  const MELEE_BLOW = 1.1;            // seconds for each side's blow
  const MELEE_LAND = 0.45;           // when in its blow the hits land
  // A blow of Molotov cocktails is slower (Steve, 2026-11-21: they flew too fast to see): the bottles lob over for
  // longer, land later, and the next blow waits for the fire
  const MOLOTOV_BLOW = 2.4;          // seconds for a blow of bottles
  const MOLOTOV_LAND = 1.15;         // when in it the first bottle lands
  const MOLOTOV_GAP = 0.14;          // seconds between one bottle landing and the next
  // How long a blow takes, when in it its hits land, and the gap between one die's hit and the next
  const blowLength = b => (b.molotov ? MOLOTOV_BLOW : MELEE_BLOW);
  const blowLand = b => (b.molotov ? MOLOTOV_LAND : MELEE_LAND);
  const dieGap = b => (b.molotov ? MOLOTOV_GAP : 0.07);
  // When blow k of a fight starts, in seconds from the fight's start: after every blow before it
  const blowStart = (f, k) => f.strikes.slice(0, k).reduce((n, b) => n + blowLength(b), 0);
  // How long the whole fight takes
  const fightLength = f => blowStart(f, f.strikes.length);
  // Until when the fights on the table are still being shown (the page waits for them before the next token)
  let meleeUntil = 0;
  function busyFor() { return settledIn(); }
  // How long until every shot on the table has landed and every fight is shown (Steve: the game's end waits for it)
  function settledIn() {
    const untils = Object.values(held).map(h => h.until);
    // (an airdrop too, until it is down)
    const latest = Math.max(meleeUntil, flightUntil, dropUntil, ...untils);
    return Math.max(0, latest - performance.now());
  }

  function startMelee(st, f, t0) {
    // When each piece loses each base, from the blows in order
    const steps = {};
    f.strikes.forEach((b, k) => b.losses.forEach((id, j) => (steps[id] = steps[id] || []).push(t0 + (blowStart(f, k) + blowLand(b) + j * 0.08) * 1000)));
    const end = t0 + fightLength(f) * 1000;
    meleeUntil = Math.max(meleeUntil, end + 300);
    // Everyone in the fight keeps the bases they started with until each is taken, and stays on the table till then
    for (const id of Object.keys(f.before)) {
      const times = steps[id] || [];
      held[id] = { until: times.length && times.length >= f.before[id] ? times[times.length - 1] + 1 : end, count: f.before[id], visible: true, steps: times, shocked: shockShown(id) };
    }
    // The sounds of each blow: rifles and the thud of blows, a tank's gun for a tank (the 88, an anti-tank rifle too, Steve
    // 2026-11-21: a boom, not a rifle's crack)
    f.strikes.forEach((b, k) => {
      const wait = (t0 - performance.now()) / 1000 + blowStart(f, k);
      // Molotov cocktails (Steve, 2026-11-21: no shot): each bottle smashing as it lands, and a hit catching light
      if (b.molotov) { molotovSounds(b, wait); return; }
      const sound = meleeSound(st, b);
      Sound.play(sound, wait);
      // (a gun's round lands with a burst)
      if (b.losses.length) Sound.play(sound === 'rocket' ? 'he' : 'bullets', wait + blowLand(b));
    });
  }

  // A blow of Molotov cocktails heard: each bottle's glass breaking as it lands (when the picture shows it), and the
  // whoosh of the petrol catching on the ones that hit
  function molotovSounds(b, wait) {
    b.faces.slice(0, 9).forEach((r, i) => {
      // (when it lands: see playMolotovs)
      const lands = wait + blowLand(b) - 0.1 + i * dieGap(b);
      Sound.play('glass', lands);
      if (r.hit) Sound.play('flames', lands + 0.04);
    });
  }

  // The sound of one blow in hand to hand: a boom if any of those striking has a gun, otherwise rifles
  function meleeSound(st, blow) {
    // Everyone who struck this blow
    const strikers = blow.strikers.map(id => Sim.unitById(st, id)).filter(Boolean);
    // Any gun among them: its boom
    const gun = strikers.some(u => Sim.soundOf(u) === 'rocket');
    return gun ? 'rocket' : 'rifle';
  }

  // Draw one fight's blows at time t (seconds since it began)
  function playMelee(f, t, add) {
    // Molotov cocktails at tanks (Steve, 2026-11-21): bottles thrown, and fire on the tank or the ground, which burns on
    // past the end of the blow
    f.strikes.forEach((b, k) => { if (b.molotov) playMolotovs(f, b, t - blowStart(f, k), add); });
    f.strikes.forEach((b, k) => {
      const bt = t - blowStart(f, k);
      if (bt < 0 || bt > blowLength(b)) return;
      // Where the other side is: the middle of its pieces' bases
      const spots = b.victims.filter(id => pieces[id]).map(id => pieceCentre({ id, x: f.x, y: f.y }));
      if (!spots.length) return;
      const aim = spots.reduce((a, p) => a.add(p), new T.Vector3()).multiplyScalar(1 / spots.length);
      // The lunge: out and back in the first part of the blow
      const lunge = bt < 0.5 ? Math.sin(bt / 0.5 * Math.PI) * 0.16 : 0;
      for (const id of b.strikers) {
        const g = pieces[id];
        if (!g) continue;
        for (const base of g.userData.bases) {
          if (!base.visible || !base.userData.to) continue;
          // (from where it really is: in among them, Steve 2026-11-22)
          const wx = g.position.x + base.userData.to.x, wz = g.position.z + base.userData.to.z;
          const d = new T.Vector3(aim.x - wx, 0, aim.z - wz);
          if (d.length() < 0.001) continue;
          d.normalize();
          base.position.x = base.userData.to.x + d.x * lunge; base.position.z = base.userData.to.z + d.z * lunge;
        }
      }
      // Hit! or Miss for each die, rising over the other side one after another
      b.faces.slice(0, 9).forEach((r, i) => {
        const wt = bt - blowLand(b) + 0.1 - i * dieGap(b);
        if (wt < 0 || wt > 0.9) return;
        const w = add(word(r.hit ? 'Hit!' : 'Miss', r.hit ? '#ffcf6a' : '#cfcac0', false));
        w.material.opacity = Math.min(1, 2.5 * (0.9 - wt));
        w.position.set(aim.x + ((i % 3) - 1) * 0.28, 0.38 + wt * 0.4 + Math.floor(i / 3) * 0.12, aim.z);
      });
      // A puff of dust where the blows land
      if (bt > blowLand(b) - 0.1 && bt < blowLand(b) + 0.5) {
        const dt2 = bt - (blowLand(b) - 0.1);
        const d = add(new T.Sprite(new T.SpriteMaterial({ map: smokeTex(), color: 0x8a7a5a, transparent: true, depthWrite: false, opacity: 0.5 - dt2 * 0.8 })));
        d.scale.setScalar(0.2 + dt2 * 0.4); d.position.set(aim.x, 0.08, aim.z);
      }
    });
    // At the end, who won, over the field
    const tEnd = t - fightLength(f);
    if (tEnd >= 0 && tEnd < 1.6) {
      const ours = f.side === playerSide;
      const text = f.won ? (ours ? 'Field taken!' : 'Overrun!') : (ours ? 'Charge beaten' : 'Charge beaten off');
      const w = add(word(text, f.won === ours ? '#9fe08a' : '#ff6a50', true));
      w.material.opacity = Math.min(1, 2 * (1.6 - tEnd));
      w.position.set(f.x + 0.5, 0.75 + tEnd * 0.15, f.y + 0.5);
    }
  }
  // A blow of Molotov cocktails at time bt into it (seconds): one bottle for each die, thrown in turn from the
  // attacker's bases in a high arc onto the tank, its rag alight. A hit bursts into flame over the tank, with black
  // smoke; a miss smashes on the ground beside it in a smaller fire
  const MOLOTOV_FLIGHT = 1.0;                     // seconds a bottle is in the air (Steve: slower, to be seen)
  const MOLOTOV_BURN = { hit: 2.4, miss: 1.4 };   // seconds its fire burns (Steve: more flame)
  const MOLOTOV_TAIL = 14;                        // glows in a flying bottle's comet tail (Steve)
  function playMolotovs(f, b, bt, add) {
    // Nothing yet, or all burnt out
    if (bt < 0 || bt > MOLOTOV_BLOW + MOLOTOV_BURN.hit + 0.3) return;
    // Where the tank is
    const spots = b.victims.filter(id => pieces[id]).map(id => pieceCentre({ id, x: f.x, y: f.y }));
    if (!spots.length) return;
    const tank = spots.reduce((a, p) => a.add(p), new T.Vector3()).multiplyScalar(1 / spots.length);
    // Who throws: each of the attacker's bases on the table, in turn
    const throwers = moloThrowers(b);
    if (!throwers.length) return;
    b.faces.slice(0, 9).forEach((r, i) => {
      // When this bottle lands (with the Hit! or Miss over the tank) and when it was thrown
      const lands = MOLOTOV_LAND - 0.1 + i * MOLOTOV_GAP;
      const thrown = lands - MOLOTOV_FLIGHT;
      // Where it lands: on the tank if it hits, on the ground beside it if not, a little apart for each bottle
      const side = (i % 2 ? 1 : -1) * (0.05 + (i % 3) * 0.04);
      const to = new T.Vector3(tank.x + side, 0, tank.z + (r.hit ? side * 0.5 : 0.24 + (i % 3) * 0.05));
      const from = throwers[i % throwers.length];
      if (bt >= thrown && bt < lands) moloBottle(add, from, to, (bt - thrown) / MOLOTOV_FLIGHT);
      if (bt >= lands) moloFire(add, to, bt - lands, r.hit, i);
    });
  }

  // How long a fight waits before its first blow (Steve, 2026-11-22: Molotovs were thrown, and fights fought, from a
  // field away): the time for the attacker to run from where the table has it, field by field, into the field it
  // charges (FIELD_TIME a field), and settle there
  const CHARGE_SETTLE = 0.2;         // seconds for the men to settle in among them
  const CHARGE_IN = 0.3;             // with nobody to run up to: how far into the field it stands, from its edge
  // How far a piece's middle is from its edge, for standing right up against the other side: a platoon or a tank, a
  // team or the captain
  const CHARGE_REACH = { big: 0.22, small: 0.13 };
  function chargeRun(f) {
    const g = pieces[f.attacker];
    if (!g || !g.userData.field) return 0;
    // From the field the table has it in, to the one it charged from, then one more into the fight
    const [x, y] = g.userData.field.split(',').map(Number);
    const fields = Math.abs(x - f.from.x) + Math.abs(y - f.from.y) + 1;
    return fields * FIELD_TIME.men + CHARGE_SETTLE;
  }

  // The attacker in a fight runs into the field it charged, right up against the other side (Steve, 2026-11-22: all
  // hand to hand with the two right next to each other), and stays there until the fight is over (g.userData.engage,
  // from startShots); then it goes where the fight leaves it: on into the field if it won, back to its own field if
  // not. Climbing over a hedge on the way in and back
  function runInToFight(st, g) {
    const e = g.userData.engage;
    g.userData.engage = null;
    const to = g.userData.to;
    if (!to) return;
    // Its place in a field, as the table has it arranged now
    const offX = to.x - Math.floor(to.x), offZ = to.z - Math.floor(to.z);
    // Where it fights
    const spot = fightSpot(st, g, e, offX, offZ);
    const fight = { x: spot.x, z: spot.z, y: 0, holdUntil: e.until };
    // Won, it is already on its way into the field (with its own climb over any hedge)
    const wonIn = Math.floor(to.x) === e.x && Math.floor(to.z) === e.y;
    // Over a hedge between the two fields: up and over it at the edge
    const over = Sim.hedge(st, e.from.x, e.from.y, e.x, e.y) ? hedgeHop(e.from, e, offX, offZ) : [];
    const way = g.userData.way || [];
    if (!wonIn) way.push(...over);
    way.push(fight);
    // Not won: back over the hedge to its own field
    if (!wonIn) way.push(...over.slice().reverse());
    g.userData.way = way;
  }

  // Where the attacker's piece stands (its origin) to fight: its middle right up against the middle of the other side,
  // coming at them from its place in the field it charged from. With none of them on the table, CHARGE_IN inside the
  // field, from the edge it came over, keeping its place along it
  function fightSpot(st, g, e, offX, offZ) {
    // Its own middle, from its origin: the middle of its bases
    const mine = middleOfBases(g);
    // The other side's middle: the middle of each defender still on the table, together
    const ids = (e.defenders || []).filter(id => pieces[id]);
    if (!ids.length || !mine) {
      const into = (from, at, off) => (at > from ? at + CHARGE_IN : at < from ? at + 1 - CHARGE_IN : at + off);
      return { x: into(e.from.x, e.x, offX), z: into(e.from.y, e.y, offZ) };
    }
    const spots = ids.map(id => pieceCentre({ id, x: e.x, y: e.y }));
    const them = { x: spots.reduce((n, p) => n + p.x, 0) / spots.length, z: spots.reduce((n, p) => n + p.z, 0) / spots.length };
    // Where it comes from: its middle in the field it charged from
    const start = { x: e.from.x + offX + mine.x, z: e.from.y + offZ + mine.z };
    // The way it comes at them
    let dx = them.x - start.x, dz = them.z - start.z;
    const length = Math.hypot(dx, dz) || 1;
    dx /= length; dz /= length;
    // How far apart the two middles are, standing right up against each other
    const apart = reachOf(Sim.unitById(st, e.attacker)) + Math.max(...ids.map(id => reachOf(Sim.unitById(st, id))));
    // Its middle that far short of theirs, so its origin there less its own middle
    return { x: them.x - dx * apart - mine.x, z: them.z - dz * apart - mine.z };
  }

  // The middle of a piece's bases on the table, from its origin; null with none showing
  function middleOfBases(g) {
    const shown = (g.userData.bases || []).filter(b => b.visible && b.userData.to);
    if (!shown.length) return null;
    const x = shown.reduce((n, b) => n + b.userData.to.x, 0) / shown.length;
    const z = shown.reduce((n, b) => n + b.userData.to.z, 0) / shown.length;
    return { x, z };
  }

  // How far a piece's middle is from its edge (CHARGE_REACH)
  function reachOf(u) {
    const big = !u || u.kind === 'company' || Sim.isTank(u);
    return big ? CHARGE_REACH.big : CHARGE_REACH.small;
  }

  // The two points where men climb over the hedge between field a and field b, keeping their place offX, offZ
  function hedgeHop(a, b, offX, offZ) {
    const ex = (a.x + b.x) / 2 + offX, ez = (a.y + b.y) / 2 + offZ;
    const dx = (b.x - a.x) * 0.12, dz = (b.y - a.y) * 0.12;
    return [{ x: ex - dx, z: ez - dz, y: 0.14 }, { x: ex + dx, z: ez + dz, y: 0.14 }];
  }

  // The world positions of the bases throwing a blow's bottles: where each base really is on the table this frame
  function moloThrowers(b) {
    const out = [];
    for (const id of b.strikers) {
      const g = pieces[id];
      if (!g) continue;
      for (const base of g.userData.bases) {
        if (!base.visible || !base.userData.to) continue;
        out.push(new T.Vector3(g.position.x + base.position.x, 0.06, g.position.z + base.position.z));
      }
    }
    return out;
  }

  // A bottle in flight, p from 0 (thrown) to 1 (landing): the dark glass and its burning rag, tumbling up and over
  function moloBottle(add, from, to, p) {
    const x = T.MathUtils.lerp(from.x, to.x, p), z = T.MathUtils.lerp(from.z, to.z, p);
    // (a high lob: up and down again)
    const y = T.MathUtils.lerp(from.y, 0.1, p) + 0.45 * Math.sin(p * Math.PI);
    const glass = add(new T.Sprite(new T.SpriteMaterial({ color: 0x2f4a2a, transparent: true, opacity: 0.95, depthWrite: false })));
    glass.scale.set(0.026, 0.06, 1);
    glass.material.rotation = p * 9;
    glass.position.set(x, y, z);
    // The burning rag, like a comet (Steve, 2026-11-21: red and orange like the flames, with a tail; then more red): a red-orange
    // head with a tongue of flame, and a long tail streaming back along the way it came, orange near the bottle,
    // turning red and fading as it thins out
    const rag = add(glow('rgba(255,75,18,1)'));
    rag.scale.setScalar(0.12 + 0.03 * Math.sin(p * 40));
    rag.position.set(x, y + 0.03, z);
    const maps = Fire.flameMaps();
    const tongue = add(new T.Sprite(new T.SpriteMaterial({ map: maps[Math.floor(p * 12) % maps.length], color: 0xff3412, transparent: true, depthWrite: false, toneMapped: false, blending: T.AdditiveBlending })));
    tongue.scale.set(0.05, 0.1, 1);
    tongue.position.set(x, y + 0.07, z);
    // The tail: for each step back along the lob, a smaller, redder, fainter glow
    for (let k = 1; k <= MOLOTOV_TAIL; k++) {
      const q = p - k * 0.018;
      if (q < 0) break;
      const back = k / MOLOTOV_TAIL;
      const tail = add(glow(back < 0.25 ? 'rgba(255,95,22,1)' : back < 0.6 ? 'rgba(240,45,14,1)' : 'rgba(195,18,8,1)'));
      tail.material.opacity = 1 - back * 0.85;
      tail.scale.setScalar(0.1 * (1 - back * 0.8));
      tail.position.set(T.MathUtils.lerp(from.x, to.x, q), T.MathUtils.lerp(from.y, 0.1, q) + 0.45 * Math.sin(q * Math.PI) + 0.03, T.MathUtils.lerp(from.z, to.z, q));
    }
  }

  // Its fire, lt seconds after it landed: a flash, tongues of flame licking up and dying down, black smoke rising
  function moloFire(add, to, lt, hit, i) {
    const burn = hit ? MOLOTOV_BURN.hit : MOLOTOV_BURN.miss;
    if (lt > burn) return;
    const size = hit ? 1.4 : 0.85;
    // The flash of the burst
    if (lt < 0.2) { const fl = add(glow('rgba(255,210,120,1)')); fl.material.depthTest = false; fl.scale.setScalar(0.6 * size); fl.position.set(to.x, 0.1, to.z); }
    // How strong it burns: up quickly, then dying away
    const strength = Math.min(1, lt / 0.15) * (1 - lt / burn);
    // Tongues of flame, each flickering on its own
    const maps = Fire.flameMaps();
    const tongues = hit ? 8 : 4;
    for (let k = 0; k < tongues; k++) {
      const flicker = 0.8 + 0.2 * Math.sin(lt * 23 + k * 2.1 + i);
      const tongue = add(new T.Sprite(new T.SpriteMaterial({ map: maps[(k + i) % maps.length], transparent: true, depthWrite: false, toneMapped: false, blending: T.AdditiveBlending })));
      const h = 0.26 * size * strength * flicker * (k % 3 === 0 ? 1.25 : 1);
      tongue.scale.set(h * 0.55, h, 1);
      // (hits sit up on the hull, spreading over it, misses on the ground)
      const low = hit ? 0.1 : 0.02;
      tongue.position.set(to.x + (k - (tongues - 1) / 2) * 0.04 * size, low + h / 2, to.z + ((k % 3) - 1) * 0.04 * size);
    }
    // A warm glow under it
    const warm = add(glow('rgba(255,110,30,1)'));
    warm.scale.setScalar(0.4 * size * strength);
    warm.position.set(to.x, hit ? 0.12 : 0.03, to.z);
    // Black smoke, rising and spreading
    for (let k = 0; k < 5; k++) {
      const age = lt - k * 0.25;
      if (age < 0) continue;
      const puff = add(new T.Sprite(new T.SpriteMaterial({ map: Fire.smokeMap(), transparent: true, depthWrite: false, opacity: 0.55 * (1 - lt / burn) })));
      puff.scale.setScalar((0.08 + age * 0.18) * size);
      puff.position.set(to.x + age * 0.04, (hit ? 0.2 : 0.08) + age * 0.35, to.z - age * 0.03);
    }
  }

  const seenFx = new WeakSet();

  // Tanks (Steve): they turn onto the target first, then each tank fires one shell, one after the other
  const TANK_TURN_RATE = 3;          // how fast a tank turns (higher is quicker; everything else glides at 6)
  const TANK_TURN = 0.9;             // seconds a tank takes to swing round before it fires
  const MEN_TURN = 0.35;             // seconds men on foot take to turn round before they fire
  const TANK_GAP = 0.45;             // seconds between the two tanks' shells
  // Seconds between one round of a shot and the next: each tank's shell in turn, an MG's burst, a platoon's rifles
  const roundGap = f => (f.weapon === 'gun' ? TANK_GAP : f.weapon === 'mg' ? 0.06 : 0.05);
  // How many rounds a shot sends (one from each base, five from an MG), as counted when it is fired
  const roundsOf = f => (f.weapon === 'mg' ? 5 : Math.max(1, f.bases || 1));

  // An ambush on a piece on the move (Steve: it moved, then was shot, out of order): the shot waits until the piece has
  // got to where it was seen. The rules have worked it all out at once; this only puts it on the table in order
  const FIELD_TIME = { men: 0.5, tank: 0.7 };   // seconds to cross a field, a little over, so it gets there first
  const STOP_AFTER_LANDING = 350;               // how long it stays there after the shot lands, in milliseconds
  let stopsNow = new Map();                     // this batch of shots: piece id → { n, delay, until }

  // When the shot at a piece on the move should go, in seconds from now, and which field along its way that is
  function ambushStop(st, f) {
    const none = { delay: 0 };
    const g = f.midMove && f.to && pieces[f.to.id];
    const u = g && st.units.find(o => o.id === f.to.id);
    if (!u || !g.userData.field) return none;
    const [fromX, fromY] = g.userData.field.split(',').map(Number);
    const seen = { x: f.x, y: f.y };
    const dead = u.x === null;
    // The fields it goes through: to where it now stands, or, killed on the way, to where it was seen
    const fields = dead ? [{ x: fromX, y: fromY }, seen] : [{ x: fromX, y: fromY }, ...(u.trail || []), { x: u.x, y: u.y }];
    const n = Math.max(0, fields.findIndex(p => p.x === seen.x && p.y === seen.y));
    // Killed on the way: it still goes there, to be shot where it was seen
    if (dead && n > 0) {
      const to = g.userData.to;
      g.userData.to = { x: to.x + seen.x - fromX, z: to.z + seen.y - fromY, ry: to.ry };
    }
    const perField = Sim.isTank(u) ? FIELD_TIME.tank : FIELD_TIME.men;
    const before = stopsNow.get(u.id);
    let delay = n * perField;
    if (before) delay = n === before.n ? before.delay : Math.max(delay, (before.until - performance.now()) / 1000 + (n - before.n) * perField);
    return { delay, n, seen, last: fields.length - 1, id: u.id, g };
  }

  // The piece waits there until the shot has landed (at the end of its way it just stands)
  function noteStop(stop, until) {
    if (!stop.g) return;
    const ends = until + STOP_AFTER_LANDING;
    const before = stopsNow.get(stop.id);
    stopsNow.set(stop.id, { n: stop.n, delay: stop.delay, until: Math.max(ends, before && before.n === stop.n ? before.until : 0) });
    if (stop.n >= stop.last) return;
    stop.g.userData.stops = (stop.g.userData.stops || []).concat([{ n: stop.n, x: stop.seen.x, y: stop.seen.y, until: ends }]);
  }

  // An airdrop starting at t0: its piece (or crate) stays off the board until the last parachute is down (Steve)
  function holdDrop(st, f, t0) {
    // When the last one lands
    const landsAt = t0 + Chute.landed(chutesIn(f)) * 1000;
    dropUntil = Math.max(dropUntil, landsAt);
    // The paratroopers' piece: held out of sight until then (the crate is hidden in drawCrate)
    const unit = f.id && st.units.find(u => u.id === f.id);
    if (unit) held[unit.id] = { until: landsAt, count: unit.platoons, visible: false };
  }

  // A piece keeps its bases (and stays on the table) until a shot or a mine has gone off under it
  function holdBases(id, until) {
    const g = pieces[id];
    if (!g) return;
    const before = held[id];
    held[id] = {
      until: Math.max(until, before ? before.until : 0),
      count: before ? before.count : g.userData.bases.filter(b => b.visible).length,
      visible: before ? before.visible : g.visible,
      // (its shaken marker as it was, until then)
      shocked: before && before.shocked !== undefined ? before.shocked : shockShown(id),
    };
  }

  // Is the piece's red shaken marker showing on the table now
  function shockShown(id) {
    const t = tokens[id + ':shock'];
    return !!t && t.visible;
  }

  // A mine (Steve): it waits until the piece has got into the minefield, then goes off (or not) under it; the piece
  // stays there while it does, before going on or stopping
  const MINE_WAIT = { hit: 1.2, safe: 0.7 };   // seconds the piece stays in the minefield while the mine is rolled
  function startMine(st, f) {
    // When the piece gets to the minefield on its way (straight away if it is already there)
    const stop = ambushStop(st, f);
    const t0 = performance.now() + stop.delay * 1000;
    shots.push({ f, t0, objs: [] });
    // The move is heard even when the piece never gets out of its field, or the mine kills it (Steve, 2026-11-21)
    mineMoveSound(st, f);
    // The mine going off under it: a burst, as the picture shows it
    if (f.hit) Sound.play('he', stop.delay);
    // It waits there until the mine has gone off, and keeps its men until then
    const until = t0 + (f.hit ? MINE_WAIT.hit : MINE_WAIT.safe) * 1000;
    noteStop(stop, until);
    holdBases(f.to.id, until);
  }

  // A piece stopped by a mine in the field it started from, or killed by one, doesn't change field on the table, so
  // updatePieces never hears it move: its men run or its tank drives here instead, once for each move
  function mineMoveSound(st, f) {
    const g = pieces[f.to.id];
    const u = Sim.unitById(st, f.to.id);
    // Already heard on this move (a mine going out, then another going in)
    if (!g || !u || mineMoveHeard.has(u.id)) return;
    // Where the table last had it, and where it is now
    const from = g.userData.field;
    const now = u.x === null ? null : u.x + ',' + u.y;
    // It changed field: updatePieces plays its move
    if (now !== null && now !== from) return;
    mineMoveHeard.add(u.id);
    Sound.play(Sim.isTank(u) ? 'tank' : 'run');
  }
  let mineMoveHeard = new Set();   // this batch of shots: the pieces whose move has been heard by mineMoveSound

  function startShots(st) {
    stopsNow = new Map();
    mineMoveHeard = new Set();
    // (phone version) Each new shot, where and when it lands, for the camera to go in on (focusOnShots)
    const fresh = [];
    for (const f of st.fx) {
      if (seenFx.has(f)) continue;
      seenFx.add(f);
      // A rally: its words float up off the piece, and the officer's whistle blows (Steve)
      if (f.kind === 'rally') {
        shots.push({ f, t0: performance.now(), objs: [] });
        // No whistle for men driven back by a tank: they use the same words, but nobody rallied them
        if (f.ok) Sound.play('rally');
        bringIntoView(f);
        continue;
      }
      // Words about a piece ("In ambush"): they float up off it too, riding with it while it still moves
      if (f.kind === 'say') { shots.push({ f, t0: performance.now(), objs: [] }); bringIntoView(f); continue; }
      // The crate taken: its words float up off the field
      if (f.kind === 'crate') { shots.push({ f, t0: performance.now(), objs: [] }); continue; }
      // Dunkirk: the men run out of the back of a lorry into the boat (see playShots)
      if (f.kind === 'embark') { shots.push({ f, t0: performance.now() + EMBARK.wait * 1000, objs: [] }); continue; }
      // Parachutes: they come down as the plane passes over (see playShots)
      if (f.kind === 'paradrop') {
        const over = flight ? flight.plan.timeAt(0) : 0;
        const t0 = performance.now() + over * 1000;
        shots.push({ f, t0, objs: [] });
        holdDrop(st, f, t0);
        continue;
      }
      // The bomber itself
      if (f.kind === 'flyover') {
        // The plane sets off along its line
        startFlight(f, st.fx.filter(b => b.kind === 'bomb' && !seenFx.has(b)));
        // Its show over, however it ends, the plane goes too (Steve, 2026-12-18: away from the game in mid-flight, no
        // frame drew it off the far side, and it hung in the sky). Only this flight, not one that came after it
        const mine = flight;
        shots.push({ f, t0: performance.now(), objs: [], cleanup: () => { if (flight === mine) endFlight(); } });
        continue;
      }
      // A mine (Steve: Stalingrad): it goes off under the piece, or it doesn't (see playShots)
      if (f.kind === 'mine') { startMine(st, f); fresh.push({ f, t0: performance.now(), land: 0 }); continue; }
      // A bomb falls as the plane passes over its field
      if (f.kind === 'bomb' && flight) f.fall = flight.plan.timeAt(f.along) + FLIGHT.fall;
      // Hand to hand: its own show, blow by blow
      if (f.kind === 'melee') {
        // (the blows wait until the attacker has run into the field, Steve 2026-11-22: fights went on from a field away)
        const queued = shots.filter(s => performance.now() - s.t0 < 300).length * 180;
        const t0 = performance.now() + queued + chargeRun(f) * 1000;
        // The men shout as they set off, before the first blow (Steve); a tank charges without a word
        const charger = pieces[f.attacker];
        if (charger && !charger.userData.drives) Sound.play('charge', queued / 1000);
        shots.push({ f, t0, objs: [] });
        fresh.push({ f, t0, land: 0 });
        startMelee(st, f, t0);
        // (it runs in among them and stays there until the fight is over: see runInToFight)
        if (pieces[f.attacker]) pieces[f.attacker].userData.engage = { attacker: f.attacker, from: f.from, x: f.x, y: f.y, defenders: f.defenders, until: t0 + fightLength(f) * 1000 };
        continue;
      }
      // A tank or gun turns to face what it fires at, and stays facing it
      const shooter = f.from && st.units.find(u => u.id === f.from.id);
      if (shooter && (Sim.isTank(shooter) || Sim.isAtGun(shooter))) shooter.aim = Math.atan2(-(f.y - f.from.y), f.x - f.from.x);
      // A tank (or the PaK, or the 88) waits while it turns onto the target (Steve)
      // (men turn quicker, Steve 2026-11-21)
      const turning = !shooter ? 0 : Sim.isTank(shooter) || Sim.isAtGun(shooter) ? TANK_TURN * 1000 : Sim.facesItsShot(shooter) ? MEN_TURN * 1000 : 0;
      // How many bases fire it: one round each (Steve)
      f.bases = shooter && pieces[shooter.id] ? pieces[shooter.id].userData.bases.filter(b => b.visible).length : 1;
      // (bombs keep to the plane's own time)
      // (an ambush on a piece on the move waits for it to get there)
      const stop = ambushStop(st, f);
      const t0 = f.kind === 'bomb' ? performance.now() : performance.now() + shots.filter(s => performance.now() - s.t0 < 300).length * 180 + turning + stop.delay * 1000;
      shots.push({ f, t0, objs: [] });
      // How long it takes to land: a piece's shot (the last of a tank pair's shells a moment after the first), or a shell
      // or bomb arcing in
      const lastRoundIn = f.weapon === 'gun' ? (roundsOf(f) - 1) * TANK_GAP : 0;
      const landIn = f.from ? (f.weapon === 'gun' ? 0.25 : f.weapon === 'rocket' ? 0.45 : 0.35) + lastRoundIn : f.kind === 'shell' || f.kind === 'bomb' ? shellFlight(f) : 0;
      fresh.push({ f, t0, land: landIn });
      // The target keeps its bases (or stays on the table) until this shot lands
      const target = f.to && pieces[f.to.id];
      if (target) {
        // (the last of a tank pair's shells lands a moment after the first)
        const lastRound = f.weapon === 'gun' ? (roundsOf(f) - 1) * TANK_GAP : 0;
        const land = f.from ? (f.weapon === 'gun' ? 0.25 : f.weapon === 'rocket' ? 0.45 : 0.35) + lastRound : f.kind === 'shell' || f.kind === 'bomb' ? shellFlight(f) : 0;
        const until = t0 + (land + 0.15) * 1000;
        noteStop(stop, until);
        holdBases(f.to.id, until);
      }
      // The sounds: the weapon firing, then what it does when it lands (same timing as the picture)
      const wait = (t0 - performance.now()) / 1000;
      if (f.from) {
        const flight = f.weapon === 'gun' ? 0.25 : f.weapon === 'rocket' ? 0.45 : 0.35;
        // Each tank's gun is heard in turn, and each shell landing; rifles a shot from each base, an MG its five rounds
        // (Steve: as many as the table shows); other weapons once
        const heard = f.weapon === 'gun' ? roundsOf(f) : 1;
        // (an anti-tank rifle booms like a tank, Steve 2026-11-21: and its round lands with the same burst)
        const fired = Sim.fireSound(shooter, f.weapon, f.side);
        const lands = fired === 'rocket' ? 'he' : 'bullets';
        for (let k = 0; k < heard; k++) {
          Sound.play(fired, wait + k * TANK_GAP, false, roundsOf(f));
          // (a hit on a tank too, Steve: the same burst as a bazooka's, not the old clang)
          Sound.play(lands, wait + k * TANK_GAP + flight);
        }
      } else if (f.kind === 'shell') {
        // Fire support: the first round of a mission is heard fired and coming in; up to four rounds are heard landing
        const flight = shellFlight(f);
        const sameMission = shots.filter(s => s.f.kind === 'shell' && !s.f.from && Math.abs(s.t0 - t0) < 1500).length;
        if (sameMission === 1) {
          Sound.play(f.support === 'artillery' ? 'distantGun' : 'mortar', wait);
          Sound.play('incoming', wait + 0.25, flight - 0.25);
        }
        if (sameMission <= 4) Sound.play('he', wait + flight, f.support === 'artillery');
      } else if (f.kind === 'bomb') {
        // Each bomb bursting as it lands
        Sound.play('he', wait + shellFlight(f), true);
      }
    }
    focusOnShots(fresh);
  }

  // How long a mortar bomb or an artillery shell is in the air, seen arcing in
  const shellFlight = f => (f.kind === 'bomb' ? f.fall || 0 : f.support === 'artillery' ? 1.6 : 1.3);

  // Where a round is on its way, p from 0 (leaving the mortar or gun off the board) to 1 (landing): mortar bombs go up
  // high and drop steeply, artillery shells on a long arc
  function shellAt(f, to, p) {
    const from = muzzle(f), far = Math.hypot(to.x - from.x, to.z - from.z);
    const high = f.support === 'artillery' ? 1.2 + far * 0.1 : 1.8 + far * 0.08;
    return new T.Vector3(T.MathUtils.lerp(from.x, to.x, p), T.MathUtils.lerp(from.y, 0.05, p) + high * 4 * p * (1 - p), T.MathUtils.lerp(from.z, to.z, p));
  }

  // Dirt thrown up by a burst: dark puffs
  const dirtMat = () => new T.SpriteMaterial({ map: smokeTex(), color: 0x3a2c1c, transparent: true, depthWrite: false });
  const ringGeo = new T.RingGeometry(0.8, 1, 40);

  // Where a shot leaves from and lands: the middle of the pieces' bases, a little above the table
  function shotEnds(f) {
    const tu = { id: f.to && f.to.id, x: f.x, y: f.y, kind: f.armour ? 'sherman' : 'company' };
    // (an ambush on a piece on the move lands where it was seen, not where it is going: the same place in that field)
    let to = new T.Vector3(f.x + 0.5, 0, f.y + 0.5);
    if (pieces[tu.id]) {
      to = pieceCentre(tu);
      const g = pieces[tu.id];
      if (f.midMove && g.userData.to) to = new T.Vector3(f.x + to.x - g.userData.to.x, to.y, f.y + to.z - g.userData.to.z);
    }
    let from = null;
    if (f.from) from = pieces[f.from.id] ? pieceCentre({ id: f.from.id, x: f.from.x, y: f.from.y }) : new T.Vector3(f.from.x + 0.5, 0, f.from.y + 0.5);
    return { from, to };
  }

  // The men running from the back of the lorry out to the boat: a few at a time, over a second and a half
  const EMBARK = { wait: 1.6, run: 1.5, men: 6 };
  function runToBoat(s, f, t) {
    if (!s.men) {
      s.men = [];
      for (let k = 0; k < Math.min(EMBARK.men, f.sections * 3); k++) {
        const m = Models.mergeParts(Models.soldier('us', 0, false));
        m.scale.setScalar(MEN);
        scene.add(m);
        s.men.push(m);
      }
      s.cleanup = () => { for (const m of s.men) { scene.remove(m); freeObject(m); } };
    }
    const lorry = pieces[f.to.id];
    const from = lorry ? lorry.position : new T.Vector3(f.x + 0.5, 0, f.y + 0.5);
    s.men.forEach((m, k) => {
      const p = Math.max(0, Math.min(1, (t - k * 0.15) / EMBARK.run));
      m.visible = p > 0 && p < 1;
      const z = from.z + ((k % 3) - 1) * 0.06;
      m.position.set(from.x - 0.15 + (BOATS.in - from.x + 0.15) * p, Math.abs(Math.sin(p * 18)) * 0.01, z + (f.y + 0.5 - z) * p);
      m.rotation.y = Math.PI;
    });
  }

  function playShots(now) {
    while (fxMarks.children.length) { const o = fxMarks.children[0]; fxMarks.remove(o); freeObject(o); }
    // (a hand-to-hand fight stays as long as its blows take)
    // (the bomber stays until it has flown off, a bomb until its words have faded)
    // (parachutes until the last one has landed and gone)
    const lasts = f => (f.kind === 'melee' ? (fightLength(f) + 2.5) * 1000 : f.kind === 'flyover' ? f.length * 1000 + 200 : f.kind === 'bomb' ? ((f.fall || 0) + 3) * 1000 : f.kind === 'paradrop' ? Chute.lasts(3) * 1000 + 200 : f.kind === 'embark' ? (EMBARK.run + 1) * 1000 : 5000);
    // (anything a show made for itself goes with it)
    for (const s of shots) if (now - s.t0 >= lasts(s.f) && s.cleanup) s.cleanup();
    shots = shots.filter(s => now - s.t0 < lasts(s.f));
    tidyChutes();
    for (const s of shots) {
      const f = s.f, t = (now - s.t0) / 1000;
      if (t < 0) continue;
      const add = o => { fxMarks.add(o); return o; };
      if (f.kind === 'melee') { playMelee(f, t, add); continue; }
      if (f.kind === 'flyover') { moveFlight(t); continue; }
      if (f.kind === 'paradrop') { drawChutes(f, t); continue; }
      if (f.kind === 'embark') { runToBoat(s, f, t); continue; }
      // The crate taken (Steve): "+1 artillery round" rising off its field
      if (f.kind === 'crate') {
        if (t > 2.2) continue;
        const w = add(word(`+${AIRDROP.crateRounds} artillery round`, '#ffe08a', true));
        w.material.opacity = Math.min(1, 2 * (2.2 - t));
        w.position.set(f.x + 0.5, 0.5 + t * 0.2, f.y + 0.5);
        continue;
      }
      // A mine (Steve): a burst under the piece and "Mine!" rising off it, or "No mine" if it got through
      if (f.kind === 'mine') {
        if (t > 2) continue;
        const spot = new T.Vector3(f.x + 0.5, 0, f.y + 0.5);
        if (f.hit) explosion(add, { kind: 'shell' }, spot, t);
        const w = add(word(f.hit ? 'Mine!' : 'Picks its way through', f.hit ? '#ff6a50' : '#e6d29a', true));
        w.material.opacity = Math.min(1, 2 * (2 - t));
        w.position.set(spot.x, 0.5 + t * 0.2, spot.z);
        continue;
      }
      // A rally (Steve): "Rallied!" in green (or the captain's "Up and moving"), rising off the piece
      if (f.kind === 'rally') {
        if (t > 1.8 || !pieces[f.to.id]) continue;
        const p = pieceCentre({ id: f.to.id, x: f.x, y: f.y });
        const w = add(word(f.result, f.ok ? '#9fe08a' : '#ff6a50', true));
        w.material.opacity = Math.min(1, 2 * (1.8 - t));
        w.position.set(p.x, 0.5 + t * 0.2, p.z);
        continue;
      }
      // Words about a piece (Steve, 2026-12-13: "In ambush"), rising off it where it is now
      if (f.kind === 'say') {
        if (t > SAY_FOR || (!f.gun && !pieces[f.to.id])) continue;
        sayOver(add, f, t);
        continue;
      }
      const { from, to } = shotEnds(f);
      // A tank firing: it has turned to its target (see startShots); each tank rocks back with the recoil of its own
      // shot, one after the other (Steve)
      if (from && f.weapon === 'gun' && pieces[f.from.id]) {
        const d = new T.Vector3(to.x - from.x, 0, to.z - from.z).normalize();
        const firing = pieces[f.from.id].userData.bases.filter(b => b.visible && b.userData.to);
        firing.forEach((b, k) => {
          // This tank's own moment: from its shot to a third of a second after
          const bt = t - k * roundGap(f);
          if (bt < 0 || bt > 0.35) return;
          const back = Math.sin(bt / 0.35 * Math.PI) * 0.04;
          b.position.x = b.userData.to.x - d.x * back; b.position.z = b.userData.to.z - d.z * back;
        });
      }
      const h = f.weapon === 'gun' ? 0.16 : 0.12;
      const flight = f.weapon === 'gun' ? 0.25 : f.weapon === 'rocket' ? 0.45 : 0.35;
      // Muzzle flash: at each base as its round goes (each tank in turn)
      if (from) {
        shotMuzzles(f, from).forEach((o, k) => {
          const mt = t - k * roundGap(f);
          if (mt < 0 || mt > 0.12 || (f.weapon === 'mg' && k)) return;
          const m = add(glow('rgba(255,200,90,.95)')); m.scale.setScalar(f.weapon === 'gun' ? 0.32 : 0.16); m.position.set(o.x, h, o.z);
        });
      }
      // Tracers, a shell or a rocket on its way: one from each base that fires (Steve), the MG team five
      if (from && t < flight + 0.2 + (roundsOf(f) - 1) * roundGap(f)) {
        const muzzles = shotMuzzles(f, from);
        for (let k = 0; k < muzzles.length; k++) {
          const tk = t - k * roundGap(f);
          if (tk < 0 || tk > flight) continue;
          const o = muzzles[k];
          const p = tk / flight, spread = f.weapon === 'mg' ? (k % 3 - 1) * 0.03 : 0;
          const head = new T.Vector3(T.MathUtils.lerp(o.x, to.x, p), h - 0.04 * p + 0.05 * Math.sin(p * Math.PI) * (f.weapon === 'rocket' ? 1 : 0.3), T.MathUtils.lerp(o.z, to.z, p) + spread);
          const back = Math.max(0, p - (f.weapon === 'gun' ? 0.18 : 0.1));
          const tail = new T.Vector3(T.MathUtils.lerp(o.x, to.x, back), h - 0.04 * back, T.MathUtils.lerp(o.z, to.z, back) + spread);
          // The streak: glowing beads from tail to head, red tracer for the Americans, green for the Germans, a white-hot shell
          const colour = f.weapon === 'gun' ? 'rgba(255,236,170,1)' : f.weapon === 'rocket' ? 'rgba(255,170,90,1)' : f.side === 'de' ? 'rgba(120,255,110,1)' : 'rgba(255,70,40,1)';
          for (let b = 0; b <= 4; b++) {
            const bead = add(glow(colour));
            bead.scale.setScalar((f.weapon === 'gun' ? 0.1 : 0.06) * (0.45 + b * 0.14));
            bead.position.lerpVectors(tail, head, b / 4);
          }
          if (f.weapon === 'rocket') rocketFlames(add, o, head, tail, tk);
          // A tank's shell flies like the bazooka's rocket (Steve): a glowing round trailing smoke, no flame
          if (f.weapon === 'gun') shellTrail(add, o, tail);
        }
      }
      // A mortar bomb or shell arcing in: a glowing round with a trail of smoke behind it
      const land = from ? flight : f.kind === 'shell' || f.kind === 'bomb' ? shellFlight(f) : 0, lt = t - land;
      // A bomb on its way down from the plane
      if (f.kind === 'bomb' && lt < 0 && lt > -FLIGHT.fall) {
        const b = add(glow('rgba(40,36,30,1)'));
        b.scale.setScalar(0.09);
        b.position.set(to.x, FLIGHT.height * (-lt / FLIGHT.fall), to.z);
      }
      if (!from && f.kind === 'shell' && lt < 0) {
        const p = t / land;
        // The flash and smoke as it fires, at the mortar or gun off the board
        if (t < 0.15) { const m = add(glow('rgba(255,200,90,.95)')); m.scale.setScalar(f.support === 'artillery' ? 0.35 : 0.2); m.position.copy(muzzle(f)); }
        if (t < 0.9) { const sm = add(new T.Sprite(new T.SpriteMaterial({ map: smokeTex(), transparent: true, depthWrite: false, opacity: 0.6 - t * 0.6 }))); sm.scale.setScalar(0.12 + t * 0.3); sm.position.copy(muzzle(f)).add(new T.Vector3(0, t * 0.2, 0)); }
        for (let b = 0; b < 6; b++) {
          const bead = add(glow('rgba(255,215,150,1)'));
          bead.scale.setScalar(0.09 * (1 - b * 0.14));
          bead.position.copy(shellAt(f, to, Math.max(0, p - b * 0.012)));
        }
        for (let b = 1; b <= 4; b++) {
          if (p - b * 0.05 < 0) continue;
          const sm = add(new T.Sprite(new T.SpriteMaterial({ map: smokeTex(), transparent: true, depthWrite: false, opacity: 0.35 - b * 0.07 })));
          sm.scale.setScalar(0.07 + b * 0.02);
          sm.position.copy(shellAt(f, to, p - b * 0.05));
        }
      }
      // Where it lands
      if (lt < 0) continue;
      // The words: each die in turn, Hit or Miss, rising and fading; then what it did, bigger
      if (f.faces) {
        const n = Math.min(f.faces.length, 8);
        f.faces.slice(0, n).forEach((r, k) => {
          const wt = lt - k * 0.14;
          if (wt < 0 || wt > 1.1) return;
          const w = add(word(r.hit ? 'Hit!' : r.lead ? '6! Again' : 'Miss', r.hit || r.lead ? '#ffcf6a' : '#cfcac0', false));
          w.material.opacity = Math.min(1, 2.5 * (1.1 - wt));
          w.position.set(to.x + ((k % 3) - 1) * 0.3, 0.38 + wt * 0.4 + Math.floor(k / 3) * 0.12, to.z);
        });
        const rt = lt - n * 0.14 - 0.1;
        if (f.result && rt > 0 && rt < 1.6) {
          // (that it took cover has its own words over it: sayOver)
          const w = add(word(f.result, RESULT_COLOUR[f.result] || '#ffffff', true));
          w.material.opacity = Math.min(1, 2 * (1.6 - rt));
          w.position.set(to.x, 0.75 + rt * 0.15, to.z);
        }
      }
      const big = f.kind === 'shell' || f.kind === 'bomb' || (f.weapon === 'gun' && !f.armour) || f.weapon === 'rocket';
      // A tank pair's shells land one after the other: each its own burst (the first lands at lt = 0)
      const bursts = f.weapon === 'gun' ? roundsOf(f) : 1;
      if (big) for (let k = 0; k < bursts; k++) { const bt = lt - k * TANK_GAP; if (bt >= 0) explosion(add, f, to, bt); }
      else if (f.armour && f.weapon === 'gun') {
        // A shell striking armour: a white-hot spark for each tank's shell
        for (let k = 0; k < bursts; k++) { const bt = lt - k * TANK_GAP; if (bt >= 0 && bt < 0.25) { const b = add(glow('rgba(255,255,220,1)')); b.scale.setScalar(0.25 * (1 - bt * 2)); b.position.set(to.x, 0.12, to.z); } }
      } else if (lt < 0.6) {
        // Bullets: little spurts of dust round the target
        for (let k = 0; k < (f.weapon === 'mg' ? 6 : 3); k++) { const d = add(new T.Sprite(new T.SpriteMaterial({ map: smokeTex(), transparent: true, depthWrite: false, opacity: 0.6 - lt }))); d.scale.setScalar(0.05 + lt * 0.1); d.position.set(to.x + Math.sin(k * 2.3) * 0.12, 0.03 + lt * 0.05, to.z + Math.cos(k * 1.7) * 0.1); }
      }
    }
    return shots.length > 0;
  }

  // Where each round of a shot leaves from (Steve): one from each base of the piece that fires (a rifle platoon one a
  // section, a tank one a tank, the sniper, the captain and a bazooka one), but an MG team fires five from its gun
  function shotMuzzles(f, from) {
    const g = pieces[f.from.id];
    const bases = g ? g.userData.bases.filter(b => b.visible && b.userData.to) : [];
    // Each base, where it stands on the table
    const spots = bases.map(b => new T.Vector3(g.userData.to.x + b.userData.to.x, 0, g.userData.to.z + b.userData.to.z));
    if (!spots.length) spots.push(from);
    // The machine gun: five rounds from the one gun
    if (f.weapon === 'mg') return [0, 1, 2, 3, 4].map(() => spots[0]);
    return spots;
  }

  // A tank's shell on its way: smoke left behind along the way it came
  function shellTrail(add, from, tail) {
    for (let b = 1; b <= 3; b++) {
      const sm = add(new T.Sprite(new T.SpriteMaterial({ map: smokeTex(), transparent: true, depthWrite: false, opacity: 0.45 - b * 0.1 })));
      sm.scale.setScalar(0.06 + b * 0.03);
      sm.position.copy(tail).lerp(from, b * 0.12);
    }
  }

  // A bazooka or Panzerschreck rocket (Steve): flames out of its tail, a trail of smoke behind, and the back-blast where
  // it was fired; it explodes where it lands (see explosion)
  function rocketFlames(add, from, head, tail, tk) {
    // The flame at its tail, flickering
    const flicker = 0.8 + 0.4 * Math.sin(tk * 90);
    const flame = add(glow('rgba(255,150,40,1)')); flame.scale.setScalar(0.11 * flicker); flame.position.copy(tail).lerp(head, 0.35);
    const core = add(glow('rgba(255,240,180,1)')); core.scale.setScalar(0.05 * flicker); core.position.copy(tail).lerp(head, 0.6);
    // Smoke left behind it, along the way it came
    for (let b = 1; b <= 3; b++) {
      const sm = add(new T.Sprite(new T.SpriteMaterial({ map: smokeTex(), transparent: true, depthWrite: false, opacity: 0.5 - b * 0.12 })));
      sm.scale.setScalar(0.07 + b * 0.03);
      sm.position.copy(tail).lerp(from, b * 0.12);
    }
    // The back-blast as it leaves the tube
    if (tk < 0.12) {
      // Behind the tube: the other way from where the rocket is going
      const away = new T.Vector3(head.x - from.x, 0, head.z - from.z).normalize();
      const bb = add(glow('rgba(255,180,80,.9)')); bb.scale.setScalar(0.22 * (1 - tk * 5)); bb.position.set(from.x - away.x * 0.08, 0.12, from.z - away.z * 0.08);
    }
  }

  // High explosive going off: how big depends on what it was (artillery biggest, then mortars, a tank's shell, a rocket)
  function explosion(add, f, to, lt) {
    const size = f.support === 'bomber' ? 1.15 : f.support === 'artillery' ? 1 : f.kind === 'shell' ? 0.8 : f.weapon === 'gun' ? 0.75 : 0.55;
    // The flash
    if (lt < 0.12) { const b = add(glow('rgba(255,250,220,1)')); b.material.depthTest = false; b.scale.setScalar(1.3 * size); b.position.set(to.x, 0.15, to.z); }
    // The ball of fire, swelling and dying
    if (lt < 0.7) {
      const b = add(glow('rgba(255,100,20,1)'));
      b.material.depthTest = false;
      b.scale.setScalar(size * (0.5 + lt * 1.8) * (1 - lt / 0.9));
      b.position.set(to.x, 0.12 + lt * 0.3, to.z);
    }
    // The blast ring racing out across the ground
    if (lt < 0.45) {
      const r = add(new T.Mesh(ringGeo, new T.MeshBasicMaterial({ color: 0xffe2b0, transparent: true, opacity: 0.6 * (1 - lt / 0.45), depthWrite: false })));
      r.scale.setScalar(size * (0.1 + lt * 1.6));
      at(r, to.x, 0.012, to.z, -Math.PI / 2, 0, 0);
    }
    // Earth thrown up in clods that fall back
    if (lt < 1.4) {
      for (let k = 0; k < 14; k++) {
        const a = k * 2.4, out = (0.3 + (k % 4) * 0.12) * size, up = (1.4 + (k % 3) * 0.4) * size;
        const y = up * lt - 2.6 * lt * lt;
        if (y < 0) continue;
        const c = add(new T.Sprite(dirtMat()));
        c.scale.setScalar(0.05 * size);
        c.position.set(to.x + Math.cos(a) * out * lt, 0.05 + y, to.z + Math.sin(a) * out * lt);
      }
    }
    // A column of smoke, rising, spreading and thinning out
    if (lt < 3.4) {
      for (let k = 0; k < 6; k++) {
        const age = lt - k * 0.08;
        if (age < 0) continue;
        const sm = add(new T.Sprite(new T.SpriteMaterial({ map: smokeTex(), color: 0x6a645e, transparent: true, depthWrite: false, opacity: Math.max(0, 0.9 - age * 0.26) })));
        sm.scale.setScalar(size * (0.3 + age * 0.35));
        sm.position.set(to.x + Math.sin(k * 2.1) * 0.08 * size + age * 0.04, 0.1 + age * (0.25 + k * 0.07) * size, to.z + Math.cos(k * 1.3) * 0.06 * size);
      }
    }
  }

  // ---------- Dice on the screen (phone version, Steve 2026-12-12) ----------
  // The dice of every attack (shots, shells and hand to hand, both sides) stand in one row across the top of the screen,
  // not on the table, each throw after the words for who rolled at whom, what each die needed and how many hit (see Hud). Hits glow yellow, misses are dimmed. They appear once the attack has landed,
  // and stay until the next piece is chosen (Steve)
  let diceDue = null;                  // when the dice of the latest attack go up
  let diceComing = [];                 // those rolls, kept as they were (the next token clears the attacks list)
  let rollLog = [], rollSeen = new Set();   // the rolls on the screen now, oldest first; every roll already shown
  // Which side of the screen a side's things go on: the Americans left and the Germans right, the other way round when
  // the table is seen from the far side (Stalingrad)
  function screenSideOf(side) {
    const left = side === 'us' ? !flipped : flipped;
    return left ? 'left' : 'right';
  }
  function showDice(st, coming = rollsOf(st)) {
    // Add the rolls not seen before (each roll's faces are its own list)
    for (const r of coming) if (!rollSeen.has(r.faces)) { rollSeen.add(r.faces); rollLog.push(r); }
    diceShownAt = performance.now();
    Hud.showDice(rollLog);
  }

  // Every roll in the attacks on the table now, in order: { side, faces, text } for each shot or shell, and for each
  // side's blow in a hand-to-hand fight
  function rollsOf(st) {
    const out = [];
    for (const f of st.fx) {
      if (f.kind === 'melee') {
        for (const b of f.strikes) {
          if (!b.faces.length) continue;
          const namesOf = ids => ids.map(id => (st.units.find(u => u.id === id) || { name: '' }).name).filter(Boolean).join(' and ');
          // Who struck, and at whom, as a shot says it (Steve, 2026-12-28)
          const strikers = namesOf(b.strikers) || 'Hand to hand';
          const victims = namesOf(b.victims);
          const hits = b.faces.filter(d => d.hit).length;
          out.push({ side: b.side, faces: b.faces, text: [victims ? `${strikers} → ${victims}` : strikers, `hand to hand · ${hits} hit${hits === 1 ? '' : 's'}`] });
        }
        continue;
      }
      if (!f.faces || !f.faces.length) continue;
      const text = shotTagText(st, f);
      // A mortar or artillery mission, or a bomber run: one row of many (consecutive rolls of the same guns or plane)
      const [who, target] = text[0].split(' → ');
      const mission = f.support ? f.support + '/' + f.side : null;
      out.push({ side: f.side, faces: f.faces, text, mission, who, target });
    }
    return out;
  }

  // How long until the last dice have been on the table long enough to read (the next token waits for that)
  const DICE_READ = 1700;
  let diceShownAt = 0;
  function diceLeft() {
    if (diceDue !== null) return DICE_READ;
    return rollLog.length ? Math.max(0, diceShownAt + DICE_READ - performance.now()) : 0;
  }

  // You have seen enough (a tap while waiting, Steve 2026-12-19): the dice and words up now count as read, and a piece
  // that has arrived as seen. Whatever is still flying or moving is left to finish
  function seenEnough() {
    diceShownAt = -Infinity;
    wordsReadAt = performance.now();
    stoppedAt = -Infinity;
  }

  // The next piece is chosen (or a new game): the corners are empty again
  function clearDice(newGame = false) {
    Hud.clearDice();
    rollLog = [];
    if (newGame) rollSeen = new Set();
  }

  // ["1st Platoon", "needs 5+ · 2 hits"]: who fired, then the score each die needed and the hits
  function shotTagText(st, f) {
    const shooter = f.from ? st.units.find(u => u.id === f.from.id) : null;
    const gunName = f.support === 'bomber' ? Sim.bomberName(f.side) : gunNameOf(f.side, f.support);
    // (a mine has nobody firing it)
    if (f.kind === 'mine') {
      const hit = f.faces.filter(r => r.hit).length;
      const victim = f.to && st.units.find(u => u.id === f.to.id);
      return [`Mine → ${victim ? victim.name : 'a piece'}`, `needs ${f.need}+ · ${hit ? 'it goes off' : 'no mine'}`];
    }
    // (guns off the board by their name alone, no "Our" or "American": the row's colour says whose, Steve 2026-12-28)
    const who = shooter ? shooter.name : gunName;
    const need = f.need > MAX_NEED ? 'HAIL MARY: 6, then 6' : `needs ${f.need}+`;
    const hits = f.faces.filter(r => r.hit).length;
    // Taking cover (Steve: the tag says so; its +2 is in the score needed)
    const target = f.to && st.units.find(u => u.id === f.to.id);
    const cover = target && target.down ? 'taking cover · ' : '';
    // Who it was at (Steve: a mortar or artillery mission has a row for each piece it caught)
    return [target ? `${who} → ${target.name}` : who, `${cover}${need} · ${hits} hit${hits === 1 ? '' : 's'}`];
  }

  // The tag: a small rounded label, blue for our shots and grey for the Germans', drawn once for each text
  const tagTex = {};
  // A long word bubble on one line: who fired in white, the score and hits in gold; a pointed tail at the bottom middle,
  // where the sprite is anchored (the arrow carries on from it to the dice)
  // tailUp: the bubble hangs below its point, tail at the top (for something near the top of the screen, Steve)
  function diceTag(lines, side, tailUp = false) {
    const key = side + lines.join('/') + (tailUp ? '/up' : '');
    if (!tagTex[key]) {
      const c = document.createElement('canvas'), g = c.getContext('2d');
      const font = 'bold 40px Georgia, serif', sep = '  ·  ';
      g.font = font;
      const w0 = g.measureText(lines[0] + sep).width, w1 = g.measureText(lines[1]).width;
      const tail = 18, boxH = 64;
      c.width = Math.ceil(w0 + w1) + 48; c.height = boxH + tail + 6;
      const mid = c.width / 2;
      // Where the box starts: under the tail when it points up, at the top otherwise
      const top = tailUp ? tail + 2 : 4;
      g.beginPath();
      g.roundRect(4, top, c.width - 8, boxH, 20);
      if (tailUp) { g.moveTo(mid - 14, top + 1); g.lineTo(mid, 2); g.lineTo(mid + 14, top + 1); }
      else { g.moveTo(mid - 14, boxH + 3); g.lineTo(mid, c.height - 2); g.lineTo(mid + 14, boxH + 3); }
      g.fillStyle = side === 'de' ? 'rgba(70,72,74,.94)' : 'rgba(30,62,110,.94)'; g.fill();
      g.lineWidth = 3; g.strokeStyle = 'rgba(230,236,245,.8)'; g.stroke();
      g.font = font; g.textBaseline = 'middle';
      g.fillStyle = '#f4efe4'; g.fillText(lines[0] + sep, 24, top + boxH / 2);
      g.fillStyle = '#ffd98a'; g.fillText(lines[1], 24 + w0, top + boxH / 2);
      tagTex[key] = { map: new T.CanvasTexture(c), aspect: c.width / c.height };
    }
    const t = tagTex[key];
    const s = new T.Sprite(new T.SpriteMaterial({ map: t.map, transparent: true, depthTest: false }));
    s.scale.set(0.24 * t.aspect, 0.24, 1);
    // The tip of the tail is the sprite's anchor
    s.center.set(0.5, tailUp ? 1 : 0);
    return s;
  }

  // Would a word bubble standing on this point (tail at the bottom, `height` tall) go off the top of the screen?
  function offTop(point, height = 0.24) {
    const up = new T.Vector3(0, 1, 0).applyQuaternion(camera.quaternion).multiplyScalar(height);
    const top = point.clone().add(up).project(camera);
    return top.y > 0.9;
  }

  // Slide a word bubble sideways so it stays on the screen (its width from the sprite's scale)
  function keepInSide(sprite) {
    const right = new T.Vector3(1, 0, 0).applyQuaternion(camera.quaternion).multiplyScalar(sprite.scale.x / 2);
    // Its middle: the anchor, moved across by how far from the middle the anchor is (a tag anchored at one end)
    const toMiddle = right.clone().multiplyScalar((0.5 - sprite.center.x) * 2);
    for (let k = 0; k < 20; k++) {
      const middle = sprite.position.clone().add(toMiddle);
      const l = middle.clone().sub(right).project(camera), r = middle.clone().add(right).project(camera);
      // Past the left or right edge: a step back in, along the screen's across
      if (l.x < -0.98) sprite.position.addScaledVector(right, 0.1);
      else if (r.x > 0.98) sprite.position.addScaledVector(right, -0.1);
      else break;
    }
  }

  // Is the computer's piece (or gun) on show also the one picked, its card up? Then it keeps only its orange ring, not
  // the white one a pick of yours has (Steve, 2026-12-18: orange tells the two apart)
  function computersOwnPick(st, m, view) {
    // A piece: the one picked
    if (m.id) return !!view.selected && view.selected.id === m.id;
    // A gun off the board: the one chosen, on the same side
    const side = m.side || Sim.computerSide(st);
    return !!view.chosenGun && view.chosenGun.side === side && view.chosenGun.which === m.gun;
  }

  // The German move on show: an orange ring under the piece (or their gun off the board). The grey word bubble that
  // said what it does is gone (phone version, Steve 2026-12-12); returns null, as there is no bubble to keep clear of
  function computerMoveMark(st, m, targets = []) {
    let spot, name, big;
    // (the move remembers its side: it stays on show after its token has ended)
    const side = m.side || Sim.computerSide(st);
    if (m.gun) {
      // Their mortars or artillery, off the board
      const g = GUNS[side][m.gun];
      spot = new T.Vector3(g.x, 0, g.z); name = gunNameOf(side, m.gun); big = true;
    } else {
      // A piece: gone from the table (wiped out in a fight) means nothing to ring
      const u = Sim.unitById(st, m.id);
      if (!u || u.x === null || !pieces[u.id]) return null;
      spot = pieceCentre(u); name = u.name; big = u.kind === 'company' || Sim.isTank(u);
    }
    const ring = new T.Mesh(new T.RingGeometry(big ? 0.36 : 0.22, big ? 0.42 : 0.27, 56), new T.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.95, depthWrite: false }));
    at(ring, spot.x, 0.01, spot.z, -Math.PI / 2, 0, 0); marks.add(ring);
    // (phone version, Steve 2026-12-12: no grey word bubble saying what it does; the ring and its aim show it)
    return null;
  }

  // view: { spots: [{ x, y, kind }], selected: piece, hover: { x, y }, blast: [{ x, y, main }], computerMove: { id | gun, what } }. dt: seconds since the last frame.
  // Returns true while pieces are still gliding, so the page keeps drawing
  let lastT = 0, onlyFires = false, drawingOn = false;
  let playerSide = 'us';             // the side the player commands, for what the table says about a fight
  const FIRE_FRAME = 33;             // milliseconds between frames when only fires are moving (about 30 a second)
  // Free what an object made for itself (geometry, materials), not what it shares: textures, sprites' common shape, the
  // models' own materials
  function freeObject(o) {
    o.traverse(c => {
      if (c.geometry && !c.isSprite) c.geometry.dispose();
      for (const m of [].concat(c.material || [])) if (!Object.values(Models.M).includes(m)) m.dispose();
    });
  }

  // A new game: nothing left over from the last one still flying, falling or waiting
  function reset() {
    endFireworks();
    Hud.clearToken(true);
    shots = [];
    tidyChutes();
    for (const id in held) delete held[id];
    meleeUntil = 0;
    dropUntil = 0;
    endFlight(); flightUntil = 0;
    setCompass(null);
    // No wrecks left over: their fires go, and their scorched models, so the next game builds them new
    for (const id of Object.keys(wreckFires)) {
      removeFire(id);
      if (pieces[id]) { scene.remove(pieces[id]); freeObject(pieces[id]); delete pieces[id]; }
    }
    diceDue = null; diceComing = [];
    labelKey = ''; reticleNudges = new Map(); labelled = [];
    marksReady = false; shadowStale = true;
    clearDice(true);
    // A new table starts on the whole board, wherever the last game left the camera
    wholeBoardNow();
  }

  function render(st, view = {}) {
    playerSide = st.human;
    const now = performance.now();
    // Nothing happening on the table but fires flickering: they don't need every frame the screen can show
    if (onlyFires && view.same && now - lastT < FIRE_FRAME) return true;
    const gap = lastT ? (now - lastT) / 1000 : 0, dt = lastT ? Math.min(0.1, gap) : 0.016;
    lastT = now;
    if (gap) watchFrames(gap, drawingOn);
    if (!built || built.userData.seed !== st.seed || built.userData.map !== st.map) { clearDice(true); for (const id in pieces) { scene.remove(pieces[id]); freeObject(pieces[id]); } for (const id in tokens) scene.remove(tokens[id]); pieces = {}; tokens = {}; build(st); buildSupport(st); built.userData.seed = st.seed; built.userData.map = st.map; }
    updateSupport(st);
    updateEvacSign(st);
    buildHedges(st);
    // New attacks: they play out, and their dice go in the corner once they have landed (Steve)
    // (the rolls are kept now: a tank's shot lands late, and the next token may have cleared the attacks by then)
    if (st.fxShown !== st.fx || st.fxCount !== st.fx.length) {
      startShots(st); st.fxShown = st.fx; st.fxCount = st.fx.length;
      const fresh = rollsOf(st).filter(r => !rollSeen.has(r.faces));
      if (fresh.length) { diceComing = diceComing.concat(fresh); diceDue = now + settledIn(); }
    }
    if (diceDue !== null && now >= diceDue) { diceDue = null; showDice(st, diceComing); diceComing = []; }
    // An airdrop just down: its piece or crate shows from now, and the marks are made again to take it in
    if (dropUntil && now >= dropUntil) { dropUntil = 0; marksReady = false; shadowStale = true; }
    updatePieces(st);
    // The marks on the table: built again only when something has changed. Between times just the cross-hairs pulse
    if (view.same && marksReady) {
      const pulse = 1 + 0.08 * Math.sin(now / 180);
      for (const p of pulsers) p.sprite.scale.setScalar(p.size * pulse);
    } else {
      buildMarks(st, view);
      showMarksOverBridges();
      marksReady = true;
    }
    if (view.stateChanged) shadowStale = true;
    const moving = glide(dt) | moveTrains(dt);
    watchMoves(now);
    Sound.menRunning(menRunning());     // and the men's boots, for as long as any are running (Steve, 2026-12-15)
    Sound.tanksDriving(tankDriving());   // the engine and tracks, for exactly as long as a tank is on the move (Steve)
    // (torn wire opens as its tank gets there)
    openWireReached();
    const hopping = moveHop(now);
    const waiting = pulseAmbush(now);
    keepRingsOnPieces();
    const firing = playShots(now);
    const flying = moveCompass(now);
    // The camera gliding (zoom and pan): no new shadows needed, just more frames
    moveFocus(now);
    const gliding = moveLook(dt) | goHomeWhenDone(now, firing || flying || !!flight || diceDue !== null);
    // Fires flicker all the time, but cast no shadows, so they don't count as busy
    const burning = burnWrecks(st, now, dt) | moveSea(now) | moveFireworks(now);
    // Shadows: worked out again only while something moves, and once more after it stops
    const busy = moving || hopping || firing || flying || shadowStale;
    renderer.shadowMap.needsUpdate = busy || wasBusy;
    wasBusy = busy; shadowStale = false;
    // (Fast: plain surfaces on anything new; Detailed: the proper ones back)
    if (materialsStale || (tier === 'fast' && (busy || view.stateChanged))) matchMaterials();
    renderer.render(scene, camera);
    // (dice still to come: keep drawing until they are on the table, or they only appear at the next redraw)
    if (firing || flying || gliding || diceDue !== null) { onlyFires = false; drawingOn = true; return true; }
    // Targets pulse, so keep drawing while they show
    const others = moving || hopping || waiting || !!(view.targets && view.targets.length);
    onlyFires = burning && !others;
    drawingOn = others || burning;
    return drawingOn;
  }

  // A piece in ambush (Steve, 2026-11-23): one circle of red and yellow stripes under it, the whole circle pulsing.
  // Either side's, as the table hides nothing
  const AMBUSH_RED = 0xe81414, AMBUSH_YELLOW = 0xffe000;
  const AMBUSH_STRIPES = 16;         // red and yellow by turns, so an even number
  const STRIPE_STEPS = 4;            // the straight pieces each stripe's curve is drawn with
  let ambushRings = [];
  // The circle's shape, each stripe its own colour
  function stripedRing(inner, outer) {
    const steps = AMBUSH_STRIPES * STRIPE_STEPS;
    // (no corners shared between stripes, or their colours would run together)
    const shape = new T.RingGeometry(inner, outer, steps).toNonIndexed();
    const corners = shape.attributes.position.count;
    const cornersAStep = corners / steps;
    const red = new T.Color(AMBUSH_RED), yellow = new T.Color(AMBUSH_YELLOW);
    const colours = [];
    for (let k = 0; k < corners; k++) {
      const step = Math.floor(k / cornersAStep);
      const stripe = Math.floor(step / STRIPE_STEPS);
      const colour = stripe % 2 ? yellow : red;
      colours.push(colour.r, colour.g, colour.b);
    }
    shape.setAttribute('color', new T.Float32BufferAttribute(colours, 3));
    return shape;
  }
  function markAmbush(u) {
    const p = pieceCentre(u), big = u.kind === 'company' || Sim.isTank(u);
    const inner = big ? 0.3 : 0.17, outer = big ? 0.37 : 0.23;
    // (its colours as they are, not dulled by the table's lighting)
    const material = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 1, depthWrite: false, toneMapped: false });
    const ring = at(new T.Mesh(stripedRing(inner, outer), material), p.x, 0.0075, p.z, -Math.PI / 2, 0, 0);
    marks.add(ring);
    ambushRings.push({ ring, material });
    ringOnPiece(ring, u.id);
  }
  // A ring round a piece (picked, ready, in ambush) goes with the piece (Steve, 2026-12-13: it showed where the piece was
  // going before the piece got there): each frame it is put under the piece where it is drawn
  let piecesRings = [];
  function ringOnPiece(ring, id) {
    piecesRings.push({ ring, id });
    // (straight away under it, not where it is going)
    keepRingsOnPieces();
  }
  function keepRingsOnPieces() {
    for (const r of piecesRings) {
      // (a piece gone from the table: its ring stays where it was until the marks are made again)
      if (!pieces[r.id]) continue;
      const spot = liveCentre(r.id);
      r.ring.position.x = spot.x;
      r.ring.position.z = spot.z;
    }
  }
  // One frame of the pulse: the striped circle swells and shrinks, brightest at its widest. Returns true while any is
  // showing, so the page keeps drawing
  function pulseAmbush(now) {
    const wave = Math.sin(now / 300);
    for (const r of ambushRings) {
      r.ring.scale.setScalar(1 + 0.12 * wave);
      r.material.opacity = 0.8 + 0.2 * wave;
    }
    return ambushRings.length > 0;
  }

  // Everything marked on the table for this view: lit fields, rings, targets and their bubbles, lines of fire
  // What is marked in a bridge's field would be hidden under the bridge: it shows through
  function showMarksOverBridges() {
    for (const m of marks.children) {
      const x = Math.floor(m.position.x), y = Math.floor(m.position.z);
      if (m.material && Sim.inside(x, y) && Sim.tileType(x, y) === 'bridge') m.material.depthTest = false;
    }
  }

  function buildMarks(st, view) {
    pulsers = [];
    ambushRings = [];
    piecesRings = [];
    while (marks.children.length) { const o = marks.children[0]; marks.remove(o); freeObject(o); }
    setCompass(view.compass);
    if (view.hover) mark(view.hover.x, view.hover.y, 'hover', 0.02);
    for (const s of view.spots || []) mark(s.x, s.y, s.kind, 0.05, s);
    // Where a shot that hits several pieces would land (Steve): the target's field bright, the fields its blast reaches paler
    for (const b of view.blast || []) mark(b.x, b.y, b.main ? 'blast' : 'splash', 0.03);
    if (view.flightLine) markFlightLine(view.flightLine);
    showStand(st, view);
    // The computer's own pick: orange ring only (below), no white one
    const theirPick = !!view.computerMove && computersOwnPick(st, view.computerMove, view);
    gunRings(view.guns, st.human, theirPick ? null : view.chosenGun);
    if (!theirPick && view.selected && view.selected.x !== null && pieces[view.selected.id]) {
      const p = pieceCentre(view.selected), big = view.selected.kind === 'company' || Sim.isTank(view.selected);
      const ring = new T.Mesh(new T.RingGeometry(big ? 0.34 : 0.21, big ? 0.39 : 0.25, 56), new T.MeshBasicMaterial({ color: 0xfff6dc, transparent: true, opacity: 0.95, depthWrite: false }));
      at(ring, p.x, 0.009, p.z, -Math.PI / 2, 0, 0); marks.add(ring);
      ringOnPiece(ring, view.selected.id);
    }
    // The German piece or gun moving now: a ring round it and a word bubble saying what it does (Steve). Made first, so
    // the red score bubbles can keep clear of it
    const aimedOn = (view.targets || []).filter(u => u.x !== null && pieces[u.id]);
    const greyBubble = view.computerMove ? computerMoveMark(st, view.computerMove, aimedOn) : null;
    const inTheWay = diceTagBoxes().concat(greyBubble ? [greyBubble] : []);
    labelled = [];
    if (view.targets && view.targets.length) markTargets(view.targets, view.hotTarget, inTheWay);
    if (view.rallies && view.rallies.length) markRallies(view.rallies);
    // Shooting: a line of sight from the shooter to each target it can see
    if (view.shooter && view.shooter.x !== null && pieces[view.shooter.id]) sightLines(view.shooter, view.targets || [], view.hotTarget);
    // German mortars ranging on a piece: a line from their mortar off the board
    if (view.mortarAim && pieces[view.mortarAim.id]) marks.add(fireArc({ side: Sim.computerSide(st), support: view.aimWhich || 'mortars' }, view.mortarAim, true));
    // ... and to every other piece it could have fired on, dimmer (Steve, 2026-12-18: as yours show)
    if (view.mortarAim) for (const o of view.otherAims || []) if (pieces[o.id]) marks.add(fireArc({ side: Sim.computerSide(st), support: view.aimWhich || 'mortars' }, o, false));
    // Your mortars or artillery choosing a target: an arc from the gun to each one, the one under the pointer brighter
    if (view.fireFrom) for (const t of view.targets || []) if (pieces[t.id]) marks.add(fireArc({ side: st.human, support: view.fireFrom }, t, view.hotTarget && view.hotTarget.id === t.id));
    for (const u of st.units) if (u.ambush && u.x !== null && pieces[u.id]) markAmbush(u);
    if (view.ready) for (const u of st.units) {
      // (not round a piece still out of sight: the paratroopers before they are down)
      if (u.side !== st.human || u.x === null || !pieces[u.id] || !pieces[u.id].visible || u.ambush) continue;
      // (phone version, Steve 2026-12-12: no ring at all round a piece that has moved; picked, it still gets the white one)
      if (!view.ready(u)) continue;
      const p = pieceCentre(u), big = u.kind === 'company' || Sim.isTank(u);
      const ring = new T.Mesh(new T.RingGeometry(big ? 0.3 : 0.17, big ? 0.335 : 0.195, 48), new T.MeshBasicMaterial({ color: 0x7fd06a, transparent: true, opacity: 0.8, depthWrite: false }));
      at(ring, p.x, 0.006, p.z, -Math.PI / 2, 0, 0); marks.add(ring);
      ringOnPiece(ring, u.id);
    }
  }

  // Which field is under a point on the page (by casting a ray onto the table)
  function fieldAt(clientX, clientY) {
    const r = renderer.domElement.getBoundingClientRect();
    const v = new T.Vector2((clientX - r.left) / r.width * 2 - 1, -(clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(v, camera);
    const p = new T.Vector3();
    if (!ray.ray.intersectPlane(table, p)) return null;
    const x = Math.floor(p.x), y = Math.floor(p.z);
    if (!Sim.inside(x, y)) return null;
    // Which of the nine places (Steve): thirds of the field across and down; a corner, an edge, or the middle (null)
    const fx = p.x - x, fz = p.z - y;
    const across = fx < 0.33 ? 'w' : fx > 0.67 ? 'e' : '', down = fz < 0.33 ? 'n' : fz > 0.67 ? 's' : '';
    const side = down + across || null;
    return { x, y, side };
  }

  // Which of a side's pieces is under a point on the page: the model the ray hits first, or else the nearest piece in that field
  function pieceAt(st, clientX, clientY, side) {
    const r = renderer.domElement.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2((clientX - r.left) / r.width * 2 - 1, -(clientY - r.top) / r.height * 2 + 1), camera);
    const mine = st.units.filter(u => u.side === side && u.x !== null && pieces[u.id] && pieces[u.id].visible);
    const hits = ray.intersectObjects(mine.map(u => pieces[u.id]), true);
    if (hits.length) {
      // Climb from the mesh hit to the piece's own group
      for (let o = hits[0].object; o; o = o.parent) { const u = mine.find(m => pieces[m.id] === o); if (u) return u; }
    }
    const p = new T.Vector3();
    if (!ray.ray.intersectPlane(table, p)) return null;
    const fx = Math.floor(p.x), fy = Math.floor(p.z);
    const here = mine.filter(u => u.x === fx && u.y === fy);
    return here.sort((a, b) => pieceCentre(a).distanceTo(p) - pieceCentre(b).distanceTo(p))[0] || null;
  }

  // A picture of a piece for the bottom panel (Steve): its models on their own, lit like the table, seen from the front
  // and a little above. which: 'mortars' or 'artillery' for the guns off the board. Made once for each army and kind
  // (both sides' armies change with the battle: the Finns had the Germans' pictures from the battle before, Steve 2026-12-28)
  const portraits = {};
  let studio = null;
  // elite: as the piece looks on the table (Steve: Rangers, Fallschirmjäger, the gold band)
  function portrait(side, kind, elite = false, arms = '') {
    const key = side + ':' + kind + (elite ? ':elite' : '') + (arms ? ':' + arms : '') + ':' + (side === 'us' ? army : deArmy) + (navy && side === 'us' ? ':' + navy : '');
    if (portraits[key]) return portraits[key];
    // One small renderer, scene and camera for every picture
    if (!studio) {
      const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      r.setSize(200, 160);
      r.outputEncoding = T.sRGBEncoding; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 0.95;
      const sc = new T.Scene();
      sc.add(new T.HemisphereLight(0xfff4e0, 0x3a2a18, 0.75));
      const lamp = new T.DirectionalLight(0xffe8c8, 1.3); lamp.position.set(2, 4, 3); sc.add(lamp);
      studio = { r, sc, cam: new T.PerspectiveCamera(30, 200 / 160, 0.01, 50) };
    }
    const { r, sc, cam } = studio;
    // The models, laid out as on the table: a platoon's bases in a loose triangle, tanks side by side
    const g = new T.Group();
    let bases;
    if (kind === 'bomber') bases = [Models.bomberOnStand(side)];
    else if (kind === 'artillery' && side === 'us' && navy) bases = [Models[navy]()];
    else if (kind === 'mortars' || kind === 'artillery') {
      const m = kind === 'artillery' ? Models.artillery(side) : Models.mortar(side);
      m.scale.setScalar(kind === 'artillery' ? TANKS * 1.7 : MEN * 1.3);
      bases = [m];
    } else bases = buildBases(side, kind, elite, arms);
    if (elite) for (const b of bases) Models.eliteBand(b);
    const spots = kind === 'company' ? [[-0.11, -0.09], [0.11, -0.07], [0, 0.11]] : [[0, 0]];
    bases.forEach((b, i) => { b.position.set(spots[i][0], 0, spots[i][1]); g.add(b); });
    sc.add(g);
    // Framed: the camera off the front corner, a little above, backed off to fit it all
    const box = new T.Box3().setFromObject(g), mid = box.getCenter(new T.Vector3()), size = box.getSize(new T.Vector3()).length();
    cam.position.set(mid.x + size * 0.95, mid.y + size * 0.6, mid.z + size * 0.75);
    cam.lookAt(mid);
    r.render(sc, cam);
    portraits[key] = r.domElement.toDataURL();
    sc.remove(g);
    return portraits[key];
  }

  // The piece whose model is under a point on the page, either side, or null when the pointer is on no model
  function pieceUnder(st, clientX, clientY) {
    const r = renderer.domElement.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2((clientX - r.left) / r.width * 2 - 1, -(clientY - r.top) / r.height * 2 + 1), camera);
    const shown = st.units.filter(u => u.x !== null && pieces[u.id] && pieces[u.id].visible);
    const hits = ray.intersectObjects(shown.map(u => pieces[u.id]), true);
    if (!hits.length) return null;
    // Climb from the mesh hit to the piece's own group
    for (let o = hits[0].object; o; o = o.parent) { const u = shown.find(m => pieces[m.id] === o); if (u) return u; }
    return null;
  }

  // Where a field's top edge is on the page, for labels
  // Where a piece is on the screen: the middle of its bases, a little above the table
  function pieceScreen(u) {
    const p = pieceCentre(u);
    return screenPoint(p.x, p.z, 0.15);
  }

  function screenPoint(x, y, h = 0) {
    const p = new T.Vector3(x, h, y).project(camera), r = renderer.domElement.getBoundingClientRect();
    return { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height };
  }

  // Where a piece's first base is on the table this moment (for the checks in a browser)
  function whereNow(id) {
    const g = pieces[id];
    if (!g) return null;
    const b = g.userData.bases.find(o => o.visible) || g.userData.bases[0];
    return { x: g.position.x + b.position.x, z: g.position.z + b.position.z, visible: g.visible, bases: g.userData.bases.filter(o => o.visible).length };
  }

  return {
    whereNow, reset, diceLeft, labelReport: () => labelReport, init, resize, render, fieldAt, pieceAt,
    pieceUnder, portrait, bounce, bounceGun, busyFor, settledIn, gunAt, targetAt, screenPoint, pieceScreen,
    labelBox, shownLabels, clearDice, respinCompass, clearToken, homeSpots, screenSideOf, gunSpot: (side, which) => ({ x: GUNS[side][which].x, z: GUNS[side][which].z }), fireworks: startFireworks,
    canvas: () => renderer.domElement,
    graphicsTier: () => tier, setGraphics, onGraphicsChange: f => { onTierChange = f; },
    zoomAt, panFromTo, glideTo, closeInOn, followPiece, moveLeft, wordsLeft, wholeBoard, zoomedIn, tableAt, view: () => Object.assign({}, look), movedByHand: () => byHand, showPoints,
    gliding: () => !!lookGoal, seenEnough,
  };
})();
