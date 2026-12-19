// Hedgerow (phone version): fingers on the table. One finger dragged moves the table about, two fingers pinch to zoom
// (moving it as they go), and on a computer the mouse dragged moves it and the wheel zooms. A tap or a click with no
// drag is left alone, for the game to take as a click

const Touch = (() => {
  // start: how far, in pixels, a finger must move before it is a drag rather than a tap
  // swallow: how long, in ms, after a drag or pinch the click it would make is ignored
  // wheel: the zoom for one notch of the mouse wheel; wheelRest: ms after the last notch that the zoom counts as done
  const GESTURE = { start: 10, swallow: 350, wheel: 1.15, wheelRest: 250 };

  // ---------- Measures (no page needed: tested) ----------

  // How far apart two points are
  function spread(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }
  // The point halfway between two points
  function middle(a, b) {
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }
  // Has a finger gone far enough from where it went down to be a drag?
  function isDrag(down, now) {
    return spread(down, now) >= GESTURE.start;
  }
  // Two fingers moved: how much to zoom (more than 1: in) and where the middle went, from where each was to where each is
  function pinch(oldA, oldB, newA, newB) {
    const before = spread(oldA, oldB);
    const after = spread(newA, newB);
    // (fingers on top of each other: no zoom, rather than a jump)
    const factor = before > 0 ? after / before : 1;
    return { factor, from: middle(oldA, oldB), to: middle(newA, newB) };
  }

  // Which of your pieces a fingertip means (Steve, 2026-12-19: pieces sharing a field were easy to miss): the one under
  // it, unless that has had its go and one that hasn't is about as near. With nothing under it, one still to go near by
  // under: the piece under the finger, or null; ready: your pieces still to go; spotOf: where a piece is on the screen
  function pieceMeant(tap, under, ready, spotOf) {
    if (under && ready.includes(under)) return under;
    const farFrom = piece => spread(tap, spotOf(piece));
    const nearest = ready.slice().sort((a, b) => farFrom(a) - farFrom(b))[0];
    if (!nearest || farFrom(nearest) > FINGERTIP.reach) return under;
    // (right on one that has moved: that one, to look at its card)
    if (under && farFrom(under) + FINGERTIP.right < farFrom(nearest)) return under;
    return nearest;
  }
  // reach: how far from a finger a piece can be and still be meant; right: how much nearer is plainly nearer (pixels)
  const FINGERTIP = { reach: 28, right: 14 };

  // ---------- Watching the table ----------

  // Watch an element. on: { start(), pan(fromX, fromY, toX, toY, fingers), zoom(factor, x, y), end() }
  // Returns { swallowClick(): true when a click now is the end of a drag or pinch, lastKind(): 'touch', 'mouse' or 'pen' }
  function attach(el, on) {
    const down = new Map();      // each finger (or the mouse) on the table: pointer id → { x, y, downX, downY }
    let gesturing = false;       // a drag or pinch under way
    let endedAt = -1e9;          // when the last one ended (performance.now())
    let kind = 'mouse';          // what last touched the table
    let wheelTimer = null;

    // A drag or pinch begins (once, however many fingers join)
    function begin() {
      if (gesturing) return;
      gesturing = true;
      on.start();
    }
    // It ends: the click it would make is swallowed for a moment
    function finish() {
      gesturing = false;
      endedAt = performance.now();
      on.end();
    }

    el.addEventListener('pointerdown', e => {
      kind = e.pointerType;
      // (the mouse: only the main button drags)
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      down.set(e.pointerId, { x: e.clientX, y: e.clientY, downX: e.clientX, downY: e.clientY });
      // A second finger: a pinch from now on
      if (down.size === 2) begin();
    });

    el.addEventListener('pointermove', e => {
      const f = down.get(e.pointerId);
      if (!f) return;
      const now = { x: e.clientX, y: e.clientY };
      // One finger: a drag, once it has moved far enough
      if (down.size === 1) {
        if (!gesturing && !isDrag({ x: f.downX, y: f.downY }, now)) return;
        begin();
        on.pan(f.x, f.y, now.x, now.y, 1);
      }
      // Two fingers: zoom by how much they spread, and move with their middle
      if (down.size === 2) {
        const other = [...down.entries()].find(([id]) => id !== e.pointerId)[1];
        const p = pinch(f, other, now, other);
        on.zoom(p.factor, p.to.x, p.to.y);
        on.pan(p.from.x, p.from.y, p.to.x, p.to.y, 2);
      }
      // (three or more fingers: nothing)
      f.x = now.x;
      f.y = now.y;
    });

    // A finger lifted (or the touch taken away by the browser): the last one off ends the drag or pinch
    const lift = e => {
      if (!down.delete(e.pointerId)) return;
      if (gesturing && down.size === 0) finish();
    };
    el.addEventListener('pointerup', lift);
    el.addEventListener('pointercancel', lift);

    // The mouse wheel: zoom where the pointer is; done once it has rested a moment
    el.addEventListener('wheel', e => {
      e.preventDefault();
      on.zoom(e.deltaY < 0 ? GESTURE.wheel : 1 / GESTURE.wheel, e.clientX, e.clientY);
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => on.end(), GESTURE.wheelRest);
    }, { passive: false });

    return {
      swallowClick: () => gesturing || performance.now() - endedAt < GESTURE.swallow,
      lastKind: () => kind,
    };
  }

  return { GESTURE, pieceMeant, spread, middle, isDrag, pinch, attach };
})();
