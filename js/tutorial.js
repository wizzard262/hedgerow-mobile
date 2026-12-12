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
      text: st => `<b>Welcome to basic training!</b> You lead the <b>Americans</b> on the left; the computer has a few <b>Germans</b> on the right. To win, take <b>${st.objective.name}</b> and hold it for a whole round, or destroy every German.`,
    },
    {
      id: 'bag', read: true,
      when: st => !!st.drawn,
      text: () => `<b>The bag.</b> Each round every piece puts a token in the bag, and they come out one at a time. A token in the <b>top left</b> is your go: you move <b>one piece</b>. A token in the <b>top right</b> is the computer's. The bar at the bottom shows the tokens still in the bag.`,
    },
    {
      id: 'pick', read: false,
      when: st => yourGo(st),
      done: st => !!yourPick(st),
      text: () => `<b>Your go!</b> Tap one of your pieces with a <b>green ring</b> to pick it.`,
    },
    {
      id: 'move', read: false,
      when: st => !!yourPick(st),
      start: (st, memo) => { memo.places = yourPlaces(st); },
      done: (st, memo) => yourPlaces(st) !== memo.places || !yourGo(st),
      text: () => `<b>Its card</b> is at the bottom of the screen. The <b>lit fields</b> are where it can go: tap one to move there. Climbing a hedge bank costs an extra move. Tap anywhere else to put the piece down and pick another.`,
    },
    {
      id: 'theirs', read: false,
      when: st => !!st.computer,
      done: st => !st.computer,
      text: () => `<b>The computer's go.</b> Watch which German piece it picks, and what it does with it.`,
    },
    {
      id: 'cover', read: true,
      when: st => !st.computer,
      text: () => `<b>Cover.</b> A piece lining a <b>hedge</b>, or in an <b>orchard</b> or among <b>houses</b>, is harder to hit. Go forward from hedge to hedge, and don't stand in the open where the Germans can see you.`,
    },
    {
      id: 'shoot', read: false,
      when: st => yourGo(st),
      done: st => yourDiceUp(st),
      text: () => `<b>Shooting.</b> Pick a piece that can see a German: <b>red bubbles</b> come up on what it can shoot, with the score each die needs. Cover, long range and moving first make that higher. Tap a red bubble to fire.`,
    },
    {
      id: 'dice', read: true,
      when: () => true,
      text: () => `<b>Your dice</b> are under your token, top left. The <b>bright dice hit</b>. Every hit <b>shakes</b> the target, and may knock out a section, a team or a tank. A piece hit while shaken loses more.`,
    },
    {
      id: 'card', read: true,
      when: st => yourGo(st) && !!yourPick(st),
      text: () => `<b>The card's buttons.</b> <b>Take cover</b>: the piece gets down, harder to hit, but it stays put. <b>Ambush</b>: it waits, and fires at the first German that moves where it can see. <b>Skip</b> (when it shows): it does nothing this go.`,
    },
    {
      id: 'guns', read: false,
      when: st => yourGo(st) && st.ammo[st.human].mortars > 0,
      done: st => !!st.fired[st.human].mortars,
      text: () => `<b>Your mortars</b> stand at the <b>left edge</b> of the table. On your go, tap them, then tap a German they can reach. They have only a couple of rounds, so save them for a good target.`,
    },
    {
      id: 'charge', read: true,
      when: st => yourGo(st),
      text: () => `<b>Charge!</b> A lit field with a German in it is a <b>charge</b>: hand to hand, to the finish. <b>Red</b> lit fields are a <b>Move &amp; shoot</b>: move, then fire. A charge is strong but risky: shake the Germans with fire first.`,
    },
    {
      id: 'win', read: true,
      when: st => yourGo(st),
      text: st => `<b>That's the basics!</b> Now take <b>${st.objective.name}</b> and hold it for a whole round, or destroy every German. Good luck!`,
    },
  ];
  // Tips: once each, whenever it first happens (after the welcome), between lessons. urgent: it comes up even over a
  // lesson to do (which comes back after it), as the game can't go on without it
  const TIPS = [
    {
      id: 'duck', read: false, urgent: true,
      when: () => askedToDuck(),
      done: () => !askedToDuck(),
      text: () => `<b>The Germans are firing at you!</b> Choose in the box at the bottom: <b>Take cover</b> makes the piece harder to hit, but it uses up its go (this round's, or the next if it has already gone). <b>Stand fast</b> keeps its go and takes the shot.`,
    },
    {
      id: 'gunsLeft', read: false, urgent: true,
      when: st => onlyGunsLeft(st),
      done: st => !yourGo(st),
      text: () => `<b>Every piece has had its go</b> this round, but your <b>mortars</b> still have a token. Tap them at the <b>left edge</b> of the table, then tap a German they can reach, or tap <b>Skip</b> on their card.`,
    },
    {
      id: 'shaken', read: true,
      when: st => !!yourShaken(st),
      text: st => `<b>${yourShaken(st).name} is shaken.</b> It shoots worse and moves only half as far, and another hit hurts it more. Pick your <b>captain</b> on your go and tap the <b>blue target</b> over it to rally it.`,
    },
    {
      id: 'tank', read: true,
      when: st => tankNear(st),
      text: () => `<b>A German tank!</b> Rifles and machine guns can't hurt it. Hit it with your <b>bazooka team</b> or your <b>Sherman</b>, from the side if you can.`,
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

  return { init, check, holds, LESSONS, TIPS };
})();
