// film-page: runs inside the game's page (put there by tools/film-kit.js before the game's own scripts). Two jobs:
//   1. A pretend clock: the game only moves on when Film.tick is called, so every video frame is exactly 1/30 of a
//      second however long its picture takes to save, and the same battle plays the same way every time
//   2. A pretend loudspeaker: the game's own sounds are written down against that clock and played into a file at the end
(function () {
  'use strict';

  // ---------- The pretend clock ----------

  let clock = 1000;
  let frames = [];
  let timers = [];
  let nextTimer = 1;

  // The game asks these for the time and for its next turn
  performance.now = () => clock;
  window.requestAnimationFrame = callback => { frames.push(callback); return frames.length; };
  window.setTimeout = (callback, wait) => {
    const id = nextTimer++;
    timers.push({ id, at: clock + (wait || 0), callback });
    return id;
  };
  window.clearTimeout = id => { timers = timers.filter(timer => timer.id !== id); };

  // The same "random" numbers every time, so a scene can be played again exactly
  let seed = 19440711;
  Math.random = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  // The computer's real mouse passing over the window mustn't touch the game
  for (const type of ['pointermove', 'pointerover', 'mousemove', 'mouseover']) {
    window.addEventListener(type, event => { if (event.isTrusted) event.stopImmediatePropagation(); }, true);
  }

  const Film = { seconds: 0 };
  window.Film = Film;

  // Moves the page's own animations (tokens flying, words fading) on by the same step as the game
  function moveAnimations(milliseconds) {
    for (const animation of document.getAnimations()) {
      const end = animation.effect.getComputedTiming().endTime;
      const next = (Number(animation.currentTime) || 0) + milliseconds;
      animation.pause();
      if (next < end) { animation.currentTime = next; continue; }
      // Over: say so at once, not when the browser next gets round to it, so every take is the same
      const over = animation.onfinish;
      animation.onfinish = null;
      animation.finish();
      if (over) over.call(animation);
    }
  }

  // One video frame: the timers that are due, then the game's own frame
  Film.tick = milliseconds => {
    clock += milliseconds;
    Film.seconds += milliseconds / 1000;
    const due = timers.filter(timer => timer.at <= clock).sort((a, b) => a.at - b.at);
    timers = timers.filter(timer => timer.at > clock);
    for (const timer of due) timer.callback();
    const waiting = frames;
    frames = [];
    for (const callback of waiting) callback(clock);
    moveAnimations(milliseconds);
  };

  // ---------- The pretend player ----------

  // A finger's tap on the table, shown as a ring that fades
  function tap(point) {
    const ring = document.createElement('div');
    ring.style.cssText = `position:fixed;left:${point.x - 24}px;top:${point.y - 24}px;width:48px;height:48px;border-radius:50%;background:rgba(255,255,255,.45);border:3px solid #fff;z-index:90;pointer-events:none`;
    document.body.append(ring);
    ring.animate([{ transform: 'scale(.6)', opacity: 1 }, { transform: 'scale(1.3)', opacity: 0 }], { duration: 600, fill: 'forwards' });
    window.setTimeout(() => ring.remove(), 700);
    Board.canvas().dispatchEvent(new MouseEvent('click', { clientX: point.x, clientY: point.y, bubbles: true, cancelable: true }));
  }

  // Is it the person's go, with nothing picked yet?
  Film.myGo = () => {
    const st = Game.state;
    return st.drawn === st.human && !st.computer && !st.activeId && !st.won && !st.lost;
  };

  // Taps a piece of this kind that can still go. True if there was one
  Film.tapPiece = kind => {
    const st = Game.state;
    const piece = st.units.find(u => u.side === st.human && u.kind === kind && u.x !== null && Sim.canAct(st, u));
    if (!piece) return false;
    tap(Board.pieceScreen(piece));
    return UI.selected() === piece;
  };

  // Taps the field furthest forward that the picked piece can go to. True if there was one
  Film.tapField = () => {
    const fields = UI.spots().filter(spot => spot.kind !== 'line');
    const furthest = fields.sort((a, b) => b.x - a.x)[0];
    if (!furthest) return false;
    tap(Board.screenPoint(furthest.x + 0.5, furthest.y + 0.5));
    return true;
  };

  // Taps the first target the picked piece can shoot. True if there was one
  Film.tapTarget = () => {
    const target = UI.targets()[0];
    if (!target) return false;
    tap(Board.pieceScreen(target));
    return true;
  };

  // ---------- The pretend loudspeaker ----------

  const LONGEST = 200;                 // seconds of sound a film can have
  const RATE = 44100;
  let speaker = null;

  // The game thinks this is an ordinary, running audio context; its clock is the film's
  window.AudioContext = function () {
    speaker = new OfflineAudioContext(2, LONGEST * RATE, RATE);
    Object.defineProperty(speaker, 'currentTime', { get: () => Film.seconds });
    Object.defineProperty(speaker, 'state', { get: () => 'running' });
    speaker.resume = () => Promise.resolve();
    return speaker;
  };

  // Plays every sound so far into a list of 16-bit numbers (left, right, left…), handed back as text
  Film.soundtrack = async () => {
    const heard = await speaker.startRendering();
    const length = Math.min(heard.length, Math.round(Film.seconds * RATE));
    const left = heard.getChannelData(0);
    const right = heard.getChannelData(1);
    const samples = new Int16Array(length * 2);
    const whole = value => Math.max(-32767, Math.min(32767, Math.round(value * 32767)));
    for (let i = 0; i < length; i++) {
      samples[i * 2] = whole(left[i]);
      samples[i * 2 + 1] = whole(right[i]);
    }
    const bytes = new Uint8Array(samples.buffer);
    let text = '';
    const CHUNK = 32768;
    for (let i = 0; i < bytes.length; i += CHUNK) text += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
    return btoa(text);
  };
})();
