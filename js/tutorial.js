// Hedgerow (phone version): Basic training, the tutorial battle (Steve, 2026-12-12). One lesson at a time in a box at
// the top of the screen, each shown when the game gets to it. A lesson to read holds the next token until "Got it"; a
// lesson to do goes by itself once it is done (or "Skip"). Tips come up once, whenever what they explain first happens.
// Only on a map with `tutorial: true` (data.js)

window.Tutorial = (() => {
  const $ = s => document.querySelector(s);
  const CHECK_EVERY = 400;            // ms between looks at the game

  // ---------- What the game is doing ----------

  // Is it your go: your token drawn, the computer not moving, the battle not over?
  function yourGo(st) {
    return !!st.tokens && st.drawn === st.human && !st.computer && !st.won && !st.lost;
  }
  // Your piece picked now, or null
  function yourPick(st) {
    const u = UI.selected();
    return u && u.side === st.human ? u : null;
  }
  // Where each of your pieces stands, as one string, to see when one has moved
  function yourPlaces(st) {
    const mine = st.units.filter(u => u.side === st.human);
    const places = mine.map(u => `${u.id}:${u.x},${u.y}`);
    return places.join(' ');
  }
  // Are your dice on the screen (you have just fired)?
  function yourDiceUp(st) {
    const side = Board.screenSideOf(st.human);
    return !!document.querySelector(`.hud-dice.${side} .hud-roll`);
  }
  // One of your pieces shaken, or null
  function yourShaken(st) {
    return st.units.find(u => u.side === st.human && u.x !== null && u.shocked) || null;
  }
  // A German tank on the table within this many fields of one of your pieces
  const TANK_NEAR = 6;
  function tankNear(st) {
    const tanks = st.units.filter(u => u.side !== st.human && u.x !== null && Sim.isTank(u));
    const mine = st.units.filter(u => u.side === st.human && u.x !== null);
    for (const tank of tanks) {
      const close = mine.some(u => Math.abs(u.x - tank.x) + Math.abs(u.y - tank.y) <= TANK_NEAR);
      if (close) return true;
    }
    return false;
  }

  // The Germans are about to fire at one of your pieces, and you are asked: Stand fast or Take cover?
  function askedToDuck() {
    return !$('#menu').hidden && !!$('#ask-stay');
  }
  // Your go, every piece of yours has had its go this round, and only the mortars are left to use the token
  function onlyGunsLeft(st) {
    if (!yourGo(st) || st.activeId) return false;
    const mine = st.units.filter(u => u.side === st.human && u.x !== null);
    const pieceCan = mine.some(u => Sim.canAct(st, u) || Sim.canSelfRally(st, u) || (u.kind === 'captain' && Sim.captainCanRally(st, u)));
    return !pieceCan && Sim.canFire(st, 'mortars');
  }

  // ---------- The lessons, in order ----------
  // read: a lesson to read, with "Got it" (the next token waits). when: it can come up now. done: (a lesson to do) it
  // has been done. start: run as it comes up (to remember how things were). text: HTML
  const LESSONS = [
    {
      id: 'welcome', read: true,
      when: st => !!st.tokens,
      text: st => `<b>Welcome!</b> You lead the <b>Americans</b>, on the left. To win, take <b>${st.objective.name}</b> and hold it for a whole round, or destroy every German.`,
    },
    {
      id: 'bag', read: true,
      when: st => !!st.drawn,
      text: () => `<b>The bag.</b> Every piece, and your mortars, has a token in it. They come out one at a time. <b>Top left</b>: your go, move <b>one piece</b>. <b>Top right</b>: the computer's go.`,
    },
    {
      id: 'pick', read: false,
      when: st => yourGo(st),
      done: st => !!yourPick(st),
      text: () => `<b>Your go!</b> Tap a piece with a <b>green ring</b>.`,
    },
    {
      id: 'move', read: false,
      when: st => !!yourPick(st),
      start: (st, memo) => { memo.places = yourPlaces(st); },
      done: (st, memo) => yourPlaces(st) !== memo.places || !yourGo(st),
      text: () => `<b>Move.</b> Tap a <b>lit field</b> to go there. Climbing a hedge costs one extra move. To change piece, tap another.`,
    },
    {
      id: 'theirs', read: false,
      when: st => !!st.computer,
      done: st => !st.computer,
      text: () => `<b>The computer's go.</b> Watch what it does.`,
    },
    {
      id: 'cover', read: true,
      when: st => !st.computer,
      text: () => `<b>Cover.</b> Hedges, orchards and houses make a piece harder to hit. Go from hedge to hedge and keep out of the open.`,
    },
    {
      id: 'shoot', read: false,
      when: st => yourGo(st),
      done: st => yourDiceUp(st),
      text: () => `<b>Shoot.</b> Pick a piece that can see a German, then tap the <b>red bubble</b>. It shows the score each die needs. Cover, long range and moving first make that higher.`,
    },
    {
      id: 'dice', read: true,
      when: () => true,
      text: () => `<b>Your dice</b> are top left. <b>Bright dice hit.</b> A hit <b>shakes</b> the target and may knock some of it out. A hit on a shaken piece <b>always</b> does.`,
    },
    {
      id: 'card', read: true,
      when: st => yourGo(st) && !!yourPick(st),
      text: () => `<b>The card.</b> <b>Take cover</b>: harder to hit, but that is its go (not tanks). <b>Ambush</b>: it waits, and fires when a German it can see moves or shoots.`,
    },
    {
      id: 'guns', read: false,
      when: st => yourGo(st) && st.ammo[st.human].mortars > 0,
      done: st => !!st.fired[st.human].mortars,
      text: () => `<b>Your mortars</b> are at the <b>left edge</b>. Tap them, then a German your men can see. They have only two rounds.`,
    },
    {
      id: 'charge', read: true,
      when: st => yourGo(st),
      text: () => `<b>Charge!</b> Tap a lit field with a German in it to fight <b>hand to hand</b>, to the finish. Shoot first: shaken men fight worse. <b>Red stripes</b> mean you can move there, then shoot.`,
    },
    {
      id: 'win', read: true,
      when: st => yourGo(st),
      text: st => `<b>That's it!</b> Take <b>${st.objective.name}</b> and hold it for a whole round, or destroy every German. Good luck!`,
    },
  ];
  // Tips: once each, whenever it first happens (after the welcome), between lessons. urgent: it comes up even over a
  // lesson to do (which comes back after it), as the game can't go on without it
  const TIPS = [
    {
      id: 'duck', read: false, urgent: true,
      when: () => askedToDuck(),
      done: () => !askedToDuck(),
      text: () => `<b>You're being shot at!</b> <b>Take cover</b>: harder to hit, but it loses its go this round. <b>Stand fast</b>: it keeps its go.`,
    },
    {
      id: 'gunsLeft', read: false, urgent: true,
      when: st => onlyGunsLeft(st),
      done: st => !yourGo(st),
      text: () => `<b>Only your mortars are left.</b> Tap them at the <b>left edge</b>, then a German your men can see. Or tap <b>Skip turn</b>.`,
    },
    {
      id: 'shaken', read: true,
      when: st => !!yourShaken(st),
      text: st => `<b>${yourShaken(st).name} is shaken.</b> It shoots worse and moves half as far. Pick your <b>captain</b>, within three fields, and tap the <b>blue target</b> on it. Or it can use its own go to rally itself.`,
    },
    {
      id: 'tank', read: true,
      when: st => tankNear(st),
      text: () => `<b>A German tank!</b> Rifles and machine guns can't hurt it. Use your <b>bazooka</b> or your <b>Sherman</b>.`,
    },
  ];

  // ---------- Showing them ----------
  let st = null;                      // the game the lessons are for
  let next = 0;                       // the next lesson in LESSONS
  let shown = null;                   // the lesson or tip in the box now, or null
  let memo = {};                      // what the lesson shown remembers from when it came up
  const tipsSeen = new Set();

  // A new game: the lessons from the start
  function restart(game) {
    st = game;
    next = 0;
    shown = null;
    memo = {};
    tipsSeen.clear();
  }

  // The box: the lesson's words, which one of how many, and its button
  function show(lesson) {
    shown = lesson;
    memo = {};
    if (lesson.start) lesson.start(st, memo);
    const box = $('#coach');
    const number = LESSONS.indexOf(lesson);
    box.querySelector('.coach-step').textContent = number >= 0 ? `Lesson ${number + 1} of ${LESSONS.length}` : 'Tip';
    box.querySelector('.coach-text').innerHTML = lesson.text(st);
    box.querySelector('button').textContent = lesson.read ? 'Got it' : 'Skip';
    box.hidden = false;
  }
  // The lesson in the box is finished: the box goes, and the next lesson can come
  function finish() {
    const was = shown;
    shown = null;
    $('#coach').hidden = true;
    if (!was) return;
    if (LESSONS.includes(was)) next = LESSONS.indexOf(was) + 1;
    else tipsSeen.add(was.id);
  }

  // A look at the game: the lesson shown finished if it has been done, then the next lesson or a tip if it is time
  function check() {
    const game = window.Game && Game.state;
    if (!game) return;
    if (game !== st) restart(game);
    // Only in Basic training played by a human (not a tool's robot game), while the battle is on and the New game page
    // is shut
    const on = !!st.map.tutorial && st.mode === 'us' && !st.won && !st.lost && $('#newgame').hidden;
    if (!on) { $('#coach').hidden = true; return; }
    if (shown) {
      if (!shown.read && shown.done(st, memo)) finish();
      else {
        // A lesson to do waiting: an urgent tip goes over it, and the lesson comes back after
        const urgent = LESSONS.includes(shown) && !shown.read ? TIPS.find(t => t.urgent && !tipsSeen.has(t.id) && t.when(st)) : null;
        if (urgent) { show(urgent); return; }
        $('#coach').hidden = false;
        return;
      }
    }
    // A tip first, once the welcome has been read
    if (next > 0) {
      const tip = TIPS.find(t => !tipsSeen.has(t.id) && t.when(st));
      if (tip) { show(tip); return; }
    }
    const lesson = LESSONS[next];
    if (lesson && lesson.when(st)) show(lesson);
  }

  // Does the next token wait (a lesson to read is up)?
  function holds() {
    return !!shown && shown.read;
  }

  function init() {
    $('#coach button').addEventListener('click', e => { e.stopPropagation(); finish(); check(); });
    setInterval(check, CHECK_EVERY);
  }

  // How far the lessons have got, to keep with the battle; and a battle kept, its lessons carried on from there
  function place() {
    return { next, tips: [...tipsSeen] };
  }
  function carryOn(game, kept) {
    restart(game);
    if (!kept) return;
    next = kept.next;
    for (const id of kept.tips) tipsSeen.add(id);
  }

  return { init, check, holds, place, carryOn, LESSONS, TIPS };
})();
