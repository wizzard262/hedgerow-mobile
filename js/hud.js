// Hedgerow (phone version): what sits on the screen, not on the table (Steve, 2026-12-12). The drawn token lands in the
// top corner on its player's side, just below one row across the top with every shot's words and dice (Steve, 2026-12-27).
// Plain HTML over the table, so zooming and panning never hide them

window.Hud = (() => {
  let layer = null;                   // the layer over the table
  let coin = null;                    // the drawn token on the screen now, or null
  let strip = null;                   // the row across the top: each shot's words and dice
  const COIN_FLIGHT = 670;            // ms the token takes to fly from the bar to its corner
  const COIN_LEAVE = 350;             // ms it takes to shrink away

  // The layer and the row for the dice, inside the table's box
  function init(board) {
    layer = document.createElement('div');
    layer.id = 'hud';
    board.append(layer);
    strip = document.createElement('div');
    strip.className = 'hud-dice';
    layer.append(strip);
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
  // HTML text, safe from names with odd characters in them
  function safe(text) {
    const span = document.createElement('span');
    span.textContent = text;
    return span.innerHTML;
  }

  // One throw (or one fire mission, several pieces caught), all on one line: who fired at whom, the score needed and the
  // hits, then its dice
  function rollHtml(group) {
    const first = group[0];
    // A mission: a little gap between the dice of each piece it caught
    const throws = group.map(g => g.faces);
    // The words: who fired at whom, then the score needed and the hits. A mission that caught several pieces names the
    // first and counts the rest (Steve, 2026-12-28: artillery had no arrow)
    const hits = group.reduce((t, g) => t + g.faces.filter(d => d.hit).length, 0);
    const several = group.length > 1;
    const lines = several ? [`${first.who} → ${first.target} + ${group.length - 1} more`, `${group.length} pieces · ${hits} hit${hits === 1 ? '' : 's'}`] : first.text;
    const dice = throws.map(faces => `<span class="hud-throw">${faces.map(dieHtml).join('')}</span>`).join('');
    return `<div class="hud-roll ${first.side}"><b>${safe(lines[0])}</b><span class="hud-score">${safe(lines[1])}</span>${dice}</div>`;
  }

  // Every roll in the log, oldest on the left, in one row across the top of the screen, blue for the Americans' side and
  // grey for the Germans' (Steve, 2026-12-27); while they don't fit, the oldest go
  function showDice(rolls) {
    // A fire mission's rolls run together into one group
    const groups = [];
    for (const r of rolls) {
      const last = groups[groups.length - 1];
      if (r.mission && last && last[0].mission === r.mission) last.push(r);
      else groups.push([r]);
    }
    strip.innerHTML = groups.map(rollHtml).join('');
    // Too many to fit: the oldest go
    while (strip.children.length > 1 && strip.scrollWidth > strip.clientWidth + 1) strip.firstElementChild.remove();
  }

  // The next piece is chosen (or a new game): no dice on the screen
  function clearDice() {
    strip.innerHTML = '';
  }

  // Are any dice on the screen?
  function hasDice() {
    return strip.children.length > 0;
  }

  // The boxes the dice cover on the page ({ x, y, w, h }), so score bubbles and menus can keep clear of them
  function boxes() {
    const out = [];
    for (const roll of strip.children) {
      const r = roll.getBoundingClientRect();
      out.push({ x: r.left, y: r.top, w: r.width, h: r.height });
    }
    return out;
  }

  return { init, flyToken, flyHome, clearToken, showDice, clearDice, hasDice, boxes };
})();
