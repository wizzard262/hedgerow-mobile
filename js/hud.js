// Hedgerow (phone version): what sits on the screen, not on the table (Steve, 2026-12-12). The drawn token lands in the
// top corner on its player's side; each side's dice stand in upright rows below it, on the shooter's side. Plain
// HTML over the table, so zooming and panning never hide them

window.Hud = (() => {
  let layer = null;                   // the layer over the table
  let coin = null;                    // the drawn token on the screen now, or null
  const columns = {};                 // each screen side's dice: { left, right }
  const DICE_DOWN = 6;                // dice in each upright row before the next row starts
  const COIN_FLIGHT = 1000;           // ms the token takes to fly from the bar to its corner
  const COIN_LEAVE = 350;             // ms it takes to shrink away

  // The layer and the two dice columns, inside the table's box
  function init(board) {
    layer = document.createElement('div');
    layer.id = 'hud';
    board.append(layer);
    for (const screenSide of ['left', 'right']) {
      const column = document.createElement('div');
      column.className = 'hud-dice ' + screenSide;
      layer.append(column);
      columns[screenSide] = column;
    }
  }

  // ---------- The drawn token ----------

  // It flies from its place in the bar (fromX, fromY on the page) to the top corner on its player's side, turning
  // over as it goes; done once it is down. face: the token's HTML; screenSide: 'left' or 'right'
  function flyToken(face, screenSide, fromX, fromY, done) {
    clearToken(true);
    const el = document.createElement('div');
    el.className = 'hud-coin ' + screenSide;
    el.innerHTML = face;
    layer.append(el);
    coin = el;
    // How far the bar's spot is from the corner, so it starts there
    const end = el.getBoundingClientRect();
    const dx = fromX - (end.left + end.width / 2);
    const dy = fromY - (end.top + end.height / 2);
    // (no animations in this browser: straight to the corner)
    if (!el.animate) { if (done) setTimeout(done, 0); return; }
    const flight = el.animate([
      { transform: `translate(${dx}px, ${dy}px) scale(0.35) rotateX(0deg)` },
      { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 90}px) scale(1.5) rotateX(360deg)`, offset: 0.5 },
      { transform: 'translate(0px, 0px) scale(1) rotateX(720deg)' },
    ], { duration: COIN_FLIGHT, easing: 'ease-in-out' });
    flight.onfinish = () => { if (done) done(); };
  }

  // A coin flying home into the bag at a new round (Steve, 2026-12-18: over the bar, never behind it): small, from a
  // piece's spot on the screen to its side's place in the bar, up in an arc, growing then shrinking, turning over as
  // the drawn token does. On the page itself, above the table and the bar. done once it is in
  const HOME_FLIGHT = 900;            // ms each coin takes
  function flyHome(face, from, to, done) {
    const el = document.createElement('div');
    el.className = 'home-coin';
    el.innerHTML = face;
    // Its middle where it ends, in the bar; it starts as far off as the piece is
    el.style.left = to.x + 'px';
    el.style.top = to.y + 'px';
    document.body.append(el);
    const dx = from.x - to.x, dy = from.y - to.y;
    // (no animations in this browser: straight in)
    if (!el.animate) { el.remove(); if (done) setTimeout(done, 0); return; }
    const flight = el.animate([
      { transform: `translate(-50%, -50%) translate(${dx}px, ${dy}px) scale(0.8) rotateX(0deg)` },
      { transform: `translate(-50%, -50%) translate(${dx * 0.5}px, ${dy * 0.5 - 70}px) scale(1.7) rotateX(360deg)`, offset: 0.5 },
      { transform: 'translate(-50%, -50%) translate(0px, 0px) scale(1) rotateX(720deg)' },
    ], { duration: HOME_FLIGHT, easing: 'ease-in-out' });
    flight.onfinish = () => { el.remove(); if (done) done(); };
  }

  // The move is over: the token shrinks away (now: gone at once)
  function clearToken(now = false) {
    if (!coin) return;
    const el = coin;
    coin = null;
    if (now || !el.animate) { el.remove(); return; }
    const leave = el.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(0)', opacity: 0 }], { duration: COIN_LEAVE, fill: 'forwards' });
    leave.onfinish = () => el.remove();
  }

  // ---------- The dice ----------

  // Where the pips go on each face, on a 10 by 10 square
  const PIPS = {
    1: [[5, 5]],
    2: [[2.8, 2.8], [7.2, 7.2]],
    3: [[2.8, 2.8], [5, 5], [7.2, 7.2]],
    4: [[2.8, 2.8], [7.2, 2.8], [2.8, 7.2], [7.2, 7.2]],
    5: [[2.8, 2.8], [7.2, 2.8], [5, 5], [2.8, 7.2], [7.2, 7.2]],
    6: [[2.8, 2.5], [7.2, 2.5], [2.8, 5], [7.2, 5], [2.8, 7.5], [7.2, 7.5]],
  };
  // One die: a hit glows yellow, a miss is dimmed, a Hail Mary's first 6 stays bright (it earned its second throw)
  function dieHtml(d) {
    const pips = (PIPS[d.face] || []).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.05"/>`).join('');
    const look = d.hit ? 'hit' : d.lead ? 'lead' : 'miss';
    return `<span class="hud-die ${look}"><svg viewBox="0 0 10 10">${pips}</svg></span>`;
  }
  // The dice of one throw in upright rows, DICE_DOWN to a row
  function rowsOf(faces) {
    const rows = [];
    for (let i = 0; i < faces.length; i += DICE_DOWN) rows.push(faces.slice(i, i + DICE_DOWN));
    return rows;
  }
  // HTML text, safe from names with odd characters in them
  function safe(text) {
    const span = document.createElement('span');
    span.textContent = text;
    return span.innerHTML;
  }

  // One throw (or one fire mission, several pieces caught): its tag, then its dice in upright rows
  function rollHtml(group) {
    const first = group[0];
    const mission = !!first.mission;
    // A mission: one upright row for each piece it caught; a shot: its dice, DICE_DOWN to a row
    const rows = mission ? group.map(g => g.faces) : rowsOf(first.faces);
    // The tag: who fired (and at whom), then the score needed and the hits
    const hits = group.reduce((t, g) => t + g.faces.filter(d => d.hit).length, 0);
    const lines = mission ? [first.who, `${group.length} piece${group.length === 1 ? '' : 's'} · ${hits} hit${hits === 1 ? '' : 's'}`] : first.text;
    const dice = rows.map(row => `<span class="hud-row">${row.map(dieHtml).join('')}</span>`).join('');
    return `<div class="hud-roll ${first.side}${mission ? ' mission' : ''}"><div class="hud-tag"><b>${safe(lines[0])}</b><span>${safe(lines[1])}</span></div><div class="hud-rows">${dice}</div></div>`;
  }

  // Every roll in the log (oldest first), each on its shooter's side of the screen: oldest just below the token's
  // corner, newer ones under it; while they don't fit, the oldest go. sideOf(side): 'left' or
  // 'right' for 'us' or 'de'
  function showDice(rolls, sideOf) {
    for (const screenSide of ['left', 'right']) {
      const column = columns[screenSide];
      // This side's rolls, a fire mission's run together into one group
      const groups = [];
      for (const r of rolls) {
        if (sideOf(r.side) !== screenSide) continue;
        const last = groups[groups.length - 1];
        if (r.mission && last && last[0].mission === r.mission) last.push(r);
        else groups.push([r]);
      }
      column.innerHTML = groups.map(rollHtml).join('');
      // Too many to fit: the oldest go
      while (column.children.length > 1 && column.scrollHeight > column.clientHeight + 1) column.firstElementChild.remove();
    }
  }

  // The next piece is chosen (or a new game): no dice on the screen
  function clearDice() {
    for (const screenSide in columns) columns[screenSide].innerHTML = '';
  }

  // Are any dice on the screen?
  function hasDice() {
    return Object.values(columns).some(c => c.children.length > 0);
  }

  // The boxes the dice cover on the page ({ x, y, w, h }), so score bubbles and menus can keep clear of them
  function boxes() {
    const out = [];
    for (const column of Object.values(columns)) {
      for (const roll of column.children) {
        const r = roll.getBoundingClientRect();
        out.push({ x: r.left, y: r.top, w: r.width, h: r.height });
      }
    }
    return out;
  }

  return { init, flyToken, flyHome, clearToken, showDice, clearDice, hasDice, boxes, DICE_DOWN };
})();
