// Hedgerow: the tabletop in 3D (three.js). The table, the flocked mat, foam hedges, Norman houses,
// painted miniatures on round bases, model tanks and dice, lit like a photograph of a wargame table

const Models = (() => {
  const T = THREE;

  // ---------- Textures painted on a canvas ----------

  function seeded(n) { let a = (n * 2654435761) >>> 0; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; }

  function canvasTexture(w, h, paint, repeat = [1, 1]) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    paint(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...repeat);
    t.anisotropy = 8;
    t.encoding = T.sRGBEncoding;   // painted colours are screen colours
    return t;
  }

  // Honey-coloured table boards with grain
  const woodTex = () => canvasTexture(1024, 1024, (g, w, h) => {
    const R = seeded(3);
    for (let b = 0; b < h; b += 128) {
      g.fillStyle = `hsl(32, ${42 + R() * 8}%, ${40 + R() * 7}%)`; g.fillRect(0, b, w, 128);
      for (let k = 0; k < 40; k++) { g.strokeStyle = `rgba(70,40,15,${0.08 + R() * 0.14})`; g.lineWidth = 1 + R() * 2; const y = b + R() * 128; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + (R() - 0.5) * 14, w * 0.7, y + (R() - 0.5) * 14, w, y + (R() - 0.5) * 8); g.stroke(); }
      g.fillStyle = 'rgba(40,22,8,.6)'; g.fillRect(0, b, w, 3);
    }
  }, [2, 2]);

  // The top of a figure's base (Steve): green flock for the Americans, brown earth for the Germans, so the sides tell apart
  const BASE_EARTH = ['#6b5236', '#7a5f3e', '#5a4430', '#8a6d48', '#4f3c2a', '#76603f'];
  function baseTop(side) {
    // Made once for each side
    const key = side === 'de' ? 'flockTopDe' : 'flockTop';
    if (!M[key]) M[key] = new T.MeshStandardMaterial({ map: side === 'de' ? flockTex('#6a5034', BASE_EARTH, 37) : flockTex('#5f6d3c', GRASS, 31), roughness: 1 });
    return M[key];
  }

  // Flock: a static-grass mat speckled with many greens, browns and straws
  function flockTex(base, flecks, seed) {
    return canvasTexture(512, 512, (g, w, h) => {
      const R = seeded(seed);
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      for (let k = 0; k < 18; k++) { g.fillStyle = flecks[k % flecks.length]; g.globalAlpha = 0.18; g.beginPath(); g.ellipse(R() * w, R() * h, 30 + R() * 90, 20 + R() * 60, 0, 0, 7); g.fill(); }
      g.globalAlpha = 1;
      for (let k = 0; k < 26000; k++) { g.fillStyle = flecks[Math.floor(R() * flecks.length)]; const s = 1 + R() * 2; g.fillRect(R() * w, R() * h, s, s); }
    });
  }
  const GRASS = ['#56663a', '#6b7a43', '#7d8a4c', '#4b5932', '#8c8a4e', '#6d5f3c', '#5f6f3d'];
  const WHEAT = ['#b19d5f', '#8d7c47', '#c4b073', '#a08c50', '#7f8a46'];
  const EARTH = ['#8a785b', '#9a876a', '#75654c', '#a69478', '#6f6048'];

  // ---------- Materials ----------
  // Colours are given as they look on screen, so they are turned into the renderer's linear light first
  // (one material for each look, shared, so that parts can be merged and drawn together)
  const matCache = {};
  const mat = (color, rough = 0.85, metal = 0, extra = {}) => {
    const key = Object.keys(extra).length ? null : [color, rough, metal].join();
    if (key && matCache[key]) return matCache[key];
    const m = new T.MeshStandardMaterial(Object.assign({ roughness: rough, metalness: metal }, extra));
    m.color.set(color).convertSRGBToLinear();
    if (key) matCache[key] = m;
    return m;
  };

  // ---------- Painted parts: many colours drawn in one go (Steve, v253: the Chromebook) ----------
  // A part painted in one plain colour (no picture on it, not see-through, not glowing) can share one mesh with the
  // model's other plain parts: its colour, roughness and metalness go on its points instead of in its material. A figure
  // or a tank is then drawn in one go instead of one for each paint

  // Can this part be painted on its points? Only a plain colour, drawn the ordinary way
  function paintable(c) {
    const m = c.material;
    // (one material, the usual surface, nothing special about the mesh)
    if (!c.isMesh || c.isInstancedMesh || c.isSkinnedMesh || c.userData.keep || Array.isArray(m)) return false;
    if (!m.isMeshStandardMaterial || m.isMeshPhysicalMaterial || m.userData.painted) return false;
    if (c.customDepthMaterial || c.customDistanceMaterial || c.renderOrder !== 0) return false;
    // No picture or pattern on it
    const maps = [m.map, m.normalMap, m.bumpMap, m.roughnessMap, m.metalnessMap, m.emissiveMap, m.alphaMap, m.aoMap, m.lightMap, m.envMap, m.displacementMap];
    if (maps.some(Boolean)) return false;
    // Solid, not glowing, drawn in the usual order
    const glows = m.emissive.r + m.emissive.g + m.emissive.b > 0;
    if (m.transparent || m.opacity < 1 || m.alphaTest > 0 || m.vertexColors || glows || m.wireframe) return false;
    if (m.polygonOffset || !m.depthTest || !m.depthWrite || !m.colorWrite || !m.toneMapped || m.blending !== T.NormalBlending) return false;
    return true;
  }

  // The roughness and metalness come from each point (the 'finish' on it) instead of the material
  function finishOnPoints(shader) {
    // The vertex shader passes each point's finish on
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 finish;\nvarying vec2 vFinish;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFinish = finish;');
    // The fragment shader uses it in place of the material's
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFinish;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFinish.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFinish.y;');
  }

  // The shared material for painted meshes: white, so the points' colours show as they are. One for each way of drawing
  // the faces (one side or both, smooth or flat). Kept in M, so a model being thrown away never frees it
  function paintMaterial(side, flat) {
    const key = 'painted:' + side + ':' + (flat ? 'flat' : 'smooth');
    if (!M[key]) {
      const m = new T.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.8, metalness: 0, side, flatShading: flat });
      m.onBeforeCompile = finishOnPoints;
      m.userData.painted = true;
      M[key] = m;
    }
    return M[key];
  }

  // A part's shape in the model's own space, every triangle with its own three points
  function partInModel(c, toModel) {
    const g = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    const matrix = new T.Matrix4().multiplyMatrices(toModel, c.matrixWorld);
    g.applyMatrix4(matrix);
    // A part mirrored (scaled by less than nothing one way) has its triangles wound the other way round: turn them back,
    // or its outside would face in once it is part of the merged mesh
    if (matrix.determinant() < 0) {
      for (const name of ['position', 'normal']) {
        const a = g.attributes[name].array;
        for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) { const t = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = t; }
      }
    }
    return g;
  }

  // The model's plain parts, all colours together, into one mesh for each way of drawing (one side or both, smooth or
  // flat, casting or taking shadows). Parts hidden when the model is made are left alone
  function paintParts(model, toModel) {
    // The plain parts, grouped by how they are drawn
    const buckets = new Map();
    model.traverseVisible(c => {
      if (!paintable(c)) return;
      const m = c.material;
      const key = [m.side, m.flatShading, c.castShadow, c.receiveShadow].join();
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(c);
    });
    for (const parts of buckets.values()) {
      // (a lone plain part gains nothing)
      if (parts.length < 2) continue;
      const shapes = parts.map(c => partInModel(c, toModel));
      const total = shapes.reduce((n, g) => n + g.attributes.position.count, 0);
      const position = new Float32Array(total * 3), normal = new Float32Array(total * 3);
      const colour = new Float32Array(total * 3), finish = new Float32Array(total * 2);
      let point = 0;
      // For each part: its points, then its paint on every one of them
      parts.forEach((c, i) => {
        const g = shapes[i], count = g.attributes.position.count, m = c.material;
        position.set(g.attributes.position.array, point * 3);
        normal.set(g.attributes.normal.array, point * 3);
        for (let k = point; k < point + count; k++) {
          colour[k * 3] = m.color.r; colour[k * 3 + 1] = m.color.g; colour[k * 3 + 2] = m.color.b;
          finish[k * 2] = m.roughness; finish[k * 2 + 1] = m.metalness;
        }
        point += count;
        g.dispose();
      });
      const merged = new T.BufferGeometry();
      merged.setAttribute('position', new T.BufferAttribute(position, 3));
      merged.setAttribute('normal', new T.BufferAttribute(normal, 3));
      merged.setAttribute('color', new T.BufferAttribute(colour, 3));
      merged.setAttribute('finish', new T.BufferAttribute(finish, 2));
      const first = parts[0];
      const mesh = new T.Mesh(merged, paintMaterial(first.material.side, first.material.flatShading));
      mesh.castShadow = first.castShadow; mesh.receiveShadow = first.receiveShadow;
      // (its own colours, kept for when a moved piece is tinted and then back again: see greyOut in board3d.js)
      mesh.userData.painted = true;
      for (const c of parts) { c.parent.remove(c); c.geometry.dispose(); }
      model.add(mesh);
    }
  }

  // Merge a model's many small parts so the graphics card draws a piece in a few goes instead of dozens: first every plain
  // colour into one painted mesh (above), then what is left into one mesh for each material. Parts with several materials
  // (the flocked bases) and instanced meshes stay as they are
  function mergeParts(model) {
    model.updateMatrixWorld(true);
    paintParts(model, new T.Matrix4().copy(model.matrixWorld).invert());
    model.updateMatrixWorld(true);
    const toModel = new T.Matrix4().copy(model.matrixWorld).invert();
    const buckets = new Map();
    model.traverse(c => {
      if (!c.isMesh || c.isInstancedMesh || Array.isArray(c.material) || c.userData.keep) return;
      const key = c.material.uuid + (c.castShadow ? 'c' : '') + (c.receiveShadow ? 'r' : '');
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(c);
    });
    for (const parts of buckets.values()) {
      if (parts.length < 2) continue;
      const pieces = parts.map(c => {
        const g = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone();
        g.applyMatrix4(new T.Matrix4().multiplyMatrices(toModel, c.matrixWorld));
        return g;
      });
      const total = pieces.reduce((n, g) => n + g.attributes.position.count, 0);
      const position = new Float32Array(total * 3), normal = new Float32Array(total * 3), uv = new Float32Array(total * 2);
      // (colours painted on the points, as on a crater, kept too)
      const colours = pieces[0].attributes.color ? new Float32Array(total * 3) : null;
      let at3 = 0, at2 = 0;
      for (const g of pieces) {
        position.set(g.attributes.position.array, at3);
        if (g.attributes.normal) normal.set(g.attributes.normal.array, at3);
        if (colours && g.attributes.color) colours.set(g.attributes.color.array, at3);
        if (g.attributes.uv) uv.set(g.attributes.uv.array, at2);
        at3 += g.attributes.position.count * 3;
        at2 += g.attributes.position.count * 2;
        g.dispose();
      }
      const merged = new T.BufferGeometry();
      merged.setAttribute('position', new T.BufferAttribute(position, 3));
      merged.setAttribute('normal', new T.BufferAttribute(normal, 3));
      merged.setAttribute('uv', new T.BufferAttribute(uv, 2));
      if (colours) merged.setAttribute('color', new T.BufferAttribute(colours, 3));
      const mesh = new T.Mesh(merged, parts[0].material);
      mesh.castShadow = parts[0].castShadow; mesh.receiveShadow = parts[0].receiveShadow;
      // (a cut-out card's shadow, cut out too: the feathery pines)
      if (parts[0].customDepthMaterial) mesh.customDepthMaterial = parts[0].customDepthMaterial;
      for (const c of parts) { c.parent.remove(c); c.geometry.dispose(); }
      model.add(mesh);
    }
    return model;
  }
  const M = {};
  function materials() {
    M.base = mat('#1d1c1a', 0.55);
    M.flesh = mat('#c99a7c', 0.7);
    M.boot = mat('#2a2017', 0.6);
    M.wood = mat('#5a3d25', 0.7);
    M.steel = mat('#2c2c2a', 0.45, 0.6);
    M.track = mat('#2a2925', 0.7, 0.4);
    M.foam = mat('#26371f', 1);
    M.foamLight = mat('#33472a', 1);
    M.hedgeBase = mat('#4f3f2c', 0.9);
    M.usUniform = mat('#7a7450', 0.85);        // the M41 jacket: a light olive tan
    M.usTrousers = mat('#5e5b3d', 0.85);
    M.usHelmet = mat('#4f5434', 0.6);
    M.usWebbing = mat('#9a8f62', 0.9);
    M.deUniform = mat('#5d6862', 0.85);        // field grey
    M.deTrousers = mat('#56605a', 0.85);
    M.deHelmet = mat('#4a524f', 0.55);
    M.deHelmet.side = T.DoubleSide;           // the Stahlhelm is a lathed shell: both faces show
    M.fjHelmet = mat('#141414', 0.5);          // the Fallschirmjäger's helmet: black (Steve)
    M.fjHelmet.side = T.DoubleSide;
    M.rangerJacket = mat('#6b5236', 0.85);     // the Rangers' brown jacket (Steve: noticeably different)
    M.rangerTrousers = mat('#5a4a33', 0.85);
    M.rangerDiamond = mat('#e07a1f', 0.6);     // the orange Ranger diamond on the back of the helmet
    M.deWebbing = mat('#2e2a25', 0.7);
    M.olive = mat('#4f5432', 0.65, 0.15);      // olive drab paint
    M.dunkelgelb = mat('#a8975f', 0.65, 0.15); // German dark yellow
    M.panzerGrey = mat('#565c5f', 0.65, 0.15); // German tanks (Steve): panzer grey
    M.gold = mat('#e2b53a', 0.3, 0.6);        // an elite piece's band round its bases: bright, glowing a little
    M.gold.emissive = new T.Color('#6a4c08');
    M.gold.side = T.DoubleSide;
    M.white = mat('#e8e4d6', 0.6);
    M.black = mat('#151515', 0.6);
    M.stone = mat('#bfb397', 0.95);
    M.slate = mat('#5d6266', 0.7);
    M.shutter = mat('#5e6a5c', 0.8);
    M.window = mat('#262624', 0.3, 0.2);
    // The dice matt, with no shine (Steve: the lamp over the American corner glared off them, too bright to read), like
    // the drawn token: they take light and shadow but never glare
    M.die = mattMat('#b5261e');
    M.pip = mattMat('#f4efe6');
  }
  // A colour that takes light and shadow but has no shine at all
  function mattMat(color) {
    const m = new T.MeshLambertMaterial();
    m.color.set(color).convertSRGBToLinear();
    return m;
  }

  // ---------- Small helpers ----------
  const box = (w, h, d, m) => new T.Mesh(new T.BoxGeometry(w, h, d), m);
  const cyl = (rt, rb, h, m, seg = 16) => new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg), m);
  const sphere = (r, m, ws = 16, hs = 12) => new T.Mesh(new T.SphereGeometry(r, ws, hs), m);
  function at(o, x, y, z, rx = 0, ry = 0, rz = 0) { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; }
  function castAll(o) { o.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } }); return o; }

  // A side profile pushed out to a width: how tank hulls and turrets get their sloped faces
  function profile(points, width, m, bevel = 0.01) {
    const s = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
    const g = new T.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2 });
    g.translate(0, 0, -width / 2 + bevel);
    return new T.Mesh(g, m);
  }

  // ---------- Men ----------
  // A painted figure, on its own round base or (base = false) standing on a shared one. A man is about 0.11 tall
  // before the game scales the men up (they are bigger models than the tanks: 1:54 against 1:76)
  // elite (Steve): the Americans are Rangers in brown, with the orange diamond on the helmet; the Germans are
  // Fallschirmjäger in a camouflage jump smock and the black rimless helmet
  // The British (Steve: Dunkirk): the 'us' side's men in light brown battledress and a green Brodie helmet. Set for each
  // game's table (see Board's build)
  let britishLook = false, sovietLook = false;
  // The 'de' side's army for this table (Steve, 2026-11-16: the Finns in the Winter War): 'de' the Germans, 'fi' the Finns
  let finnLook = false;
  function setDeArmy(army) {
    finnLook = army === 'fi';
    // The Finns: white snowsuits and white hoods over their grey
    if (!M.fiSuit) {
      M.fiSuit = mat('#e9ebe6', 0.9);
      M.fiTrousers = mat('#dcded8', 0.9);
      M.fiWebbing = mat('#7d7a6c', 0.9);
    }
  }
  // Which army the 'us' side is for this table: 'us', 'uk' (Dunkirk) or 'su' (Stalingrad, Steve)
  function setArmy(army) {
    setBritish(army === 'uk');
    sovietLook = army === 'su';
    // The Soviets (Steve): khaki-brown tunics, the green SSh-40 helmet
    if (!M.suUniform) {
      M.suUniform = mat('#857a52', 0.9);
      M.suTrousers = mat('#6d6646', 0.9);
      M.suWebbing = mat('#6a5a3c', 0.9);
      M.suHelmet = mat('#4a5634', 0.6);
      // The SSh-40 is a lathed shell like the Stahlhelm: both faces show (Steve, 2026-12-18: with only one, the dome
      // was culled and just the inside of the far rim showed, a crescent hovering over the head)
      M.suHelmet.side = T.DoubleSide;
    }
  }
  function setBritish(on) {
    britishLook = on;
    if (!M.ukUniform) {
      M.ukUniform = mat('#9a7d52', 0.9);       // khaki battledress, a light brown
      M.ukTrousers = mat('#8a6f48', 0.9);
      M.ukWebbing = mat('#b3a67c', 0.9);       // pale blancoed webbing
      M.ukHelmet = mat('#4f5434', 0.6);        // the Brodie helmet, green
    }
  }
  function soldier(side, pose = 0, base = true, elite = false, arms = '') {
    const us = side === 'us', g = new T.Group();
    const uk = us && britishLook, su = us && sovietLook, fi = !us && finnLook;
    // (Soviet guards look as the others do: no camouflage, Steve)
    const fj = !us && elite && !fi, ranger = us && elite && !uk && !su;
    const uni = fi ? M.fiSuit : fj ? camoCloth('de') : su ? M.suUniform : uk ? M.ukUniform : ranger ? M.rangerJacket : us ? M.usUniform : M.deUniform;
    const legs = fi ? M.fiTrousers : su ? M.suTrousers : uk ? M.ukTrousers : ranger ? M.rangerTrousers : us ? M.usTrousers : M.deTrousers;
    const web = fi ? M.fiWebbing : su ? M.suWebbing : uk ? M.ukWebbing : us ? M.usWebbing : M.deWebbing;
    // Base: a black disc with a bevel
    if (base) g.add(at(cyl(0.032, 0.034, 0.008, M.base, 24), 0, 0.004, 0));
    // Legs apart, boots (US leggings are paler)
    for (const s of [-1, 1]) {
      g.add(at(cyl(0.0065, 0.0055, 0.045, legs, 8), 0.004 * s + pose * 0.004 * s, 0.032, 0.007 * s, 0, 0, 0.12 * s * pose));
      g.add(at(box(0.012, 0.008, 0.009, us ? M.usWebbing : M.boot), 0.006 * s, 0.012, 0.007 * s));
    }
    // Body: jacket, belt with pouches, and (German) the bread bag and mess tin. The paratrooper's jump smock is longer,
    // down over the hips
    g.add(at(box(0.026, 0.038, 0.016, uni), 0, 0.075, 0));
    if (fj) g.add(at(box(0.028, 0.014, 0.018, uni), 0, 0.052, 0));
    g.add(at(box(0.027, 0.006, 0.017, web), 0, 0.058, 0));
    for (const s of [-1, 1]) g.add(at(box(0.007, 0.008, 0.004, web), 0.008 * s, 0.059, 0.009));
    g.add(at(box(0.004, 0.036, 0.018, web), 0.0, 0.077, 0.0, 0, 0, 0.5));
    // Arms holding the rifle across the chest, the rifle pointing up and forward
    g.add(at(box(0.008, 0.026, 0.008, uni), 0.012, 0.074, 0.011, 0.6, 0, -0.5));
    g.add(at(box(0.008, 0.026, 0.008, uni), -0.006, 0.072, -0.011, -0.4, 0, 0.6));
    // (a submachine gunner carries his PPSh or MP 40, Steve, held lower and flatter)
    if (arms === 'smg') g.add(at(smgGun(side), 0.016, 0.07, 0.004, 0, 0, 0.35));
    else {
      const rifle = new T.Group();
      rifle.add(at(box(0.07, 0.006, 0.006, M.wood), 0, 0, 0));
      rifle.add(at(cyl(0.0018, 0.0018, 0.03, M.steel, 6), 0.045, 0.002, 0, 0, 0, Math.PI / 2));
      at(rifle, 0.008, 0.078, 0.002, 0, 0, 0.75);
      g.add(rifle);
    }
    g.add(at(sphere(0.0045, M.flesh, 8, 6), 0.02, 0.083, 0.004));
    // Head and helmet: the round American M1, the flared German Stahlhelm
    g.add(at(sphere(0.0085, M.flesh, 12, 10), 0, 0.104, 0));
    if (fi) {
      // The Finn's white snowsuit hood, pulled up round his head
      const hood = sphere(0.0118, M.fiSuit, 14, 10); hood.scale.set(1, 1.05, 1);
      g.add(at(hood, -0.002, 0.106, 0));
    } else if (su) {
      // The SSh-40: a deep round dome with a short flared rim all round
      const lathe = new T.LatheGeometry([[0, 0.0128], [0.0085, 0.0118], [0.0122, 0.006], [0.013, 0.0], [0.0142, -0.0028], [0.0144, -0.0034]].map(([x, y]) => new T.Vector2(x, y)), 16);
      g.add(at(new T.Mesh(lathe, M.suHelmet), 0, 0.108, 0));
    } else if (uk) {
      // The Brodie: a shallow dome on a wide flat brim
      const h = sphere(0.0105, M.ukHelmet, 16, 10); h.scale.set(1, 0.55, 1); g.add(at(h, 0, 0.11, 0));
      g.add(at(cyl(0.0175, 0.0175, 0.0018, M.ukHelmet, 18), 0, 0.109, 0));
    } else if (us) {
      const h = sphere(0.0125, M.usHelmet, 16, 10); h.scale.set(1, 0.72, 1.05); g.add(at(h, 0, 0.11, 0));
      g.add(at(cyl(0.0135, 0.0135, 0.002, M.usHelmet, 16), 0, 0.106, 0));
      // Rangers: the orange diamond on the back of the helmet
      if (ranger) g.add(at(box(0.001, 0.006, 0.006, M.rangerDiamond), -0.0128, 0.111, 0, Math.PI / 4, 0, 0));
    } else if (fj) {
      // The paratrooper's helmet (Steve): round, close to the head, no flared brim, in black
      const lathe = new T.LatheGeometry([[0, 0.0125], [0.008, 0.0115], [0.0118, 0.006], [0.0128, 0.0], [0.0132, -0.003], [0.0128, -0.0035]].map(([x, y]) => new T.Vector2(x, y)), 16);
      g.add(at(new T.Mesh(lathe, M.fjHelmet), 0, 0.108, 0));
    } else {
      // The Stahlhelm, with its flared brim
      const lathe = new T.LatheGeometry([[0, 0.012], [0.008, 0.011], [0.0115, 0.006], [0.0125, 0.0], [0.0155, -0.004], [0.0158, -0.0045]].map(([x, y]) => new T.Vector2(x, y)), 16);
      g.add(at(new T.Mesh(lathe, M.deHelmet), 0, 0.108, 0));
    }
    return castAll(g);
  }

  // Camouflage cloth, made once a side: the American two-tone green and brown spots (not used now: the Rangers wear
  // brown), the German paratroopers' splinter pattern of green and brown slashes on tan
  const camo = {};
  function camoCloth(side) {
    if (camo[side]) return camo[side];
    const us = side === 'us';
    const tex = canvasTexture(128, 128, (g, w, h) => {
      const R = seeded(us ? 61 : 67);
      g.fillStyle = us ? '#6f7448' : '#8f8a62'; g.fillRect(0, 0, w, h);
      for (let k = 0; k < 60; k++) {
        g.fillStyle = ['#3f4a2a', '#5a4630', '#4f6236'][k % 3];
        g.beginPath();
        if (us) g.ellipse(R() * w, R() * h, 4 + R() * 8, 3 + R() * 6, R() * 3, 0, 7);
        else { const x = R() * w, y = R() * h, a = R() * 3; g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 22, y + Math.sin(a) * 22); g.lineTo(x + Math.cos(a + 0.5) * 9, y + Math.sin(a + 0.5) * 9); }
        g.fill();
      }
    });
    camo[side] = new T.MeshStandardMaterial({ map: tex, roughness: 0.85 });
    return camo[side];
  }

  // A platoon: three figures together on one small round flocked base (Steve: round, three a base), as wargamers base
  // a section. Elite: Rangers or Fallschirmjäger. Built facing +x (east)
  function squad(side, elite = false, arms = '') {
    const g = new T.Group();
    // A small oval base, its top flocked like the table, its edge painted dark
    const b = new T.Mesh(new T.CylinderGeometry(0.062, 0.064, 0.008, 32), [mat('#3b3326', 0.8), baseTop(side), M.base]);
    g.add(at(b, 0, 0.004, 0));
    // A little flock on the base, as on a finished model
    const tuft = mat(side === 'de' ? '#6e5a3a' : '#5d6b3c', 1);
    for (const [x, z] of [[-0.04, 0.03], [0.035, -0.04], [0.03, 0.04]]) g.add(at(sphere(0.007, tuft, 6, 4), x, 0.009, z));
    // Three men in a triangle on the round base
    [[0.024, 0.0, 1], [-0.018, -0.028, 0], [-0.018, 0.028, -1]].forEach(([x, z, p], i) => {
      const s = soldier(side, p, false, elite, arms); at(s, x, 0.008, z, 0, (i - 1) * 0.2, 0); g.add(s);
    });
    return castAll(g);
  }

  // A weapons team on a round flocked base. A machine-gun team is three men round a big gun on its tripod
  // (gunner kneeling behind, loader beside, an ammunition carrier with his boxes); an anti-tank team is two men on one base:
  // the gunner with a big tube, the loader with a big bag of rockets
  function team(side, kind) {
    const g = new T.Group();
    const base = new T.Mesh(new T.CylinderGeometry(0.062, 0.064, 0.008, 32), [mat('#3b3326', 0.8), baseTop(side), M.base]);
    g.add(at(base, 0, 0.004, 0));
    if (kind === 'mg' || kind === 'mg42') {
      // The gun at the front of the base: a tripod, the receiver, a long barrel in its perforated jacket, the ammunition belt
      const gun = new T.Group();
      for (const [ax, az] of [[-0.03, -0.025], [-0.03, 0.025], [0.025, 0]]) {
        const leg = cyl(0.0022, 0.0022, 0.05, M.steel, 6);
        leg.lookAt(ax, -0.035, az); leg.rotateX(Math.PI / 2);
        gun.add(at(leg, ax / 2, 0.022, az / 2));
      }
      gun.add(at(box(0.04, 0.016, 0.014, M.steel), -0.006, 0.042, 0));
      gun.add(at(cyl(0.0055, 0.0055, 0.06, kind === 'mg42' ? M.steel : M.black, 10), 0.044, 0.044, 0, 0, 0, Math.PI / 2));
      gun.add(at(cyl(0.0025, 0.0025, 0.022, M.steel, 6), 0.085, 0.044, 0, 0, 0, Math.PI / 2));
      gun.add(at(box(0.008, 0.02, 0.006, M.wood), -0.03, 0.04, 0));
      gun.add(at(box(0.02, 0.003, 0.008, mat('#8a7a3a', 0.6, 0.4)), -0.004, 0.035, 0.012, 0.6, 0, 0));
      at(gun, 0.02, 0.008, 0);
      g.add(gun);
      // Gunner kneeling behind the gun, loader beside it, ammunition carrier behind with two boxes
      const gunner = soldier(side, 0, false); gunner.scale.y = 0.72; g.add(at(gunner, -0.02, 0.008, 0, 0, 0, 0));
      const loader = soldier(side, 1, false); loader.scale.y = 0.75; g.add(at(loader, 0.0, 0.008, 0.035, 0, -0.4, 0));
      g.add(at(soldier(side, -1, false), -0.04, 0.008, -0.035, 0, 0.3, 0));
      for (const z of [-0.012, 0.006]) g.add(at(box(0.012, 0.01, 0.016, side === 'us' ? M.usHelmet : M.deHelmet), -0.045, 0.013, z));
    } else if (kind === 'boys') {
      const gunner = soldier(side, 0, false); gunner.scale.y = 0.55; g.add(at(gunner, -0.025, 0.008, -0.006, 0, 0, 0));
      const rifle = new T.Group();
      rifle.add(at(cyl(0.0032, 0.0032, 0.13, M.steel, 8), 0.065, 0, 0, 0, 0, Math.PI / 2));
      rifle.add(at(cyl(0.0058, 0.0058, 0.012, M.steel, 10), 0.132, 0, 0, 0, 0, Math.PI / 2));   // the muzzle brake
      rifle.add(at(box(0.05, 0.01, 0.009, M.wood), -0.012, -0.002, 0));                          // the body and grip
      rifle.add(at(box(0.016, 0.016, 0.007, M.steel), 0.0, 0.012, 0));                          // the box magazine on top
      rifle.add(at(box(0.012, 0.02, 0.012, M.wood), -0.04, -0.004, 0));                          // the padded butt
      rifle.add(at(cyl(0.0016, 0.0016, 0.04, M.steel, 6), 0.06, -0.02, 0, 0, 0, 0.2));           // the monopod
      g.add(at(rifle, 0.0, 0.05, -0.006));
      const mate = soldier(side, 1, false); mate.scale.y = 0.74; g.add(at(mate, -0.024, 0.008, 0.03, 0, 0.3, 0));
    } else if (kind === 'sniper') {
      // The sniper kneeling with his long scoped rifle, his spotter beside him with binoculars
      const shot = soldier(side, 0, false); shot.scale.y = 0.72; g.add(at(shot, 0.0, 0.008, -0.012, 0, 0, 0));
      g.add(at(cyl(0.0022, 0.0022, 0.1, M.wood, 6), 0.04, 0.06, -0.012, 0, 0, Math.PI / 2 - 0.06));
      g.add(at(cyl(0.0035, 0.0035, 0.024, M.black, 8), 0.03, 0.068, -0.012, 0, 0, Math.PI / 2));
      const spotter = soldier(side, 1, false); spotter.scale.y = 0.74; g.add(at(spotter, -0.022, 0.008, 0.026, 0, 0.3, 0));
      for (const z of [0.022, 0.03]) g.add(at(cyl(0.003, 0.003, 0.01, M.black, 8), -0.008, 0.07, z, 0, 0, Math.PI / 2));
    } else {
      // Two men: the gunner with a big anti-tank tube on his shoulder, and his loader carrying the rockets in a big bag
      const tubeMat = kind === 'schreck' ? mat('#4f5a3c', 0.6, 0.2) : mat('#56603a', 0.6, 0.2);
      g.add(at(soldier(side, 0, false), 0.018, 0.008, -0.018, 0, -0.15, 0));
      const tube = new T.Group();
      tube.add(at(cyl(0.0068, 0.0068, 0.11, tubeMat, 14), 0, 0, 0, 0, 0, Math.PI / 2));
      tube.add(at(cyl(0.009, 0.0075, 0.016, tubeMat, 14), -0.056, 0, 0, 0, 0, Math.PI / 2));   // the flared back end
      tube.add(at(box(0.012, 0.016, 0.004, M.wood), 0.01, -0.012, 0));                         // grip and trigger
      if (kind === 'schreck') tube.add(at(box(0.004, 0.03, 0.034, tubeMat), 0.035, 0.004, 0)); // the Panzerschreck's blast shield
      g.add(at(tube, 0.025, 0.098, -0.016, 0, 0, 0.08));
      // The loader in front: a big square bag of rockets carried at his side, like a suitcase
      g.add(at(soldier(side, 1, false), -0.02, 0.008, 0.026, 0, 0.25, 0));
      g.add(at(box(0.036, 0.04, 0.016, mat(side === 'us' ? '#7d7650' : '#5a5040', 0.9)), -0.02, 0.03, 0.05, 0, 0.25, 0));
      g.add(at(box(0.037, 0.004, 0.017, M.boot), -0.02, 0.051, 0.05, 0, 0.25, 0));
      g.add(at(box(0.012, 0.006, 0.004, M.boot), -0.02, 0.056, 0.05, 0, 0.25, 0));
    }
    return castAll(g);
  }

  // The captain: the company commander on his own base, with a tall company guidon (blue, crossed rifles in white),
  // so he is easy to find on the table. There is one for the whole company
  function captain(side, flagOf = '') {
    const g = new T.Group();
    g.add(at(new T.Mesh(new T.CylinderGeometry(0.045, 0.047, 0.008, 28), [mat('#3b3326', 0.8), baseTop(side), M.base]), 0, 0.004, 0));
    g.add(at(soldier(side, 0, false), 0.01, 0.008, 0.008));
    // The guidon on its pole
    g.add(at(cyl(0.0016, 0.0016, 0.24, M.wood, 6), -0.022, 0.128, -0.018));
    g.add(at(sphere(0.003, mat('#c9a53a', 0.4, 0.6), 8, 6), -0.022, 0.25, -0.018));
    const flag = new T.Group();
    // Blue with crossed rifles in white for the Americans; plain red for the Germans (Steve)
    if (flagOf === 'uk') unionJack(flag);
    else if (flagOf === 'fi') finnishFlag(flag);
    else if (flagOf === 'su') {
      // The Soviets' red banner with a gold star (Steve)
      flag.add(at(box(0.07, 0.045, 0.002, mat('#b3261e', 0.8)), 0.035, 0, 0));
      flag.add(at(box(0.012, 0.012, 0.003, mat('#f2c94c', 0.6)), 0.014, 0.012, 0, 0, 0, Math.PI / 4));
    } else {
      flag.add(at(box(0.07, 0.045, 0.002, mat(side === 'us' ? '#2f4f86' : '#c0261c', 0.8)), 0.035, 0, 0));
      if (side === 'us') for (const r of [0.6, -0.6]) flag.add(at(box(0.05, 0.004, 0.0025, mat('#f2efe6', 0.8)), 0.035, 0, 0, 0, 0, r));
    }
    at(flag, -0.022, 0.222, -0.018, 0, 0.35, 0);
    g.add(flag);
    return castAll(g);
  }

  // The Union Jack (Steve: the British need their own flag): blue, the white and red diagonals, the white and red cross
  function unionJack(flag) {
    const blue = mat('#22356b', 0.8), white = mat('#f2efe6', 0.8), red = mat('#c0261c', 0.8);
    const w = 0.07, h = 0.045, slant = Math.atan2(h, w);
    flag.add(at(box(w, h, 0.002, blue), 0.035, 0, 0));
    for (const r of [slant, -slant]) {
      flag.add(at(box(0.083, 0.008, 0.0024, white), 0.035, 0, 0, 0, 0, r));
      flag.add(at(box(0.083, 0.003, 0.0028, red), 0.035, 0, 0, 0, 0, r));
    }
    flag.add(at(box(w, 0.012, 0.0032, white), 0.035, 0, 0));
    flag.add(at(box(0.012, h, 0.0032, white), 0.035, 0, 0));
    flag.add(at(box(w, 0.006, 0.0036, red), 0.035, 0, 0));
    flag.add(at(box(0.006, h, 0.0036, red), 0.035, 0, 0));
  }

  // A PaK 40 anti-tank gun: split trail, wheels, the angled shield and a long barrel with its muzzle brake
  function pak() {
    const g = new T.Group(), paint = camoPaint();
    for (const s of [-1, 1]) g.add(at(box(0.11, 0.008, 0.008, paint), -0.06, 0.012, s * 0.025, 0, s * 0.35, 0));
    for (const s of [-1, 1]) g.add(at(wheel(0.022, 0.012, M.track), 0.0, 0.022, s * 0.04));
    g.add(at(box(0.006, 0.05, 0.09, paint), 0.012, 0.04, 0, 0, 0, -0.15));
    g.add(at(cyl(0.004, 0.005, 0.15, M.steel, 10), 0.08, 0.04, 0, 0, 0, Math.PI / 2));
    g.add(at(cyl(0.007, 0.007, 0.012, M.steel, 10), 0.155, 0.04, 0, 0, 0, Math.PI / 2));
    // Its crew of three (Steve): the gunner crouched at the sight behind the shield, the loader with a shell beside the
    // breech, and one kneeling at the trail
    const gunner = soldier('de', 0, false); gunner.scale.y = 0.75; g.add(at(gunner, -0.025, 0, -0.03, 0, 0, 0));
    const loader = soldier('de', 1, false); loader.scale.y = 0.8; g.add(at(loader, -0.03, 0, 0.035, 0, -0.3, 0));
    const trail = soldier('de', -1, false); trail.scale.y = 0.72; g.add(at(trail, -0.1, 0, 0, 0, 0.4, 0));
    return castAll(g);
  }

  // ---------- Fire support, off the edge of the board ----------
  // A mortar team on a flocked base: the baseplate, the tube up at a steep angle on its bipod, two crew kneeling by it.
  // The American 81 mm M1 in olive drab, the German 8 cm GrW 34 in field grey. Its front is +x
  function mortar(side) {
    const g = new T.Group(), us = side === 'us';
    g.add(at(new T.Mesh(new T.CylinderGeometry(0.07, 0.072, 0.008, 32), [mat('#3b3326', 0.8), baseTop(side), M.base]), 0, 0.004, 0));
    const paint = us ? M.olive : mat('#4a524f', 0.6, 0.2);
    // Baseplate and tube
    g.add(at(box(0.034, 0.005, 0.034, M.steel), -0.012, 0.011, 0));
    g.add(at(cyl(0.0048, 0.0048, 0.075, paint, 12), 0.006, 0.04, 0, 0, 0, -0.62));
    g.add(at(cyl(0.0058, 0.0058, 0.006, M.steel, 12), 0.028, 0.07, 0, 0, 0, -0.62));     // the muzzle ring
    // The bipod: two legs splayed forward, and the sight
    for (const s of [-1, 1]) g.add(at(cyl(0.0018, 0.0018, 0.045, M.steel, 6), 0.03, 0.03, s * 0.012, s * 0.35, 0, 0.25));
    g.add(at(box(0.006, 0.008, 0.006, M.steel), 0.02, 0.05, 0.009));
    // Two crew: one kneeling with a bomb ready, one by the sight
    const loader = soldier(side, 0, false); loader.scale.y = 0.72; g.add(at(loader, -0.012, 0.008, 0.035, 0, 0.6, 0));
    const aimer = soldier(side, 1, false); aimer.scale.y = 0.75; g.add(at(aimer, -0.03, 0.008, -0.03, 0, -0.3, 0));
    return castAll(g);
  }

  // A bomber (Steve), nose towards +x: the Americans' four-engined B-17 in olive drab with white stars, the Germans'
  // twin-engined Ju 88 in grey-green with crosses
  function bomber(side) {
    // (the British at Dunkirk fly the Blenheim, Steve)
    if (side === 'us' && britishLook) return blenheim();
    const g = new T.Group(), us = side === 'us';
    const paint = us ? mat('#5f6240', 0.6, 0.2) : mat('#57675a', 0.6, 0.2);
    const glass = mat('#a9cfdd', 0.2, 0.3);
    const blur = mat('#2c2c2a', 0.5, 0.2, { transparent: true, opacity: 0.35 });
    const length = us ? 0.86 : 0.7, radius = us ? 0.056 : 0.052, span = us ? 1.16 : 0.8;
    // The fuselage, narrowing to the tail, and the glazed nose
    g.add(at(cyl(radius, radius * 0.45, length, paint), 0, 0, 0, 0, 0, -Math.PI / 2));
    const nose = new T.Mesh(new T.SphereGeometry(radius, 14, 10), glass);
    nose.scale.x = us ? 1.3 : 1.7;
    g.add(at(nose, length / 2, 0, 0));
    // The cockpit: glass on top, further back on the B-17
    g.add(at(box(0.09, 0.03, radius * 1.1, glass), us ? length * 0.3 : length * 0.36, radius * 0.9, 0));
    // The wings: wide by the fuselage, narrower at the tips
    g.add(at(box(0.17, 0.012, span * 0.55, paint), length * 0.06, 0, 0));
    for (const s of [-1, 1]) g.add(at(box(0.11, 0.01, span * 0.24, paint), length * 0.07, 0, s * span * 0.38));
    // The tailplane and the fin (the B-17's tall)
    g.add(at(box(0.08, 0.009, span * 0.34, paint), -length * 0.44, 0.01, 0));
    g.add(at(box(0.1, us ? 0.17 : 0.12, 0.012, paint), -length * 0.44, us ? 0.09 : 0.07, 0));
    // The engines, each with its propeller a blur in front
    const engines = us ? [0.18, 0.34] : [0.17];
    for (const s of [-1, 1]) for (const out of engines) {
      g.add(at(cyl(0.024, 0.018, 0.12, M.steel, 10), length * 0.14, -0.004, s * out, 0, 0, -Math.PI / 2));
      g.add(at(cyl(0.07, 0.07, 0.003, blur, 20), length * 0.14 + 0.065, -0.004, s * out, 0, 0, -Math.PI / 2));
    }
    // The markings on the wings
    for (const s of [-1, 1]) {
      if (us) {
        g.add(at(cyl(0.042, 0.042, 0.002, mat('#1d2c56', 0.7), 20), length * 0.07, 0.007, s * span * 0.38));
        g.add(at(cyl(0.024, 0.024, 0.002, M.white, 5), length * 0.07, 0.009, s * span * 0.38));
      } else {
        const white = M.white, black = mat('#141414', 0.7);
        g.add(at(box(0.07, 0.002, 0.024, white), length * 0.07, 0.007, s * span * 0.38));
        g.add(at(box(0.024, 0.002, 0.07, white), length * 0.07, 0.007, s * span * 0.38));
        g.add(at(box(0.056, 0.002, 0.012, black), length * 0.07, 0.009, s * span * 0.38));
        g.add(at(box(0.012, 0.002, 0.056, black), length * 0.07, 0.009, s * span * 0.38));
      }
    }
    return castAll(g);
  }

  // The C-47 Skytrain (Steve: the paratroopers' and supply plane): a round olive fuselage with a solid nose, two radial
  // engines, a low wing, and the black and white invasion stripes round the wings and the tail
  function c47() {
    const g = new T.Group();
    const paint = mat('#5f6240', 0.6, 0.2), glass = mat('#a9cfdd', 0.2, 0.3), black = mat('#141414', 0.7);
    const blur = mat('#2c2c2a', 0.5, 0.2, { transparent: true, opacity: 0.35 });
    const length = 0.7, radius = 0.05, span = 0.98;
    g.add(at(cyl(radius, radius * 0.4, length, paint), 0, 0, 0, 0, 0, -Math.PI / 2));
    const nose = new T.Mesh(new T.SphereGeometry(radius, 14, 10), paint); nose.scale.x = 1.4;
    g.add(at(nose, length / 2, 0, 0));
    g.add(at(box(0.06, 0.022, radius * 1.2, glass), length * 0.36, radius * 0.75, 0));
    // The wing, low on the fuselage, and the invasion stripes across it each side
    g.add(at(box(0.15, 0.012, span * 0.5, paint), length * 0.05, -radius * 0.6, 0));
    for (const s of [-1, 1]) {
      g.add(at(box(0.1, 0.01, span * 0.26, paint), length * 0.06, -radius * 0.6, s * span * 0.37));
      for (let k = 0; k < 5; k++) g.add(at(box(0.1, 0.002, 0.018, k % 2 ? M.white : black), length * 0.06, -radius * 0.6 + 0.007, s * (span * 0.27 + k * 0.018)));
    }
    // Stripes round the fuselage near the tail
    for (let k = 0; k < 5; k++) g.add(at(cyl(radius * 0.72, radius * 0.72, 0.016, k % 2 ? M.white : black, 14), -length * 0.22 - k * 0.016, 0, 0, 0, 0, -Math.PI / 2));
    // The tailplane and fin
    g.add(at(box(0.07, 0.008, span * 0.3, paint), -length * 0.44, 0.01, 0));
    g.add(at(box(0.09, 0.11, 0.01, paint), -length * 0.44, 0.06, 0));
    // The two engines with their propellers a blur
    for (const s of [-1, 1]) {
      g.add(at(cyl(0.03, 0.022, 0.1, M.steel, 12), length * 0.14, -radius * 0.4, s * 0.17, 0, 0, -Math.PI / 2));
      g.add(at(cyl(0.065, 0.065, 0.003, blur, 20), length * 0.14 + 0.055, -radius * 0.4, s * 0.17, 0, 0, -Math.PI / 2));
      g.add(at(cyl(0.04, 0.04, 0.002, mat('#1d2c56', 0.7), 20), length * 0.06, -radius * 0.6 + 0.008, s * span * 0.4));
      g.add(at(cyl(0.022, 0.022, 0.002, M.white, 5), length * 0.06, -radius * 0.6 + 0.01, s * span * 0.4));
    }
    return castAll(g);
  }

  // A supply crate on the table (Steve): a wooden box with its parachute lying crumpled beside it, olive drab like
  // the one it came down under (js/chute.js)
  function supplyCrate() {
    const g = new T.Group();
    const wood = mat('#8a6a3e', 0.9), chute = mat('#77764a', 0.9);
    g.add(at(box(0.07, 0.05, 0.05, wood), 0, 0.025, 0));
    for (const x of [-0.025, 0.025]) g.add(at(box(0.006, 0.052, 0.052, mat('#5c4426', 0.9)), x, 0.025, 0));
    g.add(at(starMesh(0.012), 0, 0.051, 0, -Math.PI / 2, 0, 0));
    const silk = new T.Mesh(new T.SphereGeometry(0.06, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), chute);
    silk.scale.set(1.3, 0.18, 0.9);
    g.add(at(silk, -0.08, 0.004, 0.03));
    return castAll(g);
  }

  // The bomber waiting off the board: smaller, on a wargamer's flying stand
  // The Bristol Blenheim IV (Steve: the RAF's bomber at Dunkirk, 1940): smaller than the Ju 88, a short glazed nose
  // stepped down in front of the cockpit, two radial engines in nacelles close to the fuselage, a turret half sunk in its
  // back, one fin; dark earth and dark green, blue and red roundels on the wings. Front +x, as the others
  function blenheim() {
    const g = new T.Group();
    const green = mat('#4b5234', 0.65, 0.15), earth = mat('#6b5a3a', 0.65, 0.15);
    const glass = mat('#a9cfdd', 0.2, 0.3), black = mat('#1c1c1a', 0.6, 0.2);
    const blur = mat('#2c2c2a', 0.5, 0.2, { transparent: true, opacity: 0.35 });
    const length = 0.6, radius = 0.042, span = 0.78;
    // The fuselage, narrowing to the tail, and the short glazed nose
    g.add(at(cyl(radius, radius * 0.4, length, green), 0, 0, 0, 0, 0, -Math.PI / 2));
    const nose = new T.Mesh(new T.SphereGeometry(radius, 14, 10), glass);
    nose.scale.x = 1.1;
    g.add(at(nose, length / 2, 0, 0));
    // The cockpit glazing running back from the nose, and the dorsal turret half sunk behind the wing
    g.add(at(box(0.07, 0.022, radius * 1.2, glass), length * 0.36, radius * 0.75, 0));
    const turret = new T.Mesh(new T.SphereGeometry(0.022, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), glass);
    g.add(at(turret, -length * 0.1, radius * 0.85, 0));
    // The wings, a dark earth patch across each, and the roundels
    g.add(at(box(0.14, 0.011, span * 0.5, green), length * 0.08, -0.008, 0));
    for (const s of [-1, 1]) {
      g.add(at(box(0.095, 0.009, span * 0.26, green), length * 0.09, -0.008, s * span * 0.37));
      g.add(at(box(0.07, 0.002, span * 0.14, earth), length * 0.07, -0.002, s * span * 0.32, 0, 0.35 * s, 0));
      g.add(at(cyl(0.036, 0.036, 0.002, mat('#1d2c56', 0.7), 20), length * 0.09, -0.002, s * span * 0.4));
      g.add(at(cyl(0.016, 0.016, 0.002, mat('#9a2a24', 0.7), 16), length * 0.09, 0, s * span * 0.4));
    }
    // The tailplane and the single fin
    g.add(at(box(0.07, 0.008, span * 0.32, green), -length * 0.44, 0.008, 0));
    g.add(at(box(0.08, 0.09, 0.01, green), -length * 0.44, 0.05, 0));
    // Two radial engines in long nacelles just out from the fuselage, each with its propeller a blur in front
    for (const s of [-1, 1]) {
      g.add(at(cyl(0.026, 0.016, 0.16, green, 12), length * 0.12, -0.01, s * 0.13, 0, 0, -Math.PI / 2));
      g.add(at(cyl(0.027, 0.027, 0.02, black, 14), length * 0.12 + 0.08, -0.01, s * 0.13, 0, 0, -Math.PI / 2));
      g.add(at(cyl(0.06, 0.06, 0.003, blur, 20), length * 0.12 + 0.095, -0.01, s * 0.13, 0, 0, -Math.PI / 2));
    }
    return castAll(g);
  }

  // ---------- Stalingrad, 1942 (Steve) ----------

  // The Soviet paint: the dark green of their tanks and guns
  function sovietPaint() {
    if (!M.suGreen) M.suGreen = mat('#4b5534', 0.7, 0.15);
    return M.suGreen;
  }
  // Winter whitewash over the Soviet green (Steve, 2026-11-15: a look to pick, Stalingrad in November): rough white,
  // brushed on by hand, the green showing through in patches and streaks
  let whitewashTex = null;
  function whitewashPaint() {
    if (!whitewashTex) whitewashTex = canvasTexture(512, 512, (g2, w, h) => {
      const R = seeded(77);
      g2.fillStyle = '#d9d8cf'; g2.fillRect(0, 0, w, h);
      g2.filter = 'blur(4px)';
      for (let k = 0; k < 22; k++) {
        g2.fillStyle = k % 3 ? '#5a6340' : '#7d8462';
        g2.beginPath(); const x = R() * w, y = R() * h;
        g2.ellipse(x, y, 10 + R() * 40, 4 + R() * 14, R() * 3, 0, Math.PI * 2); g2.fill();
      }
      g2.filter = 'none';
      // Brush strokes and grime
      for (let k = 0; k < 2500; k++) { g2.fillStyle = `rgba(${R() < 0.6 ? '90,95,70' : '255,255,250'},${R() * 0.18})`; g2.fillRect(R() * w, R() * h, 6, 1); }
    }, [5, 5]);
    if (!M.whitewash) M.whitewash = new T.MeshStandardMaterial({ map: whitewashTex, roughness: 0.85, metalness: 0.05 });
    return M.whitewash;
  }
  // The BEF's 1940 scheme (Steve, 2026-11-15: a look to pick): khaki green with bold dark green bands
  let befTex = null;
  function befPaint() {
    if (!befTex) befTex = canvasTexture(512, 512, (g2, w, h) => {
      const R = seeded(53);
      g2.fillStyle = '#626040'; g2.fillRect(0, 0, w, h);
      g2.fillStyle = '#353b26';
      for (let k = 0; k < 9; k++) {
        g2.beginPath(); const x = R() * w, y = R() * h;
        g2.moveTo(x, y); for (let q = 0; q < 6; q++) g2.lineTo(x + (R() - 0.4) * 200, y + (R() - 0.5) * 90);
        g2.closePath(); g2.fill();
      }
      for (let k = 0; k < 2000; k++) { g2.fillStyle = `rgba(${R() < 0.5 ? '40,35,25' : '190,180,140'},${R() * 0.12})`; g2.fillRect(R() * w, R() * h, 2, 2); }
    }, [5, 5]);
    if (!M.bef) M.bef = new T.MeshStandardMaterial({ map: befTex, roughness: 0.7, metalness: 0.1 });
    return M.bef;
  }

  // The T-34/76 (Steve: the Soviet tank): a low hull with steeply sloped sides and front, five big road wheels a side with
  // no return rollers, wide tracks, the cast turret well forward with its long 76 mm gun. Front +x
  // look (Steve, 2026-11-15, to pick from): 'now' the cast turret; 'A' the 1942 hexagonal turret with its two round
  // hatches ('Mickey Mouse ears'), fuel drums on the back; 'B' as A in winter whitewash
  // (Steve picked B, 2026-11-15)
  function t34(look = 'B') {
    const paint = look === 'B' ? whitewashPaint() : sovietPaint();
    const g = new T.Group(), W = 0.2, L = 0.37;
    // The hull: the sloped glacis and back, the sloped upper sides
    g.add(at(box(L * 0.92, 0.05, W * 0.62, paint), 0, 0.06, 0));
    g.add(at(profile([[-0.185, 0.085], [0.13, 0.085], [0.19, 0.06], [0.19, 0.075], [0.11, 0.128], [-0.16, 0.128], [-0.185, 0.105]], W, paint, 0.004), 0, 0, 0));
    for (const s of [-1, 1]) {
      const z = s * W * 0.43;
      g.add(trackRun(L * 0.94, 0.055, 0.04, 0.03, z));
      // Five big road wheels, no return rollers (the Christie suspension)
      for (let k = 0; k < 5; k++) g.add(at(wheel(0.03, 0.03, M.steel), -0.13 + k * 0.065, 0.032, z));
      g.add(at(sprocket(0.024, 0.034, paint), -0.172, 0.04, z));
      g.add(at(wheel(0.024, 0.034, M.steel), 0.172, 0.04, z));
    }
    if (look === 'now') {
      // The cast turret, well forward: rounded, wider at the back, with its two hatches
      const turret = profile([[-0.06, 0], [0.05, 0], [0.058, 0.03], [0.03, 0.046], [-0.055, 0.046]], 0.12, paint, 0.008);
      g.add(at(turret, 0.04, 0.128, 0));
      for (const z of [-0.022, 0.022]) g.add(at(cyl(0.012, 0.012, 0.006, paint, 12), 0.0, 0.178, z));
    } else {
      // The hexagonal turret, flat-faced, its sides leaning in, and the two big round hatches side by side on top
      g.add(at(cyl(0.056, 0.066, 0.046, paint, 6), 0.035, 0.151, 0, 0, Math.PI / 6, 0));
      for (const z of [-0.024, 0.024]) {
        g.add(at(cyl(0.018, 0.018, 0.008, paint, 16), 0.02, 0.178, z));
        g.add(at(cyl(0.004, 0.004, 0.004, M.steel, 8), 0.02, 0.184, z));
      }
      // Two long fuel drums along the back of the hull sides
      for (const s of [-1, 1]) g.add(at(cyl(0.014, 0.014, 0.07, paint, 12), -0.12, 0.12, s * 0.085, 0, 0, Math.PI / 2));
    }
    // The long 76 mm gun in its mantlet
    g.add(at(box(0.02, 0.026, 0.04, paint), 0.1, 0.15, 0));
    g.add(at(cyl(0.005, 0.0065, 0.15, M.steel, 12), 0.18, 0.152, 0, 0, 0, Math.PI / 2));
    // The fuel tanks on the back, the driver's hatch on the glacis, the bow machine gun
    for (const s of [-1, 1]) g.add(at(cyl(0.012, 0.012, 0.05, paint, 10), -0.17, 0.11, s * 0.06, Math.PI / 2, 0, 0));
    g.add(at(box(0.03, 0.004, 0.035, paint), 0.14, 0.108, 0.02, 0, 0, -0.6));
    g.add(at(cyl(0.003, 0.003, 0.03, M.steel, 6), 0.165, 0.09, -0.04, 0, 0, Math.PI / 2));
    // A white tactical number on each side of the turret
    for (const s of [-1, 1]) g.add(at(box(0.03, 0.012, 0.002, mat('#e8e4d8', 0.8)), 0.04, 0.152, s * 0.061));
    return castAll(g);
  }

  // The T-35 (Steve, 2026-11-15: Stalingrad's round 3 reinforcement): the very long hull on eight small road wheels a
  // side behind armoured skirts, and five turrets: the big one in the middle with the short 76 mm and a handrail aerial
  // round it, a 45 mm turret front right and another back left, a machine-gun turret front left and another back right.
  // Front +x. About half as long again as the T-34
  // look (Steve, 2026-11-15): 'now' / 'A' green, A with the red-and-white parade bands round its main turret; 'B' winter
  // whitewash
  // (Steve picked B, 2026-11-15)
  function t35(look = 'B') {
    const paint = look === 'B' ? whitewashPaint() : sovietPaint();
    const g = new T.Group(), W = 0.21, L = 0.54;
    // The hull: a long low box, the upper hull with its short sloped nose and flat deck
    g.add(at(box(L * 0.94, 0.05, W * 0.6, paint), 0, 0.06, 0));
    g.add(at(profile([[-0.27, 0.085], [0.23, 0.085], [0.272, 0.062], [0.272, 0.08], [0.24, 0.112], [-0.26, 0.112], [-0.27, 0.1]], W, paint, 0.004), 0, 0, 0));
    for (const s of [-1, 1]) {
      const z = s * W * 0.43;
      g.add(trackRun(L * 0.96, 0.05, 0.04, 0.03, z));
      // Eight small road wheels peeping out under the skirt, the sprocket at the back, the idler at the front
      for (let k = 0; k < 8; k++) g.add(at(wheel(0.016, 0.03, M.steel), -0.2 + k * 0.057, 0.02, z));
      g.add(at(sprocket(0.022, 0.034, paint), -0.255, 0.04, z));
      g.add(at(wheel(0.02, 0.034, M.steel), 0.255, 0.04, z));
      // The armoured skirt over the suspension, with its row of access hatches
      g.add(at(box(L * 0.86, 0.036, 0.006, paint), 0, 0.058, s * (W / 2 + 0.004)));
      for (let k = 0; k < 6; k++) g.add(at(box(0.03, 0.016, 0.002, M.steel), -0.18 + k * 0.072, 0.06, s * (W / 2 + 0.008)));
    }
    // The main turret, on a raised ring in the middle, with the short 76 mm gun and the handrail aerial round it
    g.add(at(cyl(0.05, 0.052, 0.012, paint, 18), 0, 0.118, 0));
    g.add(at(profile([[-0.055, 0], [0.045, 0], [0.055, 0.04], [-0.055, 0.044]], 0.11, paint, 0.006), 0, 0.124, 0));
    g.add(at(box(0.016, 0.024, 0.034, paint), 0.058, 0.145, 0));
    g.add(at(cyl(0.0075, 0.0085, 0.06, M.steel, 12), 0.09, 0.146, 0, 0, 0, Math.PI / 2));
    const aerial = new T.Mesh(new T.TorusGeometry(0.07, 0.0018, 4, 28), M.steel);
    g.add(at(aerial, 0, 0.19, 0, Math.PI / 2, 0, 0));
    for (let k = 0; k < 4; k++) g.add(at(cyl(0.0015, 0.0015, 0.024, M.steel, 4), Math.cos(k * Math.PI / 2 + 0.8) * 0.06, 0.178, Math.sin(k * Math.PI / 2 + 0.8) * 0.06));
    g.add(at(cyl(0.012, 0.012, 0.006, paint, 12), -0.02, 0.17, 0.02));
    // A small turret: round, with its gun; dir +1 points forward, -1 back
    const smallTurret = (x, z, r, gunLength, gunR, dir) => {
      g.add(at(cyl(r, r * 1.05, 0.034, paint, 16), x, 0.13, z));
      g.add(at(cyl(r * 0.6, r * 0.6, 0.006, paint, 12), x - dir * r * 0.2, 0.15, z));
      g.add(at(cyl(gunR, gunR, gunLength, M.steel, 10), x + dir * (r + gunLength / 2 - 0.004), 0.132, z, 0, 0, Math.PI / 2));
    };
    // The two 45 mm turrets (front right, back left) and the two machine-gun turrets (front left, back right)
    smallTurret(0.15, -0.05, 0.034, 0.075, 0.004, 1);
    smallTurret(-0.15, 0.05, 0.034, 0.075, 0.004, -1);
    smallTurret(0.13, 0.06, 0.022, 0.03, 0.0025, 1);
    smallTurret(-0.17, -0.055, 0.022, 0.03, 0.0025, -1);
    // The engine grilles on the back deck, a white tactical number on the main turret
    for (const z of [-0.03, 0.03]) g.add(at(box(0.06, 0.004, 0.035, M.steel), -0.225, 0.114, z));
    for (const s of [-1, 1]) g.add(at(box(0.03, 0.012, 0.002, mat('#e8e4d8', 0.8)), 0, 0.146, s * 0.056));
    if (look === 'A') {
      // A white band and a red one round the main turret, as on the parade tanks
      g.add(at(cyl(0.0585, 0.0585, 0.006, mat('#e8e4d8', 0.8), 24), 0, 0.152, 0));
      g.add(at(cyl(0.0587, 0.0587, 0.005, mat('#a8261e', 0.8), 24), 0, 0.142, 0));
    }
    return castAll(g);
  }

  // The KV-2 (Steve): the long, boxy KV hull on six road wheels a side with return rollers, and the huge, tall slab-sided
  // turret with its short, fat 152 mm howitzer in a big mantlet. Front +x
  // look (Steve, 2026-11-15): 'now' / 'A' green, A with spare track links on the hull sides and the turret's rear door;
  // 'B' as A in winter whitewash
  // (Steve picked B, 2026-11-15)
  function kv2(look = 'B') {
    const paint = look === 'B' ? whitewashPaint() : sovietPaint();
    const g = new T.Group(), W = 0.21, L = 0.4;
    g.add(at(box(L * 0.92, 0.05, W * 0.64, paint), 0, 0.06, 0));
    g.add(at(profile([[-0.2, 0.085], [0.16, 0.085], [0.205, 0.065], [0.205, 0.085], [0.17, 0.12], [-0.19, 0.12], [-0.2, 0.105]], W, paint, 0.004), 0, 0, 0));
    for (const s of [-1, 1]) {
      const z = s * W * 0.43;
      g.add(trackRun(L * 0.95, 0.05, 0.042, 0.03, z));
      for (let k = 0; k < 6; k++) g.add(at(wheel(0.024, 0.03, M.steel), -0.15 + k * 0.06, 0.028, z));
      for (let k = 0; k < 3; k++) g.add(at(wheel(0.008, 0.02, M.steel), -0.1 + k * 0.09, 0.056, z));
      g.add(at(sprocket(0.024, 0.034, paint), -0.19, 0.04, z));
      g.add(at(wheel(0.022, 0.034, M.steel), 0.19, 0.04, z));
    }
    // The huge turret: a tall box with sloped front, standing high over the hull
    const turret = profile([[-0.08, 0], [0.06, 0], [0.075, 0.03], [0.065, 0.1], [-0.08, 0.1]], 0.15, paint, 0.006);
    g.add(at(turret, -0.01, 0.12, 0));
    g.add(at(box(0.05, 0.006, 0.06, paint), -0.04, 0.224, 0));
    // The 152 mm howitzer: a big round mantlet and a short, fat barrel
    g.add(at(box(0.024, 0.05, 0.06, paint), 0.072, 0.165, 0));
    g.add(at(cyl(0.012, 0.012, 0.11, M.steel, 14), 0.13, 0.165, 0, 0, 0, Math.PI / 2));
    g.add(at(cyl(0.014, 0.014, 0.012, M.steel, 14), 0.186, 0.165, 0, 0, 0, Math.PI / 2));
    // Spare track links on the turret side, a white slogan panel
    for (const s of [-1, 1]) g.add(at(box(0.06, 0.02, 0.002, mat('#e8e4d8', 0.8)), -0.01, 0.17, s * 0.076));
    if (look !== 'now') {
      // Spare track links along the hull sides, the door in the turret's back, grab rails
      for (const s of [-1, 1]) for (let k = 0; k < 5; k++) g.add(at(box(0.016, 0.022, 0.004, M.track), 0.06 + k * 0.02, 0.1, s * 0.106));
      g.add(at(box(0.004, 0.05, 0.04, paint), -0.092, 0.17, 0));
      for (const s of [-1, 1]) g.add(at(box(0.08, 0.003, 0.003, M.steel), -0.02, 0.2, s * 0.078));
    }
    return castAll(g);
  }

  // The 8.8 cm Flak 36 (Steve: a fixed position): the cross-shaped platform on its four outriggers, the pedestal, the
  // long barrel with its shield, and its crew of three (no sandbags round it, Steve). Front +x
  function flak88() {
    const g = new T.Group(), paint = camoPaint();
    // The cross: the long beam front to back, the outriggers either side, each with its levelling jack
    g.add(at(box(0.26, 0.012, 0.03, paint), 0, 0.012, 0));
    for (const s of [-1, 1]) {
      g.add(at(box(0.03, 0.01, 0.2, paint), 0, 0.011, s * 0.08));
      g.add(at(cyl(0.006, 0.008, 0.012, M.steel, 8), 0, 0.006, s * 0.17));
    }
    for (const x of [-0.12, 0.12]) g.add(at(cyl(0.006, 0.008, 0.012, M.steel, 8), x, 0.006, 0));
    // The pedestal and the cradle, the barrel raised a little
    g.add(at(cyl(0.022, 0.03, 0.04, paint, 14), 0, 0.038, 0));
    const gun = new T.Group();
    gun.add(at(box(0.11, 0.03, 0.04, paint), -0.01, 0, 0));
    gun.add(at(cyl(0.006, 0.008, 0.28, M.steel, 12), 0.18, 0.004, 0, 0, 0, Math.PI / 2));
    gun.add(at(cyl(0.0085, 0.0085, 0.02, M.steel, 12), 0.32, 0.004, 0, 0, 0, Math.PI / 2));
    // The recuperators above the barrel, the shield in front of the crew
    gun.add(at(cyl(0.006, 0.006, 0.1, paint, 10), 0.05, 0.022, 0, 0, 0, Math.PI / 2));
    gun.add(at(box(0.004, 0.07, 0.12, paint), 0.05, 0.01, 0, 0, 0, -0.08));
    at(gun, 0, 0.075, 0, 0, 0, 0.08);
    g.add(gun);
    // Its crew: the layer at the hand wheels, the loader with a round, one at the back with another
    const layer = soldier('de', 0, false); layer.scale.y = 0.8; g.add(at(layer, -0.03, 0.008, -0.05, 0, 0, 0));
    const loader = soldier('de', 1, false); g.add(at(loader, -0.06, 0.008, 0.045, 0, -0.4, 0));
    g.add(at(soldier('de', -1, false), -0.12, 0.008, -0.01, 0, 0.3, 0));
    return castAll(g);
  }

  // A submachine gun in a man's hands (Steve): the Soviet PPSh with its wooden stock and drum magazine, or the German
  // MP 40, all black steel with its long straight magazine. Built along +x, as the rifle is
  function smgGun(side) {
    const gun = new T.Group();
    if (side === 'us') {
      gun.add(at(box(0.034, 0.008, 0.006, M.wood), -0.01, 0, 0));
      gun.add(at(cyl(0.003, 0.003, 0.022, M.steel, 8), 0.018, 0.001, 0, 0, 0, Math.PI / 2));
      gun.add(at(cyl(0.0075, 0.0075, 0.005, M.steel, 12), 0.004, -0.008, 0, Math.PI / 2, 0, 0));
    } else {
      gun.add(at(box(0.03, 0.006, 0.005, M.black), 0, 0, 0));
      gun.add(at(cyl(0.0017, 0.0017, 0.016, M.steel, 6), 0.022, 0.001, 0, 0, 0, Math.PI / 2));
      gun.add(at(box(0.004, 0.018, 0.004, M.black), 0.004, -0.011, 0));
    }
    return gun;
  }

  // The ruins (Steve: bombed-out city streets, tall building fronts and corners several storeys high). A wall stands
  // on the edge between two fields, as a hedge does: `length` long along x, its middle at the origin. It is a row of
  // bays, each a pier and a window, every bay broken off at its own height (storeys: the most it keeps), the windows
  // gaping, plaster on brick with soot, rubble heaped at its foot
  const STOREY = 0.075;
  // How far a part that covers another stands out from it, so the two are never in the very same place
  const PROUD = 0.003;
  function ruinMats() {
    if (!M.plaster) {
      M.plaster = mat('#a59b88', 0.95);
      M.plasterDark = mat('#7d7566', 0.95);
      M.brick = mat('#8a5a44', 0.95);
      M.soot = mat('#4e4a44', 0.95);
      M.rubble = mat('#7a6a58', 1);
      M.rubbleDark = mat('#5d5246', 1);
    }
  }
  function ruinWall(length, storeys, seed) {
    ruinMats();
    const R = seeded(seed * 7 + 3);
    const g = new T.Group(), thick = 0.03, bays = 5, bay = length / bays, pier = bay * 0.34, sill = 0.022;
    for (let b = 0; b < bays; b++) {
      const x0 = -length / 2 + b * bay;
      // How high this bay still stands: the full height, or broken off lower
      const keep = Math.max(1, storeys - Math.floor(R() * 1.7));
      const face = R() < 0.35 ? M.brick : R() < 0.5 ? M.plasterDark : M.plaster;
      const tall = keep * STOREY + (R() - 0.5) * 0.02;
      // The pier, the full height of the bay
      g.add(at(box(pier, tall, thick, face), x0 + pier / 2, tall / 2, 0));
      // The bands between the windows, one a storey (the window above it gaping)
      for (let s = 0; s < keep; s++) {
        const y = s * STOREY;
        // (the top band of a broken bay sometimes gone, leaving a ragged gap)
        if (s === keep - 1 && R() < 0.4) continue;
        g.add(at(box(bay - pier, sill, thick, face), x0 + pier + (bay - pier) / 2, y + sill / 2, 0));
        g.add(at(box(bay - pier, 0.012, thick, face), x0 + pier + (bay - pier) / 2, y + STOREY - 0.006, 0));
      }
      // Soot over the top of the broken bay, capping it (PROUD: never level with the pier's own top, Steve 2026-12-15:
      // two faces in the very same place flash through each other as the camera moves)
      g.add(at(box(pier * 1.04, 0.02 + PROUD, thick + PROUD * 2, M.soot), x0 + pier / 2, tall - 0.01 + PROUD / 2, 0));
    }
    // The last pier, closing the row: a hair thicker and taller than the last bay it stands over
    const end = Math.max(1, storeys - Math.floor(R() * 2)) * STOREY + PROUD;
    g.add(at(box(pier, end, thick + PROUD * 2, M.plaster), length / 2 - pier / 2, end / 2, 0));
    // Rubble heaped along its foot, both sides
    for (let k = 0; k < 7; k++) {
      const lump = box(0.03 + R() * 0.04, 0.012 + R() * 0.02, 0.025 + R() * 0.03, R() < 0.5 ? M.rubble : M.brick);
      g.add(at(lump, (R() - 0.5) * length * 0.95, 0.008, (R() < 0.5 ? -1 : 1) * (0.03 + R() * 0.03), R() * 0.4, R() * 3, R() * 0.4));
    }
    return castAll(g);
  }
  // Where walls meet (Steve: the corners several storeys tall): a corner of a building, standing higher than the walls,
  // its two short arms running along the walls that meet there. arms: the ways they run, any of 'e', 'w', 'n', 's'
  function ruinCorner(storeys, arms, seed) {
    ruinMats();
    const R = seeded(seed * 13 + 5);
    const g = new T.Group(), thick = 0.044, arm = 0.17;
    const tall = storeys * STOREY;
    const face = R() < 0.4 ? M.brick : M.plaster;
    g.add(at(box(0.06, tall, 0.06, face), 0, tall / 2, 0));
    for (const way of arms) {
      // Each arm a little lower than the corner, broken off at the end
      // (a hair over the storey: the walls it runs along stop level with one)
      const h = Math.max(STOREY, tall - STOREY * Math.floor(R() * 2)) + PROUD * 2;
      const dir = { e: [1, 0], w: [-1, 0], s: [0, 1], n: [0, -1] }[way];
      const piece = box(dir[0] ? arm : thick, h, dir[1] ? arm : thick, face);
      g.add(at(piece, dir[0] * arm / 2, h / 2, dir[1] * arm / 2));
      // Its windows, dark holes up the arm, a storey apart
      for (let s = 0; s < Math.floor(h / STOREY); s++) {
        const hole = box(dir[0] ? 0.05 : thick + PROUD * 2, 0.035, dir[1] ? 0.05 : thick + PROUD * 2, M.soot);
        g.add(at(hole, dir[0] * arm * 0.6, s * STOREY + 0.04, dir[1] * arm * 0.6));
      }
    }
    // A cornice still on the top
    g.add(at(box(0.075, 0.012, 0.075, M.plasterDark), 0, tall, 0));
    return castAll(g);
  }
  // A line of rubble on an edge, where a building has come right down (Steve): it works as a wall does. Along x
  function rubbleLine(length, seed) {
    ruinMats();
    const R = seeded(seed * 5 + 1);
    const g = new T.Group();
    for (let k = 0; k < 22; k++) {
      const a = (R() - 0.5) * length;
      const lump = box(0.04 + R() * 0.05, 0.02 + R() * 0.05, 0.03 + R() * 0.05, [M.rubble, M.rubbleDark, M.brick][k % 3]);
      g.add(at(lump, a, 0.015, (R() - 0.5) * 0.08, R() * 0.6, R() * 3, R() * 0.6));
    }
    // A broken beam or two sticking out
    for (let k = 0; k < 2; k++) g.add(at(box(0.16, 0.01, 0.012, M.wood), (R() - 0.5) * length * 0.7, 0.04, (R() - 0.5) * 0.05, 0, R() * 3, 0.4));
    return castAll(g);
  }

  // ---------- Paris (Steve, 2026-11-13) ----------
  // Rows of buildings standing on the edges between a street and a courtyard, working as hedges, as Stalingrad's ruins.
  // Four looks (Steve liked all four in tools/paris-variants.html): 'haussmann' (A: pale stone, iron balconies, a zinc
  // mansard), 'block' (B: one long Haussmann front, a dome on the block's outer corners), 'old' (C: narrow houses in soft
  // plaster, shutters, slate roofs, little shops), 'boulevard' (D: Haussmann with painted shopfronts, striped awnings,
  // round dormers). A front runs along x, its street face to +z and its courtyard face to -z
  const PARIS = { depth: 0.12, ground: 0.06, floor: 0.05, roof: 0.055 };
  const PARIS_LOOKS = ['haussmann', 'block', 'old', 'boulevard'];
  function parisMats() {
    if (M.parisStone) return;
    M.parisStone = mat('#dcd0b3', 0.95);        // pale Lutetian limestone
    M.parisTrim = mat('#e9e0c9', 0.95);         // carved trims, cornices
    M.parisGroove = mat('#b9ad90', 0.95);       // the grooves of the ground floor
    M.parisZinc = mat('#7d878c', 0.55, 0.35);   // the blue-grey zinc of the mansards
    M.parisSlate = mat('#545b61', 0.75);
    M.parisIron = mat('#1d2023', 0.5, 0.5);
    M.parisGlass = mat('#283036', 0.25, 0.2);
    M.parisDoor = mat('#2f2a24', 0.7);
    M.parisPot = mat('#b0603e', 0.9);           // terracotta chimney pots
    M.parisBrick = mat('#97583f', 0.9);
    M.parisAwning = mat('#ece5d3', 0.9);
    M.parisShops = ['#1f4a3a', '#7a1f24', '#1f2d4a', '#2f2f2b', '#5a2b3d'].map(c => mat(c, 0.6));     // green, bordeaux, navy, black, plum
    M.parisRenders = ['#e6d3a6', '#dcbfa8', '#cdd2c7', '#e8dfcb', '#d6c39a'].map(c => mat(c, 0.95));  // ochre, pink, pale green, cream, sand
    M.parisShutters = ['#6f8490', '#4f6b4c', '#8c3b2e', '#7d7a6c'].map(c => mat(c, 0.8));              // grey-blue, green, red, putty
    M.parisAwnings = ['#a8322a', '#1f5a46', '#23355e'].map(c => mat(c, 0.9));
  }
  const pick = (list, R) => list[Math.floor(R() * list.length)];
  // A cross-section across a building (z, y) pushed out along its length (x): how the roofs get their slopes
  function section(points, length, m) {
    const s = new T.Shape(points.map(([z, y]) => new T.Vector2(z, y)));
    const geo = new T.ExtrudeGeometry(s, { depth: length, bevelEnabled: false });
    geo.translate(0, 0, -length / 2);
    geo.rotateY(Math.PI / 2);
    return new T.Mesh(geo, m);
  }
  // A chimney stack on a party wall, with its row of pots
  function chimney(g, x, y, pots, m) {
    const D = PARIS.depth;
    g.add(at(box(0.013, 0.028, D * 0.45, m), x, y + 0.014, 0));
    for (let i = 0; i < pots; i++) g.add(at(cyl(0.0026, 0.003, 0.009, M.parisPot, 6), x, y + 0.032, -D * 0.18 + i * (D * 0.36) / Math.max(1, pots - 1)));
  }
  // The mansard: a steep lower slope and a short top, dormers in the steep slope front and back (round ones on a boulevard)
  function mansard(g, L, y, dormers, round) {
    const D = PARIS.depth, h = PARIS.roof, top = 0.028;
    g.add(at(section([[-D / 2, 0], [D / 2, 0], [D / 2 - 0.014, h * 0.8], [D / 2 - top, h], [-D / 2 + top, h], [-D / 2 + 0.014, h * 0.8]], L, M.parisZinc), 0, y, 0));
    for (const s of [-1, 1]) for (let i = 0; i < dormers; i++) {
      const x = -L / 2 + (i + 0.5) * L / dormers, z = s * (D / 2 - 0.008);
      if (round) {
        g.add(at(cyl(0.008, 0.008, 0.006, M.parisTrim, 12), x, y + 0.02, z, Math.PI / 2));
        g.add(at(cyl(0.0055, 0.0055, 0.007, M.parisGlass, 12), x, y + 0.02, z + s * 0.0005, Math.PI / 2));
      } else {
        g.add(at(box(0.015, 0.019, 0.012, M.parisTrim), x, y + 0.019, z));
        g.add(at(box(0.009, 0.012, 0.003, M.parisGlass), x, y + 0.017, z + s * 0.006));
      }
    }
  }
  // One Haussmann building: pale stone over a grooved ground floor, a window in every bay, the long iron balconies on the
  // first and top floors of the street face, the cornice, the mansard, a chimney. o: gate (a carriage gate in the middle),
  // shops (painted shopfronts), awnings, round (round dormers)
  function haussmann(L, floors, R, o) {
    const g = new T.Group(), D = PARIS.depth, G = PARIS.ground, F = PARIS.floor, H = G + floors * F;
    g.add(at(box(L, H, D, M.parisStone), 0, H / 2, 0));
    for (let k = 1; k <= 2; k++) g.add(at(box(L + 0.001, 0.0018, D + 0.002, M.parisGroove), 0, k * G / 3, 0));
    const bays = Math.max(2, Math.round(L / 0.05)), bay = L / bays;
    const gate = o.gate ? Math.floor(bays / 2) : -1;
    for (const s of [-1, 1]) {
      const z = s * (D / 2 + 0.0015), street = s > 0;
      // The ground floor: shop windows on the street (painted shopfronts on a boulevard), the gate; small windows on the courtyard
      for (let i = 0; i < bays; i++) {
        const x = -L / 2 + (i + 0.5) * bay;
        if (street && i === gate) { g.add(at(box(bay * 0.6, G * 0.75, 0.003, M.parisDoor), x, G * 0.375, z)); continue; }
        if (street && o.shops) g.add(at(box(bay * 0.9, G * 0.8, 0.003, pick(M.parisShops, R)), x, G * 0.42, z));
        g.add(at(box(bay * (street ? 0.55 : 0.35), G * (street ? 0.55 : 0.45), 0.003, M.parisGlass), x, G * 0.4, z + s * 0.0006));
      }
      // The floors above: a window in every bay, a stone band along each floor
      for (let f = 0; f < floors; f++) {
        const y = G + f * F + F * 0.5;
        for (let i = 0; i < bays; i++) g.add(at(box(bay * 0.36, F * (f === 0 ? 0.62 : 0.55), 0.003, M.parisGlass), -L / 2 + (i + 0.5) * bay, y, z));
        g.add(at(box(L, 0.0025, 0.003, M.parisTrim), 0, G + f * F, z));
      }
    }
    // The long iron balconies on the street face: a stone ledge and the rail along it
    for (const f of [0, floors - 1]) {
      const y = G + f * F + 0.003;
      g.add(at(box(L, 0.003, 0.009, M.parisTrim), 0, y, D / 2 + 0.0045));
      g.add(at(box(L, 0.008, 0.0015, M.parisIron), 0, y + 0.0055, D / 2 + 0.009));
    }
    g.add(at(box(L + 0.004, 0.005, D + 0.01, M.parisTrim), 0, H + 0.0025, 0));
    mansard(g, L, H + 0.005, Math.max(1, bays - 1), o.round);
    chimney(g, (R() < 0.5 ? -1 : 1) * (L / 2 - 0.008), H + 0.005 + PARIS.roof * 0.8, 3 + Math.floor(R() * 3), M.parisStone);
    // Striped awnings over the shops, sloping out over the pavement
    if (o.awnings) {
      const colour = pick(M.parisAwnings, R), stripes = Math.max(4, Math.round(L / 0.022));
      for (let i = 0; i < stripes; i++) g.add(at(box(L / stripes, 0.003, 0.03, i % 2 ? M.parisAwning : colour), -L / 2 + (i + 0.5) * L / stripes, G - 0.006, D / 2 + 0.013, 0.5, 0, 0));
    }
    return g;
  }
  // One narrow house of old Paris: soft plaster, shutters folded back by every window, a shop on the street with its name
  // board, a steep slate roof with a dormer front and back, a brick chimney stack
  function oldHouse(L, floors, R) {
    const g = new T.Group(), D = PARIS.depth * 0.92, G = PARIS.ground * 0.9, F = PARIS.floor, H = G + floors * F;
    const render = pick(M.parisRenders, R), shutter = pick(M.parisShutters, R), shop = pick(M.parisShops, R);
    g.add(at(box(L, H, D, render), 0, H / 2, 0));
    const bays = Math.max(2, Math.round(L / 0.05)), bay = L / bays;
    for (const s of [-1, 1]) {
      const z = s * (D / 2 + 0.0015);
      for (let f = 0; f < floors; f++) for (let i = 0; i < bays; i++) {
        const x = -L / 2 + (i + 0.5) * bay, y = G + f * F + F * 0.5;
        // (the shutters one board behind the window, showing each side of the glass)
        g.add(at(box(bay * 0.62, F * 0.55, 0.003, shutter), x, y, z));
        g.add(at(box(bay * 0.28, F * 0.55, 0.003, M.parisGlass), x, y, z + s * 0.0006));
      }
      if (s > 0) {
        g.add(at(box(L * 0.92, G * 0.85, 0.003, shop), 0, G * 0.44, z));
        for (const x of [-L * 0.26, L * 0.26]) g.add(at(box(L * 0.3, G * 0.48, 0.003, M.parisGlass), x, G * 0.36, z + 0.0006));
        g.add(at(box(Math.min(0.016, L * 0.12), G * 0.68, 0.003, M.parisDoor), 0, G * 0.34, z + 0.0006));
        g.add(at(box(L * 0.86, 0.008, 0.006, M.parisTrim), 0, G * 0.82, z + 0.001));
      } else for (let i = 0; i < bays; i++) g.add(at(box(bay * 0.3, G * 0.4, 0.003, M.parisGlass), -L / 2 + (i + 0.5) * bay, G * 0.45, z));
    }
    const rh = 0.045 + R() * 0.015;
    g.add(at(section([[-D / 2 - 0.004, 0], [D / 2 + 0.004, 0], [0, rh]], L + 0.004, M.parisSlate), 0, H, 0));
    for (const s of [-1, 1]) {
      g.add(at(box(0.015, 0.017, 0.018, render), 0, H + 0.011, s * D / 4));
      g.add(at(box(0.009, 0.01, 0.003, M.parisGlass), 0, H + 0.011, s * (D / 4 + 0.009)));
    }
    chimney(g, (R() < 0.5 ? -1 : 1) * (L / 2 - 0.01), H + rh * 0.45, 2 + Math.floor(R() * 2), M.parisBrick);
    return g;
  }
  // A row of buildings along x, length long: one long front for a block, narrow houses of mixed heights in old Paris,
  // otherwise three buildings to a field. floors: above the ground floor
  function parisFront(look, length, floors, seed) {
    parisMats();
    const R = seeded(seed * 11 + 5), g = new T.Group();
    const count = look === 'block' ? 1 : look === 'old' ? Math.max(1, Math.round(length / 0.2)) : Math.max(1, Math.round(length / 0.34));
    const each = length / count;
    for (let i = 0; i < count; i++) {
      const x = -length / 2 + (i + 0.5) * each;
      const boulevard = look === 'boulevard';
      const b = look === 'old'
        ? oldHouse(each, Math.max(1, floors - Math.floor(R() * 2)), R)
        : haussmann(each, floors, R, { gate: look === 'block' && length > 0.5, shops: boulevard, awnings: boulevard, round: boulevard });
      g.add(at(b, x, 0, 0));
    }
    return castAll(g);
  }
  // The building on a corner where two rows meet. A Haussmann block's outer corner (dome) is a round drum under a zinc dome
  // and a lantern; any other is a square corner building of the row's look, a storey taller under a hipped roof
  function parisCorner(look, floors, seed, dome) {
    parisMats();
    const R = seeded(seed * 13 + 1), g = new T.Group(), S = PARIS.depth + 0.018, G = PARIS.ground, F = PARIS.floor;
    if (look === 'block' && dome) {
      const r = S * 0.72, H = G + (floors + 1) * F;
      g.add(at(cyl(r, r, H, M.parisStone, 20), 0, H / 2, 0));
      for (let k = 0; k < 8; k++) {
        const a = k / 8 * Math.PI * 2;
        for (let f = 0; f <= floors; f++) g.add(at(box(0.003, F * 0.55, 0.012, M.parisGlass), Math.cos(a) * r, G + f * F + F / 2, Math.sin(a) * r, 0, -a, 0));
      }
      g.add(at(cyl(r + 0.005, r + 0.005, 0.005, M.parisTrim, 20), 0, H + 0.0025, 0));
      const cap = new T.Mesh(new T.SphereGeometry(r, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.parisZinc);
      cap.scale.y = 1.3;
      g.add(at(cap, 0, H + 0.005, 0));
      g.add(at(cyl(0.007, 0.009, 0.016, M.parisTrim, 8), 0, H + 0.011 + r * 1.3, 0));
      return castAll(g);
    }
    const old = look === 'old', storeys = floors + (old ? 0 : 1), base = old ? G * 0.9 : G, H = base + storeys * F;
    const wall = old ? pick(M.parisRenders, R) : M.parisStone;
    g.add(at(box(S, H, S, wall), 0, H / 2, 0));
    for (const [dx, dz, ry] of [[0, 1, 0], [0, -1, Math.PI], [1, 0, Math.PI / 2], [-1, 0, -Math.PI / 2]]) {
      for (let f = 0; f < storeys; f++) g.add(at(box(S * 0.3, F * 0.55, 0.003, M.parisGlass), dx * (S / 2 + 0.0015), base + f * F + F / 2, dz * (S / 2 + 0.0015), 0, ry, 0));
    }
    if (!old) g.add(at(box(S + 0.004, 0.005, S + 0.004, M.parisTrim), 0, H + 0.0025, 0));
    g.add(at(cyl(0.004, S * 0.72, PARIS.roof * (old ? 1.1 : 0.9), old ? M.parisSlate : M.parisZinc, 4), 0, H + PARIS.roof * 0.45, 0, 0, Math.PI / 4, 0));
    return castAll(g);
  }

  // A pile of rubble in one area of a field (Steve): bricks, broken masonry and a beam, heaped up
  function rubblePile(seed) {
    ruinMats();
    const R = seeded(seed * 3 + 11);
    const g = new T.Group();
    for (let k = 0; k < 18; k++) {
      const r = R() * 0.1, a = R() * Math.PI * 2;
      const lump = box(0.03 + R() * 0.04, 0.02 + R() * 0.04, 0.03 + R() * 0.04, [M.rubble, M.rubbleDark, M.brick, M.plaster][k % 4]);
      g.add(at(lump, Math.cos(a) * r, 0.05 - r * 0.35 + R() * 0.01, Math.sin(a) * r, R(), R() * 3, R()));
    }
    g.add(at(box(0.18, 0.012, 0.014, M.wood), 0, 0.05, 0, 0, R() * 3, 0.35));
    return castAll(g);
  }
  // A minefield (Steve): warning boards on stakes at its corners, a cord strung between them, the mines' little mounds
  function minefield(seed) {
    ruinMats();
    const R = seeded(seed * 17 + 9);
    const g = new T.Group();
    if (!M.mineSign) {
      M.mineSign = new T.MeshLambertMaterial({ map: canvasTexture(64, 64, (c, w, h) => {
        c.fillStyle = '#e9e4d2'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#b3261e'; c.beginPath(); c.moveTo(32, 6); c.lineTo(60, 58); c.lineTo(4, 58); c.closePath(); c.fill();
        c.fillStyle = '#111'; c.font = 'bold 16px sans-serif'; c.textAlign = 'center'; c.fillText('!', 32, 52);
      }) });
      M.mineCord = mat('#d8d2c0', 0.9);
    }
    const corners = [[-0.42, -0.42], [0.42, -0.42], [0.42, 0.42], [-0.42, 0.42]];
    for (const [x, z] of corners) {
      g.add(at(cyl(0.004, 0.004, 0.1, M.wood, 6), x, 0.05, z));
      g.add(at(box(0.04, 0.04, 0.003, M.mineSign), x, 0.085, z, 0, Math.atan2(x, z), 0));
    }
    // The cord round it, sagging a little between the stakes
    for (let k = 0; k < 4; k++) {
      const [x0, z0] = corners[k], [x1, z1] = corners[(k + 1) % 4];
      g.add(at(box(Math.hypot(x1 - x0, z1 - z0), 0.003, 0.003, M.mineCord), (x0 + x1) / 2, 0.065, (z0 + z1) / 2, 0, -Math.atan2(z1 - z0, x1 - x0), 0));
    }
    // The mounds where the mines are buried
    for (let k = 0; k < 14; k++) g.add(at(cyl(0.012, 0.02, 0.008, M.rubbleDark, 10), (R() - 0.5) * 0.75, 0.004, (R() - 0.5) * 0.75));
    return castAll(g);
  }

  function bomberOnStand(side) {
    const g = new T.Group();
    g.add(at(cyl(0.11, 0.115, 0.012, M.base, 24), 0, 0.006, 0));
    g.add(at(cyl(0.005, 0.005, 0.27, M.steel, 8), 0, 0.14, 0));
    const plane = bomber(side);
    plane.scale.setScalar(0.5);
    g.add(at(plane, 0, 0.28, 0));
    return castAll(g);
  }

  // A field howitzer: two big wheels, the split trail behind, a small shield, the barrel raised. The American 105 mm
  // M2A1 in olive drab, the German 10.5 cm leFH 18 in dark yellow with green and brown, with a muzzle brake. Front +x
  // raised (Steve: an option to look at): the barrel pointed high, as for a long shot, the gun's pivot moved back nearer the
  // breech so the breech stays clear of the ground
  function howitzer(side, raised = false) {
    // (Steve: more like the real guns) The American 105 mm M2A1: two big rubber tyres, a long split trail with spades,
    // a small flat shield in two parts, the barrel on a long cradle with its two recoil cylinders under it and the
    // equilibrators either side. The German 10.5 cm leFH 18: the same layout, with its taller shield and plate hanging below
    // it, the recuperator above the barrel as well as below, and the muzzle brake of the 18M, in camouflage
    const g = new T.Group(), us = side === 'us', paint = us ? M.olive : camoPaint();
    // The wheels: a tyre, the wheel disc, the hub; the axle between them
    for (const s of [-1, 1]) {
      g.add(at(standingWheel(0.034, 0.014, M.track), 0, 0.034, s * 0.052));
      g.add(at(standingWheel(0.022, 0.016, paint), 0, 0.034, s * 0.052));
      g.add(at(standingWheel(0.007, 0.022, M.steel), 0, 0.034, s * 0.052));
    }
    g.add(at(cyl(0.004, 0.004, 0.1, M.steel, 8), 0, 0.034, 0, Math.PI / 2, 0, 0));
    // The saddle the gun sits on
    g.add(at(box(0.05, 0.022, 0.07, paint), -0.005, 0.05, 0));
    // The split trail: two long legs spread wide on the ground behind, a spade at each end
    for (const s of [-1, 1]) {
      g.add(at(box(0.22, 0.012, 0.013, paint), -0.11, 0.024, s * 0.045, 0, s * 0.26, -0.11));
      g.add(at(box(0.006, 0.022, 0.026, M.steel), -0.215, 0.01, s * 0.1, 0, s * 0.26, 0));
    }
    // The shield in front of the axle
    if (us) {
      for (const s of [-1, 1]) g.add(at(box(0.004, 0.042, 0.05, paint), 0.03, 0.068, s * 0.027, 0, s * -0.12, -0.1));
    } else {
      g.add(at(box(0.004, 0.06, 0.11, paint), 0.03, 0.074, 0, 0, 0, -0.08));
      g.add(at(box(0.004, 0.02, 0.07, paint), 0.03, 0.028, 0));
    }
    // The gun, raised: the cradle, the recoil cylinders, the breech, the barrel
    const gun = new T.Group();
    gun.add(at(box(0.13, 0.014, 0.022, paint), -0.005, -0.012, 0));
    if (us) for (const z of [-0.007, 0.007]) gun.add(at(cyl(0.0055, 0.0055, 0.12, M.steel, 10), 0.0, -0.022, z, 0, 0, Math.PI / 2));
    else {
      gun.add(at(cyl(0.007, 0.007, 0.11, paint, 10), 0.0, 0.014, 0, 0, 0, Math.PI / 2));
      gun.add(at(cyl(0.0065, 0.0065, 0.11, M.steel, 10), 0.0, -0.022, 0, 0, 0, Math.PI / 2));
    }
    gun.add(at(box(0.034, 0.022, 0.024, M.steel), -0.07, 0, 0));
    const length = us ? 0.18 : 0.16;
    gun.add(at(cyl(0.0062, 0.0078, length, M.steel, 14), -0.055 + length / 2 + 0.01, 0, 0, 0, 0, Math.PI / 2));
    if (!us) gun.add(at(cyl(0.0105, 0.0105, 0.016, M.steel, 12), -0.045 + length, 0, 0, 0, 0, Math.PI / 2));
    // (raised: every part of the gun slid forward on its pivot, so the breech swings down less)
    if (raised) for (const part of gun.children) part.position.x += 0.04;
    at(gun, 0.01, 0.066, 0, 0, 0, raised ? 1.0 : 0.32);
    g.add(gun);
    // The equilibrators either side of the cradle (the American gun): leaning back, or nearly upright with the barrel raised
    if (us) for (const s of [-1, 1]) g.add(at(cyl(0.004, 0.004, 0.04, M.steel, 8), 0.01, 0.07, s * 0.02, 0, 0, raised ? -0.15 : -0.5));
    // Two crew: one at the breech, one carrying a round up
    g.add(at(soldier(side, 0, false), -0.09, 0.0, 0.05, 0, 0.4, 0));
    g.add(at(soldier(side, 1, false), -0.12, 0.0, -0.06, 0, -0.5, 0));
    return castAll(g);
  }

  // A wheel standing on its edge, its axle across (z): the turned cylinder inside a group, so at() can place it
  // without undoing the turn
  function standingWheel(r, w, m) {
    const holder = new T.Group();
    holder.add(wheel(r, w, m));
    return holder;
  }

  // A box from one point to another, its height kept upright: struts, rails and trail legs
  function beam(a, b, w, h, m) {
    const A = new T.Vector3(...a), B = new T.Vector3(...b);
    const o = box(w, h, A.distanceTo(B), m);
    o.position.copy(A).add(B).multiplyScalar(0.5);
    // (lookAt turns the box's long side, z, to point at the far end)
    o.lookAt(B);
    return o;
  }

  // The 15 cm Nebelwerfer 41 (Steve: an option for the German artillery): six rocket tubes in a ring held by two
  // six-sided frames, on a light two-wheeled carriage with a split trail and a prop let down in front, the tubes raised.
  // Dark yellow with green and brown, two crew. Front +x
  function nebelwerfer() {
    const g = new T.Group(), paint = camoPaint();
    // The wheels: a tyre, the wheel disc, the hub; the axle between them
    for (const s of [-1, 1]) {
      g.add(at(standingWheel(0.026, 0.011, M.track), 0, 0.026, s * 0.046));
      g.add(at(standingWheel(0.017, 0.013, paint), 0, 0.026, s * 0.046));
      g.add(at(standingWheel(0.006, 0.018, M.steel), 0, 0.026, s * 0.046));
    }
    g.add(at(cyl(0.0035, 0.0035, 0.09, M.steel, 8), 0, 0.026, 0, Math.PI / 2, 0, 0));
    // The split trail: two legs from the axle out to the ground behind, a spade at each end
    for (const s of [-1, 1]) {
      g.add(beam([-0.005, 0.03, s * 0.012], [-0.17, 0.006, s * 0.068], 0.01, 0.009, paint));
      g.add(at(box(0.005, 0.02, 0.022, M.steel), -0.172, 0.009, s * 0.069, 0, s * 0.32, 0));
    }
    // The prop let down in front, so it doesn't rock as the rockets go
    g.add(beam([0.008, 0.03, 0], [0.06, 0.004, 0], 0.008, 0.006, paint));
    g.add(at(box(0.016, 0.004, 0.016, M.steel), 0.062, 0.002, 0));
    // The cradle on the axle: two side plates up to the tubes' pivot
    for (const s of [-1, 1]) g.add(at(box(0.022, 0.04, 0.004, paint), 0, 0.054, s * 0.026));
    // The six tubes in a ring, raised, with their dark mouths, held by a six-sided frame at each end
    const tubes = new T.Group();
    const length = 0.095, back = -0.04, ring = 0.0145;
    for (let k = 0; k < 6; k++) {
      const angle = k * Math.PI / 3;
      const y = Math.sin(angle) * ring, z = Math.cos(angle) * ring;
      tubes.add(at(cyl(0.0075, 0.0075, length, M.steel, 14), back + length / 2, y, z, 0, 0, Math.PI / 2));
      for (const end of [back - 0.0005, back + length + 0.0005]) tubes.add(at(cyl(0.006, 0.006, 0.002, M.black, 12), end, y, z, 0, 0, Math.PI / 2));
    }
    for (const x of [back + 0.012, back + length - 0.012]) tubes.add(at(cyl(0.0245, 0.0245, 0.006, paint, 6), x, 0, 0, Math.PI / 6, 0, Math.PI / 2));
    // The firing box on the frame
    tubes.add(at(box(0.012, 0.008, 0.01, paint), back + 0.03, 0.026, 0));
    at(tubes, 0, 0.074, 0, 0, 0, 0.5);
    g.add(tubes);
    // Two crew: one at the side, one carrying a rocket up
    g.add(at(soldier('de', 0, false), -0.08, 0.0, 0.07, 0, 0.5, 0));
    g.add(at(soldier('de', 1, false), -0.11, 0.0, -0.06, 0, -0.5, 0));
    return castAll(g);
  }

  // The BM-13 Katyusha (Steve: an option for the Soviet artillery): eight launch rails on a ZiS-6 lorry, raised over the
  // cab, a rocket on top of each rail and one hanging under it, the jacks down at the back, the armoured shutter over
  // the windscreen. Soviet green. Front +x
  function katyusha() {
    const paint = sovietPaint(), g = new T.Group();
    // The chassis frame and the wheels: one axle in front, two at the back with twin tyres
    g.add(at(box(0.4, 0.016, 0.08, M.black), -0.02, 0.05, 0));
    for (const s of [-1, 1]) {
      g.add(at(standingWheel(0.031, 0.022, M.black), 0.13, 0.031, s * 0.064));
      g.add(at(standingWheel(0.013, 0.024, paint), 0.13, 0.031, s * 0.064));
      for (const x of [-0.1, -0.168]) {
        g.add(at(standingWheel(0.031, 0.036, M.black), x, 0.031, s * 0.06));
        g.add(at(standingWheel(0.013, 0.038, paint), x, 0.031, s * 0.06));
      }
      // The front mudguard, the running board back to the bed
      g.add(at(box(0.075, 0.005, 0.032, paint), 0.13, 0.068, s * 0.064));
      g.add(at(box(0.07, 0.004, 0.024, paint), 0.06, 0.05, s * 0.066));
    }
    // The long bonnet, the radiator, the headlamps
    g.add(at(box(0.1, 0.048, 0.08, paint), 0.15, 0.086, 0));
    g.add(at(box(0.004, 0.05, 0.068, M.steel), 0.201, 0.086, 0));
    for (const s of [-1, 1]) g.add(at(sphere(0.008, M.steel, 10, 8), 0.196, 0.078, s * 0.05));
    // The cab, its roof, its side windows, and the steel shutter let down over the windscreen
    g.add(at(box(0.07, 0.08, 0.14, paint), 0.065, 0.11, 0));
    g.add(at(box(0.076, 0.005, 0.146, paint), 0.065, 0.152, 0));
    for (const s of [-1, 1]) g.add(at(box(0.036, 0.026, 0.002, M.window), 0.07, 0.125, s * 0.071));
    g.add(at(box(0.004, 0.03, 0.13, M.steel), 0.102, 0.127, 0, 0, 0, -0.15));
    // The launcher's base on the bed, and the two jacks let down at the back
    g.add(at(box(0.25, 0.022, 0.13, paint), -0.1, 0.069, 0));
    for (const s of [-1, 1]) {
      g.add(beam([-0.205, 0.07, s * 0.05], [-0.215, 0.004, s * 0.06], 0.007, 0.007, M.steel));
      g.add(at(box(0.018, 0.004, 0.018, M.steel), -0.215, 0.002, s * 0.06));
    }
    // The rails, raised from their hinge at the back: eight steel I-beams side by side, cross-braced underneath
    const rails = new T.Group(), L = 0.33, lift = 0.5, pivot = [-0.2, 0.104];
    for (let k = 0; k < 8; k++) {
      const z = -0.056 + k * 0.016;
      rails.add(at(box(L, 0.008, 0.0022, M.steel), L / 2, 0, z));
      for (const y of [-0.004, 0.004]) rails.add(at(box(L, 0.0014, 0.0065, M.steel), L / 2, y, z));
      // The rockets: one riding on top of the rail, one hanging under it, the warhead a little fatter, fins at the tail
      for (const s of [-1, 1]) {
        const y = s * 0.0095;
        rails.add(at(cyl(0.0042, 0.0042, 0.07, paint, 10), 0.14, y, z, 0, 0, Math.PI / 2));
        rails.add(at(cyl(0.0047, 0.0047, 0.024, M.steel, 10), 0.187, y, z, 0, 0, Math.PI / 2));
        rails.add(at(new T.Mesh(new T.ConeGeometry(0.0047, 0.012, 10), M.steel), 0.205, y, z, 0, 0, -Math.PI / 2));
        for (const r of [0, Math.PI / 2]) rails.add(at(box(0.012, 0.011, 0.0008, M.steel), 0.1, y, z, r, 0, 0));
      }
    }
    for (const x of [0.03, 0.17, 0.27]) rails.add(at(box(0.008, 0.006, 0.124, paint), x, -0.017, 0));
    at(rails, pivot[0], pivot[1], 0, 0, 0, lift);
    g.add(rails);
    // The lifting frame: struts from the base up to the middle brace under the rails
    const braceX = pivot[0] + 0.17 * Math.cos(lift) + 0.017 * Math.sin(lift);
    const braceY = pivot[1] + 0.17 * Math.sin(lift) - 0.017 * Math.cos(lift);
    for (const s of [-1, 1]) g.add(beam([-0.04, 0.08, s * 0.05], [braceX, braceY, s * 0.05], 0.008, 0.008, paint));
    // The hinge at the back
    g.add(at(cyl(0.006, 0.006, 0.13, M.steel, 10), pivot[0], pivot[1] - 0.012, 0, Math.PI / 2, 0, 0));
    return castAll(g);
  }

  // Each army's artillery (Steve, 2026-11-14: all of it replaced, but not the warships): the Americans' 105 mm howitzer
  // pointed high, the Germans' Nebelwerfer 41, the Soviets' Katyusha
  function artillery(side) {
    // (the Winter War, 1940, Steve: no rockets yet; field guns on both sides)
    if (finnLook) return howitzer(side, false);
    if (side === 'de') return nebelwerfer();
    if (sovietLook) return katyusha();
    return howitzer(side, true);
  }
  // What lies in the pile beside each army's artillery: rockets for the Nebelwerfer and the Katyusha, shells for the howitzer
  function artilleryRound(side) {
    const rockets = !finnLook && (side === 'de' || sovietLook);
    return rockets ? 'rocket' : 'shell';
  }

  // One round of ammunition, for the piles beside the guns: a brass-cased shell standing up, a rocket standing on its
  // fins, or a finned mortar bomb
  // (Steve, 2026-11-14: the artillery's rounds were too dark to see on the table, the Katyusha's above all: light
  // bodies, shiny brass, and a bright yellow band round each, as real high-explosive rounds were marked)
  const ROUND_LOOK = {
    rocketBody: () => mat('#c9ccc8', 0.4, 0.5),      // light bare metal
    warhead: () => mat('#6d7440', 0.55, 0.15),       // a lighter olive than the guns, so it shows on the wood
    band: () => mat('#f2c933', 0.5, 0.1),            // the yellow high-explosive band
    brass: () => mat('#e3be55', 0.25, 0.85),         // the shell's case, polished
    // The warship's shells (Steve, 2026-11-15: no shine on the destroyer's shells): the same colours, matt
    mattBrass: () => mat('#d9b552', 0.9, 0),
    mattWarhead: () => mat('#6d7440', 0.9, 0),
    mattBand: () => mat('#f2c933', 0.9, 0),
  };
  function round(kind) {
    const g = new T.Group();
    if (kind === 'rocket') {
      // The rocket body, the fatter warhead and its point, the yellow band between them, four fins at the foot
      g.add(at(cyl(0.0055, 0.0055, 0.03, ROUND_LOOK.rocketBody(), 12), 0, 0.019, 0));
      g.add(at(cyl(0.0068, 0.0068, 0.016, ROUND_LOOK.warhead(), 12), 0, 0.042, 0));
      g.add(at(cyl(0.0071, 0.0071, 0.004, ROUND_LOOK.band(), 12), 0, 0.036, 0));
      g.add(at(new T.Mesh(new T.ConeGeometry(0.0068, 0.012, 12), ROUND_LOOK.warhead()), 0, 0.056, 0));
      for (const r of [0, Math.PI / 2]) g.add(at(box(0.016, 0.01, 0.001, ROUND_LOOK.rocketBody()), 0, 0.005, 0, 0, r, 0));
    } else if (kind === 'shell' || kind === 'navalShell') {
      // The brass case, the body, the yellow band round it, the nose (a warship's: matt, no shine)
      const matt = kind === 'navalShell';
      const brass = matt ? ROUND_LOOK.mattBrass() : ROUND_LOOK.brass();
      const warhead = matt ? ROUND_LOOK.mattWarhead() : ROUND_LOOK.warhead();
      const band = matt ? ROUND_LOOK.mattBand() : ROUND_LOOK.band();
      g.add(at(cyl(0.0065, 0.0065, 0.024, brass, 12), 0, 0.012, 0));
      g.add(at(cyl(0.0062, 0.0065, 0.014, warhead, 12), 0, 0.031, 0));
      g.add(at(cyl(0.0066, 0.0066, 0.004, band, 12), 0, 0.034, 0));
      g.add(at(new T.Mesh(new T.ConeGeometry(0.0062, 0.016, 12), warhead), 0, 0.046, 0));
    } else {
      const body = sphere(0.007, M.olive, 12, 10); body.scale.set(1, 1.8, 1);
      g.add(at(body, 0, 0.012, 0));
      g.add(at(cyl(0.0025, 0.0025, 0.016, M.steel, 8), 0, -0.004, 0));
      for (const r of [0, Math.PI / 2]) g.add(at(box(0.012, 0.008, 0.001, M.steel), 0, -0.01, 0, 0, r, 0));
      g.rotation.z = Math.PI / 2;
    }
    return castAll(g);
  }

  // A move token from the bag (Steve): a thick coin. American: green with a gold star; German: grey with a black cross
  // edged in white. Its faces are painted on a canvas; the rim is a darker shade
  const coinTex = {};
  // A token face with the Union Jack across it (Steve: Dunkirk's British), cut to the round and edged in dark blue. The
  // flag as its 60 by 30 pattern, the red diagonals counterchanged as on the real one
  function unionJackCoin() {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d');
    g.save();
    // (turned a quarter, as the timer's sand-glass is, so it is the right way up as the coin lies on the table)
    g.translate(128, 128); g.rotate(-Math.PI / 2); g.translate(-128, -128);
    g.beginPath(); g.arc(128, 128, 128, 0, Math.PI * 2); g.clip();
    // (the flag is twice as wide as high: drawn 512 by 256, its middle on the token)
    g.translate(-128, 0); g.scale(512 / 60, 256 / 30);
    g.fillStyle = '#012169'; g.fillRect(0, 0, 60, 30);
    g.lineCap = 'butt';
    g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.stroke(new Path2D('M0,0 L60,30 M60,0 L0,30'));
    g.save(); g.clip(new Path2D('M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z'));
    g.strokeStyle = '#c8102e'; g.lineWidth = 4; g.stroke(new Path2D('M0,0 L60,30 M60,0 L0,30'));
    g.restore();
    g.strokeStyle = '#ffffff'; g.lineWidth = 10; g.stroke(new Path2D('M30,0 v30 M0,15 h60'));
    g.strokeStyle = '#c8102e'; g.lineWidth = 6; g.stroke(new Path2D('M30,0 v30 M0,15 h60'));
    g.restore();
    g.lineWidth = 14; g.strokeStyle = '#0d1a4a';
    g.beginPath(); g.arc(128, 128, 121, 0, Math.PI * 2); g.stroke();
    const tex = new T.CanvasTexture(c);
    tex.encoding = T.sRGBEncoding;
    return tex;
  }

  function coin(side) {
    // The British token (Steve: a proper Union Jack on it)
    if (side === 'uk' && !coinTex.uk) coinTex.uk = unionJackCoin();
    if (!coinTex[side]) {
      const c = document.createElement('canvas'); c.width = c.height = 256;
      const g = c.getContext('2d');
      g.fillStyle = side === 'us' ? '#3f8a36' : side === 'su' ? '#b3261e' : side === 'timer' ? '#141414' : side === 'fi' ? '#f2f2ee' : '#8c8c86';
      g.beginPath(); g.arc(128, 128, 128, 0, Math.PI * 2); g.fill();
      g.lineWidth = 14; g.strokeStyle = side === 'us' ? '#2a5e24' : side === 'su' ? '#7a1712' : side === 'timer' ? '#3a3a3a' : side === 'fi' ? '#b9c3d0' : '#5d5d57';
      g.beginPath(); g.arc(128, 128, 112, 0, Math.PI * 2); g.stroke();
      if (side === 'timer') {
        // A white sand-glass (Steve): the top and bottom bars, and the glass bulging out between them, pinched in the
        // middle. Turned a quarter, so it stands upright as the coin lies on the table seen from the front
        g.save(); g.translate(128, 128); g.rotate(-Math.PI / 2); g.translate(-128, -128);
        g.strokeStyle = '#fff'; g.lineWidth = 12; g.lineCap = 'round';
        g.beginPath(); g.moveTo(78, 52); g.lineTo(178, 52); g.moveTo(78, 204); g.lineTo(178, 204); g.stroke();
        g.lineWidth = 10;
        // Each side: out from the bar, round the bulb, in to the waist, then the same again down to the bottom bar
        g.beginPath(); g.moveTo(93, 52); g.bezierCurveTo(78, 100, 122, 112, 122, 128); g.bezierCurveTo(122, 144, 78, 156, 93, 204); g.stroke();
        g.beginPath(); g.moveTo(163, 52); g.bezierCurveTo(178, 100, 134, 112, 134, 128); g.bezierCurveTo(134, 144, 178, 156, 163, 204); g.stroke();
        g.restore();
      } else if (side === 'fi') {
        // The Finns' token (Steve): the blue Nordic cross on white, its upright set towards the hoist
        g.fillStyle = '#173c84';
        g.fillRect(28, 104, 200, 48);
        g.fillRect(84, 28, 48, 200);
      } else if (side === 'us' || side === 'su') {
        // A five-pointed gold star (the Soviets', Steve: yellow on red, upright for the table seen from the far side)
        g.fillStyle = side === 'su' ? '#ffd23a' : '#f2c94c';
        const up = side === 'su' ? Math.PI / 2 : -Math.PI / 2;
        g.beginPath();
        for (let k = 0; k < 10; k++) { const r = k % 2 ? 36 : 88, a = up + k * Math.PI / 5; g.lineTo(128 + r * Math.cos(a), 128 + r * Math.sin(a)); }
        g.closePath(); g.fill();
      } else {
        // The black cross with a white edge
        g.fillStyle = '#111'; g.strokeStyle = '#eee'; g.lineWidth = 8;
        g.beginPath();
        const pts = [[98, 38], [158, 38], [158, 98], [218, 98], [218, 158], [158, 158], [158, 218], [98, 218], [98, 158], [38, 158], [38, 98], [98, 98]];
        pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.closePath(); g.stroke(); g.fill();
      }
      const tex = new T.CanvasTexture(c);
      tex.encoding = T.sRGBEncoding;
      coinTex[side] = tex;
    }
    // Matt, with no shine (Steve: the lamp washed the green out): it takes light and shadow but never glares
    const face = new T.MeshLambertMaterial({ map: coinTex[side] });
    const rim = new T.MeshLambertMaterial({ color: side === 'us' ? '#2f6a29' : side === 'su' ? '#7a1712' : side === 'timer' ? '#222' : '#6c6c66' });
    const m = new T.Mesh(new T.CylinderGeometry(1, 1, 0.3, 40), [rim, face, face]);
    m.castShadow = true;
    return m;
  }

  // A marker token on the table, like the counters wargamers put beside a unit: a small wooden or coloured disc
  function token(colour, label) {
    const g = new T.Group();
    const top = label ? new T.MeshStandardMaterial({ map: labelTex(label, colour), roughness: 0.6 }) : mat(colour, 0.6);
    const side = mat(colour, 0.6);
    const c = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.008, 24), [side, top, side]);
    g.add(at(c, 0, 0.004, 0));
    return castAll(g);
  }
  const labelCache = {};
  function labelTex(text, colour) {
    const key = text + colour;
    if (!labelCache[key]) labelCache[key] = canvasTexture(128, 128, (g2, w, h) => {
      g2.fillStyle = colour; g2.fillRect(0, 0, w, h);
      g2.fillStyle = '#f4efe6'; g2.font = 'bold 76px Georgia, serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle';
      g2.fillText(text, w / 2, h / 2 + 4);
    });
    return labelCache[key];
  }

  // ---------- Tanks ----------
  // Built along +x (the gun points +x). About 0.42 long: a big model next to the figures, as on a real table

  // Road wheels as a short cylinder lying on its side
  // (turned in its geometry, not by its rotation, so at() placing it doesn't stand it back up on its edge: Steve,
  // 2026-11-15, the wheels at the ends of the tracks were lying on their sides)
  function wheel(r, w, m) { const c = cyl(r, r, w, m, 18); c.geometry.rotateX(Math.PI / 2); return c; }

  // A track: the top run, the bottom run on the ground and the curve round the sprocket and idler, with links marked
  function trackRun(len, h, w, y, z) {
    const g = new T.Group();
    const top = box(len, 0.008, w, M.track), bottom = box(len * 0.94, 0.008, w, M.track);
    g.add(at(top, 0, y + h / 2, z)); g.add(at(bottom, 0, y - h / 2 + 0.004, z));
    for (const s of [-1, 1]) g.add(at(wheel(h / 2, w, M.track), s * len / 2, y, z));
    // Track links: thin grooves across the top run
    for (let k = -len / 2; k < len / 2; k += 0.011) g.add(at(box(0.003, 0.0015, w * 1.02, M.black), k, y + h / 2 + 0.004, z));
    return g;
  }

  // A drive sprocket: a wheel with teeth round it
  function sprocket(r, w, m) {
    const g = new T.Group();
    g.add(wheel(r, w, m));
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; g.add(at(box(0.006, 0.006, w * 0.6, m), Math.cos(a) * r, Math.sin(a) * r, 0, 0, 0, a)); }
    return g;
  }

  // Painted camouflage for German armour: dark yellow with soft green and brown bands
  let camoTex = null;
  function camoPaint() {
    if (!camoTex) camoTex = canvasTexture(512, 512, (g2, w, h) => {
      const R = seeded(41);
      g2.fillStyle = '#a8975f'; g2.fillRect(0, 0, w, h);
      g2.filter = 'blur(6px)';
      for (let k = 0; k < 14; k++) {
        g2.fillStyle = k % 2 ? '#56633f' : '#6e4e36';
        g2.beginPath(); const x = R() * w, y = R() * h;
        g2.moveTo(x, y); for (let q = 0; q < 5; q++) g2.lineTo(x + (R() - 0.3) * 220, y + (R() - 0.5) * 60);
        g2.closePath(); g2.fill();
      }
      g2.filter = 'none';
      // Wear and dust
      for (let k = 0; k < 3000; k++) { g2.fillStyle = `rgba(${R() < 0.5 ? '60,50,35' : '200,190,150'},${R() * 0.15})`; g2.fillRect(R() * w, R() * h, 2, 2); }
    }, [6, 6]);
    const m = new T.MeshStandardMaterial({ map: camoTex, roughness: 0.65, metalness: 0.15 });
    return m;
  }

  // Small fittings shared by the tanks: a hatch, a periscope block, a light
  const hatch = (r, m) => cyl(r, r, 0.005, m, 16);

  // The M4A1 Sherman: cast hull rounded at every edge, sponsons over the tracks, three VVSS bogies a side with their
  // return rollers, the rounded transmission cover, a low round turret with its mantlet and the short 75 mm, a .50 on the roof.
  // The Firefly has the long 17-pounder with its muzzle brake and a box on the turret's back
  function sherman(paint, firefly = false, look = 'B') {
    // (a new look to pick from: see shermanNew)
    if (look !== 'now') return shermanNew(look, firefly);
    const g = new T.Group(), W = 0.2, L = 0.4;
    // Lower hull between the tracks, and the rounded transmission cover at the nose
    g.add(at(box(0.36, 0.05, W * 0.55, paint), -0.01, 0.06, 0));
    const nose = cyl(0.04, 0.04, W * 0.62, paint, 20); nose.geometry.rotateX(Math.PI / 2); g.add(at(nose, 0.16, 0.07, 0));
    // Upper hull: a cast shell, its sloped glacis, wider than the hull so it covers the tops of the tracks
    g.add(at(profile([[-0.2, 0.085], [0.16, 0.085], [0.11, 0.16], [-0.19, 0.16], [-0.2, 0.15]], W, paint, 0.018), 0, 0, 0));
    // Driver's and co-driver's hatches and periscopes, the bow machine gun, headlights with guards
    for (const z of [-0.045, 0.045]) { g.add(at(hatch(0.018, paint), 0.115, 0.16, z)); g.add(at(box(0.008, 0.008, 0.016, M.steel), 0.128, 0.155, z)); }
    g.add(at(sphere(0.012, paint, 10, 8), 0.155, 0.118, 0.045));
    g.add(at(cyl(0.003, 0.003, 0.03, M.steel, 6), 0.175, 0.118, 0.045, 0, 0, Math.PI / 2));
    for (const z of [-0.07, 0.07]) g.add(at(cyl(0.007, 0.007, 0.01, M.steel, 10), 0.168, 0.11, z, 0, 0, Math.PI / 2));
    // Spare track links on the glacis, a common field addition
    for (let k = 0; k < 4; k++) g.add(at(box(0.012, 0.004, 0.06, M.track), 0.14 - k * 0.0, 0.13 + 0.0, -0.075 + k * 0.05 - 0.0, 0, 0, -0.95));
    // Engine deck: grilles and the two rear exhausts
    for (let k = 0; k < 6; k++) g.add(at(box(0.004, 0.003, 0.13, M.steel), -0.17 + k * 0.012, 0.162, 0));
    // Running gear each side: the track, three bogies with two wheels and a return roller each, the sprocket, the idler
    for (const s of [-1, 1]) {
      const z = s * W * 0.4;
      g.add(trackRun(L * 0.88, 0.065, 0.04, 0.04, z));
      for (const bx of [-0.12, 0, 0.12]) {
        g.add(at(box(0.05, 0.03, 0.014, paint), bx, 0.045, z + s * 0.022));
        for (const wx of [-0.022, 0.022]) { g.add(at(wheel(0.019, 0.028, M.steel), bx + wx, 0.026, z)); g.add(at(wheel(0.011, 0.03, M.black), bx + wx, 0.026, z)); }
        g.add(at(wheel(0.008, 0.02, M.steel), bx + 0.015, 0.066, z));
      }
      g.add(at(sprocket(0.024, 0.035, paint), 0.175, 0.055, z));
      g.add(at(wheel(0.02, 0.03, M.steel), -0.175, 0.04, z));
    }
    // Turret: a rounded casting sitting a little forward, the mantlet, the gun
    const tur = sphere(0.078, paint, 28, 18, ); tur.scale.set(1.05, 0.55, 0.95); g.add(at(tur, -0.015, 0.175, 0));
    g.add(at(cyl(0.077, 0.08, 0.012, paint, 28), -0.015, 0.166, 0));
    g.add(at(profile([[0, 0], [0.025, 0.004], [0.03, 0.036], [0, 0.04]], 0.075, paint, 0.006), 0.05, 0.16, 0));
    const len = firefly ? 0.3 : 0.17;
    g.add(at(cyl(0.0075, 0.009, len, M.steel, 14), 0.075 + len / 2, 0.181, 0, 0, 0, Math.PI / 2));
    if (firefly) {
      g.add(at(cyl(0.012, 0.012, 0.024, M.steel, 14), 0.075 + len, 0.181, 0, 0, 0, Math.PI / 2));
      g.add(at(box(0.05, 0.04, 0.08, paint), -0.1, 0.18, 0));
    }
    // Commander's hatch, loader's hatch, the .50 calibre on its mount
    g.add(at(hatch(0.022, paint), -0.04, 0.218, 0.03));
    g.add(at(hatch(0.016, paint), -0.03, 0.216, -0.035));
    g.add(at(cyl(0.002, 0.002, 0.03, M.steel, 6), -0.04, 0.23, 0.03));
    g.add(at(cyl(0.0035, 0.003, 0.07, M.steel, 8), -0.015, 0.245, 0.03, 0, 0, Math.PI / 2 - 0.1));
    // White stars: each side and the deck
    for (const s of [-1, 1]) g.add(at(starMesh(0.024), -0.02, 0.123, s * (W / 2 + 0.0015), 0, s > 0 ? 0 : Math.PI, 0));
    g.add(at(starMesh(0.03), -0.1, 0.1625, 0, -Math.PI / 2, 0, 0));
    return castAll(g);
  }

  // The Panther: long sloped glacis, upper sides sloping in, eight big interleaved road wheels a side, rear deck fans,
  // a narrow-fronted turret with a rounded mantlet, the commander's cupola, the long 75 mm with a double muzzle brake
  // (Steve picked B, 2026-11-15)
  function panther(look = 'B') {
    if (look !== 'now') return pantherNew(look);
    const paint = M.panzerGrey;
    const g = new T.Group(), W = 0.22, L = 0.46;
    g.add(at(box(0.4, 0.05, W * 0.6, paint), -0.01, 0.06, 0));
    // Upper hull: glacis at the front, a short slope at the back
    g.add(at(profile([[-0.23, 0.08], [0.13, 0.08], [0.235, 0.085], [0.12, 0.155], [-0.2, 0.155], [-0.23, 0.125]], W, paint, 0.006), 0, 0, 0));
    // Sloping upper side plates
    for (const s of [-1, 1]) { const sp = box(0.33, 0.004, 0.04, paint); g.add(at(sp, -0.04, 0.14, s * (W / 2 - 0.012), s * 0.5, 0, 0)); }
    // Rear deck: two round fan housings and grilles
    for (const z of [-0.045, 0.045]) { g.add(at(cyl(0.02, 0.022, 0.008, paint, 18), -0.17, 0.159, z)); g.add(at(cyl(0.012, 0.012, 0.009, M.black, 14), -0.17, 0.16, z)); }
    for (let k = 0; k < 5; k++) g.add(at(box(0.004, 0.003, 0.05, M.black), -0.12 + k * 0.01, 0.157, 0));
    // Running gear: big wheels in two staggered rows, the track, sprocket at the front, idler at the back
    for (const s of [-1, 1]) {
      const z = s * W * 0.4;
      g.add(trackRun(L * 0.86, 0.07, 0.05, 0.038, z));
      for (let k = 0; k < 8; k++) {
        const outer = k % 2 === 0;
        g.add(at(wheel(0.031, 0.012, paint), -0.165 + k * 0.047, 0.04, z + s * (outer ? 0.017 : 0.002)));
        g.add(at(wheel(0.012, 0.014, M.steel), -0.165 + k * 0.047, 0.04, z + s * (outer ? 0.019 : 0.004)));
      }
      g.add(at(sprocket(0.026, 0.04, paint), 0.2, 0.06, z));
      g.add(at(wheel(0.024, 0.035, M.steel), -0.2, 0.06, z));
    }
    // Turret, set back: sloped sides, narrow front, the pot mantlet
    g.add(at(profile([[-0.075, 0], [0.055, 0], [0.065, 0.05], [-0.06, 0.056]], 0.12, paint, 0.008), -0.035, 0.155, 0));
    const mant = cyl(0.026, 0.026, 0.09, paint, 20); mant.geometry.rotateX(Math.PI / 2); mant.scale.set(0.6, 1, 1); g.add(at(mant, 0.035, 0.18, 0));
    g.add(at(cyl(0.007, 0.009, 0.34, M.steel, 14), 0.22, 0.18, 0, 0, 0, Math.PI / 2));
    g.add(at(cyl(0.012, 0.012, 0.012, M.steel, 14), 0.39, 0.18, 0, 0, 0, Math.PI / 2));
    g.add(at(cyl(0.012, 0.012, 0.012, M.steel, 14), 0.405, 0.18, 0, 0, 0, Math.PI / 2));
    // Commander's cupola with its vision blocks, at the back left
    g.add(at(cyl(0.018, 0.02, 0.018, paint, 18), -0.07, 0.218, 0.03));
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; g.add(at(box(0.005, 0.006, 0.005, M.black), -0.07 + Math.cos(a) * 0.019, 0.218, 0.03 + Math.sin(a) * 0.019)); }
    // Crosses on the hull sides
    for (const s of [-1, 1]) g.add(at(crossMesh(0.022), -0.12, 0.11, s * (W / 2 + 0.002), 0, s > 0 ? 0 : Math.PI, 0));
    return castAll(g);
  }

  // The Panzer IV (late model): a box hull, eight small road wheels in pairs on four bogies, return rollers,
  // armour skirts hung beside the hull and round the turret, the long 75 mm with its double muzzle brake
  // (Steve picked A for Normandy, 2026-11-15; Stalingrad's F2 is B: see board3d)
  function panzer4(look = 'A') {
    if (look !== 'now') return panzer4New(look);
    const paint = M.panzerGrey;
    const g = new T.Group(), W = 0.19, L = 0.38;
    g.add(at(box(0.36, 0.055, W * 0.62, paint), 0, 0.065, 0));
    g.add(at(profile([[-0.19, 0.09], [0.165, 0.09], [0.19, 0.11], [0.15, 0.135], [-0.19, 0.135]], W, paint, 0.004), 0, 0, 0));
    // Driver's visor and bow machine gun, engine deck grilles
    g.add(at(box(0.004, 0.012, 0.03, M.black), 0.152, 0.13, 0.04));
    g.add(at(cyl(0.003, 0.003, 0.025, M.steel, 6), 0.175, 0.118, -0.04, 0, 0, Math.PI / 2));
    for (let k = 0; k < 5; k++) g.add(at(box(0.004, 0.003, 0.09, M.black), -0.17 + k * 0.012, 0.137, 0));
    for (const s of [-1, 1]) {
      const z = s * W * 0.42;
      g.add(trackRun(L * 0.9, 0.05, 0.035, 0.032, z));
      for (let b = 0; b < 4; b++) for (const wx of [-0.017, 0.017]) g.add(at(wheel(0.015, 0.025, M.steel), -0.12 + b * 0.08 + wx, 0.022, z));
      for (let r = 0; r < 4; r++) g.add(at(wheel(0.006, 0.015, M.steel), -0.12 + r * 0.08, 0.055, z));
      g.add(at(sprocket(0.02, 0.03, paint), 0.17, 0.045, z));
      g.add(at(wheel(0.018, 0.03, M.steel), -0.172, 0.04, z));
      // Skirt plates on their rail, with gaps between
      g.add(at(box(0.33, 0.004, 0.004, M.steel), 0, 0.107, z + s * 0.03));
      for (let k = 0; k < 6; k++) g.add(at(box(0.052, 0.05, 0.003, paint), -0.14 + k * 0.056, 0.08, z + s * 0.032));
    }
    // Turret: box with a sloped front, the skirt round it, the cupola at the back
    g.add(at(profile([[-0.06, 0], [0.045, 0], [0.055, 0.035], [-0.055, 0.045]], 0.1, paint, 0.004), -0.02, 0.135, 0));
    for (const s of [-1, 1]) g.add(at(box(0.12, 0.035, 0.003, paint), -0.03, 0.155, s * 0.068));
    g.add(at(box(0.003, 0.035, 0.14, paint), -0.092, 0.155, 0));
    g.add(at(cyl(0.015, 0.017, 0.016, paint, 16), -0.06, 0.19, 0));
    g.add(at(box(0.02, 0.025, 0.035, paint), 0.04, 0.155, 0));
    g.add(at(cyl(0.0065, 0.008, 0.26, M.steel, 14), 0.18, 0.157, 0, 0, 0, Math.PI / 2));
    for (const dx of [0.305, 0.318]) g.add(at(cyl(0.011, 0.011, 0.009, M.steel, 14), dx, 0.157, 0, 0, 0, Math.PI / 2));
    for (const s of [-1, 1]) g.add(at(crossMesh(0.02), 0.0, 0.08, s * (W / 2 + 0.03), 0, s > 0 ? 0 : Math.PI, 0));
    return castAll(g);
  }

  // The M8 Greyhound (Steve: an American armoured car): six big wheels under mudguards, a low boxy hull with a sloped
  // nose, an open-topped round turret with the short 37 mm and a .50 on a ring at the back, white stars
  function greyhound() {
    const paint = M.olive;
    const g = new T.Group(), W = 0.18;
    // The hull: low, with a sloped front plate and a short slope at the back
    g.add(at(profile([[-0.17, 0.05], [0.13, 0.05], [0.18, 0.075], [0.12, 0.12], [-0.16, 0.12], [-0.18, 0.1]], W * 0.8, paint, 0.006), 0, 0, 0));
    // Mudguards over the wheels, a stowage box on each, the six wheels
    for (const s of [-1, 1]) {
      const z = s * W * 0.43;
      g.add(at(box(0.3, 0.006, 0.04, paint), -0.01, 0.083, z));
      g.add(at(box(0.07, 0.02, 0.03, paint), -0.03, 0.096, z));
      for (const x of [-0.11, -0.03, 0.11]) {
        g.add(at(wheel(0.034, 0.03, M.black), x, 0.034, z));
        g.add(at(wheel(0.016, 0.032, M.steel), x, 0.034, z));
      }
    }
    // The driver's hatches and visors at the front
    for (const z of [-0.035, 0.035]) g.add(at(box(0.004, 0.012, 0.03, M.black), 0.14, 0.105, z));
    // The open turret: a short round tub, its inside dark, the 37 mm and its mantlet, the .50 on its ring
    g.add(at(cyl(0.058, 0.062, 0.045, paint, 24), -0.02, 0.143, 0));
    g.add(at(cyl(0.05, 0.05, 0.002, M.black, 24), -0.02, 0.166, 0));
    g.add(at(box(0.022, 0.028, 0.04, paint), 0.04, 0.143, 0));
    g.add(at(cyl(0.006, 0.007, 0.12, M.steel, 12), 0.11, 0.145, 0, 0, 0, Math.PI / 2));
    const ring = new T.Mesh(new T.TorusGeometry(0.05, 0.003, 6, 24), M.steel); ring.geometry.rotateX(Math.PI / 2); g.add(at(ring, -0.02, 0.178, 0));
    g.add(at(cyl(0.003, 0.003, 0.06, M.steel, 6), -0.05, 0.19, 0.02, 0, 0, Math.PI / 2 - 0.15));
    // White stars on the sides
    for (const s of [-1, 1]) g.add(at(starMesh(0.02), -0.06, 0.085, s * (W * 0.4 + 0.002), 0, s > 0 ? 0 : Math.PI, 0));
    return castAll(g);
  }

  // The M5A1 Stuart (Steve: a small American tank with a round turret): about three quarters of a Sherman. A low box hull
  // with one big sloped front plate and sloped upper sides, two bogies of two road wheels a side, the drive sprocket at
  // the front and the big idler at the back, a round turret with a radio bustle, the slim 37 mm, a .30 cal on the side
  function stuart() {
    const paint = M.olive;
    const g = new T.Group(), W = 0.17, L = 0.3;
    // Lower hull between the tracks
    g.add(at(box(0.27, 0.045, W * 0.56, paint), 0, 0.055, 0));
    // Upper hull: the long sloped glacis, a flat roof, the engine deck sloping down at the back; a little wider than the hull
    g.add(at(profile([[-0.15, 0.075], [0.15, 0.075], [0.085, 0.135], [-0.12, 0.135], [-0.15, 0.115]], W * 0.86, paint, 0.006), 0, 0, 0));
    // The upper sides sloping in: a thin plate along each side, leant inwards
    for (const s of [-1, 1]) g.add(at(box(0.22, 0.05, 0.004, paint), -0.02, 0.108, s * W * 0.43, s * 0.22, 0, 0));
    // Driver's and co-driver's hatches in the glacis, their periscopes, the bow .30 cal, headlights
    for (const z of [-0.035, 0.035]) { g.add(at(hatch(0.015, paint), 0.075, 0.137, z)); g.add(at(box(0.007, 0.007, 0.013, M.steel), 0.088, 0.135, z)); }
    g.add(at(sphere(0.009, paint, 10, 8), 0.12, 0.1, 0.038));
    g.add(at(cyl(0.0025, 0.0025, 0.025, M.steel, 6), 0.135, 0.1, 0.038, 0, 0, Math.PI / 2));
    for (const z of [-0.06, 0.06]) g.add(at(cyl(0.006, 0.006, 0.009, M.steel, 10), 0.15, 0.09, z, 0, 0, Math.PI / 2));
    // Engine deck grilles
    for (let k = 0; k < 5; k++) g.add(at(box(0.003, 0.003, 0.1, M.steel), -0.115 + k * 0.011, 0.137, 0));
    // Running gear each side: the track, two bogies of two wheels, three return rollers, the sprocket, the idler
    for (const s of [-1, 1]) {
      const z = s * W * 0.41;
      g.add(trackRun(L * 0.9, 0.056, 0.034, 0.034, z));
      for (const bx of [-0.06, 0.05]) {
        g.add(at(box(0.042, 0.026, 0.012, paint), bx, 0.04, z + s * 0.019));
        for (const wx of [-0.02, 0.02]) { g.add(at(wheel(0.017, 0.024, M.steel), bx + wx, 0.022, z)); g.add(at(wheel(0.01, 0.026, M.black), bx + wx, 0.022, z)); }
      }
      for (const rx of [-0.07, 0, 0.07]) g.add(at(wheel(0.007, 0.018, M.steel), rx, 0.058, z));
      g.add(at(sprocket(0.021, 0.03, paint), 0.13, 0.05, z));
      g.add(at(wheel(0.022, 0.026, M.steel), -0.13, 0.03, z));
      // A mudguard over the track
      g.add(at(box(L * 0.92, 0.004, 0.038, paint), 0, 0.077, z));
    }
    // The turret: round, its sides gently curved, a little forward of the middle; the radio bustle at the back
    g.add(at(cyl(0.05, 0.058, 0.05, paint, 28), 0, 0.161, 0));
    const top = sphere(0.05, paint, 28, 10); top.scale.set(1, 0.18, 1); g.add(at(top, 0, 0.186, 0));
    g.add(at(profile([[-0.03, 0], [0.02, 0], [0.02, 0.036], [-0.025, 0.032]], 0.07, paint, 0.006), -0.06, 0.14, 0));
    // The mantlet and the long slim 37 mm
    g.add(at(box(0.016, 0.03, 0.044, paint), 0.055, 0.162, 0));
    g.add(at(cyl(0.005, 0.0058, 0.15, M.steel, 12), 0.135, 0.163, 0, 0, 0, Math.PI / 2));
    // Commander's and gunner's hatches, the .30 cal on a pintle at the turret's right
    g.add(at(hatch(0.017, paint), -0.01, 0.192, 0.018));
    g.add(at(hatch(0.014, paint), -0.01, 0.192, -0.022));
    g.add(at(cyl(0.002, 0.002, 0.03, M.steel, 6), -0.02, 0.2, 0.05));
    g.add(at(cyl(0.0028, 0.0025, 0.05, M.steel, 8), 0.0, 0.215, 0.05, 0, 0, Math.PI / 2 - 0.1));
    // White stars on the sides and the turret
    for (const s of [-1, 1]) g.add(at(starMesh(0.018), -0.03, 0.1, s * (W * 0.45 + 0.004), 0, s > 0 ? 0 : Math.PI, 0));
    for (const s of [-1, 1]) g.add(at(starMesh(0.013), 0, 0.162, s * 0.0585, 0, s > 0 ? 0 : Math.PI, 0));
    return castAll(g);
  }

  // The Sd.Kfz. 234/2 Puma (Steve: a German armoured car): eight wheels, a long hull pointed at both ends with stowage bins
  // along the sides, an angled closed turret with the long 50 mm and its muzzle brake, crosses on the sides
  function puma() {
    const paint = M.panzerGrey;
    const g = new T.Group(), W = 0.18;
    // The hull: sloped plates front and back, coming to a point each end
    g.add(at(profile([[-0.21, 0.07], [-0.16, 0.045], [0.16, 0.045], [0.215, 0.075], [0.15, 0.115], [-0.16, 0.115]], W * 0.78, paint, 0.004), 0, 0, 0));
    // Stowage bins along both sides, the eight wheels under them
    for (const s of [-1, 1]) {
      const z = s * W * 0.43;
      g.add(at(box(0.27, 0.03, 0.03, paint), 0, 0.085, z));
      for (const x of [-0.135, -0.055, 0.055, 0.135]) {
        g.add(at(wheel(0.03, 0.028, M.black), x, 0.03, z));
        g.add(at(wheel(0.014, 0.03, M.steel), x, 0.03, z));
      }
    }
    // The turret, angled sides, forward of the middle as on the real one (Steve, 2026-11-23), the engine deck long behind
    // it; the long 50 mm, its muzzle brake not far past the nose
    g.add(at(profile([[-0.06, 0], [0.05, 0], [0.042, 0.04], [-0.05, 0.043]], 0.1, paint, 0.004), 0.035, 0.115, 0));
    g.add(at(box(0.02, 0.026, 0.035, paint), 0.095, 0.135, 0));
    g.add(at(cyl(0.006, 0.007, 0.17, M.steel, 12), 0.185, 0.137, 0, 0, 0, Math.PI / 2));
    g.add(at(cyl(0.01, 0.01, 0.014, M.steel, 12), 0.275, 0.137, 0, 0, 0, Math.PI / 2));
    // The aerial at the back, the crosses on the sides
    g.add(at(cyl(0.0015, 0.0015, 0.12, M.steel, 4), -0.15, 0.17, 0.05, 0.15, 0, 0));
    for (const s of [-1, 1]) g.add(at(crossMesh(0.018), -0.07, 0.085, s * (W * 0.43 + 0.017), 0, s > 0 ? 0 : Math.PI, 0));
    return castAll(g);
  }

  // An elite piece's mark (Steve): a gold band round the edge of a base, in place of the old star token. The band is
  // the base's own edge made a touch bigger, so it fits an oval section base as well as a round team base
  function eliteBand(m) {
    // The base: the flocked cylinder at the bottom of the model (none on a tank)
    const base = m.children.find(c => c.isMesh && Array.isArray(c.material) && c.material.includes(M.base));
    if (!base) return;
    const p = base.geometry.parameters;
    const band = new T.Mesh(new T.CylinderGeometry(p.radiusTop * 1.06, p.radiusBottom * 1.06, p.height * 1.5, p.radialSegments, 1, true), M.gold);
    // A flat gold rim round the top edge, so it shows from above
    const rim = new T.Mesh(new T.RingGeometry(p.radiusTop * 0.86, p.radiusTop * 1.06, p.radialSegments), M.gold);
    rim.rotation.x = -Math.PI / 2; rim.position.y = p.height / 2 + 0.0008;
    // They keep their gold when the piece is greyed out
    band.userData.keep = true; rim.userData.keep = true;
    base.add(band, rim);
  }

  // Flat decals: a five-point star, a Balkenkreuz
  function starMesh(r) {
    const s = new T.Shape();
    for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.4 : r; i ? s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    return new T.Mesh(new T.ShapeGeometry(s), M.white);
  }
  function crossMesh(r) {
    const g = new T.Group();
    g.add(at(box(r * 2, r * 0.75, 0.001, M.white), 0, 0, 0));
    g.add(at(box(r * 0.75, r * 2, 0.001, M.white), 0, 0, 0));
    g.add(at(box(r * 1.6, r * 0.35, 0.0015, M.black), 0, 0, 0.0005));
    g.add(at(box(r * 0.35, r * 1.6, 0.0015, M.black), 0, 0, 0.0005));
    return g;
  }

  // ---------- Scenery ----------
  // A foam hedge on a thin base, len long along x: lumps of clump foliage
  function hedge(len, seed) {
    const g = new T.Group(), R = seeded(seed);
    g.add(at(box(len, 0.012, 0.075, M.hedgeBase), 0, 0.006, 0));
    for (let k = 0; k < len * 60; k++) {
      const r = 0.022 + R() * 0.02;
      const b = sphere(r, R() < 0.25 ? M.foamLight : M.foam, 7, 5);
      b.scale.set(1, 0.9 + R() * 0.4, 1);
      at(b, -len / 2 + R() * len, 0.035 + R() * 0.045, (R() - 0.5) * 0.045);
      g.add(b);
    }
    return castAll(g);
  }

  // A model tree: trunk and a foam crown
  function tree(seed, size = 1) {
    const g = new T.Group(), R = seeded(seed);
    g.add(at(cyl(0.008 * size, 0.012 * size, 0.12 * size, M.wood, 8), 0, 0.06 * size, 0));
    for (let k = 0; k < 18; k++) { const b = sphere(0.035 * size, k % 3 ? M.foam : M.foamLight, 7, 5); at(b, (R() - 0.5) * 0.08 * size, 0.14 * size + R() * 0.07 * size, (R() - 0.5) * 0.08 * size); g.add(b); }
    return castAll(g);
  }

  // A Norman stone farmhouse with a slate roof, shuttered windows and a chimney
  function house(seed) {
    const g = new T.Group();
    g.add(at(box(0.3, 0.14, 0.16, M.stone), 0, 0.07, 0));
    // The roof barely overhangs the walls (Steve), so pieces and the view past the house aren't hidden
    const roof = profile([[-0.088, 0], [0.088, 0], [0, 0.075]], 0.306, M.slate, 0.004); roof.rotation.y = Math.PI / 2; at(roof, 0, 0.14, 0, 0, Math.PI / 2, 0);
    g.add(roof);
    g.add(at(box(0.03, 0.08, 0.03, M.stone), 0.09, 0.22, 0.03));
    for (const x of [-0.09, 0.09]) { g.add(at(box(0.04, 0.035, 0.004, M.window), x, 0.085, 0.081)); for (const s of [-1, 1]) g.add(at(box(0.016, 0.035, 0.004, M.shutter), x + s * 0.03, 0.085, 0.082)); }
    g.add(at(box(0.04, 0.07, 0.004, M.wood), 0, 0.035, 0.081));
    return castAll(g);
  }

  // A die: a rounded red cube with white pips, showing value on top
  function die(value) {
    const g = new T.Group(), s = 0.03;
    g.add(at(box(s, s, s, M.die), 0, s / 2, 0));
    const P = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
    for (const [px, pz] of P[value]) g.add(at(cyl(0.0035, 0.0035, 0.001, M.pip, 10), px * s * 0.27, s + 0.0005, pz * s * 0.27));
    return castAll(g);
  }

  // ---------- The table and the mat ----------
  function table(cols, rows) {
    const g = new T.Group();
    // (phone version, Steve 2026-12-12: more table round the board, to drag the view out over: well past the 5 fields each
    // side and 4 top and bottom it can go, so the far corners of a slanted view never reach the table's edge)
    const wood = woodTex();
    wood.repeat.set(4, 4);
    const top = new T.Mesh(new T.PlaneGeometry(cols + 40, rows + 30), new T.MeshStandardMaterial({ map: wood, roughness: 1, metalness: 0 }));
    top.rotation.x = -Math.PI / 2; top.position.set(cols / 2, -0.004, rows / 2); top.receiveShadow = true;
    g.add(top);
    return g;
  }

  // Cobbles: rows of rounded stones, each row shifted half a stone, dark between them. Stone width and height, in pixels
  function cobbleTex(shades, wide, tall, repeat, seed) {
    return canvasTexture(512, 512, (g, w, h) => {
      const R = seeded(seed);
      g.fillStyle = '#2f2c27';
      g.fillRect(0, 0, w, h);
      const rows = Math.round(h / tall), across = Math.round(w / wide);
      for (let row = 0; row < rows; row++) {
        const y = row * (h / rows), shift = row % 2 ? (w / across) / 2 : 0;
        // (one more than fits, so the row wraps round the edge of the picture)
        for (let i = -1; i <= across; i++) {
          const x = i * (w / across) + shift;
          g.fillStyle = shades[Math.floor(R() * shades.length)];
          g.beginPath();
          g.roundRect(x + 2, y + 2, w / across - 4, h / rows - 4, Math.min(wide, tall) * 0.3);
          g.fill();
          // Worn smooth on top
          g.fillStyle = 'rgba(255,250,235,.1)';
          g.beginPath();
          g.ellipse(x + (w / across) * 0.45, y + (h / rows) * 0.4, (w / across) * 0.26, (h / rows) * 0.2, 0, 0, Math.PI * 2);
          g.fill();
        }
      }
    }, repeat);
  }

  // One field of the mat: flock for grass, wheat or the village yard; lanes painted on top
  const texCache = {};
  const fieldMats = {};
  function field(type, wheat, seed) {
    // (the Ardennes in winter, Steve 2026-11-16: snow on the open ground, and on the forest floor between the pines)
    if (type === 'snow' && !texCache.sn) texCache.sn = flockTex('#dfe4e6', ['#d2d8db', '#eaeef0', '#c8cfd2', '#f2f4f5', '#b9c1c4'], 81);
    if (type === 'snowwood' && !texCache.sw) texCache.sw = flockTex('#c4cbc9', ['#aeb6b2', '#d6dcdb', '#8f9a8f', '#e3e7e7', '#7d8a7a'], 83);
    if (type === 'snow' || type === 'snowwood') {
      const k = type === 'snow' ? 'sn' : 'sw';
      if (!fieldMats[k]) fieldMats[k] = new T.MeshStandardMaterial({ map: texCache[k], roughness: 1 });
      const sm = new T.Mesh(new T.PlaneGeometry(1, 1), fieldMats[k]);
      sm.rotation.x = -Math.PI / 2; sm.receiveShadow = true;
      return sm;
    }
    const key = type === 'ruin' ? 'ru' : type === 'village' ? 'v' : type === 'orchard' ? 'o' : type === 'street' ? 'st' : type === 'square' ? 'sq' : type === 'court' ? 'ct' : type === 'yard' ? 'yd' : type === 'beach' ? 'bc' : type === 'sea' ? 'se' : wheat ? 'w' : 'g' + (seed % 3);
    // The city's paving (Steve: cobbled): grey cobbles for the streets, big pale flagstones for the squares
    if (key === 'st' && !texCache.st) texCache.st = cobbleTex(['#6b675f', '#5d5a53', '#77736a', '#524f49', '#827d73'], 26, 26, [4, 4], 41);
    if (key === 'sq' && !texCache.sq) texCache.sq = cobbleTex(['#a39c8b', '#928c7d', '#b0a998', '#88826f', '#9b9585'], 64, 44, [3, 3], 43);
    // A Paris courtyard (Steve, 2026-11-13): pale gravel, lighter than the cobbled streets
    if (key === 'ct' && !texCache.ct) texCache.ct = flockTex('#958d7b', ['#8a8271', '#a09887', '#7f786a', '#aba392', '#76806a'], 61);
    // Wet sand for the beach; under the water, just dark
    if (key === 'bc' && !texCache.bc) texCache.bc = flockTex('#c9b589', ['#bda97e', '#d6c398', '#b09c72', '#ddcca4'], 67);
    if (key === 'se' && !texCache.se) texCache.se = flockTex('#2f4f55', ['#28454b', '#35575d'], 71);
    // Stalingrad's ruins (Steve): grey dust and broken brick
    if (key === 'ru' && !texCache.ru) texCache.ru = flockTex('#6f685d', ['#5f594f', '#7e766a', '#8a5a44', '#4f4a43', '#948b7c'], 59);
    // The railway yard: dark, oily ballast
    if (key === 'yd' && !texCache.yd) texCache.yd = flockTex('#57504a', ['#4a443f', '#625b53', '#3f3a36', '#6d665d'], 53);
    if (!texCache[key]) texCache[key] = key === 'o' ? orchardGrass() : key === 'v' ? flockTex('#7c7465', ['#6e675a', '#8a8272', '#5f584c', '#99907e'], 11) : key === 'w' ? flockTex('#9c8b55', WHEAT, 12) : flockTex(['#5f6d3c', '#647140', '#5a6838'][seed % 3], GRASS, 13 + seed % 3);
    if (!fieldMats[key]) fieldMats[key] = new T.MeshStandardMaterial({ map: texCache[key], roughness: 1 });
    const m = new T.Mesh(new T.PlaneGeometry(1, 1), fieldMats[key]);
    m.rotation.x = -Math.PI / 2; m.receiveShadow = true;
    return m;
  }
  // The grass under an orchard's trees (Steve): darker than a field, rough and tufty, in mixed shades. Soft patches of
  // greens and browns, then hundreds of little tufts: a dark shadow under each, a spray of short blades over it
  function orchardGrass() {
    return canvasTexture(512, 512, (g, w, h) => {
      const R = seeded(53);
      g.fillStyle = '#3f4d29'; g.fillRect(0, 0, w, h);
      // Patches of mixed shades
      const patches = ['#4a5a30', '#36421f', '#55613a', '#4d4a2c', '#3a4a2c'];
      for (let k = 0; k < 40; k++) { g.fillStyle = patches[k % patches.length]; g.globalAlpha = 0.35; g.beginPath(); g.ellipse(R() * w, R() * h, 20 + R() * 60, 14 + R() * 40, R() * 3, 0, 7); g.fill(); }
      g.globalAlpha = 1;
      // The tufts
      const blades = ['#5d6e3a', '#6f7d45', '#4b5b2e', '#7d7a48', '#3c4a24', '#88864f'];
      for (let k = 0; k < 900; k++) {
        const x = R() * w, y = R() * h, r = 3 + R() * 5;
        g.fillStyle = 'rgba(20,26,10,.45)'; g.beginPath(); g.ellipse(x, y + 1.5, r, r * 0.6, 0, 0, 7); g.fill();
        g.strokeStyle = blades[Math.floor(R() * blades.length)]; g.lineWidth = 1.2;
        g.beginPath();
        for (let b = 0; b < 7; b++) { const a = -Math.PI / 2 + (R() - 0.5) * 2.2; g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r * 1.4, y + Math.sin(a) * r * 1.4); }
        g.stroke();
      }
    });
  }

  // A lane of worn earth; cobbled (Steve), a strip of the street's cobbles, running along or across
  // snowy: a track churned through the snow (the Ardennes, Steve), grey-brown slush
  function lane(len, width, cobbled = false, snowy = false) {
    if (!texCache.lane) texCache.lane = flockTex('#8f7d60', EARTH, 21);
    if (snowy) {
      if (!texCache.slush) texCache.slush = flockTex('#8d8a82', ['#7a766d', '#a3a099', '#6b665c', '#b8b6b0'], 85);
      const sm = new T.Mesh(new T.PlaneGeometry(len, width), new T.MeshStandardMaterial({ map: texCache.slush, roughness: 1 }));
      sm.rotation.x = -Math.PI / 2; sm.receiveShadow = true;
      return sm;
    }
    const across = len < width;
    const cobbleKey = across ? 'cobbleNS' : 'cobbleEW';
    if (cobbled && !texCache[cobbleKey]) texCache[cobbleKey] = cobbleTex(['#7a766c', '#6b675f', '#868175', '#5f5b53', '#8f8a7d'], 26, 26, across ? [1.4, 4.5] : [4.5, 1.4], 47);
    const m = new T.Mesh(new T.PlaneGeometry(len, width), new T.MeshStandardMaterial({ map: cobbled ? texCache[cobbleKey] : texCache.lane, roughness: 1 }));
    m.rotation.x = -Math.PI / 2; m.receiveShadow = true;
    return m;
  }

  // Water for the river: a dark, slightly glossy surface just below the mat, with muddy banks
  function water(w, d) {
    const g = new T.Group();
    if (!M.water) { M.water = mat('#3f5450', 0.15, 0.2); M.bank = mat('#5b4a35', 1); }
    g.add(at(box(w + 0.08, 0.006, d, M.bank), 0, 0.001, 0));
    g.add(at(box(w, 0.006, d, M.water), 0, 0.003, 0));
    return castAll(g);
  }

  // ---------- Things standing in fields (Steve) ----------
  // Each is built along x, with its back to the edge of the field and its front facing +z; the table turns it to its side

  // A café: cream walls and a slate roof, a striped awning over the front, and little tables on the pavement. length: along x
  function cafe(length = 0.9) {
    const g = new T.Group();
    if (!M.cafeWall) {
      M.cafeWall = mat('#d9cdb0', 0.95);
      M.cafeRoof = mat('#4d5158', 0.9);
      M.cafeGlass = mat('#2d3a40', 0.3);
      M.cafeDoor = mat('#3f2a1c', 0.8);
      M.awningRed = mat('#a8322a', 0.9);
      M.awningWhite = mat('#e8e1cf', 0.9);
      M.cafeTable = mat('#2c2b28', 0.6, 0.3);
    }
    const depth = 0.2, height = 0.17;
    g.add(at(box(length, height, depth, M.cafeWall), 0, height / 2, -0.04));
    g.add(at(box(length + 0.02, 0.05, depth + 0.02, M.cafeRoof), 0, height + 0.025, -0.04));
    // Windows and a door along the front
    const bays = Math.floor((length - 0.06) / 0.25);
    for (let i = -bays; i <= bays; i++) {
      const doorway = i === 0;
      g.add(at(box(0.075, doorway ? 0.1 : 0.06, 0.004, doorway ? M.cafeDoor : M.cafeGlass), i * 0.125, doorway ? 0.05 : 0.075, 0.062));
    }
    // The awning in red and white stripes, sloping out over the pavement
    const awning = length - 0.06, stripes = Math.max(4, Math.round(awning / 0.06));
    for (let i = 0; i < stripes; i++) {
      const x = -awning / 2 + (i + 0.5) * (awning / stripes);
      g.add(at(box(awning / stripes, 0.005, 0.07, i % 2 ? M.awningWhite : M.awningRed), x, 0.118, 0.092, 0.45, 0, 0));
    }
    // Round tables out in front
    const tables = Math.max(1, Math.round(length / 0.22));
    for (let i = 0; i < tables; i++) {
      const x = -length / 2 + ((i + 0.5) / tables) * length;
      g.add(at(cyl(0.022, 0.022, 0.004, M.cafeTable, 12), x, 0.042, 0.14));
      g.add(at(cyl(0.003, 0.003, 0.04, M.cafeTable, 6), x, 0.02, 0.14));
    }
    return castAll(g);
  }

  // A barn: weathered red boards, a dark steep roof and big doors. length: along x
  function barn(length = 0.9) {
    const g = new T.Group();
    if (!M.barnWall) {
      M.barnWall = mat('#6e3a2a', 1);
      M.barnRoof = mat('#3b3a36', 1);
      M.barnDoor = mat('#4a2a1e', 1);
      M.barnTrim = mat('#b8ab90', 1);
    }
    const depth = 0.25, height = 0.15;
    g.add(at(box(length, height, depth, M.barnWall), 0, height / 2, 0));
    // The roof, two slopes meeting along the ridge
    for (const s of [-1, 1]) g.add(at(box(length + 0.03, 0.012, depth * 0.62, M.barnRoof), 0, height + 0.04, s * depth * 0.25, s * 0.55, 0, 0));
    // Big doors in the middle of the front, with a white cross brace
    g.add(at(box(0.2, 0.125, 0.004, M.barnDoor), 0, 0.0625, depth / 2 + 0.002));
    g.add(at(box(0.008, 0.125, 0.005, M.barnTrim), 0, 0.0625, depth / 2 + 0.004));
    for (const s of [-1, 1]) g.add(at(box(0.2, 0.006, 0.005, M.barnTrim), 0, 0.0625, depth / 2 + 0.004, 0, 0, s * 0.55));
    // Boards up and down the walls
    const boards = Math.floor(length / 2 / 0.052) - 1;
    for (let i = -boards; i <= boards; i++) if (Math.abs(i) > 1) g.add(at(box(0.004, height, 0.003, M.barnDoor), i * 0.052, height / 2, depth / 2 + 0.001));
    return castAll(g);
  }

  // A fountain: a stone basin of water and a column with a small bowl on top
  function fountain() {
    const g = new T.Group();
    if (!M.water) { M.water = mat('#3f5450', 0.15, 0.2); M.bank = mat('#5b4a35', 1); }
    if (!M.fountainStone) { M.fountainStone = mat('#b5ad9b', 1); M.fountainWater = mat('#5f8d92', 0.1, 0.2); }
    g.add(at(cyl(0.12, 0.13, 0.03, M.fountainStone, 20), 0, 0.015, 0));
    g.add(at(cyl(0.1, 0.1, 0.004, M.fountainWater, 20), 0, 0.031, 0));
    g.add(at(cyl(0.012, 0.018, 0.09, M.fountainStone, 10), 0, 0.075, 0));
    g.add(at(cyl(0.04, 0.012, 0.015, M.fountainStone, 14), 0, 0.122, 0));
    g.add(at(cyl(0.032, 0.032, 0.003, M.fountainWater, 14), 0, 0.13, 0));
    g.add(at(cyl(0.006, 0.009, 0.03, M.fountainStone, 8), 0, 0.145, 0));
    return castAll(g);
  }

  // Reeds at the water's edge: a clump of thin stems, some with a brown seed head. seed: so each clump differs
  function reeds(seed, stems = 10) {
    const g = new T.Group(), R = seeded(seed + 1);
    if (!M.reed) { M.reed = mat('#6f8440', 1); M.reedDry = mat('#9a9050', 1); M.reedHead = mat('#4a3320', 1); }
    for (let i = 0; i < stems; i++) {
      const tall = 0.1 + R() * 0.1, x = (R() - 0.5) * 0.09, z = (R() - 0.5) * 0.07;
      const stem = cyl(0.0016, 0.0036, tall, R() < 0.3 ? M.reedDry : M.reed, 5);
      const lean = (R() - 0.5) * 0.3;
      g.add(at(stem, x, tall / 2, z, lean, 0, (R() - 0.5) * 0.3));
      if (R() < 0.4) g.add(at(cyl(0.0042, 0.0042, 0.016, M.reedHead, 6), x, tall + 0.003, z + lean * tall * 0.5));
    }
    return castAll(g);
  }

  // A duck pond (Steve: round, not oval): water in a round muddy bank, as wide as the row of areas it lies in, reeds on
  // either side, and ducks on it
  function pond() {
    const g = new T.Group(), R = seeded(61);
    if (!M.water) { M.water = mat('#3f5450', 0.15, 0.2); M.bank = mat('#5b4a35', 1); }
    if (!M.duck) { M.duck = mat('#e8e4d6', 0.9); M.duckBrown = mat('#6d5438', 0.9); M.duckHead = mat('#2c5a3a', 0.6); M.duckBill = mat('#d8922e', 0.7); }
    // (its row is a third of a field deep: the bank just inside that)
    const BANK = 0.155, WATER = 0.135;
    g.add(at(cyl(BANK, BANK, 0.006, M.bank, 36), 0, 0.003, 0));
    g.add(at(cyl(WATER, WATER, 0.006, M.water, 36), 0, 0.005, 0));
    // Reeds in clumps round the bank, more at the two ends
    for (const angle of [2.9, 3.4, 0.1, -0.35, 1.9]) g.add(at(reeds(Math.round(R() * 1000), 5), Math.cos(angle) * (BANK - 0.01), 0, Math.sin(angle) * (BANK - 0.01)));
    // The ducks: a body, a head, a bill; a white one and brown ones
    for (const [x, z, ry, white] of [[-0.06, 0.02, 0.5, true], [0.03, -0.05, 2.4, false], [0.06, 0.05, 4.2, false]]) {
      const duck = new T.Group();
      const body = new T.Mesh(new T.SphereGeometry(0.018, 10, 8), white ? M.duck : M.duckBrown); body.scale.set(1.5, 0.8, 1);
      duck.add(at(body, 0, 0.012, 0));
      duck.add(at(new T.Mesh(new T.SphereGeometry(0.01, 8, 6), white ? M.duck : M.duckHead), 0.022, 0.03, 0));
      duck.add(at(box(0.012, 0.003, 0.006, M.duckBill), 0.034, 0.029, 0));
      g.add(at(duck, x, 0.006, z, 0, ry, 0));
    }
    return castAll(g);
  }

  // ---------- The beach landing (Steve) ----------

  // A landing craft, its ramp down towards the beach (+x): grey steel sides, open top
  function landingCraft() {
    const g = new T.Group();
    if (!M.craft) { M.craft = mat('#5d6660', 0.7, 0.3); M.craftDark = mat('#3a403c', 0.8, 0.2); }
    // (wide enough for a team in the outer places: its base stuck through the side, 2026-12-27)
    const long = 0.84, wide = 0.86, tall = 0.075;
    // The deck, and the ramp below: drawn over the water but under everything else, hiding nothing (Steve, 2026-12-27:
    // they cut into the bases of the pieces aboard, which stand on the table's level). Kept out of the merged mesh for that
    const underfoot = part => {
      part.material = part.material.clone();
      part.material.depthWrite = false;
      part.renderOrder = -1;
      part.userData.keep = true;
      return part;
    };
    g.add(at(underfoot(box(long, 0.012, wide, M.craftDark)), 0, 0.008, 0));
    for (const s of [-1, 1]) g.add(at(box(long, tall, 0.018, M.craft), 0, tall / 2, s * (wide / 2)));
    g.add(at(box(0.05, tall * 1.5, wide, M.craft), -long / 2, tall * 0.75, 0));
    // The ramp, lowered into the surf
    g.add(at(underfoot(box(0.012, 0.09, wide - 0.05, M.craft)), long / 2 + 0.03, 0.026, 0, 0, 0, -1.15));
    return castAll(g);
  }

  // ---------- Dunkirk, 1940 (Steve) ----------
  // British khaki green, and the shared bits: a man's head and Brodie helmet, a canvas tilt
  function britishPaint() {
    if (!M.khaki) {
      M.khaki = mat('#5f5d3c', 0.7, 0.12);
      M.canvas = mat('#8a8460', 0.9, 0);
      M.skin = M.skin || mat('#c9a07a', 0.8, 0);
      M.glass = mat('#1d2328', 0.3, 0.4);
      M.sandbag = mat('#b3a175', 0.95, 0);
      M.navy = mat('#727b80', 0.6, 0.3);
      M.navyDark = mat('#4b5256', 0.6, 0.3);
      M.redLead = mat('#8a2b22', 0.8, 0);
    }
    return M.khaki;
  }
  // A man's head and shoulders in a Brodie helmet, for the carrier's crew
  function crewman(g, x, y, z) {
    g.add(at(box(0.022, 0.03, 0.03, M.khaki), x, y, z));
    g.add(at(sphere(0.011, M.skin, 10, 8), x, y + 0.025, z));
    g.add(at(cyl(0.018, 0.018, 0.003, M.khaki, 14), x, y + 0.034, z));
    g.add(at(cyl(0.01, 0.012, 0.007, M.khaki, 12), x, y + 0.038, z));
  }

  // The Matilda II (Steve: much flatter): a long low hull, full-length armoured skirts over the tracks with their mud
  // chutes, a small cast turret, the thin 2-pounder
  // look (Steve, 2026-11-15): 'now' plain khaki; 'A' the BEF's 1940 khaki green with dark green bands; 'B' plain khaki
  // with kit: a stowage box on the back, a rolled tarpaulin, the turret's name and number panel
  // (Steve picked A, 2026-11-15)
  function matilda(look = 'A') {
    britishPaint();
    const paint = look === 'A' ? befPaint() : M.khaki;
    const g = new T.Group(), W = 0.2, L = 0.4;
    for (const s of [-1, 1]) {
      const z = s * W * 0.4;
      g.add(trackRun(L * 0.92, 0.034, 0.04, 0.02, z));
      // The skirt over the top run, its top, and the mud chutes along it
      g.add(at(box(L * 0.9, 0.04, 0.012, paint), 0, 0.05, z + s * 0.024));
      g.add(at(box(L * 0.9, 0.006, 0.05, paint), 0, 0.072, z + s * 0.006));
      for (let k = 0; k < 6; k++) g.add(at(box(0.02, 0.012, 0.014, M.black), -0.15 + k * 0.06, 0.038, z + s * 0.025));
    }
    // The hull between: low, with its glacis
    g.add(at(profile([[-0.2, 0.035], [0.17, 0.035], [0.2, 0.055], [0.16, 0.088], [-0.19, 0.088]], W * 0.62, paint, 0.006), 0, 0, 0));
    for (let k = 0; k < 4; k++) g.add(at(box(0.004, 0.003, 0.08, M.black), -0.16 + k * 0.014, 0.09, 0));
    // The small low turret, a little forward of the middle, the 2-pounder and the Besa beside it
    g.add(at(cyl(0.05, 0.056, 0.032, paint, 22), 0.005, 0.104, 0));
    g.add(at(hatch(0.016, paint), -0.015, 0.121, 0.018));
    g.add(at(box(0.016, 0.022, 0.04, paint), 0.058, 0.104, 0));
    g.add(at(cyl(0.0038, 0.0045, 0.11, M.steel, 10), 0.12, 0.106, -0.006, 0, 0, Math.PI / 2));
    g.add(at(cyl(0.003, 0.003, 0.03, M.steel, 6), 0.078, 0.1, 0.012, 0, 0, Math.PI / 2));
    if (look === 'B') {
      g.add(at(box(0.05, 0.026, 0.1, M.khaki), -0.17, 0.1, 0));
      g.add(at(cyl(0.012, 0.012, 0.11, M.canvas, 10), -0.12, 0.1, 0, Math.PI / 2, 0, 0));
      for (const s of [-1, 1]) g.add(at(box(0.034, 0.012, 0.002, mat('#e8e4d8', 0.8)), 0.005, 0.106, s * 0.054));
    }
    return castAll(g);
  }

  // The Universal Carrier (Steve: a small open tracked vehicle): a low open steel box on short tracks, the crew's heads
  // showing, a Bren on the front
  // look (Steve, 2026-11-15): 'now' plain khaki; 'A' the BEF's 1940 bands; 'B' plain khaki, crammed: a third crewman, kit
  // boxes, a tarpaulin rolled across the back
  // (Steve picked A, 2026-11-15)
  function carrier(look = 'A') {
    britishPaint();
    const paint = look === 'A' ? befPaint() : M.khaki;
    const g = new T.Group(), L = 0.26, W = 0.15;
    for (const s of [-1, 1]) {
      const z = s * W * 0.4;
      g.add(trackRun(L * 0.95, 0.032, 0.032, 0.018, z));
      for (const x of [-0.075, 0, 0.075]) g.add(at(wheel(0.013, 0.03, M.steel), x, 0.018, z));
      // The track guard over it
      g.add(at(box(L * 0.95, 0.004, 0.036, paint), 0, 0.038, z));
    }
    // The open box: its floor, low sides and back, the sloped front with the gun slot, the engine cover in the middle
    g.add(at(box(L * 0.92, 0.01, W * 0.62, paint), 0, 0.04, 0));
    for (const s of [-1, 1]) g.add(at(box(L * 0.92, 0.034, 0.006, paint), 0, 0.06, s * W * 0.31));
    g.add(at(box(0.006, 0.034, W * 0.62, paint), -L * 0.46, 0.06, 0));
    g.add(at(box(0.006, 0.046, W * 0.62, paint), L * 0.45, 0.064, 0, 0, 0, -0.45));
    g.add(at(box(0.07, 0.026, 0.036, paint), -0.01, 0.058, 0));
    // The crew: driver and Bren gunner up front
    crewman(g, 0.07, 0.06, 0.028);
    crewman(g, 0.07, 0.06, -0.028);
    // The Bren on the front plate: barrel, body, the curved magazine on top
    g.add(at(cyl(0.003, 0.003, 0.05, M.steel, 6), 0.14, 0.088, -0.028, 0, 0, Math.PI / 2));
    g.add(at(box(0.03, 0.008, 0.007, M.steel), 0.108, 0.088, -0.028));
    g.add(at(box(0.006, 0.014, 0.005, M.steel), 0.108, 0.098, -0.028, 0, 0, 0.3));
    if (look === 'B') {
      crewman(g, -0.06, 0.06, 0.03);
      g.add(at(box(0.04, 0.024, 0.03, M.khaki), -0.07, 0.06, -0.03));
      g.add(at(cyl(0.01, 0.01, W * 0.6, M.canvas, 10), -0.11, 0.084, 0, Math.PI / 2, 0, 0));
    }
    return castAll(g);
  }

  // The Panzer I (Steve: a short turret, unlike the Panzer II): small, four road wheels a side with the girder outside
  // them, a low turret set off to the right with its two machine guns
  // (Steve picked B, 2026-11-15)
  function panzer1(look = 'B') {
    if (look !== 'now') return panzer1New(look);
    const paint = M.panzerGrey;
    const g = new T.Group(), W = 0.16, L = 0.3;
    g.add(at(box(0.28, 0.04, W * 0.56, paint), 0, 0.05, 0));
    g.add(at(profile([[-0.15, 0.068], [0.125, 0.068], [0.15, 0.084], [0.12, 0.106], [-0.15, 0.106]], W * 0.74, paint, 0.004), 0, 0, 0));
    for (const s of [-1, 1]) {
      const z = s * W * 0.4;
      g.add(trackRun(L * 0.9, 0.04, 0.028, 0.026, z));
      for (let k = 0; k < 4; k++) g.add(at(wheel(0.017, 0.022, M.steel), -0.09 + k * 0.06, 0.022, z));
      g.add(at(box(0.2, 0.008, 0.004, paint), 0, 0.034, z + s * 0.017));
      g.add(at(box(L * 0.95, 0.004, 0.034, paint), 0, 0.072, z));
      g.add(at(sprocket(0.016, 0.026, paint), 0.13, 0.04, z));
    }
    // The low turret, off to the right, and its twin machine guns
    g.add(at(profile([[-0.038, 0], [0.034, 0], [0.034, 0.024], [-0.034, 0.026]], 0.058, paint, 0.003), 0.0, 0.106, 0.016));
    for (const dz of [-0.008, 0.008]) g.add(at(cyl(0.0028, 0.0028, 0.055, M.steel, 6), 0.06, 0.118, 0.016 + dz, 0, 0, Math.PI / 2));
    for (const s of [-1, 1]) g.add(at(crossMesh(0.016), -0.04, 0.086, s * (W * 0.37 + 0.002), 0, s > 0 ? 0 : Math.PI, 0));
    return castAll(g);
  }

  // The Panzer II (Steve: a short turret): five big road wheels a side and no girder, a low turret in the middle with the
  // 2 cm cannon and a machine gun beside it, a hatch on top
  // (Steve picked B, 2026-11-15)
  function panzer2(look = 'B') {
    if (look !== 'now') return panzer2New(look);
    const paint = M.panzerGrey;
    const g = new T.Group(), W = 0.17, L = 0.33;
    g.add(at(box(0.31, 0.045, W * 0.58, paint), 0, 0.055, 0));
    g.add(at(profile([[-0.165, 0.074], [0.14, 0.074], [0.165, 0.092], [0.13, 0.116], [-0.165, 0.116]], W * 0.78, paint, 0.004), 0, 0, 0));
    for (const s of [-1, 1]) {
      const z = s * W * 0.4;
      g.add(trackRun(L * 0.9, 0.048, 0.03, 0.028, z));
      for (let k = 0; k < 5; k++) g.add(at(wheel(0.022, 0.026, M.steel), -0.11 + k * 0.055, 0.026, z));
      for (let k = 0; k < 4; k++) g.add(at(wheel(0.006, 0.014, M.steel), -0.09 + k * 0.06, 0.054, z));
      g.add(at(box(L * 0.95, 0.004, 0.036, paint), 0, 0.078, z));
      g.add(at(sprocket(0.018, 0.028, paint), 0.145, 0.045, z));
    }
    g.add(at(profile([[-0.045, 0], [0.038, 0], [0.04, 0.026], [-0.042, 0.028]], 0.072, paint, 0.003), -0.01, 0.116, 0));
    g.add(at(hatch(0.014, paint), -0.03, 0.145, 0));
    g.add(at(box(0.014, 0.018, 0.03, paint), 0.034, 0.128, 0));
    g.add(at(cyl(0.0038, 0.0042, 0.08, M.steel, 10), 0.08, 0.13, -0.007, 0, 0, Math.PI / 2));
    g.add(at(cyl(0.0026, 0.0026, 0.04, M.steel, 6), 0.06, 0.126, 0.009, 0, 0, Math.PI / 2));
    for (const s of [-1, 1]) g.add(at(crossMesh(0.017), -0.05, 0.095, s * (W * 0.39 + 0.002), 0, s > 0 ? 0 : Math.PI, 0));
    return castAll(g);
  }

  // The Panzer III (1940): a box hull, six road wheels a side and three return rollers, a turret with its cupola at the
  // back and the short 37 mm
  // (Steve picked B, 2026-11-15)
  function panzer3(look = 'B') {
    if (look !== 'now') return panzer3New(look);
    const paint = M.panzerGrey;
    const g = new T.Group(), W = 0.18, L = 0.36;
    g.add(at(box(0.34, 0.05, W * 0.6, paint), 0, 0.06, 0));
    g.add(at(profile([[-0.18, 0.085], [0.155, 0.085], [0.18, 0.102], [0.15, 0.13], [-0.18, 0.13]], W, paint, 0.004), 0, 0, 0));
    for (const s of [-1, 1]) {
      const z = s * W * 0.42;
      g.add(trackRun(L * 0.9, 0.05, 0.033, 0.03, z));
      for (let k = 0; k < 6; k++) g.add(at(wheel(0.02, 0.025, M.steel), -0.125 + k * 0.05, 0.024, z));
      for (let k = 0; k < 3; k++) g.add(at(wheel(0.006, 0.015, M.steel), -0.08 + k * 0.07, 0.055, z));
      g.add(at(sprocket(0.02, 0.03, paint), 0.165, 0.045, z));
      g.add(at(wheel(0.017, 0.03, M.steel), -0.165, 0.04, z));
    }
    g.add(at(profile([[-0.055, 0], [0.045, 0], [0.05, 0.036], [-0.05, 0.04]], 0.1, paint, 0.004), -0.01, 0.13, 0));
    g.add(at(cyl(0.015, 0.017, 0.016, paint, 16), -0.05, 0.178, 0));
    g.add(at(box(0.02, 0.026, 0.04, paint), 0.045, 0.148, 0));
    g.add(at(cyl(0.005, 0.006, 0.12, M.steel, 12), 0.11, 0.15, 0, 0, 0, Math.PI / 2));
    for (const s of [-1, 1]) g.add(at(crossMesh(0.02), -0.03, 0.105, s * (W / 2 + 0.002), 0, s > 0 ? 0 : Math.PI, 0));
    return castAll(g);
  }

  // ---------- Tank variations to pick from (Steve, 2026-11-15: the German tanks look too alike, the Sherman wrong) ----------
  // Each tank's look: 'now' as it is in the game; 'A' and 'B' new ones, each built round what tells that tank apart at a
  // glance. tools/tank-variants.html shows them side by side

  // A run of road wheels along one side: n wheels from x0, spaced dx, radius r; hub: a darker centre
  function roadWheels(g, n, x0, dx, y, z, r, w, m, hub = M.black) {
    for (let k = 0; k < n; k++) {
      g.add(at(wheel(r, w, m), x0 + k * dx, y, z));
      g.add(at(wheel(r * 0.45, w + 0.002, hub), x0 + k * dx, y, z));
    }
  }
  // A white turret number on each side of a turret (a plain light panel at this size)
  function turretNumber(g, x, y, zHalf, len = 0.03) {
    for (const s of [-1, 1]) g.add(at(box(len, 0.012, 0.002, mat('#ece6d6', 0.8)), x, y, s * zHalf));
  }

  // The Panzer I. A: Ausf. A, tiny and narrow: four road wheels and a trailing idler down on the ground, a girder along
  // them, the superstructure wider than the hull hanging over the tracks, a little eight-sided turret well off to the
  // right with its twin MGs. B: Ausf. B, a little longer: five road wheels, the idler raised, a box on the engine deck,
  // a big white turret number
  function panzer1New(look) {
    const paint = M.panzerGrey;
    const g = new T.Group(), W = 0.15, L = look === 'B' ? 0.32 : 0.29;
    g.add(at(box(L * 0.92, 0.036, W * 0.52, paint), 0, 0.048, 0));
    // The superstructure over the tracks, its sides leaning in, and the lower engine deck behind
    g.add(at(frustum({ x0: -0.06, x1: L / 2 - 0.02, w: W * 1.02 }, { x0: -0.05, x1: L / 2 - 0.05, w: W * 0.86 }, 0.066, 0.1, paint), 0, 0, 0));
    g.add(at(frustum({ x0: -L / 2, x1: -0.06, w: W * 0.9 }, { x0: -L / 2 + 0.01, x1: -0.06, w: W * 0.8 }, 0.066, 0.088, paint), 0, 0, 0));
    for (const s of [-1, 1]) {
      const z = s * W * 0.4;
      g.add(trackRun(L * 0.94, 0.038, 0.026, 0.024, z));
      if (look === 'B') {
        roadWheels(g, 5, -0.105, 0.052, 0.02, z, 0.016, 0.022, M.steel);
        g.add(at(wheel(0.015, 0.024, M.steel), -L / 2 + 0.01, 0.038, z));
      } else {
        roadWheels(g, 4, -0.06, 0.052, 0.02, z, 0.017, 0.022, M.steel);
        // The big idler at the back, down on the ground
        g.add(at(wheel(0.02, 0.024, M.steel), -L / 2 + 0.015, 0.022, z));
      }
      // The girder along the wheels, the return rollers, the sprocket at the front
      g.add(at(box(L * 0.55, 0.008, 0.004, paint), 0.01, 0.034, z + s * 0.016));
      for (let k = 0; k < 3; k++) g.add(at(wheel(0.006, 0.014, M.steel), -0.06 + k * 0.06, 0.046, z));
      g.add(at(sprocket(0.016, 0.026, paint), L / 2 - 0.015, 0.038, z));
    }
    // The small eight-sided turret, well off to the right, with its twin machine guns and a hatch
    const tz = -0.022;
    g.add(at(cyl(0.03, 0.032, 0.03, paint, 8), 0.03, 0.115, tz));
    g.add(at(hatch(0.014, paint), 0.022, 0.132, tz));
    g.add(at(box(0.012, 0.016, 0.026, paint), 0.06, 0.115, tz));
    for (const dz of [-0.007, 0.007]) g.add(at(cyl(0.0026, 0.0026, 0.05, M.steel, 6), 0.09, 0.116, tz + dz, 0, 0, Math.PI / 2));
    if (look === 'B') {
      g.add(at(box(0.05, 0.016, 0.06, paint), -0.1, 0.096, 0));
      turretNumber(g, 0.03, 0.118, 0.031, 0.032);
    }
    for (const s of [-1, 1]) g.add(at(crossMesh(0.016), -0.02, 0.083, s * (W * 0.47 + 0.002), 0, s > 0 ? 0 : Math.PI, 0));
    return castAll(g);
  }

  // The Panzer II. A: Ausf. C, the rounded nose plate, five big road wheels on leaf springs (a spring box over each),
  // four return rollers, the turret off to the left with a commander's cupola, the thin 2 cm and its MG. B: Ausf. F, a
  // flat, upright front plate with the dummy visor, stowage boxes on the track guards, a stowage bin on the turret's back
  function panzer2New(look) {
    const paint = M.panzerGrey;
    const g = new T.Group(), W = 0.17, L = 0.33;
    g.add(at(box(L * 0.9, 0.044, W * 0.56, paint), 0, 0.054, 0));
    // The superstructure over the tracks
    g.add(at(frustum({ x0: -L / 2, x1: 0.12, w: W * 1.02 }, { x0: -L / 2 + 0.01, x1: 0.1, w: W * 0.94 }, 0.076, 0.114, paint), 0, 0, 0));
    if (look === 'B') {
      // (no flat front plate at all: Steve, 2026-11-15; the superstructure's own sloped front shows)
    } else {
      // The rounded nose plate
      const nose = cyl(0.03, 0.03, W * 0.6, paint, 18); nose.geometry.rotateX(Math.PI / 2);
      g.add(at(nose, 0.135, 0.07, 0));
      g.add(at(box(0.004, 0.01, 0.03, M.black), 0.124, 0.108, 0.03));
    }
    for (const s of [-1, 1]) {
      const z = s * W * 0.4;
      g.add(trackRun(L * 0.9, 0.05, 0.03, 0.028, z));
      roadWheels(g, 5, -0.11, 0.055, 0.025, z, 0.022, 0.026, M.steel);
      // A leaf-spring box over each wheel
      for (let k = 0; k < 5; k++) g.add(at(box(0.026, 0.008, 0.006, paint), -0.11 + k * 0.055, 0.05, z + s * 0.017));
      for (let k = 0; k < 4; k++) g.add(at(wheel(0.006, 0.014, M.steel), -0.09 + k * 0.06, 0.056, z));
      g.add(at(sprocket(0.018, 0.028, paint), 0.15, 0.045, z));
      if (look === 'B') g.add(at(box(0.06, 0.018, 0.026, paint), -0.06, 0.122, s * 0.07));
    }
    // The turret, off to the left: sloped sides, the cupola, the 2 cm and the MG
    const tz = 0.016;
    g.add(at(frustum({ x0: -0.05, x1: 0.04, w: 0.08 }, { x0: -0.044, x1: 0.032, w: 0.066 }, 0.114, 0.144, paint), 0, 0, tz));
    g.add(at(cyl(0.013, 0.014, 0.014, paint, 12), -0.026, 0.151, tz + 0.012));
    g.add(at(box(0.012, 0.022, 0.034, paint), 0.044, 0.128, tz));
    g.add(at(cyl(0.0034, 0.0038, 0.1, M.steel, 10), 0.098, 0.13, tz - 0.007, 0, 0, Math.PI / 2));
    g.add(at(cyl(0.0024, 0.0024, 0.03, M.steel, 6), 0.06, 0.126, tz + 0.009, 0, 0, Math.PI / 2));
    if (look === 'B') g.add(at(box(0.03, 0.022, 0.06, paint), -0.064, 0.13, tz));
    for (const s of [-1, 1]) g.add(at(crossMesh(0.017), -0.07, 0.095, s * (W * 0.51 + 0.002), 0, s > 0 ? 0 : Math.PI, 0));
    return castAll(g);
  }

  // The Panzer III. A: Ausf. J, 1942: an upright, flat front, a big turret with its two-part side hatches, the
  // cupola at the back and a stowage bin on the turret's back, the short 5 cm in its outer mantlet, spare track links on
  // the nose. B: Ausf. E, 1940: a lower turret with the split inner mantlet and the short 3.7 cm, no bin, big white
  // turret numbers, the long engine deck with two tool boxes
  function panzer3New(look) {
    const paint = M.panzerGrey;
    const g = new T.Group(), W = 0.18, L = 0.36;
    g.add(at(box(0.34, 0.05, W * 0.6, paint), 0, 0.06, 0));
    // The superstructure over the tracks: an upright front plate, the deck behind
    g.add(at(frustum({ x0: -0.18, x1: 0.15, w: W * 1.02 }, { x0: -0.17, x1: 0.145, w: W * 0.98 }, 0.085, 0.128, paint), 0, 0, 0));
    g.add(at(frustum({ x0: 0.13, x1: 0.18, w: W * 0.66 }, { x0: 0.13, x1: 0.15, w: W * 0.66 }, 0.06, 0.09, paint), 0, 0, 0));
    // The driver's visor and the bow MG ball, spare track links across the nose
    g.add(at(box(0.004, 0.01, 0.03, M.black), 0.152, 0.115, 0.04));
    g.add(at(sphere(0.008, paint, 10, 8), 0.15, 0.108, -0.04));
    if (look !== 'B') for (let k = 0; k < 5; k++) g.add(at(box(0.008, 0.012, 0.03, M.track), 0.17, 0.08, -0.06 + k * 0.03, 0, 0, 0.6));
    for (const s of [-1, 1]) {
      const z = s * W * 0.42;
      g.add(trackRun(L * 0.9, 0.05, 0.033, 0.03, z));
      roadWheels(g, 6, -0.125, 0.05, 0.024, z, 0.02, 0.025, M.steel);
      for (let k = 0; k < 3; k++) g.add(at(wheel(0.006, 0.015, M.steel), -0.08 + k * 0.07, 0.055, z));
      g.add(at(sprocket(0.02, 0.03, paint), 0.165, 0.045, z));
      g.add(at(wheel(0.017, 0.03, M.steel), -0.165, 0.04, z));
    }
    if (look === 'B') for (const s of [-1, 1]) g.add(at(box(0.07, 0.016, 0.022, paint), -0.1, 0.136, s * 0.06));
    // The turret: sloped sides, its side hatches, the cupola at the back
    const top = look === 'B' ? 0.162 : 0.17;
    g.add(at(frustum({ x0: -0.065, x1: 0.05, w: 0.115 }, { x0: -0.058, x1: 0.04, w: 0.095 }, 0.128, top, paint), 0, 0, 0));
    for (const s of [-1, 1]) g.add(at(box(0.026, 0.024, 0.002, M.black), -0.01, 0.15, s * 0.053));
    g.add(at(cyl(0.017, 0.018, 0.02, paint, 16), -0.048, top + 0.01, 0));
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; g.add(at(box(0.004, 0.006, 0.004, M.black), -0.048 + Math.cos(a) * 0.018, top + 0.012, Math.sin(a) * 0.018)); }
    if (look === 'B') {
      // The split inner mantlet and the short 3.7 cm, with the two MGs beside it; big white numbers
      g.add(at(box(0.008, 0.026, 0.05, paint), 0.052, 0.148, 0));
      g.add(at(cyl(0.004, 0.005, 0.09, M.steel, 10), 0.1, 0.148, -0.006, 0, 0, Math.PI / 2));
      for (const dz of [0.01, 0.02]) g.add(at(cyl(0.0024, 0.0024, 0.02, M.steel, 6), 0.065, 0.146, dz, 0, 0, Math.PI / 2));
      turretNumber(g, -0.012, 0.155, 0.052, 0.04);
    } else {
      // The outer mantlet and the short 5 cm; the stowage bin on the turret's back
      g.add(at(box(0.022, 0.03, 0.05, paint), 0.06, 0.15, 0));
      g.add(at(cyl(0.0055, 0.0065, 0.1, M.steel, 12), 0.12, 0.151, 0, 0, 0, Math.PI / 2));
      g.add(at(box(0.034, 0.03, 0.09, paint), -0.085, 0.15, 0));
    }
    for (const s of [-1, 1]) g.add(at(crossMesh(0.02), -0.06, 0.105, s * (W * 0.51 + 0.002), 0, s > 0 ? 0 : Math.PI, 0));
    return castAll(g);
  }

  // The Panzer IV. A: Ausf. H in Normandy, 1944: dark yellow with green and brown bands, armour skirts down the sides and
  // right round the turret (the cupola poking up through), the long 7.5 cm with its double muzzle brake, a stepped front.
  // B: Ausf. F2, 1942 (Stalingrad's): panzer grey, no skirts, the turret off to the left with its side hatches and the
  // stowage bin on its back, the long 7.5 cm with the round single-baffle muzzle brake, spare road wheels on the nose
  function panzer4New(look) {
    // (A in panzer grey after all, Steve 2026-11-15; 'Acamo' keeps the camouflage for the variants page)
    const paint = look === 'Acamo' ? camoPaint() : M.panzerGrey;
    if (look === 'Acamo') look = 'A';
    const g = new T.Group(), W = 0.19, L = 0.39;
    g.add(at(box(0.36, 0.055, W * 0.6, paint), 0, 0.065, 0));
    // The superstructure over the tracks, its stepped front: the driver's plate standing forward of the bow MG's
    g.add(at(frustum({ x0: -0.19, x1: 0.14, w: W * 1.02 }, { x0: -0.18, x1: 0.135, w: W }, 0.09, 0.135, paint), 0, 0, 0));
    g.add(at(box(0.024, 0.045, W * 0.5, paint), 0.152, 0.112, 0.04));
    g.add(at(box(0.004, 0.01, 0.03, M.black), 0.165, 0.125, 0.04));
    g.add(at(sphere(0.008, paint, 10, 8), 0.142, 0.115, -0.045));
    g.add(at(frustum({ x0: 0.14, x1: 0.195, w: W * 0.66 }, { x0: 0.14, x1: 0.16, w: W * 0.66 }, 0.06, 0.092, paint), 0, 0, 0));
    for (const s of [-1, 1]) {
      const z = s * W * 0.42;
      g.add(trackRun(L * 0.92, 0.05, 0.035, 0.032, z));
      // Eight small road wheels in pairs on four bogies, four return rollers
      for (let b = 0; b < 4; b++) {
        g.add(at(box(0.034, 0.012, 0.008, paint), -0.125 + b * 0.08, 0.036, z + s * 0.018));
        for (const wx of [-0.018, 0.018]) { g.add(at(wheel(0.015, 0.025, M.steel), -0.125 + b * 0.08 + wx, 0.021, z)); g.add(at(wheel(0.007, 0.027, M.black), -0.125 + b * 0.08 + wx, 0.021, z)); }
      }
      for (let r = 0; r < 4; r++) g.add(at(wheel(0.006, 0.015, M.steel), -0.12 + r * 0.08, 0.056, z));
      g.add(at(sprocket(0.02, 0.03, paint), 0.175, 0.046, z));
      g.add(at(wheel(0.018, 0.03, M.steel), -0.178, 0.042, z));
      if (look === 'A') {
        // The skirt plates on their rail
        g.add(at(box(0.34, 0.004, 0.004, M.steel), -0.005, 0.11, z + s * 0.03));
        for (let k = 0; k < 6; k++) g.add(at(box(0.054, 0.056, 0.003, paint), -0.145 + k * 0.057, 0.08, z + s * 0.033, 0, (k % 2 ? 0.03 : -0.02), 0));
      } else if (s > 0) {
        // Spare road wheels on the nose
        for (const zz of [-0.04, 0.04]) g.add(at(wheel(0.015, 0.012, M.steel), 0.185, 0.095, zz, Math.PI / 2, 0, -0.5));
      }
    }
    // The turret, off to the left: sloped sides, the cupola at the back, the mantlet and the long gun
    const tz = look === 'A' ? 0 : 0.012;
    g.add(at(frustum({ x0: -0.07, x1: 0.05, w: 0.115 }, { x0: -0.062, x1: 0.042, w: 0.096 }, 0.135, 0.18, paint), 0, 0, tz));
    g.add(at(cyl(0.017, 0.018, 0.022, paint, 16), -0.05, 0.19, tz));
    g.add(at(box(0.024, 0.03, 0.05, paint), 0.06, 0.158, tz));
    g.add(at(cyl(0.0062, 0.0078, 0.25, M.steel, 14), 0.195, 0.16, tz, 0, 0, Math.PI / 2));
    if (look === 'A') {
      for (const dx of [0.322, 0.336]) g.add(at(cyl(0.011, 0.011, 0.009, M.steel, 14), dx, 0.16, tz, 0, 0, Math.PI / 2));
      // The turret skirt: round the sides and the back, standing off the turret
      for (const s of [-1, 1]) g.add(at(box(0.13, 0.04, 0.003, paint), -0.03, 0.16, s * 0.074));
      g.add(at(box(0.003, 0.04, 0.15, paint), -0.098, 0.16, 0));
    } else {
      g.add(at(sphere(0.011, M.steel, 12, 10), 0.325, 0.16, tz));
      for (const s of [-1, 1]) g.add(at(box(0.026, 0.026, 0.002, M.black), -0.005, 0.158, tz + s * 0.054));
      g.add(at(box(0.034, 0.03, 0.1, paint), -0.087, 0.158, tz));
    }
    for (const s of [-1, 1]) g.add(at(crossMesh(0.02), -0.06, 0.112, s * (W * 0.51 + (look === 'A' ? 0.032 : 0.002)), 0, s > 0 ? 0 : Math.PI, 0));
    return castAll(g);
  }

  // The Panther. A: Ausf. A in Normandy: dark yellow with bands, the big interleaved wheels, the long sloped glacis, the
  // turret's sloped sides set well back with the rounded mantlet, the very long 7.5 cm with its double muzzle brake,
  // skirts along the sides, spare track on the turret side. B: as A in panzer grey, no skirts, and taller and longer than
  // the others, so it is plainly the biggest German tank on the table
  function pantherNew(look) {
    const paint = look === 'A' ? camoPaint() : M.panzerGrey;
    // (B a size bigger again, so it stands out: Steve, 2026-11-15)
    const s0 = look === 'B' ? 1.18 : 1;
    const g = new T.Group(), W = 0.22, L = 0.46;
    g.add(at(box(0.4, 0.05, W * 0.6, paint), -0.01, 0.06, 0));
    // The hull: the long sloped glacis, the upper sides leaning in, the short sloped back
    g.add(at(frustum({ x0: -0.225, x1: 0.235, w: W * 1.02 }, { x0: -0.2, x1: 0.12, w: W * 0.84 }, 0.082, 0.158, paint), 0, 0, 0));
    // The fans on the back deck, the driver's visor and the bow MG
    for (const z of [-0.045, 0.045]) { g.add(at(cyl(0.02, 0.022, 0.008, paint, 18), -0.165, 0.162, z)); g.add(at(cyl(0.012, 0.012, 0.009, M.black, 14), -0.165, 0.163, z)); }
    g.add(at(box(0.004, 0.008, 0.03, M.black), 0.14, 0.15, 0.04, 0, 0, -0.9));
    g.add(at(sphere(0.008, paint, 10, 8), 0.15, 0.145, -0.05));
    for (const s of [-1, 1]) {
      const z = s * W * 0.4;
      g.add(trackRun(L * 0.86, 0.07, 0.05, 0.038, z));
      for (let k = 0; k < 8; k++) {
        const outer = k % 2 === 0;
        g.add(at(wheel(0.031, 0.012, paint), -0.165 + k * 0.047, 0.04, z + s * (outer ? 0.017 : 0.002)));
        g.add(at(wheel(0.012, 0.014, M.steel), -0.165 + k * 0.047, 0.04, z + s * (outer ? 0.019 : 0.004)));
      }
      g.add(at(sprocket(0.026, 0.04, paint), 0.2, 0.06, z));
      g.add(at(wheel(0.024, 0.035, M.steel), -0.2, 0.06, z));
      if (look === 'A') for (let k = 0; k < 6; k++) g.add(at(box(0.06, 0.04, 0.003, paint), -0.16 + k * 0.062, 0.1, z + s * 0.034));
    }
    // The turret, set back: sloped sides, a narrow front, the rounded mantlet, the very long gun
    g.add(at(frustum({ x0: -0.11, x1: 0.05, w: 0.15 }, { x0: -0.1, x1: 0.03, w: 0.11 }, 0.158, 0.21, paint), 0, 0, 0));
    const mant = cyl(0.028, 0.028, 0.09, paint, 20); mant.geometry.rotateX(Math.PI / 2); mant.scale.set(0.65, 1, 1);
    g.add(at(mant, 0.045, 0.185, 0));
    g.add(at(cyl(0.007, 0.009, 0.34, M.steel, 14), 0.23, 0.186, 0, 0, 0, Math.PI / 2));
    for (const dx of [0.4, 0.415]) g.add(at(cyl(0.012, 0.012, 0.012, M.steel, 14), dx, 0.186, 0, 0, 0, Math.PI / 2));
    g.add(at(cyl(0.02, 0.022, 0.02, paint, 18), -0.07, 0.22, 0.032));
    for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; g.add(at(box(0.005, 0.007, 0.005, M.black), -0.07 + Math.cos(a) * 0.021, 0.222, 0.032 + Math.sin(a) * 0.021)); }
    if (look === 'A') for (const s of [-1, 1]) for (let k = 0; k < 4; k++) g.add(at(box(0.012, 0.03, 0.004, M.track), -0.07 + k * 0.016, 0.184, s * 0.066, s * 0.35, 0, 0));
    for (const s of [-1, 1]) g.add(at(crossMesh(0.022), -0.12, 0.12, s * (W * 0.5 + (look === 'A' ? 0.036 : 0.002)), 0, s > 0 ? 0 : Math.PI, 0));
    // (the size inside a group of its own: the table sets the outer one's scale)
    g.scale.setScalar(s0);
    const outer = new T.Group();
    outer.add(g);
    return castAll(outer);
  }

  // The Sherman. A: the M4A1 as it really looks: the tall, rounded cast hull, the sponsons over the tracks, three VVSS
  // bogies a side with the return roller on top of each, the turret a rounded casting with its flat-faced mantlet and
  // the bustle hanging over the back, the 75 mm; the 76 mm version the T23's bigger turret and the long 76 mm with its
  // muzzle brake. B: the M4 welded hull: flat, slab sides and a single straight glacis plate, the same turret
  // jumbo (Steve, 2026-11-16): the M4A3E2 assault Sherman: a thick plate over the glacis, a bigger straight-sided turret
  function shermanNew(look, long = false, jumbo = false) {
    const paint = M.olive;
    const g = new T.Group(), W = 0.2, L = 0.4;
    // The lower hull and the rounded transmission cover at the nose
    g.add(at(box(0.36, 0.05, W * 0.55, paint), -0.01, 0.06, 0));
    // The transmission cover: a low rounded nose right across the front (Steve: not a big drum in the middle)
    const nose = cyl(0.028, 0.028, W * 0.8, paint, 20); nose.geometry.rotateX(Math.PI / 2); nose.scale.set(1.3, 1, 1); g.add(at(nose, 0.168, 0.066, 0));
    if (look === 'B') {
      // Welded: slab sides leaning in a little, one straight glacis, a flat back
      g.add(at(frustum({ x0: -0.2, x1: 0.17, w: W * 1.02 }, { x0: -0.19, x1: 0.09, w: W * 0.92 }, 0.085, 0.168, paint), 0, 0, 0));
    } else {
      // Cast: a rounded shell, tall, its glacis and sides curving
      g.add(at(profile([[-0.2, 0.085], [0.17, 0.085], [0.15, 0.115], [0.1, 0.165], [-0.18, 0.168], [-0.2, 0.15]], W, paint, 0.022), 0, 0, 0));
    }
    // Driver's and co-driver's hatches with their hoods, the bow MG, the headlights
    for (const z of [-0.045, 0.045]) { g.add(at(box(0.03, 0.014, 0.03, paint), 0.1, 0.168, z)); g.add(at(hatch(0.015, paint), 0.085, 0.172, z)); }
    g.add(at(sphere(0.011, paint, 10, 8), 0.145, 0.13, 0.045));
    g.add(at(cyl(0.003, 0.003, 0.03, M.steel, 6), 0.162, 0.13, 0.045, 0, 0, Math.PI / 2));
    for (const z of [-0.075, 0.075]) g.add(at(cyl(0.007, 0.007, 0.01, M.steel, 10), 0.17, 0.112, z, 0, 0, Math.PI / 2));
    // The engine deck grilles and the rear plate
    for (let k = 0; k < 6; k++) g.add(at(box(0.004, 0.003, 0.12, M.steel), -0.17 + k * 0.012, 0.17, 0));
    // The running gear: three VVSS bogies a side, each with two wheels, the bogie frame and the return roller on top
    for (const s of [-1, 1]) {
      const z = s * W * 0.42;
      g.add(trackRun(L * 0.9, 0.066, 0.042, 0.04, z));
      for (const bx of [-0.12, 0, 0.12]) {
        g.add(at(box(0.05, 0.034, 0.012, paint), bx, 0.044, z + s * 0.024));
        g.add(at(box(0.012, 0.012, 0.012, paint), bx + 0.012, 0.066, z + s * 0.018));
        for (const wx of [-0.021, 0.021]) roadWheels(g, 1, bx + wx, 0, 0.025, z, 0.019, 0.03, M.steel);
        g.add(at(wheel(0.008, 0.02, M.steel), bx + 0.012, 0.073, z));
      }
      g.add(at(sprocket(0.025, 0.036, paint), 0.178, 0.058, z));
      g.add(at(wheel(0.02, 0.03, M.steel), -0.178, 0.04, z));
    }
    // The turret: a rounded casting, set forward of the middle, its bustle over the back; on the 76 mm version, the
    // bigger T23 turret
    const big = jumbo ? 1.16 : long ? 1.12 : 1;
    // A squat round casting, its sides tapering in, the roof rounded over at the edge (not a dome); the Jumbo's taller,
    // its sides straight up
    const tall = jumbo ? 0.06 : long ? 0.052 : 0.046;
    const body = cyl((jumbo ? 0.066 : 0.058) * big, 0.068 * big, tall, paint, 28); body.scale.set(1, 1, 0.92);
    // The Jumbo's extra plate over the glacis
    if (jumbo) g.add(at(box(0.118, 0.01, W * 0.86, paint), 0.133, 0.131, 0, 0, 0, -0.8));
    g.add(at(body, -0.01, 0.17 + tall / 2, 0));
    const roof = sphere(0.058 * big, paint, 28, 10); roof.scale.set(1, 0.22, 0.92);
    g.add(at(roof, -0.01, 0.17 + tall, 0));
    // The bustle hanging over the back, a little lower than the roof
    const bustle = cyl(0.04 * big, 0.046 * big, tall * 0.8, paint, 20); bustle.scale.set(1.25, 1, 1.15);
    g.add(at(bustle, -0.06 * big, 0.17 + tall * 0.42, 0));
    // The flat-faced mantlet and the gun
    g.add(at(box(0.018, 0.04, 0.074, paint), 0.068 * big, 0.192, 0));
    g.add(at(box(0.012, 0.03, 0.05, paint), 0.08 * big, 0.192, 0));
    const len = long ? 0.28 : 0.17;
    g.add(at(cyl(0.0068, 0.0085, len, M.steel, 14), 0.08 * big + len / 2, 0.188, 0, 0, 0, Math.PI / 2));
    if (long) g.add(at(cyl(0.011, 0.011, 0.02, M.steel, 14), 0.08 * big + len, 0.188, 0, 0, 0, Math.PI / 2));
    // The commander's hatch (a cupola on the 76 mm), the loader's hatch, the .50 on its mount
    const roofY = 0.17 + tall + 0.01;
    if (long) g.add(at(cyl(0.02, 0.022, 0.018, paint, 16), -0.03, roofY + 0.008, 0.032));
    else g.add(at(hatch(0.022, paint), -0.03, roofY, 0.032));
    g.add(at(hatch(0.016, paint), -0.02, roofY - 0.002, -0.034));
    g.add(at(cyl(0.002, 0.002, 0.03, M.steel, 6), -0.05, roofY + 0.015, 0.032));
    g.add(at(cyl(0.0035, 0.003, 0.07, M.steel, 8), -0.025, roofY + 0.03, 0.032, 0, 0, Math.PI / 2 - 0.1));
    // White stars on the sides and the deck
    for (const s of [-1, 1]) g.add(at(starMesh(0.024), -0.02, 0.128, s * (W / 2 + 0.003), 0, s > 0 ? 0 : Math.PI, 0));
    g.add(at(starMesh(0.03), -0.12, 0.172, 0, -Math.PI / 2, 0, 0));
    return castAll(g);
  }

  // ---------- The Battle of the Bulge (Steve, 2026-11-16) ----------

  // A pine of the Ardennes in winter: a trunk and three tiers of dark green, each dusted white on top
  function pine(seed, size = 1) {
    const g = new T.Group(), R = seeded(seed);
    if (!M.pine) { M.pine = mat('#2f4630', 0.9, 0); M.snowCap = mat('#eef2f4', 0.85, 0); }
    g.add(at(cyl(0.006 * size, 0.009 * size, 0.06 * size, M.wood, 6), 0, 0.03 * size, 0));
    const lean = (R() - 0.5) * 0.06;
    for (let k = 0; k < 3; k++) {
      const r = (0.06 - k * 0.015) * size, h = (0.09 - k * 0.012) * size, y = (0.05 + k * 0.055) * size;
      g.add(at(new T.Mesh(new T.ConeGeometry(r, h, 8), M.pine), lean * k * 0.3, y + h / 2, 0));
      // The snow lying on the tier: a flatter white cone just over its top half
      g.add(at(new T.Mesh(new T.ConeGeometry(r * 0.62, h * 0.5, 8), M.snowCap), lean * k * 0.3, y + h * 0.78, 0));
    }
    return castAll(g);
  }

  // The King Tiger (Tiger II, Henschel turret): the biggest tank on the table. The long hull with its long sloped
  // glacis, nine big interleaved road wheels a side, the long slab-sided turret with its sloped narrow front, the very long
  // 8.8 cm with its double muzzle brake, in dark yellow with green and brown bands. Front +x. It is long: 3 by 2 areas
  function kingTiger() {
    const paint = camoPaint();
    const inner = new T.Group(), g = inner, W = 0.24, L = 0.5;
    g.add(at(box(L * 0.9, 0.05, W * 0.6, paint), -0.01, 0.06, 0));
    g.add(at(frustum({ x0: -0.25, x1: 0.255, w: W * 1.02 }, { x0: -0.225, x1: 0.13, w: W * 0.88 }, 0.082, 0.165, paint), 0, 0, 0));
    // The fans and grilles on the back deck, the driver's periscope, the bow MG
    for (const z of [-0.05, 0.05]) { g.add(at(cyl(0.022, 0.024, 0.008, paint, 18), -0.18, 0.169, z)); g.add(at(cyl(0.013, 0.013, 0.009, M.black, 14), -0.18, 0.17, z)); }
    g.add(at(box(0.012, 0.008, 0.02, M.black), 0.15, 0.168, 0.05));
    g.add(at(sphere(0.009, paint, 10, 8), 0.17, 0.15, -0.055));
    for (const s of [-1, 1]) {
      const z = s * W * 0.4;
      g.add(trackRun(L * 0.88, 0.072, 0.056, 0.038, z));
      // Nine big wheels, overlapping in two rows
      for (let k = 0; k < 9; k++) {
        const outer = k % 2 === 0;
        g.add(at(wheel(0.03, 0.012, paint), -0.19 + k * 0.047, 0.04, z + s * (outer ? 0.02 : 0.004)));
        g.add(at(wheel(0.011, 0.014, M.steel), -0.19 + k * 0.047, 0.04, z + s * (outer ? 0.022 : 0.006)));
      }
      g.add(at(sprocket(0.027, 0.042, paint), 0.22, 0.06, z));
      g.add(at(wheel(0.024, 0.036, M.steel), -0.225, 0.06, z));
    }
    // The long turret set back of the middle: slab sides leaning in, the narrow sloped front, the cupola at the back left
    g.add(at(frustum({ x0: -0.15, x1: 0.06, w: 0.17 }, { x0: -0.14, x1: 0.03, w: 0.14 }, 0.165, 0.222, paint), -0.03, 0, 0));
    g.add(at(cyl(0.02, 0.022, 0.022, paint, 18), -0.13, 0.232, 0.04));
    for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; g.add(at(box(0.005, 0.007, 0.005, M.black), -0.13 + Math.cos(a) * 0.021, 0.234, 0.04 + Math.sin(a) * 0.021)); }
    // The small cast mantlet and the very long 8.8 cm
    g.add(at(box(0.02, 0.034, 0.046, paint), 0.035, 0.195, 0));
    g.add(at(cyl(0.0075, 0.0095, 0.4, M.steel, 14), 0.245, 0.196, 0, 0, 0, Math.PI / 2));
    for (const dx of [0.45, 0.466]) g.add(at(cyl(0.013, 0.013, 0.013, M.steel, 14), dx, 0.196, 0, 0, 0, Math.PI / 2));
    // Spare track links along the turret sides, crosses on the hull
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) g.add(at(box(0.012, 0.03, 0.004, M.track), -0.12 + k * 0.016, 0.196, s * 0.074, s * 0.3, 0, 0));
    for (const s of [-1, 1]) g.add(at(crossMesh(0.024), -0.14, 0.12, s * (W * 0.51 + 0.002), 0, s > 0 ? 0 : Math.PI, 0));
    // (a size up, so it plainly outdoes the Panther: the table sets the outer group's scale)
    inner.scale.setScalar(1.12);
    const outer = new T.Group();
    outer.add(inner);
    return castAll(outer);
  }

  // The hull the American tank destroyers share (the M10's, on the Sherman's running gear): sides sloping in, a sloped
  // glacis, the transmission cover across the nose, three VVSS bogies a side
  function destroyerHull(g, paint, W, L) {
    g.add(at(box(0.36, 0.05, W * 0.55, paint), -0.01, 0.06, 0));
    g.add(at(frustum({ x0: -0.2, x1: 0.17, w: W * 1.04 }, { x0: -0.18, x1: 0.08, w: W * 0.78 }, 0.085, 0.158, paint), 0, 0, 0));
    const nose = cyl(0.028, 0.028, W * 0.8, paint, 20); nose.geometry.rotateX(Math.PI / 2); nose.scale.set(1.3, 1, 1);
    g.add(at(nose, 0.168, 0.066, 0));
    for (const s of [-1, 1]) {
      const z = s * W * 0.42;
      g.add(trackRun(L * 0.9, 0.066, 0.042, 0.04, z));
      for (const bx of [-0.12, 0, 0.12]) {
        g.add(at(box(0.05, 0.034, 0.012, paint), bx, 0.044, z + s * 0.024));
        for (const wx of [-0.021, 0.021]) roadWheels(g, 1, bx + wx, 0, 0.025, z, 0.019, 0.03, M.steel);
        g.add(at(wheel(0.008, 0.02, M.steel), bx + 0.012, 0.073, z));
      }
      g.add(at(sprocket(0.025, 0.036, paint), 0.178, 0.058, z));
      g.add(at(wheel(0.02, 0.03, M.steel), -0.178, 0.04, z));
    }
    // The engine grilles, white stars on the sides
    for (let k = 0; k < 6; k++) g.add(at(box(0.004, 0.003, 0.1, M.steel), -0.17 + k * 0.012, 0.16, 0));
    for (const s of [-1, 1]) g.add(at(starMesh(0.024), -0.03, 0.122, s * (W / 2 + 0.003), 0, s > 0 ? 0 : Math.PI, 0));
  }

  // The M10 Wolverine: the open-topped five-sided turret with the long 3-inch gun, two big wedge counterweights hanging off
  // its back, a .50 on its rim. Front +x
  function m10() {
    const paint = M.olive;
    const g = new T.Group(), W = 0.2, L = 0.4;
    destroyerHull(g, paint, W, L);
    // The turret: five-sided, open on top (the dark inside showing), a little back of the middle
    g.add(at(cyl(0.062, 0.07, 0.044, paint, 5), -0.02, 0.18, 0, 0, Math.PI, 0));
    g.add(at(cyl(0.05, 0.05, 0.002, M.black, 5), -0.02, 0.203, 0, 0, Math.PI, 0));
    // The two wedge counterweights on the back
    for (const s of [-1, 1]) g.add(at(frustum({ x0: -0.03, x1: 0.0, w: 0.03 }, { x0: -0.02, x1: 0.0, w: 0.026 }, 0.165, 0.2, paint), -0.085, 0, s * 0.03));
    // The gun's mantlet and the long 3-inch
    g.add(at(box(0.02, 0.03, 0.05, paint), 0.05, 0.19, 0));
    g.add(at(cyl(0.0062, 0.0078, 0.27, M.steel, 14), 0.195, 0.19, 0, 0, 0, Math.PI / 2));
    g.add(at(cyl(0.0035, 0.003, 0.06, M.steel, 8), -0.05, 0.215, 0.04, 0, 0, Math.PI / 2 - 0.1));
    return castAll(g);
  }

  // The M36 Jackson: the same hull, a round-sided open-topped turret with a box counterweight over its back, the long
  // 90 mm with its muzzle brake. Front +x
  function m36() {
    const paint = M.olive;
    const g = new T.Group(), W = 0.2, L = 0.4;
    destroyerHull(g, paint, W, L);
    g.add(at(cyl(0.066, 0.072, 0.046, paint, 20), -0.015, 0.181, 0));
    g.add(at(cyl(0.058, 0.058, 0.002, M.black, 20), -0.015, 0.205, 0));
    // The box counterweight right across the back
    g.add(at(box(0.04, 0.04, 0.11, paint), -0.09, 0.18, 0));
    // The mantlet and the long 90 mm with its muzzle brake
    g.add(at(box(0.024, 0.034, 0.06, paint), 0.058, 0.19, 0));
    g.add(at(cyl(0.007, 0.0088, 0.32, M.steel, 14), 0.225, 0.19, 0, 0, 0, Math.PI / 2));
    g.add(at(cyl(0.012, 0.012, 0.02, M.steel, 14), 0.39, 0.19, 0, 0, 0, Math.PI / 2));
    return castAll(g);
  }

  // ---------- More tanks (Steve, 2026-11-16: Panzer 38(t), Jagdpanther, Hetzer, M18 Hellcat, Sherman Jumbo, M24 Chaffee) ----------

  // The Panzer 38(t), 1940: the Czech-built light tank. A riveted box hull, four big road wheels a side on leaf springs
  // with two return rollers, the boxy turret with its cupola, the 3.7 cm with the machine gun beside it. Front +x
  function panzer38t() {
    const paint = M.panzerGrey;
    const g = new T.Group(), W = 0.16, L = 0.3;
    g.add(at(box(L * 0.88, 0.045, W * 0.56, paint), 0, 0.052, 0));
    // The superstructure over the tracks, upright riveted plates, the driver's box out front on the left
    g.add(at(frustum({ x0: -0.15, x1: 0.12, w: W * 1.02 }, { x0: -0.145, x1: 0.115, w: W * 0.98 }, 0.072, 0.11, paint), 0, 0, 0));
    g.add(at(box(0.03, 0.03, 0.05, paint), 0.12, 0.095, 0.035));
    g.add(at(box(0.004, 0.008, 0.03, M.black), 0.136, 0.1, 0.035));
    // Rivets: rows of small studs along the plates
    for (const s of [-1, 1]) for (let k = 0; k < 9; k++) g.add(at(sphere(0.0025, paint, 5, 4), -0.13 + k * 0.03, 0.105, s * (W * 0.51)));
    for (const s of [-1, 1]) {
      const z = s * W * 0.4;
      g.add(trackRun(L * 0.92, 0.05, 0.03, 0.028, z));
      roadWheels(g, 4, -0.09, 0.06, 0.028, z, 0.025, 0.026, M.steel);
      // The leaf spring between each pair of wheels
      for (const x of [-0.06, 0.06]) g.add(at(box(0.05, 0.008, 0.006, paint), x, 0.052, z + s * 0.018));
      for (const x of [-0.05, 0.05]) g.add(at(wheel(0.006, 0.014, M.steel), x, 0.058, z));
      g.add(at(sprocket(0.018, 0.028, paint), 0.14, 0.045, z));
    }
    // The boxy turret, its cupola, the 3.7 cm and the MG
    g.add(at(frustum({ x0: -0.05, x1: 0.04, w: 0.085 }, { x0: -0.046, x1: 0.034, w: 0.075 }, 0.11, 0.145, paint), 0, 0, 0));
    g.add(at(cyl(0.013, 0.014, 0.014, paint, 12), -0.025, 0.152, 0.012));
    g.add(at(box(0.012, 0.024, 0.04, paint), 0.044, 0.127, 0));
    g.add(at(cyl(0.0042, 0.005, 0.085, M.steel, 10), 0.09, 0.128, -0.008, 0, 0, Math.PI / 2));
    g.add(at(cyl(0.0025, 0.0025, 0.03, M.steel, 6), 0.062, 0.126, 0.01, 0, 0, Math.PI / 2));
    turretNumber(g, -0.005, 0.13, 0.042, 0.03);
    for (const s of [-1, 1]) g.add(at(crossMesh(0.016), -0.07, 0.09, s * (W * 0.51 + 0.002), 0, s > 0 ? 0 : Math.PI, 0));
    return castAll(g);
  }

  // The Jagdpanther: a Panther hull with no turret; the glacis carried on up into a sloped casemate with sloped sides, the
  // long 8.8 cm out of a rounded mantlet in the middle of its front; dark yellow with bands. Front +x
  function jagdpanther() {
    const paint = camoPaint();
    const g = new T.Group(), W = 0.22, L = 0.46;
    g.add(at(box(0.4, 0.05, W * 0.6, paint), -0.01, 0.06, 0));
    // One long sloped block from the nose to the back: the casemate is the hull
    g.add(at(frustum({ x0: -0.225, x1: 0.235, w: W * 1.02 }, { x0: -0.19, x1: 0.02, w: W * 0.74 }, 0.082, 0.2, paint), 0, 0, 0));
    for (const s of [-1, 1]) {
      const z = s * W * 0.4;
      g.add(trackRun(L * 0.86, 0.07, 0.05, 0.038, z));
      for (let k = 0; k < 8; k++) {
        const outer = k % 2 === 0;
        g.add(at(wheel(0.031, 0.012, paint), -0.165 + k * 0.047, 0.04, z + s * (outer ? 0.017 : 0.002)));
        g.add(at(wheel(0.012, 0.014, M.steel), -0.165 + k * 0.047, 0.04, z + s * (outer ? 0.019 : 0.004)));
      }
      g.add(at(sprocket(0.026, 0.04, paint), 0.2, 0.06, z));
      g.add(at(wheel(0.024, 0.035, M.steel), -0.2, 0.06, z));
    }
    // The rounded mantlet on the slope and the very long 8.8 cm with its double muzzle brake
    const pig = sphere(0.026, paint, 14, 10); pig.scale.set(1.1, 0.85, 1);
    g.add(at(pig, 0.13, 0.15, 0));
    g.add(at(cyl(0.0072, 0.009, 0.36, M.steel, 14), 0.32, 0.152, 0, 0, 0, Math.PI / 2));
    for (const dx of [0.5, 0.515]) g.add(at(cyl(0.012, 0.012, 0.012, M.steel, 14), dx, 0.152, 0, 0, 0, Math.PI / 2));
    // The fans on the back deck, the commander's periscope, crosses on the sides
    for (const z of [-0.045, 0.045]) g.add(at(cyl(0.02, 0.022, 0.008, paint, 18), -0.17, 0.2, z));
    g.add(at(box(0.006, 0.02, 0.006, M.steel), -0.05, 0.21, 0.04));
    for (const s of [-1, 1]) g.add(at(crossMesh(0.022), -0.1, 0.12, s * (W * 0.47 + 0.002), 0, s > 0 ? 0 : Math.PI, 0));
    return castAll(g);
  }

  // The Hetzer (Jagdpanzer 38(t)): small and very low, all sloped plates like a wedge, the short-looking 7.5 cm off to the
  // right of its nose, four big road wheels a side, a machine gun on the roof; dark yellow with bands. Front +x
  function hetzer() {
    const paint = camoPaint();
    const g = new T.Group(), W = 0.17, L = 0.3;
    g.add(at(box(L * 0.86, 0.04, W * 0.56, paint), 0, 0.05, 0));
    // The whole hull a wedge: sloped all round, the front sloping furthest
    g.add(at(frustum({ x0: -0.15, x1: 0.16, w: W * 1.02 }, { x0: -0.12, x1: 0.03, w: W * 0.66 }, 0.068, 0.135, paint), 0, 0, 0));
    for (const s of [-1, 1]) {
      const z = s * W * 0.42;
      g.add(trackRun(L * 0.92, 0.05, 0.03, 0.028, z));
      roadWheels(g, 4, -0.09, 0.06, 0.028, z, 0.025, 0.026, M.steel);
      g.add(at(wheel(0.006, 0.014, M.steel), 0, 0.058, z));
      g.add(at(sprocket(0.018, 0.028, paint), 0.14, 0.045, z));
    }
    // The gun, off to the right, in its rounded mantlet on the slope
    const pig = sphere(0.016, paint, 12, 8); pig.scale.set(1.1, 0.8, 1);
    g.add(at(pig, 0.1, 0.103, -0.025));
    g.add(at(cyl(0.0055, 0.007, 0.15, M.steel, 12), 0.18, 0.105, -0.025, 0, 0, Math.PI / 2));
    // The roof MG behind its little shield, the hatches
    g.add(at(box(0.012, 0.014, 0.024, paint), -0.01, 0.142, 0.03));
    g.add(at(cyl(0.0024, 0.0024, 0.04, M.steel, 6), 0.015, 0.146, 0.03, 0, 0, Math.PI / 2));
    g.add(at(box(0.03, 0.004, 0.026, paint), -0.06, 0.136, -0.02));
    for (const s of [-1, 1]) g.add(at(crossMesh(0.016), -0.08, 0.098, s * (W * 0.45 + 0.002), 0, s > 0 ? 0 : Math.PI, 0));
    return castAll(g);
  }

  // The M18 Hellcat: long, low and light, five big road wheels a side and no bogies, an open-topped turret with sloped
  // sides and the long 76 mm with its muzzle brake. The fastest tank on the table. Front +x
  function m18() {
    const paint = M.olive;
    const g = new T.Group(), W = 0.19, L = 0.4;
    g.add(at(box(L * 0.88, 0.045, W * 0.56, paint), 0, 0.055, 0));
    g.add(at(frustum({ x0: -0.2, x1: 0.2, w: W * 1.02 }, { x0: -0.19, x1: 0.1, w: W * 0.82 }, 0.078, 0.13, paint), 0, 0, 0));
    for (const s of [-1, 1]) {
      const z = s * W * 0.42;
      g.add(trackRun(L * 0.9, 0.054, 0.034, 0.03, z));
      roadWheels(g, 5, -0.13, 0.065, 0.03, z, 0.026, 0.028, M.steel);
      for (const x of [-0.065, 0.065]) g.add(at(wheel(0.006, 0.014, M.steel), x, 0.062, z));
      g.add(at(sprocket(0.02, 0.03, paint), 0.18, 0.048, z));
      g.add(at(wheel(0.018, 0.03, M.steel), -0.18, 0.042, z));
    }
    // The open-topped turret, a little back: sloped sides, the dark inside showing, the long 76 mm and its muzzle brake
    g.add(at(frustum({ x0: -0.07, x1: 0.05, w: 0.13 }, { x0: -0.06, x1: 0.035, w: 0.11 }, 0.13, 0.172, paint), -0.02, 0, 0));
    g.add(at(box(0.08, 0.002, 0.09, M.black), -0.03, 0.173, 0));
    g.add(at(box(0.02, 0.028, 0.044, paint), 0.04, 0.152, 0));
    g.add(at(cyl(0.0058, 0.0074, 0.26, M.steel, 14), 0.18, 0.153, 0, 0, 0, Math.PI / 2));
    g.add(at(cyl(0.01, 0.01, 0.016, M.steel, 14), 0.315, 0.153, 0, 0, 0, Math.PI / 2));
    for (const s of [-1, 1]) g.add(at(starMesh(0.022), -0.08, 0.104, s * (W * 0.51 + 0.002), 0, s > 0 ? 0 : Math.PI, 0));
    return castAll(g);
  }

  // The M24 Chaffee: a low light tank, five big road wheels a side, a sloped glacis, the wide low turret with its
  // slender 75 mm. Front +x
  function m24() {
    const paint = M.olive;
    const g = new T.Group(), W = 0.18, L = 0.34;
    g.add(at(box(L * 0.88, 0.045, W * 0.56, paint), 0, 0.055, 0));
    g.add(at(frustum({ x0: -0.17, x1: 0.18, w: W * 1.02 }, { x0: -0.16, x1: 0.08, w: W * 0.92 }, 0.078, 0.122, paint), 0, 0, 0));
    for (const s of [-1, 1]) {
      const z = s * W * 0.42;
      g.add(trackRun(L * 0.92, 0.054, 0.034, 0.03, z));
      roadWheels(g, 5, -0.12, 0.06, 0.03, z, 0.025, 0.028, M.steel);
      for (const x of [-0.06, 0.06]) g.add(at(wheel(0.006, 0.014, M.steel), x, 0.062, z));
      g.add(at(sprocket(0.02, 0.03, paint), 0.16, 0.048, z));
    }
    // The wide low turret, sloping all round, the commander's cupola, the slender 75 mm
    g.add(at(frustum({ x0: -0.065, x1: 0.05, w: 0.13 }, { x0: -0.055, x1: 0.035, w: 0.105 }, 0.122, 0.162, paint), -0.01, 0, 0));
    g.add(at(cyl(0.014, 0.016, 0.016, paint, 14), -0.04, 0.17, 0.03));
    g.add(at(box(0.018, 0.026, 0.05, paint), 0.05, 0.142, 0));
    g.add(at(cyl(0.005, 0.0062, 0.2, M.steel, 12), 0.155, 0.143, 0, 0, 0, Math.PI / 2));
    g.add(at(cyl(0.0035, 0.003, 0.06, M.steel, 8), -0.04, 0.19, -0.03, 0, 0, Math.PI / 2 - 0.1));
    for (const s of [-1, 1]) g.add(at(starMesh(0.022), -0.06, 0.1, s * (W * 0.51 + 0.002), 0, s > 0 ? 0 : Math.PI, 0));
    return castAll(g);
  }

  // The Sherman Jumbo (M4A3E2): the welded Sherman with extra armour: a thick plate over the glacis, a bigger, taller
  // turret with straight sides, the short 75 mm. Front +x
  function jumbo() {
    const g = shermanNew('B', false, true);
    return g;
  }

  // ---------- The Winter War, 1939 to 1940 (Steve, 2026-11-16) ----------

  // The Finns' three-colour camouflage on their few tanks: green, brown and a sandy grey in soft patches
  let finnTex = null;
  function finnPaint() {
    if (!finnTex) finnTex = canvasTexture(512, 512, (g2, w, h) => {
      const R = seeded(91);
      g2.fillStyle = '#5c6644'; g2.fillRect(0, 0, w, h);
      g2.filter = 'blur(5px)';
      for (let k = 0; k < 18; k++) {
        g2.fillStyle = k % 2 ? '#6e5a3e' : '#9c977c';
        g2.beginPath(); const x = R() * w, y = R() * h;
        g2.ellipse(x, y, 30 + R() * 50, 16 + R() * 26, R() * 3, 0, Math.PI * 2); g2.fill();
      }
      g2.filter = 'none';
    }, [5, 5]);
    if (!M.finn) M.finn = new T.MeshStandardMaterial({ map: finnTex, roughness: 0.7, metalness: 0.1 });
    return M.finn;
  }

  // The T-26 (model 1933): the most common Soviet tank, a small box hull with leaf-spring bogies (eight small wheels in
  // pairs a side, four return rollers), a round turret with the 45 mm and the handrail aerial round it. Front +x
  function t26() {
    const paint = whitewashPaint();
    const g = new T.Group(), W = 0.17, L = 0.33;
    g.add(at(box(L * 0.9, 0.045, W * 0.56, paint), 0, 0.054, 0));
    g.add(at(frustum({ x0: -0.16, x1: 0.15, w: W * 1.02 }, { x0: -0.155, x1: 0.12, w: W * 0.96 }, 0.074, 0.112, paint), 0, 0, 0));
    for (const s of [-1, 1]) {
      const z = s * W * 0.42;
      g.add(trackRun(L * 0.92, 0.046, 0.03, 0.028, z));
      for (let b = 0; b < 4; b++) {
        g.add(at(box(0.03, 0.01, 0.006, paint), -0.105 + b * 0.07, 0.036, z + s * 0.016));
        for (const wx of [-0.015, 0.015]) roadWheels(g, 1, -0.105 + b * 0.07 + wx, 0, 0.02, z, 0.013, 0.022, M.steel);
      }
      for (let r = 0; r < 4; r++) g.add(at(wheel(0.005, 0.012, M.steel), -0.1 + r * 0.068, 0.052, z));
      g.add(at(sprocket(0.017, 0.026, paint), 0.15, 0.04, z));
    }
    // The round turret, its 45 mm and the handrail aerial
    g.add(at(cyl(0.044, 0.048, 0.04, paint, 18), 0.01, 0.132, 0));
    g.add(at(hatch(0.014, paint), -0.005, 0.153, 0.01));
    g.add(at(box(0.012, 0.022, 0.036, paint), 0.058, 0.132, 0));
    g.add(at(cyl(0.0042, 0.005, 0.1, M.steel, 10), 0.11, 0.133, 0, 0, 0, Math.PI / 2));
    const rail = new T.Mesh(new T.TorusGeometry(0.056, 0.0015, 4, 24), M.steel); rail.geometry.rotateX(Math.PI / 2);
    g.add(at(rail, 0.01, 0.17, 0));
    for (let k = 0; k < 4; k++) g.add(at(cyl(0.0012, 0.0012, 0.018, M.steel, 4), 0.01 + Math.cos(k * Math.PI / 2 + 0.8) * 0.048, 0.162, Math.sin(k * Math.PI / 2 + 0.8) * 0.048));
    // A white tactical number on the turret
    for (const s of [-1, 1]) g.add(at(box(0.026, 0.01, 0.002, mat('#a8261e', 0.8)), 0.01, 0.135, s * 0.047));
    return castAll(g);
  }

  // The T-28: a medium tank with three turrets, the big one in the middle with the short 76 mm, two little machine-gun
  // turrets side by side in front of it; a long hull with skirts over its small wheels. Its MG turrets fire a shot of
  // their own (hullMg, as the T-35's). Front +x
  function t28() {
    const paint = whitewashPaint();
    const g = new T.Group(), W = 0.2, L = 0.44;
    g.add(at(box(L * 0.92, 0.05, W * 0.6, paint), 0, 0.06, 0));
    g.add(at(frustum({ x0: -0.22, x1: 0.2, w: W * 1.02 }, { x0: -0.21, x1: 0.17, w: W * 0.96 }, 0.085, 0.118, paint), 0, 0, 0));
    for (const s of [-1, 1]) {
      const z = s * W * 0.43;
      g.add(trackRun(L * 0.94, 0.05, 0.036, 0.03, z));
      for (let k = 0; k < 6; k++) roadWheels(g, 2, -0.17 + k * 0.06, 0.022, 0.02, z, 0.012, 0.03, M.steel);
      // The skirt over the wheels, with its access hatches
      g.add(at(box(L * 0.8, 0.03, 0.006, paint), 0, 0.058, s * (W / 2 + 0.004)));
      g.add(at(sprocket(0.02, 0.032, paint), -0.205, 0.042, z));
      g.add(at(wheel(0.018, 0.032, M.steel), 0.205, 0.042, z));
    }
    // The main turret with the short 76 mm and its aerial rail
    g.add(at(cyl(0.05, 0.054, 0.044, paint, 18), -0.01, 0.14, 0));
    g.add(at(hatch(0.015, paint), -0.03, 0.163, 0.01));
    g.add(at(box(0.014, 0.026, 0.04, paint), 0.044, 0.142, 0));
    g.add(at(cyl(0.0075, 0.0085, 0.06, M.steel, 12), 0.08, 0.143, 0, 0, 0, Math.PI / 2));
    const rail = new T.Mesh(new T.TorusGeometry(0.062, 0.0015, 4, 24), M.steel); rail.geometry.rotateX(Math.PI / 2);
    g.add(at(rail, -0.01, 0.18, 0));
    // The two little MG turrets in front, side by side
    for (const s of [-1, 1]) {
      g.add(at(cyl(0.022, 0.024, 0.03, paint, 14), 0.12, 0.133, s * 0.045));
      g.add(at(cyl(0.0025, 0.0025, 0.03, M.steel, 6), 0.152, 0.134, s * 0.045, 0, 0, Math.PI / 2));
    }
    return castAll(g);
  }

  // The T-38: a tiny amphibious tankette, a boat-shaped hull, four small wheels a side, a little turret off to the left
  // with one machine gun, the propeller under its tail. Front +x
  function t38() {
    const paint = whitewashPaint();
    const g = new T.Group(), W = 0.14, L = 0.26;
    g.add(at(box(L * 0.86, 0.04, W * 0.6, paint), 0, 0.046, 0));
    // The boat-shaped hull, wider than the tracks, its nose sloping
    g.add(at(frustum({ x0: -0.13, x1: 0.13, w: W * 1.04 }, { x0: -0.125, x1: 0.1, w: W }, 0.062, 0.094, paint), 0, 0, 0));
    for (const s of [-1, 1]) {
      const z = s * W * 0.4;
      g.add(trackRun(L * 0.86, 0.038, 0.024, 0.022, z));
      roadWheels(g, 4, -0.075, 0.05, 0.018, z, 0.014, 0.02, M.steel);
      g.add(at(sprocket(0.014, 0.022, paint), 0.11, 0.032, z));
    }
    // The little turret off to the left, its MG
    g.add(at(cyl(0.024, 0.026, 0.026, paint, 12), 0.01, 0.107, 0.02));
    g.add(at(cyl(0.0025, 0.0025, 0.035, M.steel, 6), 0.045, 0.108, 0.02, 0, 0, Math.PI / 2));
    // The propeller at the back
    g.add(at(box(0.004, 0.02, 0.004, M.steel), -0.13, 0.04, 0));
    return castAll(g);
  }

  // One of the aerosan's crew: a white winter smock and a fur hat, sitting so his head and shoulders show
  function aerosanCrewman(g, x, y, z) {
    const smock = mat('#e8e8e2', 0.9), fur = mat('#6b5a45', 1);
    g.add(at(box(0.022, 0.03, 0.03, smock), x, y, z));
    g.add(at(sphere(0.011, M.skin, 10, 8), x, y + 0.025, z));
    g.add(at(cyl(0.012, 0.012, 0.012, fur, 12), x, y + 0.035, z));
  }

  // A wire guard round a propeller turning on the x axis (front +x): the hoop, a small ring at the hub, eight spokes
  // between them, and four struts forward from the hoop. x, y: the middle of the guard; r: the hoop's radius
  function propGuard(g, x, y, r) {
    const wire = 0.0016;
    // The hoop and the ring at the hub, both upright, facing along x
    const hoop = new T.Mesh(new T.TorusGeometry(r, wire * 1.4, 4, 40), M.steel);
    hoop.geometry.rotateY(Math.PI / 2);
    g.add(at(hoop, x, y, 0));
    const inner = new T.Mesh(new T.TorusGeometry(r * 0.2, wire, 4, 16), M.steel);
    inner.geometry.rotateY(Math.PI / 2);
    g.add(at(inner, x, y, 0));
    // The spokes across the back of it, from the ring to the hoop
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4;
      const mid = r * 0.6;
      g.add(at(box(wire, r * 0.8, wire, M.steel), x, y + Math.cos(a) * mid, Math.sin(a) * mid, a, 0, 0));
    }
    // Four struts, slanting from the hoop forward and in to the engine's cowling
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + k * Math.PI / 2;
      const from = new T.Vector3(x, y + Math.cos(a) * r, Math.sin(a) * r);
      const to = new T.Vector3(x + 0.05, y + Math.cos(a) * 0.024, Math.sin(a) * 0.024);
      g.add(rod(from, to, wire * 1.5));
    }
  }
  // A thin steel rod from one point to another
  function rod(from, to, radius) {
    const length = from.distanceTo(to);
    const mesh = new T.Mesh(new T.CylinderGeometry(radius, radius, length, 5), M.steel);
    // A cylinder stands along y: turn it to lie along the line, and put it half way
    const along = to.clone().sub(from).normalize();
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), along);
    mesh.position.copy(from).add(to).multiplyScalar(0.5);
    return mesh;
  }

  // The RF-8-GAZ-98 aerosan (Steve): a propeller sled. A plywood boat on three skis, the two crew sitting in it one behind
  // the other, the machine gun on the front, the engine behind them and the big two-bladed propeller at the back. Front +x
  function aerosan() {
    britishPaint();
    const paint = whitewashPaint();
    const g = new T.Group();
    // The skis: two at the back, one steering ski at the front, each with its strut
    for (const s of [-1, 1]) {
      g.add(at(box(0.12, 0.005, 0.016, M.wood), -0.06, 0.006, s * 0.06));
      g.add(at(box(0.006, 0.026, 0.006, M.steel), -0.06, 0.02, s * 0.06));
    }
    g.add(at(box(0.1, 0.005, 0.016, M.wood), 0.1, 0.006, 0));
    g.add(at(box(0.006, 0.024, 0.006, M.steel), 0.1, 0.02, 0));
    // The plywood hull: a boat, pointed at the front, open on top where the crew sit
    g.add(at(frustum({ x0: -0.13, x1: 0.08, w: 0.1 }, { x0: -0.13, x1: 0.06, w: 0.11 }, 0.03, 0.07, paint), 0, 0, 0));
    g.add(at(frustum({ x0: 0.08, x1: 0.15, w: 0.1 }, { x0: 0.06, x1: 0.1, w: 0.04 }, 0.03, 0.07, paint), 0, 0, 0));
    // The open cockpit: dark inside, the two crew sitting up in it
    g.add(at(box(0.12, 0.004, 0.08, M.black), -0.0, 0.071, 0));
    // The two crew (Steve, 2026-11-20: they were sunk out of sight), the driver in front and the gunner behind him,
    // heads and shoulders above the sides, in winter white
    aerosanCrewman(g, 0.035, 0.064, 0);
    aerosanCrewman(g, -0.03, 0.068, 0);
    // The machine gun on the front, on its ring
    g.add(at(cyl(0.0025, 0.0025, 0.05, M.steel, 6), 0.1, 0.1, 0, 0, 0, Math.PI / 2));
    g.add(at(box(0.024, 0.008, 0.007, M.steel), 0.07, 0.098, 0));
    // The engine in its cowling at the back, up on its frame
    const hub = { x: -0.1, y: 0.115 };
    g.add(at(cyl(0.022, 0.026, 0.05, paint, 12), hub.x, hub.y, 0, 0, 0, Math.PI / 2));
    for (const s of [-1, 1]) g.add(at(box(0.004, 0.06, 0.004, M.steel), -0.09, 0.085, s * 0.03, s * 0.4, 0, 0));
    // The big two-bladed propeller
    const prop = new T.Group();
    prop.add(at(box(0.004, 0.16, 0.012, M.wood), 0, 0, 0, 0, 0, 0));
    prop.add(at(cyl(0.008, 0.008, 0.012, M.steel, 10), 0, 0, 0, 0, 0, Math.PI / 2));
    g.add(at(prop, -0.132, hub.y, 0, 0.5, 0, 0));
    // Round it (Steve, 2026-11-20), a big wire guard: a hoop just outside the blades, wire spokes across the back of it
    // to a small inner ring, and struts tying the hoop to the hull
    propGuard(g, -0.14, hub.y, 0.088);
    // A red star on each side
    for (const s of [-1, 1]) g.add(at(box(0.016, 0.016, 0.002, mat('#a8261e', 0.8)), 0.02, 0.05, s * 0.054, 0, 0, Math.PI / 4));
    return castAll(g);
  }

  // The Vickers 6-ton (Finland's own, with the 37 mm Bofors): a small box hull, the leaf-spring bogies with four pairs of
  // small wheels a side, the big square-ish turret with the long-barrelled 37 mm; Finnish three-colour camouflage
  function vickers6t() {
    const paint = finnPaint();
    const g = new T.Group(), W = 0.17, L = 0.33;
    g.add(at(box(L * 0.9, 0.045, W * 0.56, paint), 0, 0.054, 0));
    g.add(at(frustum({ x0: -0.16, x1: 0.15, w: W * 1.0 }, { x0: -0.155, x1: 0.125, w: W * 0.94 }, 0.074, 0.11, paint), 0, 0, 0));
    for (const s of [-1, 1]) {
      const z = s * W * 0.42;
      g.add(trackRun(L * 0.92, 0.046, 0.03, 0.028, z));
      for (let b = 0; b < 2; b++) {
        g.add(at(box(0.07, 0.012, 0.006, paint), -0.06 + b * 0.12, 0.04, z + s * 0.016));
        for (const wx of [-0.03, -0.01, 0.01, 0.03]) roadWheels(g, 1, -0.06 + b * 0.12 + wx, 0, 0.018, z, 0.011, 0.022, M.steel);
      }
      for (let r = 0; r < 4; r++) g.add(at(wheel(0.005, 0.012, M.steel), -0.1 + r * 0.068, 0.052, z));
      g.add(at(sprocket(0.017, 0.026, paint), 0.15, 0.04, z));
    }
    // The turret overhanging at the back, the long 37 mm
    g.add(at(frustum({ x0: -0.07, x1: 0.04, w: 0.1 }, { x0: -0.066, x1: 0.034, w: 0.092 }, 0.11, 0.15, paint), 0, 0, 0));
    g.add(at(hatch(0.014, paint), -0.03, 0.152, 0.01));
    g.add(at(box(0.012, 0.022, 0.034, paint), 0.046, 0.13, 0));
    g.add(at(cyl(0.004, 0.0048, 0.12, M.steel, 10), 0.11, 0.131, 0, 0, 0, Math.PI / 2));
    return castAll(g);
  }

  // The Bofors 37 mm anti-tank gun (the Finns'): a small, low gun on two spoked wheels, a little shield, a long thin barrel,
  // its crew of three in snowsuits
  function bofors37() {
    const g = new T.Group(), paint = finnPaint();
    for (const s of [-1, 1]) g.add(at(box(0.09, 0.007, 0.007, paint), -0.05, 0.011, s * 0.02, 0, s * 0.3, 0));
    for (const s of [-1, 1]) g.add(at(wheel(0.019, 0.01, M.track), 0.0, 0.019, s * 0.034));
    g.add(at(box(0.005, 0.04, 0.07, paint), 0.01, 0.034, 0, 0, 0, -0.12));
    g.add(at(cyl(0.0032, 0.004, 0.12, M.steel, 10), 0.07, 0.034, 0, 0, 0, Math.PI / 2));
    const gunner = soldier('de', 0, false); gunner.scale.y = 0.75; g.add(at(gunner, -0.025, 0, -0.026, 0, 0, 0));
    const loader = soldier('de', 1, false); loader.scale.y = 0.8; g.add(at(loader, -0.03, 0, 0.03, 0, -0.3, 0));
    const third = soldier('de', -1, false); third.scale.y = 0.72; g.add(at(third, -0.07, 0, 0, 0, 0.2, 0));
    return castAll(g);
  }

  // The Finnish flag on the captain's pole (Steve): white with the blue cross, set off towards the pole
  function finnishFlag(flag) {
    const white = mat('#f4f4f0', 0.8), blue = mat('#173c84', 0.8);
    flag.add(at(box(0.07, 0.045, 0.002, white), 0.035, 0, 0));
    flag.add(at(box(0.07, 0.011, 0.003, blue), 0.035, 0, 0));
    flag.add(at(box(0.011, 0.045, 0.003, blue), 0.025, 0, 0));
  }

  // ---------- Kursk, July 1943 (Steve, 2026-11-16) ----------

  // The Tiger I: the big box hull with its overhanging superstructure and upright plates, the interleaved road wheels, the
  // wide rounded turret with its flat mantlet and the long 8.8 cm with its muzzle brake; dark yellow with bands. Front +x
  function tiger1() {
    const paint = camoPaint();
    const g = new T.Group(), W = 0.23, L = 0.44;
    g.add(at(box(L * 0.9, 0.05, W * 0.6, paint), 0, 0.06, 0));
    // The superstructure: upright slabs out over the tracks, a short sloped glacis, the driver's visor block
    g.add(at(frustum({ x0: -0.22, x1: 0.18, w: W * 1.04 }, { x0: -0.215, x1: 0.17, w: W * 1.02 }, 0.085, 0.152, paint), 0, 0, 0));
    g.add(at(frustum({ x0: 0.17, x1: 0.225, w: W * 0.66 }, { x0: 0.17, x1: 0.19, w: W * 0.66 }, 0.06, 0.1, paint), 0, 0, 0));
    g.add(at(box(0.01, 0.02, 0.04, paint), 0.185, 0.14, 0.045));
    g.add(at(sphere(0.008, paint, 10, 8), 0.182, 0.135, -0.05));
    for (const s of [-1, 1]) {
      const z = s * W * 0.4;
      g.add(trackRun(L * 0.88, 0.07, 0.054, 0.038, z));
      for (let k = 0; k < 8; k++) {
        const outer = k % 2 === 0;
        g.add(at(wheel(0.03, 0.012, paint), -0.165 + k * 0.047, 0.04, z + s * (outer ? 0.02 : 0.004)));
        g.add(at(wheel(0.011, 0.014, M.steel), -0.165 + k * 0.047, 0.04, z + s * (outer ? 0.022 : 0.006)));
      }
      g.add(at(sprocket(0.026, 0.04, paint), 0.2, 0.06, z));
      g.add(at(wheel(0.024, 0.035, M.steel), -0.2, 0.06, z));
    }
    // The wide turret, round at the back and sides, the flat mantlet, the cupola, the long 8.8 cm
    const tur = cyl(0.075, 0.078, 0.055, paint, 24); tur.scale.set(1.05, 1, 0.95);
    g.add(at(tur, -0.015, 0.18, 0));
    g.add(at(box(0.03, 0.048, 0.1, paint), 0.065, 0.18, 0));
    g.add(at(cyl(0.019, 0.021, 0.02, paint, 16), -0.05, 0.217, 0.035));
    g.add(at(cyl(0.007, 0.0088, 0.3, M.steel, 14), 0.225, 0.182, 0, 0, 0, Math.PI / 2));
    g.add(at(cyl(0.013, 0.013, 0.02, M.steel, 14), 0.385, 0.182, 0, 0, 0, Math.PI / 2));
    // Smoke dischargers on the turret front corners, crosses on the hull
    for (const s of [-1, 1]) g.add(at(cyl(0.005, 0.005, 0.016, M.steel, 8), 0.04, 0.205, s * 0.06, 0, 0, Math.PI / 2 - 0.5));
    for (const s of [-1, 1]) g.add(at(crossMesh(0.024), -0.12, 0.12, s * (W * 0.52 + 0.002), 0, s > 0 ? 0 : Math.PI, 0));
    return castAll(g);
  }

  // The Ferdinand: the Porsche Tiger's long hull, the engines in the middle, and the great boxy casemate right at the back
  // with the very long 8.8 cm reaching far out over the front; six big road wheels in pairs a side. Front +x. Long: 3 by 2
  function ferdinand() {
    const paint = camoPaint();
    const inner = new T.Group(), g = inner, W = 0.23, L = 0.52;
    g.add(at(box(L * 0.9, 0.05, W * 0.6, paint), 0, 0.06, 0));
    g.add(at(frustum({ x0: -0.26, x1: 0.24, w: W * 1.02 }, { x0: -0.255, x1: 0.2, w: W }, 0.085, 0.13, paint), 0, 0, 0));
    // The casemate at the back: tall, its plates leaning in a little
    g.add(at(frustum({ x0: -0.25, x1: 0.02, w: W * 0.98 }, { x0: -0.24, x1: -0.01, w: W * 0.86 }, 0.13, 0.225, paint), 0, 0, 0));
    for (const s of [-1, 1]) {
      const z = s * W * 0.4;
      g.add(trackRun(L * 0.9, 0.07, 0.054, 0.038, z));
      for (let k = 0; k < 6; k++) roadWheels(g, 1, -0.2 + k * 0.08, 0, 0.04, z, 0.03, 0.03, paint);
      g.add(at(sprocket(0.027, 0.042, paint), -0.24, 0.06, z));
      g.add(at(wheel(0.024, 0.036, M.steel), 0.24, 0.06, z));
    }
    // The mantlet on the casemate's front and the very long gun over the whole front of the hull
    g.add(at(box(0.024, 0.05, 0.07, paint), 0.03, 0.18, 0));
    g.add(at(cyl(0.0075, 0.0095, 0.42, M.steel, 14), 0.25, 0.18, 0, 0, 0, Math.PI / 2));
    for (const dx of [0.46, 0.476]) g.add(at(cyl(0.013, 0.013, 0.013, M.steel, 14), dx, 0.18, 0, 0, 0, Math.PI / 2));
    for (const s of [-1, 1]) g.add(at(crossMesh(0.024), -0.12, 0.17, s * (W * 0.47 + 0.002), 0, s > 0 ? 0 : Math.PI, 0));
    inner.scale.setScalar(1.08);
    const outer = new T.Group();
    outer.add(inner);
    return castAll(outer);
  }

  // The T-70: a small light tank, five road wheels a side, a sloped hull, the little one-man turret off to the left with
  // its 45 mm; Soviet green. Front +x
  function t70() {
    const paint = sovietPaint();
    const g = new T.Group(), W = 0.16, L = 0.3;
    g.add(at(box(L * 0.88, 0.042, W * 0.56, paint), 0, 0.052, 0));
    g.add(at(frustum({ x0: -0.15, x1: 0.16, w: W * 1.02 }, { x0: -0.14, x1: 0.08, w: W * 0.92 }, 0.072, 0.11, paint), 0, 0, 0));
    for (const s of [-1, 1]) {
      const z = s * W * 0.42;
      g.add(trackRun(L * 0.92, 0.046, 0.03, 0.028, z));
      roadWheels(g, 5, -0.11, 0.055, 0.024, z, 0.02, 0.026, M.steel);
      g.add(at(sprocket(0.017, 0.026, paint), 0.14, 0.04, z));
    }
    g.add(at(frustum({ x0: -0.04, x1: 0.04, w: 0.075 }, { x0: -0.034, x1: 0.03, w: 0.062 }, 0.11, 0.145, paint), 0, 0, 0.015));
    g.add(at(box(0.012, 0.02, 0.03, paint), 0.046, 0.128, 0.015));
    g.add(at(cyl(0.0042, 0.005, 0.1, M.steel, 10), 0.1, 0.129, 0.015, 0, 0, Math.PI / 2));
    for (const s of [-1, 1]) g.add(at(box(0.024, 0.01, 0.002, mat('#e8e4d8', 0.8)), 0.0, 0.13, 0.015 + s * 0.032));
    return castAll(g);
  }

  // The KV-1: the heavy tank the KV-2 was built on, the same long boxy hull and six road wheels a side with return
  // rollers, its own big welded turret with the 76 mm; Soviet green. Front +x
  function kv1() {
    const paint = sovietPaint();
    const g = new T.Group(), W = 0.21, L = 0.4;
    g.add(at(box(L * 0.92, 0.05, W * 0.64, paint), 0, 0.06, 0));
    g.add(at(profile([[-0.2, 0.085], [0.16, 0.085], [0.205, 0.065], [0.205, 0.085], [0.17, 0.12], [-0.19, 0.12], [-0.2, 0.105]], W, paint, 0.004), 0, 0, 0));
    for (const s of [-1, 1]) {
      const z = s * W * 0.43;
      g.add(trackRun(L * 0.95, 0.05, 0.042, 0.03, z));
      for (let k = 0; k < 6; k++) g.add(at(wheel(0.024, 0.03, M.steel), -0.15 + k * 0.06, 0.028, z));
      for (let k = 0; k < 3; k++) g.add(at(wheel(0.008, 0.02, M.steel), -0.1 + k * 0.09, 0.056, z));
      g.add(at(sprocket(0.024, 0.034, paint), -0.19, 0.04, z));
      g.add(at(wheel(0.022, 0.034, M.steel), 0.19, 0.04, z));
    }
    // The welded turret, wide and low with a sloped front, its overhanging back, the 76 mm in its mantlet
    g.add(at(frustum({ x0: -0.085, x1: 0.06, w: 0.14 }, { x0: -0.075, x1: 0.045, w: 0.12 }, 0.12, 0.172, paint), 0, 0, 0));
    g.add(at(box(0.02, 0.034, 0.05, paint), 0.07, 0.146, 0));
    g.add(at(cyl(0.0058, 0.0072, 0.14, M.steel, 12), 0.15, 0.147, 0, 0, 0, Math.PI / 2));
    g.add(at(hatch(0.016, paint), -0.03, 0.174, 0.02));
    for (const s of [-1, 1]) g.add(at(box(0.04, 0.014, 0.002, mat('#e8e4d8', 0.8)), -0.01, 0.15, s * 0.062));
    return castAll(g);
  }

  // A fuzzy pine (Steve, 2026-11-16: fuzzier pine trees): four tiers, each a cone ringed with little tufts of needles
  // sticking out and drooping, so the outline is ragged, not smooth; snow lying in patches on the tiers
  function fuzzyPine(seed, size = 1) {
    const g = new T.Group(), R = seeded(seed * 3 + 11);
    if (!M.pine) { M.pine = mat('#2f4630', 0.9, 0); M.snowCap = mat('#eef2f4', 0.85, 0); }
    if (!M.pineDark) M.pineDark = mat('#263b27', 0.95, 0);
    g.add(at(cyl(0.005 * size, 0.008 * size, 0.06 * size, M.wood, 6), 0, 0.03 * size, 0));
    for (let k = 0; k < 4; k++) {
      const r = (0.056 - k * 0.011) * size, h = (0.07 - k * 0.008) * size, y = (0.04 + k * 0.045) * size;
      g.add(at(new T.Mesh(new T.ConeGeometry(r * 0.8, h, 7), k % 2 ? M.pine : M.pineDark), 0, y + h / 2, 0));
      // The tufts round the tier's rim, pointing out and a little down
      const tufts = 7 - k;
      for (let t = 0; t < tufts; t++) {
        const a = (t / tufts) * Math.PI * 2 + R() * 0.6;
        const tuft = new T.Mesh(new T.ConeGeometry(r * 0.32, r * 0.9, 5), R() < 0.5 ? M.pine : M.pineDark);
        // (a cone points up its y; laid over to point outward and droop)
        tuft.rotation.set(0, 0, 0);
        tuft.geometry.rotateZ(-Math.PI / 2 - 0.35);
        g.add(at(tuft, Math.cos(a) * r * 0.62, y + h * 0.28, Math.sin(a) * r * 0.62, 0, -a, 0));
      }
      // Snow in patches on the tier
      for (let s = 0; s < 3; s++) {
        const a = R() * Math.PI * 2, d = r * (0.2 + R() * 0.35);
        const blob = sphere(r * (0.22 + R() * 0.12), M.snowCap, 6, 4); blob.scale.y = 0.45;
        g.add(at(blob, Math.cos(a) * d, y + h * (0.45 + R() * 0.2), Math.sin(a) * d));
      }
    }
    return castAll(g);
  }

  // Where a forest field's pines stand (Steve, 2026-11-16: they hid the men too much). look: 'now' a dozen or so all over;
  // 'A' on the lines between the nine areas, so a man standing in the middle of an area is seen between them; 'B' the
  // same, fewer and smaller; 'C' round the edge of the field and along the middle lines, the middle area left clear.
  // Each [x, z, size], x and z from 0 to 1 across the field
  function forestLayout(seed, look = 'now') {
    const R = seeded(seed * 7 + 5), out = [];
    if (look === 'now') {
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        if (R() < 0.2) continue;
        out.push([0.12 + i * 0.25 + (R() - 0.5) * 0.12, 0.12 + j * 0.25 + (R() - 0.5) * 0.12, 1.1 + R() * 0.4]);
      }
      return out;
    }
    // The lines between the areas: thirds of the field, and its edges
    const lines = [0.04, 1 / 3, 2 / 3, 0.96];
    for (const x of lines) for (const z of lines) {
      const edge = x < 0.1 || x > 0.9 || z < 0.1 || z > 0.9;
      if (look === 'B' && R() < 0.35) continue;
      if (look === 'C' && !edge && R() < 0.5) continue;
      if (look !== 'C' && R() < 0.12) continue;
      const size = look === 'B' ? 0.85 + R() * 0.25 : 1.05 + R() * 0.35;
      out.push([x + (R() - 0.5) * 0.06, z + (R() - 0.5) * 0.06, size]);
    }
    return out;
  }

  // A feathery pine (Steve, 2026-11-16: much more feathery): three crossed upright cards, each painted with a pine's
  // drooping boughs of fine needles, cut out round their outline (alphaTest), snow along the tops of the boughs. look:
  // 'D' dense boughs to the ground; 'E' the lower boughs sparse, so men show through; 'F' tall and slim, like a spruce
  const featherMats = {};
  function featherMaterial(look) {
    if (featherMats[look]) return featherMats[look];
    const R = seeded(look.charCodeAt(0) * 7);
    const c = document.createElement('canvas'); c.width = 256; c.height = 512;
    const g2 = c.getContext('2d');
    // G and H (Steve: E, but a bit taller like F, and more open and feathery): longer, finer needles, gaps between the
    // boughs all the way up, H more open still
    const airy = look === 'G' || look === 'H';
    const slim = look === 'F' ? 0.72 : airy ? 0.9 : 1, open = look === 'E' || airy;
    const gaps = look === 'H' ? 0.5 : look === 'G' ? 0.35 : 0.55, gapsFrom = airy ? 0.2 : 0.55;
    // The trunk
    g2.strokeStyle = '#4a3423'; g2.lineWidth = 7;
    g2.beginPath(); g2.moveTo(128, 505); g2.lineTo(128, 30); g2.stroke();
    // The boughs, top to bottom, wider as they go down, each drooping out from the trunk with fine needles along it
    const greens = ['#1f3a24', '#2a4a2c', '#335a34', '#24412a', '#3c6440'];
    for (let y = 34; y < 470; y += 7 + R() * 4) {
      const down = (y - 30) / 440;
      // Sparse lower boughs: every other one left out, and the rest shorter
      if (open && down > gapsFrom && R() < gaps) continue;
      const reach = (12 + down * 106) * slim * (open && !airy && down > 0.55 ? 0.8 : 1) * (0.85 + R() * 0.3);
      for (const s of [-1, 1]) {
        const ex = 128 + s * reach, ey = y + reach * (0.32 + R() * 0.15);
        g2.strokeStyle = '#2d2a1c'; g2.lineWidth = 2;
        g2.beginPath(); g2.moveTo(128, y); g2.quadraticCurveTo(128 + s * reach * 0.55, y - 4, ex, ey); g2.stroke();
        // The needles: short strokes off the bough, pointing out and down
        const n = Math.round(reach / 2.2);
        for (let k = 0; k < n; k++) {
          const f = k / n, bx = 128 + s * reach * f, by = y + (ey - y) * f * f - 3 * (1 - f) * f * 4;
          g2.strokeStyle = greens[Math.floor(R() * greens.length)]; g2.lineWidth = airy ? 1.1 : 1.6;
          for (const t of [-1, 1]) {
            const len = (airy ? 9 + R() * 12 : 6 + R() * 8) * (1 - f * 0.4);
            g2.beginPath(); g2.moveTo(bx, by); g2.lineTo(bx + s * len * 0.5, by + t * len * 0.45 + len * 0.55); g2.stroke();
          }
        }
        // Snow lying along the top of the bough, in patches
        g2.strokeStyle = 'rgba(240,244,246,0.95)'; g2.lineWidth = 3;
        for (let k = 0; k < 3; k++) {
          const f0 = 0.15 + R() * 0.6, f1 = Math.min(1, f0 + 0.12 + R() * 0.15);
          g2.beginPath();
          g2.moveTo(128 + s * reach * f0, y + (ey - y) * f0 * f0 - 3);
          g2.lineTo(128 + s * reach * f1, y + (ey - y) * f1 * f1 - 3);
          g2.stroke();
        }
      }
    }
    const tex = new T.CanvasTexture(c);
    tex.encoding = T.sRGBEncoding;
    tex.anisotropy = 8;
    const m = new T.MeshStandardMaterial({ map: tex, alphaTest: 0.5, side: T.DoubleSide, roughness: 0.95 });
    // Its shadow cut out the same way, not a square card
    m.userData.depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: tex, alphaTest: 0.5 });
    featherMats[look] = m;
    return m;
  }
  function featherPine(seed, size = 1, look = 'D') {
    const g = new T.Group(), R = seeded(seed * 5 + 3);
    const m = featherMaterial(look);
    const tall = (look === 'F' || look === 'G' || look === 'H' ? 0.3 : 0.26) * size, wide = tall * (look === 'F' ? 0.5 : 0.52);
    const turn = R() * Math.PI;
    for (let k = 0; k < 3; k++) {
      const card = new T.Mesh(new T.PlaneGeometry(wide, tall), m);
      card.customDepthMaterial = m.userData.depth;
      g.add(at(card, 0, tall / 2, 0, 0, turn + k * Math.PI / 3, 0));
    }
    return castAll(g);
  }

  // A box with sloping faces: its bottom and top each a rectangle (x0 to x1 along, w across), at heights y0 and y1. For
  // armour plates that lean in: a casemate's sloped front, back and sides
  function frustum(bottom, top, y0, y1, m) {
    const geo = new T.BoxGeometry(1, 1, 1);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      // Each corner of the unit box moved to its corner of the bottom or the top
      const up = pos.getY(i) > 0;
      const d = up ? top : bottom;
      pos.setXYZ(i, pos.getX(i) < 0 ? d.x0 : d.x1, up ? y1 : y0, pos.getZ(i) * d.w);
    }
    geo.computeVertexNormals();
    return new T.Mesh(geo, m);
  }

  // The StuG III Ausf. F (Steve picked it, 2026-11-15: the Germans' round 3 reinforcement at Stalingrad): the Panzer III's
  // running gear under a casemate with no turret, the long 7.5 cm StuK 40 with its muzzle brake out of the front a little
  // right of the middle. Front +x. look (Steve: it looked as if it had a turret; options to pick from):
  // 'now' the first one, a narrow, tall casemate; 'A' a sloped wedge, full width over the tracks; 'B' the Ausf. F's boxy
  // casemate, full width, steep sides, the stepped front with the driver's visor; 'C' as A, with a rounded cast mantlet
  // and side skirts. Steve picked C (2026-11-15); tools/stug-variants.html shows all four
  function stug3(look = 'C') {
    const paint = M.panzerGrey;
    const g = new T.Group(), W = 0.18, L = 0.36;
    g.add(at(box(0.34, 0.05, W * 0.6, paint), 0, 0.06, 0));
    g.add(at(profile([[-0.18, 0.085], [0.155, 0.085], [0.18, 0.1], [0.16, 0.112], [-0.18, 0.112]], W, paint, 0.004), 0, 0, 0));
    for (const s of [-1, 1]) {
      const z = s * W * 0.42;
      g.add(trackRun(L * 0.9, 0.05, 0.033, 0.03, z));
      for (let k = 0; k < 6; k++) g.add(at(wheel(0.02, 0.025, M.steel), -0.125 + k * 0.05, 0.024, z));
      for (let k = 0; k < 3; k++) g.add(at(wheel(0.006, 0.015, M.steel), -0.08 + k * 0.07, 0.055, z));
      g.add(at(sprocket(0.02, 0.03, paint), 0.165, 0.045, z));
      g.add(at(wheel(0.017, 0.03, M.steel), -0.165, 0.04, z));
    }
    // Where the gun comes out (along, up, across) and how far the casemate's roof reaches
    let gun = { x: 0.1, y: 0.134, z: -0.012 }, roofY = 0.16, hatchX = -0.02;
    if (look === 'now') {
      for (const s of [-1, 1]) g.add(at(box(0.07, 0.022, 0.026, paint), -0.06, 0.124, s * 0.072));
      g.add(at(profile([[-0.07, 0], [0.09, 0], [0.11, 0.022], [0.075, 0.048], [-0.07, 0.048]], 0.12, paint, 0.004), 0, 0.112, 0));
      g.add(at(box(0.026, 0.03, 0.036, paint), 0.1, 0.134, -0.012));
    } else if (look === 'B') {
      // Boxy: full width over the track guards, steep sides, the front plate leaning back a little; the driver's visor
      // block standing proud on the left of the front, the gun's square mantlet on the right
      g.add(at(frustum({ x0: -0.1, x1: 0.13, w: W * 1.04 }, { x0: -0.09, x1: 0.105, w: W * 0.9 }, 0.112, 0.158, paint), 0, 0, 0));
      g.add(at(box(0.024, 0.026, 0.05, paint), 0.12, 0.132, 0.045));
      g.add(at(box(0.004, 0.006, 0.03, M.black), 0.133, 0.14, 0.045));
      g.add(at(box(0.03, 0.032, 0.05, paint), 0.12, 0.134, -0.03));
      gun = { x: 0.13, y: 0.135, z: -0.03 };
      roofY = 0.158;
      // A long stowage bin across the back of the casemate
      g.add(at(box(0.03, 0.02, W * 0.8, paint), -0.11, 0.124, 0));
    } else {
      // A wedge: full width over the track guards, the front sloping far back, the sides leaning in, a flat low roof
      g.add(at(frustum({ x0: -0.09, x1: 0.15, w: W * 1.04 }, { x0: -0.075, x1: 0.06, w: W * 0.72 }, 0.112, 0.155, paint), 0, 0, 0));
      roofY = 0.155;
      if (look === 'C') {
        // The rounded cast mantlet (the 'pig's head') on the sloped front, and side skirts over the running gear
        const pig = sphere(0.024, paint, 14, 10);
        pig.scale.set(1.2, 0.85, 1);
        g.add(at(pig, 0.105, 0.134, -0.012));
        gun = { x: 0.12, y: 0.134, z: -0.012 };
        for (const s of [-1, 1]) {
          for (let k = 0; k < 4; k++) g.add(at(box(0.07, 0.04, 0.003, paint), -0.105 + k * 0.072, 0.07, s * (W / 2 + 0.012), 0, 0, 0));
          for (const x of [-0.12, 0, 0.12]) g.add(at(box(0.003, 0.004, 0.012, M.steel), x, 0.09, s * (W / 2 + 0.006)));
        }
      } else {
        // A square mantlet box sitting on the slope
        g.add(at(box(0.03, 0.03, 0.04, paint), 0.1, 0.134, -0.012));
        gun = { x: 0.115, y: 0.134, z: -0.012 };
      }
    }
    // The long 7.5 cm with its muzzle brake
    g.add(at(cyl(0.0048, 0.006, 0.17, M.steel, 12), gun.x + 0.085, gun.y + 0.002, gun.z, 0, 0, Math.PI / 2));
    g.add(at(cyl(0.0085, 0.0085, 0.016, M.steel, 12), gun.x + 0.175, gun.y + 0.002, gun.z, 0, 0, Math.PI / 2));
    // The commander's hatch and his scissor periscope, the loader's hatch, on the roof
    g.add(at(cyl(0.014, 0.014, 0.008, paint, 12), hatchX, roofY + 0.003, 0.025));
    g.add(at(box(0.004, 0.022, 0.004, M.steel), hatchX + 0.01, roofY + 0.015, 0.025));
    g.add(at(box(0.03, 0.006, 0.026, paint), hatchX - 0.01, roofY + 0.002, -0.025));
    for (const s of [-1, 1]) g.add(at(crossMesh(0.02), -0.02, 0.1, s * (W / 2 + (look === 'C' ? 0.014 : 0.002)), 0, s > 0 ? 0 : Math.PI, 0));
    return castAll(g);
  }

  // The Sd.Kfz. 231 (8-rad) (Steve: its turret further forward than the Puma's): the long eight-wheeled hull, the turret
  // well forward with its 2 cm gun, the bed-frame aerial over the back
  function sdkfz231() {
    const paint = M.panzerGrey;
    const g = new T.Group(), W = 0.18;
    g.add(at(profile([[-0.21, 0.07], [-0.16, 0.045], [0.16, 0.045], [0.215, 0.075], [0.15, 0.115], [-0.16, 0.115]], W * 0.78, paint, 0.004), 0, 0, 0));
    for (const s of [-1, 1]) {
      const z = s * W * 0.43;
      g.add(at(box(0.27, 0.03, 0.03, paint), 0, 0.085, z));
      for (const x of [-0.135, -0.055, 0.055, 0.135]) {
        g.add(at(wheel(0.03, 0.028, M.black), x, 0.03, z));
        g.add(at(wheel(0.014, 0.03, M.steel), x, 0.03, z));
      }
    }
    // The turret, well forward, and its short 2 cm gun with the machine gun beside it
    g.add(at(profile([[-0.045, 0], [0.042, 0], [0.036, 0.036], [-0.04, 0.038]], 0.09, paint, 0.004), 0.07, 0.115, 0));
    g.add(at(cyl(0.004, 0.0045, 0.09, M.steel, 10), 0.155, 0.135, -0.006, 0, 0, Math.PI / 2));
    g.add(at(cyl(0.0026, 0.0026, 0.04, M.steel, 6), 0.13, 0.132, 0.01, 0, 0, Math.PI / 2));
    // The bed-frame aerial on its four posts, over the back of the hull
    for (const s of [-1, 1]) {
      g.add(at(box(0.2, 0.004, 0.004, M.steel), -0.08, 0.17, s * 0.06));
      for (const x of [-0.17, 0.01]) g.add(at(cyl(0.0018, 0.0018, 0.055, M.steel, 4), x, 0.143, s * 0.06));
    }
    g.add(at(box(0.004, 0.004, 0.12, M.steel), -0.18, 0.17, 0));
    for (const s of [-1, 1]) g.add(at(crossMesh(0.018), -0.07, 0.085, s * (W * 0.43 + 0.017), 0, s > 0 ? 0 : Math.PI, 0));
    return castAll(g);
  }

  // A lorry (Steve: the men come in on lorries): the cab and bonnet at the front, the load bed with its canvas tilt
  // behind, open at the back for the men to jump down
  function lorry() {
    const paint = britishPaint();
    const g = new T.Group();
    g.add(at(box(0.4, 0.02, 0.1, M.black), 0, 0.05, 0));
    for (const s of [-1, 1]) {
      for (const x of [0.14, -0.1, -0.15]) g.add(at(wheel(0.03, 0.026, M.black), x, 0.03, s * 0.068));
      g.add(at(box(0.07, 0.006, 0.034, paint), 0.14, 0.066, s * 0.068));
    }
    // The bonnet, the cab and its windscreen
    g.add(at(box(0.08, 0.05, 0.1, paint), 0.16, 0.085, 0));
    g.add(at(box(0.07, 0.085, 0.13, paint), 0.09, 0.1, 0));
    g.add(at(box(0.003, 0.03, 0.11, M.glass), 0.126, 0.125, 0));
    for (const s of [-1, 1]) g.add(at(box(0.04, 0.025, 0.003, M.glass), 0.09, 0.125, s * 0.066));
    // The load bed, its sides, and the canvas tilt with a flat roof (Steve), a seam along its top edges
    g.add(at(box(0.24, 0.02, 0.15, paint), -0.07, 0.07, 0));
    for (const s of [-1, 1]) g.add(at(box(0.24, 0.03, 0.006, paint), -0.07, 0.095, s * 0.075));
    g.add(at(box(0.24, 0.075, 0.15, M.canvas), -0.07, 0.1475, 0));
    for (const s of [-1, 1]) g.add(at(box(0.242, 0.004, 0.004, M.khaki), -0.07, 0.185, s * 0.074));
    // The open back, dark inside
    g.add(at(box(0.003, 0.07, 0.13, M.black), -0.191, 0.145, 0));
    return castAll(g);
  }

  // A Royal Navy destroyer (Steve: broadside on to the shore): long and narrow along z, the bow to the north, the bridge,
  // two funnels, four turrets with their guns trained on the shore (+x), a mast, the boot-topping red at the waterline
  function destroyer() {
    britishPaint();
    const g = new T.Group(), L = 1.6, B = 0.26;
    g.add(at(box(B * 1.02, 0.014, L, M.redLead), 0, 0.007, 0));
    g.add(at(box(B, 0.06, L, M.navy), 0, 0.04, 0));
    // The bow, coming to a point, and the round stern
    const bow = box(B * 0.72, 0.068, B * 0.72, M.navy);
    g.add(at(bow, 0, 0.042, -L / 2, 0, Math.PI / 4, 0));
    g.add(at(cyl(B / 2, B / 2, 0.06, M.navy, 20), 0, 0.04, L / 2));
    g.add(at(box(B * 0.96, 0.004, L * 0.98, M.navyDark), 0, 0.072, 0));
    // The bridge and its top, the mast behind it
    g.add(at(box(0.15, 0.09, 0.17, M.navy), 0, 0.115, -0.38));
    g.add(at(box(0.17, 0.025, 0.11, M.navyDark), 0, 0.17, -0.39));
    g.add(at(cyl(0.006, 0.006, 0.34, M.navyDark, 6), 0, 0.27, -0.28));
    g.add(at(box(0.004, 0.004, 0.12, M.navyDark), 0, 0.38, -0.28));
    // Two funnels, black-topped
    for (const z of [-0.12, 0.08]) {
      g.add(at(cyl(0.035, 0.04, 0.15, M.navy, 14), 0, 0.15, z));
      g.add(at(cyl(0.036, 0.036, 0.02, M.black, 14), 0, 0.23, z));
    }
    // Four gun turrets, A and B forward (B raised), X and Y aft, their guns trained on the shore
    for (const [z, y] of [[-0.6, 0.09], [-0.5, 0.115], [0.42, 0.115], [0.6, 0.09]]) {
      g.add(at(box(0.07, 0.04, 0.075, M.navy), 0, y, z));
      g.add(at(cyl(0.005, 0.006, 0.12, M.navyDark, 8), 0.09, y + 0.005, z, 0, 0, Math.PI / 2));
    }
    // Torpedo tubes amidships
    g.add(at(cyl(0.012, 0.012, 0.14, M.navyDark, 8), 0, 0.088, 0.25, 0, 0, Math.PI / 2));
    return castAll(g);
  }

  // A battleship (Steve: the Americans' guns at the Normandy beach): bigger than the destroyer, broadside on to the shore,
  // three big triple turrets trained on it, a tall bridge tower and one wide funnel
  function battleship() {
    britishPaint();
    if (!M.usNavy) M.usNavy = mat('#6b7378', 0.6, 0.3);
    const g = new T.Group(), L = 1.7, B = 0.36;
    g.add(at(box(B * 1.02, 0.016, L, M.redLead), 0, 0.008, 0));
    g.add(at(box(B, 0.08, L, M.usNavy), 0, 0.05, 0));
    g.add(at(box(B * 0.72, 0.088, B * 0.72, M.usNavy), 0, 0.052, -L / 2, 0, Math.PI / 4, 0));
    g.add(at(cyl(B / 2, B / 2, 0.08, M.usNavy, 20), 0, 0.05, L / 2));
    g.add(at(box(B * 0.96, 0.004, L * 0.98, M.navyDark), 0, 0.092, 0));
    // The bridge tower in steps, the tripod mast on it, the wide funnel aft of it
    g.add(at(box(0.2, 0.1, 0.26, M.usNavy), 0, 0.14, -0.2));
    g.add(at(box(0.16, 0.08, 0.18, M.usNavy), 0, 0.23, -0.22));
    g.add(at(box(0.12, 0.04, 0.12, M.navyDark), 0, 0.29, -0.23));
    g.add(at(cyl(0.008, 0.008, 0.3, M.navyDark, 6), 0, 0.42, -0.24));
    g.add(at(cyl(0.06, 0.065, 0.16, M.usNavy, 16), 0, 0.17, 0.12));
    g.add(at(cyl(0.061, 0.061, 0.02, M.black, 16), 0, 0.25, 0.12));
    // Three triple turrets: two forward, one aft, the guns trained on the shore (+x)
    for (const [z, y] of [[-0.66, 0.115], [-0.46, 0.14], [0.55, 0.115]]) {
      g.add(at(box(0.12, 0.05, 0.12, M.usNavy), 0, y, z));
      for (const dz of [-0.03, 0, 0.03]) g.add(at(cyl(0.006, 0.008, 0.2, M.navyDark, 8), 0.15, y + 0.008, z + dz, 0, 0, Math.PI / 2));
    }
    // Secondary guns along the sides
    for (const z of [-0.05, 0.3]) for (const s of [-1, 1]) g.add(at(box(0.04, 0.03, 0.05, M.usNavy), s * 0.13, 0.11, z));
    return castAll(g);
  }

  // The little ships (Steve: proper closed-top tugs and cabin cruisers), lying along the shore (z), the bow to the north.
  // seed: which, and its paint, so no two alike
  function tugBoat(seed) {
    britishPaint();
    const g = new T.Group(), L = 0.72, B = 0.28;
    const house = mat(['#e6dfcc', '#7a4a2c', '#c9b48a'][seed % 3], 0.75, 0);
    const funnel = mat(['#c9a13a', '#b23a2a', '#2a2a2a'][seed % 3], 0.7, 0);
    g.add(at(box(B * 1.02, 0.012, L, M.redLead), 0, 0.006, 0));
    g.add(at(box(B, 0.07, L, M.black), 0, 0.04, 0));
    // (the bow and stern level with the hull, and the deck a clear step above them all: Steve, 2026-11-15, the deck
    // flickered where its top was level with the bow's)
    g.add(at(box(B * 0.72, 0.07, B * 0.72, M.black), 0, 0.04, -L / 2, 0, Math.PI / 4, 0));
    g.add(at(cyl(B / 2, B / 2, 0.07, M.black, 18), 0, 0.04, L / 2));
    g.add(at(box(B * 0.95, 0.008, L * 0.95, M.deck || M.canvas), 0, 0.081, 0));
    // The closed deckhouse, the wheelhouse on it with its windows, the big funnel, the mast
    g.add(at(box(0.18, 0.07, 0.32, house), 0, 0.11, 0.02));
    g.add(at(box(0.15, 0.06, 0.12, house), 0, 0.175, -0.08));
    for (const s of [-1, 1]) g.add(at(box(0.002, 0.02, 0.09, M.glass), s * 0.076, 0.185, -0.08));
    g.add(at(box(0.12, 0.02, 0.002, M.glass), 0, 0.185, -0.141));
    g.add(at(cyl(0.04, 0.045, 0.14, funnel, 14), 0, 0.2, 0.09));
    g.add(at(cyl(0.041, 0.041, 0.025, M.black, 14), 0, 0.27, 0.09));
    g.add(at(cyl(0.005, 0.005, 0.24, M.black, 6), 0, 0.24, -0.22));
    // Old tyres hung along the sides as fenders
    for (const s of [-1, 1]) for (const z of [-0.2, 0, 0.2]) {
      const tyre = new T.Mesh(new T.TorusGeometry(0.018, 0.007, 6, 12), M.black);
      g.add(at(tyre, s * (B / 2 + 0.006), 0.05, z, 0, Math.PI / 2, 0));
    }
    return castAll(g);
  }
  function cabinCruiser(seed) {
    britishPaint();
    const g = new T.Group(), L = 0.62, B = 0.24;
    const hull = mat(['#ecebe4', '#2f4f6e', '#e8e2d0'][seed % 3], 0.6, 0.05);
    const trim = mat(['#2d4f7c', '#e9e4d6', '#7c2a24'][seed % 3], 0.6, 0.05);
    const wood = mat('#8a6440', 0.6, 0.05);
    g.add(at(box(B, 0.06, L, hull), 0, 0.035, 0));
    // (each layer a clear step above the one below, so no two tops are level: Steve, 2026-11-15, the deck flickered
    // where it, the trim and the bow all topped out at the same height)
    g.add(at(box(B * 1.01, 0.01, L, trim), 0, 0.07, 0));
    g.add(at(box(B * 0.72, 0.06, B * 0.72, hull), 0, 0.035, -L / 2, 0, Math.PI / 4, 0));
    g.add(at(cyl(B / 2, B / 2, 0.06, hull, 18), 0, 0.035, L / 2));
    g.add(at(box(B * 0.94, 0.008, L * 0.95, wood), 0, 0.081, 0));
    // The closed cabin with a row of windows each side, the raised wheelhouse at its front with a windscreen
    g.add(at(box(0.17, 0.06, 0.34, hull), 0, 0.1, 0.04));
    g.add(at(box(0.18, 0.012, 0.35, wood), 0, 0.136, 0.04));
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) g.add(at(box(0.002, 0.016, 0.045, M.glass), s * 0.086, 0.104, -0.07 + k * 0.075));
    g.add(at(box(0.15, 0.045, 0.1, hull), 0, 0.16, -0.08));
    g.add(at(box(0.13, 0.025, 0.002, M.glass), 0, 0.165, -0.131));
    // A short mast with the ensign at the stern
    g.add(at(cyl(0.003, 0.003, 0.12, wood, 6), 0, 0.12, 0.28));
    g.add(at(box(0.002, 0.025, 0.04, mat('#b8262c', 0.8)), 0, 0.17, 0.3));
    return castAll(g);
  }
  // One of the little ships: a tug or a cabin cruiser
  function littleShip(seed = 1) {
    const n = Math.abs(seed);
    return n % 2 ? tugBoat(Math.floor(n / 2)) : cabinCruiser(Math.floor(n / 2));
  }

  // A strongpoint (Steve: the British are defending): sandbag walls round a field, thickest facing the Germans (east),
  // with gaps to get in and out at the back. Built round the middle of the field
  function strongpoint(seed = 1) {
    britishPaint();
    const g = new T.Group();
    const R = (() => { let a = seed * 9301 + 49297; return () => { a = (a * 233280 + 49297) % 233280; return a / 233280; }; })();
    // A wall of bags: along x or z, from one point, so many bags long and high
    const wall = (x, z, alongX, count, high) => {
      for (let h = 0; h < high; h++) for (let k = 0; k < count; k++) {
        const off = (k + (h % 2 ? 0.5 : 0)) * 0.05 - count * 0.025;
        const bag = box(alongX ? 0.046 : 0.03, 0.02, alongX ? 0.03 : 0.046, M.sandbag);
        g.add(at(bag, x + (alongX ? off : 0), 0.011 + h * 0.019, z + (alongX ? 0 : off), 0, (R() - 0.5) * 0.15, 0));
      }
    };
    // The front, facing east: three bags high, almost the whole field
    wall(0.44, 0, false, 16, 3);
    // The north and south sides: two high, the front half, leaving the back open
    wall(0.22, -0.44, true, 9, 2);
    wall(0.22, 0.44, true, 9, 2);
    return castAll(g);
  }

  // A steel tank trap: three crossed girders, in a loose row across the field
  function tankTrap() {
    const g = new T.Group();
    if (!M.girder) M.girder = mat('#4a3f35', 0.8, 0.4);
    const hedgehog = () => {
      const h = new T.Group();
      for (const [rx, rz] of [[0.6, 0.6], [-0.6, 0.6], [0, -0.85]]) h.add(at(box(0.008, 0.1, 0.012, M.girder), 0, 0.034, 0, rx, 0, rz));
      return h;
    };
    for (const [x, z] of [[-0.3, -0.32], [-0.08, -0.14], [0.2, -0.3], [0.32, 0.06], [-0.28, 0.2], [0.02, 0.3], [0.3, 0.34]]) g.add(at(hedgehog(), x, 0, z, 0, x * 7, 0));
    return castAll(g);
  }

  // A burnt-out wreck on the sand: a blackened landing craft or lorry, slewed round, with bits lying about. Along x
  function hulk(length = 0.8, seed = 0) {
    const g = new T.Group(), R = seeded(seed + 37);
    if (!M.burnt) { M.burnt = mat('#1f1c1a', 1); M.burntRust = mat('#4a2f22', 1); M.burntAsh = mat('#3b3836', 1); }
    const long = length * 0.86, wide = 0.2;
    const body = new T.Group();
    body.add(at(box(long, 0.02, wide, M.burnt), 0, 0.012, 0));
    for (const s of [-1, 1]) body.add(at(box(long, 0.07 + R() * 0.02, 0.012, s > 0 ? M.burntRust : M.burnt), 0, 0.045, s * (wide / 2), (0.1 + R() * 0.2) * s, 0, 0));
    body.add(at(box(0.016, 0.1, wide, M.burntRust), -long / 2, 0.05, 0, 0, 0, 0.15));
    // Its ramp, dropped open and bent
    body.add(at(box(0.012, 0.13, wide * 0.92, M.burntRust), long / 2 + 0.05, 0.03, 0, 0, 0, -1.15 - R() * 0.2));
    g.add(at(body, 0, 0, 0, 0.05 + R() * 0.08, (R() - 0.5) * 0.65, 0.06));
    for (let i = 0; i < 6; i++) g.add(at(box(0.02 + R() * 0.03, 0.006, 0.012 + R() * 0.02, i % 2 ? M.burnt : M.burntAsh), (R() - 0.5) * long, 0.004, (R() - 0.5) * 0.26, 0, R() * 3, 0));
    return castAll(g);
  }

  // The Eiffel Tower (Steve): a thousand thin girders, all one shape so it is one thing to draw. Four legs lean in from the
  // corners of its field and join into a single shaft, with open rings for platforms, so the pieces under it still show
  const EIFFEL_HEIGHT = 2.8;
  function eiffel() {
    const g = new T.Group();
    if (!M.eiffelIron) { M.eiffelIron = mat('#5c4f43', 0.85, 0.15); M.eiffelIron.side = T.DoubleSide; M.eiffelStone = mat('#a39a88', 1); }
    const H = EIFFEL_HEIGHT;
    const out = [];
    // One girder from a to b: a four-sided bar, thick either side of its line
    const girder = (a, b, thick) => {
      const from = new T.Vector3(...a), to = new T.Vector3(...b);
      const along = to.clone().sub(from).normalize();
      const helper = Math.abs(along.y) > 0.9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0);
      const side = new T.Vector3().crossVectors(along, helper).normalize().multiplyScalar(thick);
      const other = new T.Vector3().crossVectors(along, side).normalize().multiplyScalar(thick);
      const corner = (end, s, o) => end.clone().addScaledVector(side, s).addScaledVector(other, o);
      const round = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
      for (let k = 0; k < 4; k++) {
        const [s1, o1] = round[k], [s2, o2] = round[(k + 1) % 4];
        for (const p of [corner(from, s1, o1), corner(from, s2, o2), corner(to, s2, o2), corner(from, s1, o1), corner(to, s2, o2), corner(to, s1, o1)]) out.push(p.x, p.y, p.z);
      }
    };
    // How far the tower reaches from its middle at a height (0 the ground, 1 the top): the curve it is famous for
    const reach = t => 0.49 * Math.exp(-3.4 * t) + 0.004;
    const JOIN = 0.35;     // where the four legs have become one
    const PLATFORMS = [0.17, JOIN];
    // A box frame between two heights: four corner posts, a ring at the top, and crossed bracing on each face.
    // shape(t) gives its four corners at a height, in order round
    const frame = (shape, t1, t2, post, brace) => {
      const low = shape(t1), high = shape(t2);
      for (let k = 0; k < 4; k++) {
        const next = (k + 1) % 4;
        girder(low[k], high[k], post);
        girder(high[k], high[next], brace);
        girder(low[k], high[next], brace);
        girder(low[next], high[k], brace);
      }
    };
    // The legs, one from each corner of the field
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const leg = t => {
        const r = reach(t);
        // Narrowest at the foot, so there is room for the pieces; at the join each leg fills a quarter of the shaft
        const wide = 0.08 + (reach(JOIN) - 0.08) * (t / JOIN);
        const y = t * H;
        return [[sx * r, y, sz * r], [sx * (r - wide), y, sz * r], [sx * (r - wide), y, sz * (r - wide)], [sx * r, y, sz * (r - wide)]];
      };
      const STEPS = 8;
      for (let i = 0; i < STEPS; i++) frame(leg, JOIN * i / STEPS, JOIN * (i + 1) / STEPS, 0.006, 0.0028);
      // Its stone foot
      g.add(at(box(0.11, 0.03, 0.11, M.eiffelStone), sx * 0.43, 0.015, sz * 0.43));
    }
    // The shaft, up to the top
    const shaft = t => { const r = reach(t), y = t * H; return [[r, y, r], [-r, y, r], [-r, y, -r], [r, y, -r]]; };
    const SHAFT_STEPS = 14, TOP = 0.95;
    for (let i = 0; i < SHAFT_STEPS; i++) {
      const t1 = JOIN + (TOP - JOIN) * i / SHAFT_STEPS, t2 = JOIN + (TOP - JOIN) * (i + 1) / SHAFT_STEPS;
      frame(shaft, t1, t2, 0.0055 * (1 - t1 * 0.6), 0.0024);
    }
    // The big arch on each side, between the legs under the first platform
    for (const face of [0, 1, 2, 3]) {
      const point = a => {
        // a runs from one leg to the other
        const t = 0.135 * Math.sin(a * Math.PI) + 0.012;
        const r = reach(t), along = (a * 2 - 1) * (r - 0.05), out2 = r;
        const y = t * H;
        if (face === 0) return [along, y, out2];
        if (face === 1) return [along, y, -out2];
        if (face === 2) return [out2, y, along];
        return [-out2, y, along];
      };
      for (let i = 0; i < 14; i++) girder(point(i / 14), point((i + 1) / 14), 0.0065);
    }
    // The platforms: open rings of girders round the tower
    for (const t of PLATFORMS) {
      const y = t * H, outer = reach(t) + 0.035, inner = reach(t) - 0.03;
      const ring = r => [[r, y, r], [-r, y, r], [-r, y, -r], [r, y, -r]];
      const o = ring(outer), n = ring(inner);
      for (let k = 0; k < 4; k++) {
        const next = (k + 1) % 4;
        girder(o[k], o[next], 0.0095);
        girder(n[k], n[next], 0.006);
        // Cross pieces between the two rings along this side
        for (let i = 0; i <= 8; i++) {
          const f = i / 8;
          const mix = (p, q) => [p[0] + (q[0] - p[0]) * f, y, p[2] + (q[2] - p[2]) * f];
          girder(mix(o[k], o[next]), mix(n[k], n[next]), 0.003);
        }
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(out), 3));
    geometry.computeVertexNormals();
    const iron = new T.Mesh(geometry, M.eiffelIron);
    iron.userData.keep = true;
    g.add(iron);
    // The third platform and the top
    g.add(at(box(reach(0.86) * 2 + 0.05, 0.016, reach(0.86) * 2 + 0.05, M.eiffelIron), 0, 0.86 * H, 0));
    g.add(at(cyl(0.012, reach(TOP) + 0.006, 0.05, M.eiffelIron, 8), 0, TOP * H + 0.025, 0));
    g.add(at(cyl(0.002, 0.005, H * (1 - TOP) - 0.05, M.eiffelIron, 6), 0, TOP * H + 0.05 + (H * (1 - TOP) - 0.05) / 2, 0));
    return castAll(g);
  }

  // A shell crater on the sand (Steve picked option B): a bowl, a raised sandy lip sloping down into a dark scorched
  // bottom, a little uneven all round so no two are alike
  const CRATER_PROFILE = [
    // Out from the middle: how far (times its size), how high, and the colour there
    { r: 0.0, y: 0.02, c: '#241c15' }, { r: 0.45, y: 0.04, c: '#33291f' }, { r: 0.8, y: 0.16, c: '#6b5a42' },
    { r: 1.05, y: 0.36, c: '#b39d76' }, { r: 1.2, y: 0.4, c: '#d4c29e' }, { r: 1.5, y: 0.2, c: '#dccbaa' }, { r: 1.9, y: 0.0, c: '#e6d8bc' },
  ];
  let craterMat = null;
  function crater(seed = 0) {
    const R = seeded(seed + 41);
    const size = 0.06 + R() * 0.05;
    if (!craterMat) craterMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
    // The bowl turned on a lathe: one ring of points for each step of the profile, each ring pushed in and out a little
    const ring = 40, pos = [], col = [], idx = [];
    const bumps = [...Array(6)].map(() => ({ k: 1 + Math.floor(R() * 5), p: R() * 6.28, a: (R() - 0.5) * 0.1 }));
    CRATER_PROFILE.forEach((pt, i) => {
      const colour = new T.Color(pt.c).convertSRGBToLinear();
      for (let j = 0; j <= ring; j++) {
        const ang = j / ring * Math.PI * 2;
        // (the wobble grows towards the rim; the middle stays round)
        const wobble = 1 + bumps.reduce((n, b) => n + b.a * Math.sin(b.k * ang + b.p), 0) * (i / CRATER_PROFILE.length);
        const r = pt.r * size * wobble;
        pos.push(Math.cos(ang) * r, pt.y * size, Math.sin(ang) * r);
        col.push(colour.r, colour.g, colour.b);
      }
    });
    for (let i = 0; i < CRATER_PROFILE.length - 1; i++) {
      for (let j = 0; j < ring; j++) {
        const a = i * (ring + 1) + j, b = a + ring + 1;
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setIndex(idx);
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const bowl = new T.Mesh(geo, craterMat);
    bowl.receiveShadow = true;
    const g = new T.Group();
    g.add(bowl);
    return g;
  }

  // A stretch of the sea wall, along z (Steve: rocky): a bank of rough boulders, big ones at the foot and smaller ones
  // piled on them, in greys and browns, about as high as a hedge bank. seed: so each stretch is piled differently
  function seaWall(length = 1.02, seed = 0) {
    if (!M.rock) M.rock = [mat('#7d776b', 1), mat('#948c7c', 1), mat('#66625a', 1), mat('#8a7a62', 1)];
    const g = new T.Group(), R = seeded(seed * 97 + 13);
    // The core the rocks are piled on, dark, so no gap between them shows through
    g.add(at(box(0.09, 0.06, length, M.rock[2]), 0, 0.03, 0));
    // Rows of rocks along it: at the foot, in the middle, on top
    const rows = [{ y: 0.03, r: 0.042, spread: 0.045 }, { y: 0.07, r: 0.033, spread: 0.03 }, { y: 0.1, r: 0.022, spread: 0.015 }];
    for (const row of rows) {
      for (let z = -length / 2 + row.r * 0.7; z < length / 2 - row.r * 0.5; z += row.r * (1.1 + R() * 0.5)) {
        const r = row.r * (0.7 + R() * 0.55);
        const rock = new T.Mesh(new T.IcosahedronGeometry(r, 0), M.rock[Math.floor(R() * M.rock.length)]);
        // Lumpy, not round: squashed a little each way and turned at random
        rock.scale.set(0.8 + R() * 0.5, 0.65 + R() * 0.35, 0.8 + R() * 0.5);
        g.add(at(rock, (R() - 0.5) * row.spread, row.y + (R() - 0.5) * 0.01, z, R() * 3, R() * 3, R() * 3));
      }
    }
    return mergeParts(castAll(g));
  }

  // Where a tank has driven through the sea wall (Steve: a collapsed section, as a trampled hedge): its boulders tumbled
  // down and spread out low across the gap, along z
  function seaWallRubble(length = 0.5, seed = 0) {
    if (!M.rock) M.rock = [mat('#7d776b', 1), mat('#948c7c', 1), mat('#66625a', 1), mat('#8a7a62', 1)];
    const g = new T.Group(), R = seeded(seed * 89 + 7);
    for (let k = 0; k < 14; k++) {
      const r = 0.016 + R() * 0.02;
      const rock = new T.Mesh(new T.IcosahedronGeometry(r, 0), M.rock[Math.floor(R() * M.rock.length)]);
      rock.scale.set(0.8 + R() * 0.5, 0.5 + R() * 0.3, 0.8 + R() * 0.5);
      // (spread across the gap, further out to either side than the wall stood)
      g.add(at(rock, (R() - 0.5) * 0.22, r * 0.4, (R() - 0.5) * length, R() * 3, R() * 3, R() * 3));
    }
    return mergeParts(castAll(g));
  }

  // A bunker (Steve): a U of concrete, open at the back and to the sky so you can see who is in it. The front (+x) is a thick,
  // tall wall with a slit down it; the sides are thin and low, to show it is the place to hit it. Long along z, two areas of a
  // field. gun: a wider slit, for the PaK 40
  const BUNKER = { deep: 0.38, wide: 0.56, tall: 0.13, low: 0.065, front: 0.055, side: 0.014, sill: 0.035, slitGun: 0.11, slitMg: 0.08 };
  function bunker(gun) {
    const g = new T.Group(), B = BUNKER;
    if (!M.concrete) { M.concrete = mat('#a9a79c', 0.95); M.concreteDark = mat('#6b6a62', 1); M.concreteThin = mat('#8f8d82', 1); }
    const frontX = B.deep / 2 - B.front / 2;
    // The floor
    g.add(at(box(B.deep, 0.006, B.wide, M.concreteDark), 0, 0.003, 0));
    // The front: a sill right across, then a thick wall either side of the slit, with a darker cap
    g.add(at(box(B.front, B.sill, B.wide, M.concrete), frontX, B.sill / 2, 0));
    const slit = gun ? B.slitGun : B.slitMg, length = (B.wide - slit) / 2, height = B.tall - B.sill;
    for (const s of [-1, 1]) {
      const z = s * (slit / 2 + length / 2);
      g.add(at(box(B.front, height, length, M.concrete), frontX, B.sill + height / 2, z));
      g.add(at(box(B.front + 0.012, 0.012, length, M.concreteDark), frontX, B.tall + 0.006, z));
      // The thin low sides
      g.add(at(box(B.deep - B.front, B.low, B.side, M.concreteThin), -B.front / 2, B.low / 2, s * (B.wide / 2 - B.side / 2)));
    }
    return castAll(g);
  }
  // Who is in it, gun through the slit: a PaK 40 and its crew, or an MG team
  function bunkerCrew(gun) {
    const g = new T.Group();
    if (gun) { const pakGun = pak(); pakGun.scale.setScalar(1.35); g.add(at(pakGun, 0, 0, 0)); }
    else { const mgTeam = team('de', 'mg42'); mgTeam.scale.setScalar(2); g.add(at(mgTeam, -0.02, 0, 0)); }
    return castAll(g);
  }
  // ---------- The railway (Steve) ----------

  // A length of track along x, flat on the ground: pale ballast, dark sleepers across it, two steel rails along it
  function trackTex() {
    return canvasTexture(512, 128, (g, w, h) => {
      const R = seeded(59);
      g.fillStyle = '#7b7367';
      g.fillRect(0, 0, w, h);
      for (let k = 0; k < 1400; k++) {
        g.fillStyle = R() < 0.5 ? 'rgba(40,36,30,.3)' : 'rgba(210,200,185,.2)';
        g.fillRect(R() * w, R() * h, 1 + R() * 3, 1 + R() * 3);
      }
      // The sleepers, and the rails with a shine along the top: a little faint against the ballast (Steve), so the yard
      // doesn't shout over the pieces
      for (let i = 0; i < 9; i++) { g.fillStyle = i % 3 ? '#5a4a3d' : '#625142'; g.fillRect((i + 0.25) * (w / 9), 8, w / 9 * 0.42, h - 16); }
      for (const y of [h * 0.26, h * 0.7]) {
        g.fillStyle = '#56565a'; g.fillRect(0, y, w, 8);
        g.fillStyle = '#a3a7ab'; g.fillRect(0, y + 1, w, 3);
      }
    });
  }
  function track(length) {
    if (!M.track2) M.track2 = new T.MeshStandardMaterial({ map: trackTex(), roughness: 0.9 });
    const m = new T.Mesh(new T.PlaneGeometry(length, 0.2), M.track2);
    m.rotation.x = -Math.PI / 2;
    m.receiveShadow = true;
    return m;
  }

  // Where a track ends against a building: a buffer stop
  function bufferStop() {
    const g = new T.Group();
    if (!M.buffer) { M.buffer = mat('#5a2a22', 0.9); M.bufferPad = mat('#2a2a2c', 0.6, 0.3); }
    g.add(at(box(0.016, 0.05, 0.13, M.buffer), 0, 0.025, 0));
    for (const z of [-0.04, 0.04]) g.add(at(box(0.02, 0.012, 0.012, M.bufferPad), 0.014, 0.036, z));
    return castAll(g);
  }

  // What a railway vehicle stands on, along x: a chassis on axles
  function railMaterials() {
    if (M.wagonDark) return;
    M.wagonDark = mat('#26242a', 0.8, 0.3);
    M.wagonVans = ['#6a3d2a', '#5b5f48', '#7a5a34', '#4f4436'].map(c => mat(c, 0.95));
    M.wagonRoof = mat('#8f8c80', 0.95);
    M.coalLump = M.coalLump || mat('#1c1b1d', 1);
    M.tankBody = mat('#3a3d42', 0.6, 0.3);
    M.wheatLoad = mat('#c9a544', 1);
    M.wheatDark = mat('#a5842f', 1);
    M.timberLoad = mat('#8a6a42', 1);
    M.timberEnd = mat('#c7a878', 1);
    M.carriageColours = [['#2f4a38', '#d8d0ba'], ['#5a2a2a', '#d8d0ba'], ['#2d3a52', '#cfc8b4']].map(([body, band]) => [mat(body, 0.8), mat(band, 0.9)]);
    M.carriageGlass = mat('#2a3338', 0.3);
    M.engineBlack = mat('#1f2022', 0.55, 0.45);
    M.engineGreen = mat('#28402f', 0.5, 0.3);
    M.engineRed = mat('#8f2a22', 0.7);
    M.engineBrass = mat('#a88a44', 0.4, 0.6);
  }
  const RAIL = { width: 0.15, floor: 0.035 };
  function addChassis(g, length, axles = 2) {
    railMaterials();
    g.add(at(box(length, 0.014, RAIL.width * 0.8, M.wagonDark), 0, RAIL.floor, 0));
    for (let i = 0; i < axles; i++) {
      const x = axles === 1 ? 0 : -length * 0.34 + (i / (axles - 1)) * length * 0.68;
      for (const z of [-0.055, 0.055]) g.add(at(cyl(0.02, 0.02, 0.008, M.wagonDark, 10), x, 0.02, z, Math.PI / 2, 0, 0));
    }
  }

  // A goods wagon, along x: a closed van, or an open truck loaded with coal, wheat or timber, or a tank. length: along x
  function wagon(length = 0.56, seed = 0, load = 'van') {
    const g = new T.Group(), R = seeded(seed + 17);
    addChassis(g, length);
    const body = length - 0.03, width = RAIL.width, floor = RAIL.floor;
    const colour = M.wagonVans[Math.floor(R() * M.wagonVans.length)];
    if (load === 'tank') {
      // A long drum lying on its side
      g.add(at(cyl(0.056, 0.056, body * 0.96, M.tankBody, 14), 0, floor + 0.062, 0, 0, 0, Math.PI / 2));
      g.add(at(cyl(0.014, 0.014, 0.02, M.tankBody, 8), 0, floor + 0.124, 0));
      return castAll(g);
    }
    if (load === 'van') {
      // Boards, a sliding door each side, a low roof
      g.add(at(box(body, 0.1, width, colour), 0, floor + 0.057, 0));
      g.add(at(box(body + 0.008, 0.012, width + 0.012, M.wagonRoof), 0, floor + 0.113, 0));
      for (const s of [-1, 1]) g.add(at(box(0.07, 0.085, 0.003, M.wagonDark), 0, floor + 0.052, s * (width / 2 + 0.001)));
      return castAll(g);
    }
    // An open truck: low sides, and what it carries
    g.add(at(box(body, 0.05, width, colour), 0, floor + 0.032, 0));
    if (load === 'coal') {
      g.add(at(box(body - 0.016, 0.004, width - 0.016, M.coalLump), 0, floor + 0.056, 0));
      const lumps = Math.round(body / 0.04);
      for (let i = 0; i < lumps; i++) {
        const lump = new T.Mesh(new T.DodecahedronGeometry(0.02 + R() * 0.012), M.coalLump);
        g.add(at(lump, -body / 2 + (i + 0.5) * (body / lumps), floor + 0.066, (R() - 0.5) * 0.08, R(), R(), R()));
      }
    }
    if (load === 'wheat') {
      // Heaped grain, with a darker ridge along it
      g.add(at(box(body - 0.012, 0.03, width - 0.012, M.wheatLoad), 0, floor + 0.065, 0));
      g.add(at(box(body - 0.05, 0.02, width * 0.5, M.wheatDark), 0, floor + 0.086, 0));
      const heaps = Math.round(body / 0.09);
      for (let i = 0; i < heaps; i++) {
        const heap = new T.Mesh(new T.SphereGeometry(0.036, 8, 6), M.wheatLoad);
        heap.scale.y = 0.55;
        g.add(at(heap, -body / 2 + (i + 0.5) * (body / heaps), floor + 0.082, (R() - 0.5) * 0.04));
      }
    }
    if (load === 'timber') {
      // Logs lying along it, pale at the cut ends
      for (const [z, y] of [[-0.044, 0.07], [0, 0.07], [0.044, 0.07], [-0.022, 0.104], [0.022, 0.104]]) {
        g.add(at(cyl(0.02, 0.02, body - 0.01, M.timberLoad, 8), 0, floor + y, z, 0, 0, Math.PI / 2));
        for (const s of [-1, 1]) g.add(at(cyl(0.017, 0.017, 0.003, M.timberEnd, 8), s * (body / 2 - 0.004), floor + y, z, 0, 0, Math.PI / 2));
      }
    }
    return castAll(g);
  }

  // A passenger carriage, along x: a long body in its railway's colours, a band of windows, a curved roof
  function carriage(length = 0.56, seed = 0) {
    const g = new T.Group(), R = seeded(seed + 23);
    addChassis(g, length);
    const body = length - 0.02, width = RAIL.width, floor = RAIL.floor;
    const [colour, band] = M.carriageColours[Math.floor(R() * M.carriageColours.length)];
    g.add(at(box(body, 0.1, width, colour), 0, floor + 0.057, 0));
    g.add(at(box(body + 0.002, 0.03, width + 0.002, band), 0, floor + 0.078, 0));
    // The roof: a low hump
    const roof = cyl(0.082, 0.082, body + 0.006, M.wagonRoof, 14);
    roof.scale.x = 0.34;
    g.add(at(roof, 0, floor + 0.106, 0, 0, 0, Math.PI / 2));
    // Windows along both sides
    const windows = Math.max(2, Math.floor(body / 0.05));
    for (const s of [-1, 1]) {
      for (let i = 0; i < windows; i++) {
        const x = -body / 2 + (i + 0.5) * (body / windows);
        g.add(at(box(body / windows * 0.62, 0.02, 0.003, M.carriageGlass), x, floor + 0.08, s * (width / 2 + 0.002)));
      }
    }
    return castAll(g);
  }

  // A steam engine, along x, chimney towards +x: boiler, chimney and dome, a cab, a tender of coal, big driving wheels
  function engine(length = 0.9, seed = 0) {
    const g = new T.Group(), R = seeded(seed + 29);
    railMaterials();
    const coat = R() < 0.5 ? M.engineBlack : M.engineGreen;
    const floor = RAIL.floor;
    g.add(at(box(length, 0.016, RAIL.width * 0.8, M.wagonDark), 0, floor, 0));
    // The boiler, the front two thirds
    const boilerLong = length * 0.52, boilerX = length * 0.16;
    g.add(at(cyl(0.05, 0.05, boilerLong, coat, 16), boilerX, floor + 0.062, 0, 0, 0, Math.PI / 2));
    g.add(at(cyl(0.052, 0.052, 0.024, M.engineBlack, 16), boilerX + boilerLong / 2, floor + 0.062, 0, 0, 0, Math.PI / 2));
    // Chimney, dome and a brass band
    g.add(at(cyl(0.02, 0.015, 0.05, M.engineBlack, 10), boilerX + boilerLong * 0.4, floor + 0.128, 0));
    g.add(at(cyl(0.024, 0.024, 0.008, M.engineBlack, 10), boilerX + boilerLong * 0.4, floor + 0.154, 0));
    g.add(at(new T.Mesh(new T.SphereGeometry(0.022, 10, 6), M.engineBrass), boilerX - boilerLong * 0.05, floor + 0.112, 0));
    g.add(at(cyl(0.052, 0.052, 0.006, M.engineBrass, 16), boilerX - boilerLong * 0.3, floor + 0.062, 0, 0, 0, Math.PI / 2));
    // The red buffer beam at the front
    g.add(at(box(0.01, 0.022, RAIL.width, M.engineRed), length / 2 - 0.005, floor + 0.004, 0));
    // The cab
    const cabX = boilerX - boilerLong / 2 - 0.05;
    g.add(at(box(0.1, 0.11, RAIL.width, coat), cabX, floor + 0.062, 0));
    g.add(at(box(0.116, 0.008, RAIL.width + 0.012, M.engineBlack), cabX, floor + 0.122, 0));
    for (const s of [-1, 1]) g.add(at(box(0.04, 0.035, 0.003, M.carriageGlass), cabX, floor + 0.086, s * (RAIL.width / 2 + 0.002)));
    // The tender, heaped with coal
    const tenderX = -length / 2 + 0.085;
    g.add(at(box(0.15, 0.07, RAIL.width, coat), tenderX, floor + 0.042, 0));
    g.add(at(box(0.13, 0.008, RAIL.width - 0.02, M.coalLump), tenderX, floor + 0.08, 0));
    for (let i = 0; i < 8; i++) {
      const lump = new T.Mesh(new T.DodecahedronGeometry(0.014 + R() * 0.01), M.coalLump);
      g.add(at(lump, tenderX + (R() - 0.5) * 0.11, floor + 0.09, (R() - 0.5) * 0.09, R(), R(), R()));
    }
    // Wheels: big driving wheels under the boiler, small ones under the tender
    for (const s of [-1, 1]) {
      for (const x of [boilerX + boilerLong * 0.3, boilerX, boilerX - boilerLong * 0.3]) g.add(at(cyl(0.032, 0.032, 0.008, M.engineRed, 14), x, 0.032, s * 0.066, Math.PI / 2, 0, 0));
      for (const x of [tenderX - 0.04, tenderX + 0.04]) g.add(at(cyl(0.02, 0.02, 0.008, M.wagonDark, 10), x, 0.02, s * 0.06, Math.PI / 2, 0, 0));
    }
    return castAll(g);
  }

  // A signal box: a brick base, a glazed cabin all round, and a slate roof
  function signalbox() {
    const g = new T.Group();
    if (!M.boxBrick) { M.boxBrick = mat('#7a4a36', 1); M.boxWood = mat('#b5ad8f', 1); M.boxGlass = mat('#34464c', 0.3); M.boxRoof = mat('#46494f', 0.9); }
    g.add(at(box(0.2, 0.09, 0.16, M.boxBrick), 0, 0.045, 0));
    g.add(at(box(0.2, 0.06, 0.16, M.boxWood), 0, 0.12, 0));
    g.add(at(box(0.204, 0.036, 0.164, M.boxGlass), 0, 0.122, 0));
    for (const s of [-1, 1]) g.add(at(box(0.12, 0.01, 0.12, M.boxRoof), 0, 0.166, s * 0.045, s * 0.5, 0, 0));
    g.add(at(box(0.21, 0.006, 0.17, M.boxRoof), 0, 0.152, 0));
    return castAll(g);
  }

  // A signal: a tall post, a red arm with a white stripe, a lamp, on a small base
  function signal() {
    const g = new T.Group();
    if (!M.signalPost) { M.signalPost = mat('#d8d3c4', 0.8); M.signalArm = mat('#a12a22', 0.7); M.signalStripe = mat('#ece6d6', 0.8); M.signalLamp = mat('#2a2a2c', 0.5, 0.3); }
    g.add(at(box(0.04, 0.012, 0.04, M.signalLamp), 0, 0.006, 0));
    g.add(at(cyl(0.004, 0.006, 0.22, M.signalPost, 8), 0, 0.116, 0));
    g.add(at(box(0.07, 0.016, 0.004, M.signalArm), 0.034, 0.2, 0, 0, 0, -0.18));
    g.add(at(box(0.008, 0.016, 0.005, M.signalStripe), 0.044, 0.198, 0, 0, 0, -0.18));
    g.add(at(box(0.012, 0.016, 0.01, M.signalLamp), 0.004, 0.176, 0));
    return castAll(g);
  }

  // A water tower: an iron drum on four legs, with a hose hanging down
  function watertower() {
    const g = new T.Group();
    if (!M.towerIron) { M.towerIron = mat('#34373a', 0.7, 0.3); M.towerTank = mat('#4d4f4a', 0.8, 0.2); }
    for (const x of [-0.055, 0.055]) for (const z of [-0.055, 0.055]) g.add(at(cyl(0.005, 0.007, 0.13, M.towerIron, 6), x, 0.065, z));
    g.add(at(cyl(0.09, 0.09, 0.07, M.towerTank, 16), 0, 0.165, 0));
    g.add(at(cyl(0.02, 0.095, 0.03, M.towerIron, 16), 0, 0.215, 0));
    g.add(at(cyl(0.006, 0.006, 0.08, M.towerIron, 6), 0.09, 0.09, 0));
    return castAll(g);
  }

  // A coal heap: lumps piled up behind a low wall of sleepers
  function coal(length, seed = 0) {
    const g = new T.Group(), R = seeded(seed + 19);
    if (!M.coalLump) M.coalLump = mat('#1c1b1d', 1);
    if (!M.sleeper) M.sleeper = mat('#3f2e22', 1);
    const heap = cyl(0.03, 0.11, 0.08, M.coalLump, 10);
    g.add(at(heap, 0, 0.04, 0));
    for (let i = 0; i < 12; i++) {
      const lump = new T.Mesh(new T.DodecahedronGeometry(0.012 + R() * 0.012), M.coalLump);
      const a = R() * 6.28, r = R() * 0.09;
      g.add(at(lump, Math.cos(a) * r, 0.03 + R() * 0.05, Math.sin(a) * r, R(), R(), R()));
    }
    for (const s of [-1, 1]) g.add(at(box(0.24, 0.04, 0.012, M.sleeper), 0, 0.02, s * 0.115));
    return castAll(g);
  }

  // ---------- Just to look at (Steve) ----------

  // Normandy cows: pale with brown patches, a head down to graze or up. Built along x. seed: so each differs
  function cow(seed) {
    const g = new T.Group(), R = seeded(seed + 3);
    if (!M.cowPale) { M.cowPale = mat('#e3dccb', 1); M.cowPatch = mat('#6b4a30', 1); M.cowDark = mat('#2c2622', 1); }
    g.add(at(box(0.11, 0.05, 0.05, M.cowPale), 0, 0.06, 0));
    // Brown patches on the flanks and back, each cow its own
    for (let i = 0; i < 3; i++) {
      const size = 0.024 + R() * 0.018;
      g.add(at(box(size, 0.052, 0.052, M.cowPatch), -0.04 + R() * 0.08, 0.061 + (R() - 0.5) * 0.004, 0));
    }
    for (const lx of [-0.04, 0.04]) for (const lz of [-0.018, 0.018]) g.add(at(box(0.01, 0.038, 0.01, M.cowDark), lx, 0.019, lz));
    const grazing = R() < 0.5;
    g.add(at(box(0.036, 0.026, 0.028, M.cowPatch), 0.068, grazing ? 0.03 : 0.082, 0, 0, 0, grazing ? -0.8 : 0.1));
    g.add(at(box(0.012, 0.012, 0.024, M.cowPale), grazing ? 0.082 : 0.09, grazing ? 0.014 : 0.078, 0));
    return castAll(g);
  }

  // A sheep: a woolly body of round lumps, a dark face and legs
  function sheep(seed) {
    const g = new T.Group(), R = seeded(seed + 5);
    if (!M.wool) { M.wool = mat('#ddd6c4', 1); M.sheepDark = mat('#26231f', 1); }
    for (let i = 0; i < 5; i++) {
      const lump = new T.Mesh(new T.SphereGeometry(0.017 + R() * 0.005, 8, 6), M.wool);
      g.add(at(lump, -0.024 + i * 0.012, 0.033 + (R() - 0.5) * 0.006, (R() - 0.5) * 0.012));
    }
    for (const lx of [-0.018, 0.018]) for (const lz of [-0.009, 0.009]) g.add(at(box(0.005, 0.02, 0.005, M.sheepDark), lx, 0.01, lz));
    g.add(at(box(0.016, 0.014, 0.012, M.sheepDark), 0.038, 0.036, 0));
    return castAll(g);
  }

  // A street lamp: a thin iron post, a lantern on top
  function lampPost() {
    const g = new T.Group();
    if (!M.iron) { M.iron = mat('#23272a', 0.6, 0.4); M.lampGlass = mat('#d9cf9c', 0.4); }
    g.add(at(cyl(0.008, 0.012, 0.012, M.iron, 8), 0, 0.006, 0));
    g.add(at(cyl(0.0035, 0.005, 0.2, M.iron, 8), 0, 0.106, 0));
    g.add(at(cyl(0.012, 0.008, 0.024, M.lampGlass, 6), 0, 0.216, 0));
    g.add(at(cyl(0.002, 0.016, 0.012, M.iron, 6), 0, 0.234, 0));
    return castAll(g);
  }

  // A poster column: a dark green drum with bright bills pasted round it, and a little domed cap
  function posterColumn(seed) {
    const g = new T.Group(), R = seeded(seed + 11);
    if (!M.columnGreen) {
      M.columnGreen = mat('#2d4a3a', 0.9);
      M.posters = ['#c9a23d', '#b5473a', '#d8d0ba', '#3f6a8a', '#a8652f'].map(c => mat(c, 1));
    }
    g.add(at(cyl(0.03, 0.034, 0.16, M.columnGreen, 14), 0, 0.08, 0));
    g.add(at(cyl(0.006, 0.038, 0.03, M.columnGreen, 14), 0, 0.175, 0));
    const bills = 6;
    for (let i = 0; i < bills; i++) {
      const a = (i / bills) * Math.PI * 2 + R();
      const bill = box(0.024, 0.05 + R() * 0.03, 0.002, M.posters[Math.floor(R() * M.posters.length)]);
      g.add(at(bill, Math.sin(a) * 0.032, 0.07 + R() * 0.03, Math.cos(a) * 0.032, 0, a, 0));
    }
    return castAll(g);
  }

  // A market stall: four poles, a striped canvas top, and a table of crates in bright colours
  function marketStall(seed) {
    const g = new T.Group(), R = seeded(seed + 13);
    if (!M.canvasA) {
      M.canvasA = mat('#3f6a5a', 0.95);
      M.canvasB = mat('#e4dcc8', 0.95);
      M.produce = ['#b5473a', '#d09a30', '#5f8a3a', '#a8652f', '#8f3f6a'].map(c => mat(c, 1));
    }
    const wide = 0.2, deep = 0.13;
    for (const x of [-wide / 2, wide / 2]) for (const z of [-deep / 2, deep / 2]) g.add(at(cyl(0.0025, 0.0025, 0.11, M.wood, 5), x, 0.055, z));
    for (let i = 0; i < 6; i++) g.add(at(box(wide / 6 + 0.008, 0.004, deep + 0.02, i % 2 ? M.canvasA : M.canvasB), -wide / 2 + (i + 0.5) * (wide / 6), 0.114, 0));
    g.add(at(box(wide - 0.02, 0.006, deep - 0.05, M.wood), 0, 0.045, 0));
    for (let i = 0; i < 4; i++) {
      g.add(at(box(0.034, 0.018, 0.04, M.produce[Math.floor(R() * M.produce.length)]), -0.066 + i * 0.044, 0.057, 0));
    }
    return castAll(g);
  }

  // ---------- The bridge (Steve: wide, arched, rustic stone) ----------
  // Built along x, the whole length of a field, its road humped over one low arch
  const BRIDGE = { length: 1, width: 0.76, crown: 0.1, archHalf: 0.25, archRise: 0.066 };
  const BRIDGE_DECK = 0.095;         // how high pieces stand on it
  // How high the road is at x along the bridge (x from -half to +half): nearly level over the river, dropping to the banks
  function bridgeRoad(x) {
    const along = Math.abs(x) / (BRIDGE.length / 2);
    return BRIDGE.crown * (1 - Math.pow(along, 4));
  }
  // Rough-cut stone: courses of uneven blocks in mixed greys and browns, dark mortar, a little moss
  function bridgeStoneTex() {
    return canvasTexture(512, 512, (g, w, h) => {
      const R = seeded(83);
      const shades = ['#a89d88', '#8e8472', '#b4a98f', '#7d7565', '#9c917b', '#6f695b', '#a3977f'];
      g.fillStyle = '#463f33';
      g.fillRect(0, 0, w, h);
      // Each course of blocks: its own height, the blocks their own widths
      for (let y = 0; y < h;) {
        const tall = 40 + Math.floor(R() * 34);
        for (let x = -Math.floor(R() * 40); x < w;) {
          const wide = 50 + Math.floor(R() * 80);
          g.fillStyle = shades[Math.floor(R() * shades.length)];
          g.fillRect(x + 3, y + 3, wide - 5, tall - 5);
          // A worn, lighter top edge on some
          if (R() < 0.5) { g.fillStyle = 'rgba(255,245,220,.13)'; g.fillRect(x + 3, y + 3, wide - 5, 5); }
          x += wide;
        }
        y += tall;
      }
      // Pitted all over
      for (let k = 0; k < 2600; k++) {
        g.fillStyle = R() < 0.5 ? 'rgba(30,25,18,.16)' : 'rgba(255,245,225,.09)';
        g.fillRect(R() * w, R() * h, 1 + R() * 3, 1 + R() * 3);
      }
      // Moss in the damp
      for (let k = 0; k < 26; k++) {
        g.fillStyle = `rgba(${70 + R() * 30},${95 + R() * 30},50,${0.2 + R() * 0.25})`;
        g.beginPath();
        g.ellipse(R() * w, R() * h, 8 + R() * 24, 5 + R() * 12, R() * 3, 0, Math.PI * 2);
        g.fill();
      }
    }, [5, 5]);
  }
  function bridgeMaterials() {
    if (M.bridgeStone) return;
    M.bridgeStone = mat('#ffffff', 1, 0, { map: bridgeStoneTex() });
    M.bridgeBlock = mat('#8a8170', 1);
    M.bridgeBlockLight = mat('#a79c86', 1);
    M.bridgeCap = mat('#7b7364', 1);
    if (!texCache.lane) texCache.lane = flockTex('#8f7d60', EARTH, 21);
    M.bridgeRoad = new T.MeshStandardMaterial({ map: texCache.lane, roughness: 1 });
  }
  function bridge() {
    bridgeMaterials();
    const g = new T.Group(), R = seeded(29), half = BRIDGE.length / 2, side = BRIDGE.width / 2;
    // The body: its side view, the road along the top and the arch cut out of the bottom, drawn out across the width
    const shape = new T.Shape();
    shape.moveTo(-half, 0);
    for (let i = 1; i <= 28; i++) {
      const x = -half + (i / 28) * BRIDGE.length;
      shape.lineTo(x, bridgeRoad(x));
    }
    shape.lineTo(BRIDGE.archHalf, 0);
    for (let i = 1; i <= 20; i++) {
      const a = (i / 20) * Math.PI;
      shape.lineTo(Math.cos(a) * BRIDGE.archHalf, Math.sin(a) * BRIDGE.archRise);
    }
    shape.lineTo(-half, 0);
    const body = new T.ExtrudeGeometry(shape, { depth: BRIDGE.width, bevelEnabled: false });
    body.translate(0, 0, -side);
    g.add(new T.Mesh(body, M.bridgeStone));
    // Each side: the arch's own ring of wedge stones, standing a little proud
    for (const s of [-1, 1]) {
      for (let i = 0; i <= 12; i++) {
        const a = (i / 12) * Math.PI;
        const x = Math.cos(a) * (BRIDGE.archHalf + 0.012), y = Math.sin(a) * (BRIDGE.archRise + 0.012);
        const stone = box(0.036, 0.024 + R() * 0.006, 0.012, i % 2 ? M.bridgeBlock : M.bridgeBlockLight);
        g.add(at(stone, x, y, s * (side + 0.003), 0, 0, a - Math.PI / 2));
      }
      // A buttress of rough blocks each side of the arch, standing in the river's edge
      for (const end of [-1, 1]) {
        g.add(at(box(0.05, 0.085, 0.034, M.bridgeBlock), end * (BRIDGE.archHalf + 0.05), 0.042, s * (side + 0.012)));
        g.add(at(box(0.036, 0.03, 0.05, M.bridgeBlockLight), end * (BRIDGE.archHalf + 0.05), 0.016, s * (side + 0.02)));
      }
      // The parapet: a low, uneven wall following the road, block by block
      const blocks = 16;
      for (let i = 0; i < blocks; i++) {
        const x = -half + ((i + 0.5) / blocks) * BRIDGE.length;
        const step = BRIDGE.length / blocks;
        const slope = Math.atan2(bridgeRoad(x + step / 2) - bridgeRoad(x - step / 2), step);
        const tall = 0.026 + R() * 0.012;
        const wall = box(step * 1.04, tall, 0.03 + R() * 0.008, i % 3 === 0 ? M.bridgeBlockLight : M.bridgeBlock);
        g.add(at(wall, x, bridgeRoad(x) + tall / 2 - 0.002, s * (side - 0.012), 0, 0, slope));
        // A flat coping stone on some of them
        if (i % 2 === 0) g.add(at(box(step * 0.92, 0.007, 0.042, M.bridgeCap), x, bridgeRoad(x) + tall + 0.001, s * (side - 0.012), 0, 0, slope));
      }
    }
    // The lane carries on over the top, as worn earth down the middle of the stones
    const pieces = 14;
    for (let i = 0; i < pieces; i++) {
      const x = -half + ((i + 0.5) / pieces) * BRIDGE.length;
      const step = BRIDGE.length / pieces;
      const slope = Math.atan2(bridgeRoad(x + step / 2) - bridgeRoad(x - step / 2), step);
      g.add(at(box(step * 1.04, 0.003, 0.3, M.bridgeRoad), x, bridgeRoad(x) + 0.001, 0, 0, 0, slope));
    }
    return castAll(g);
  }

  return { PARIS, PARIS_LOOKS, parisFront, parisCorner, greyhound, stuart, puma, c47, supplyCrate, EIFFEL_HEIGHT, eiffel, landingCraft, littleShip, matilda, carrier, panzer1, panzer2, panzer3, sdkfz231, lorry, destroyer, battleship, strongpoint, setBritish, tankTrap, hulk, crater, seaWall, seaWallRubble, bunker, bunkerCrew, BUNKER, track, bufferStop, engine, carriage, wagon, signalbox, signal, watertower, coal, cow, sheep, lampPost, posterColumn, marketStall, cafe, barn, fountain, pond, reeds, BRIDGE_DECK, materials, M, mergeParts, eliteBand, water, bridge, soldier, squad, team, captain, pak, mortar, bomber, blenheim, bomberOnStand, setArmy, t34, t35, stug3, kv2, flak88, kingTiger, m10, m36, pine, panzer38t, jagdpanther, hetzer, m18, m24, jumbo, t26, t28, t38, aerosan, vickers6t, bofors37, setDeArmy, tiger1, ferdinand, t70, kv1, fuzzyPine, forestLayout, featherPine, ruinWall, ruinCorner, rubbleLine, rubblePile, minefield, STOREY, howitzer, nebelwerfer, katyusha, artillery, artilleryRound, round, coin, token, sherman, panther, panzer4, hedge, tree, house, die, table, field, lane, at };
})();
