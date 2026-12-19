// Hedgerow: start-up, input, drawing the table, and the rounds: tokens drawn from a blind bag one at a time, each side
// moving one piece a token (the Germans with their "take cover?" questions)

window.Game = (() => {
  const G = {};
  let st, hover = null, hotTarget = null, dirty = true;
  // viewChanged: what is marked on the table has changed, not just the cross-hairs' pulse. gameChanged: the game itself has
  let viewChanged = true, gameChanged = true;
  function redraw() { dirty = true; viewChanged = true; }
  // The computer's move just made ({ id or gun, what }), kept on the table until it has been seen (whenSeen)
  let shownMove = null;
  // ms after a token's piece has done its thing, yours or the computer's alike (Steve, 2026-12-15), before whenSeen asks
  // whether it is all over: time for the table to have started showing it
  const TOKEN_SEEN = 470;
  // A computer's Move & shoot: true while the piece is on its way, its aim not shown yet (arriveThenAim)
  let aimHeld = false;
  // ms between one token's go and the next being drawn
  // (this and the other pauses cut by about a third, Steve 2026-12-19: three computer goes in a row took 30 seconds)
  const BETWEEN = 270;
  const $ = s => document.querySelector(s);
  const board = $('#board');

  // Timers for the game in play: a new game drops those of the last one (they drew a second chain of tokens)
  let gameNumber = 0;
  function later(fn, ms) {
    const game = gameNumber;
    setTimeout(() => { if (game === gameNumber) fn(); }, ms);
  }

  // A pause for you to see something, in the game in play: like later, but a tap on the table cuts it short (hurry)
  const pauses = new Set();            // the pauses going on now: { due, timer, over }
  function pause(fn, ms) {
    const game = gameNumber;
    const p = { due: performance.now() + ms };
    p.over = () => {
      pauses.delete(p);
      if (game === gameNumber) fn();
    };
    p.timer = setTimeout(p.over, ms);
    pauses.add(p);
  }
  // A tap on the table while there is nothing for you to do (Steve, 2026-12-19): every pause ends now, or once the shots
  // in the air have landed. HURRY_GAP: ms for the table to start showing what has just happened, before it is looked at
  const HURRY_GAP = 120;
  function hurry() {
    Board.seenEnough();
    const soon = HURRY_GAP + Board.busyFor();
    for (const p of pauses) {
      const left = p.due - performance.now();
      if (left <= soon) continue;
      clearTimeout(p.timer);
      p.due = performance.now() + soon;
      p.timer = setTimeout(p.over, soon);
    }
  }

  // Who plays each side: asked when the page opens and under New game, and remembered on this computer (see Sim.newGame)
  const MODE_KEY = 'hedgerow-side';
  const MODES = ['us', 'de', 'both', 'none'];
  function rememberedMode() {
    try {
      const saved = localStorage.getItem(MODE_KEY);
      return MODES.includes(saved) ? saved : 'us';
    } catch (e) { return 'us'; }
  }
  function rememberMode(mode) {
    try { localStorage.setItem(MODE_KEY, mode); } catch (e) { /* not remembered: this game still plays that way */ }
  }

  // How the bag plays: always a blind draw with no timer token (phone version, Steve 2026-12-12: the timer token and
  // I go, you go are gone; Sim still has them, for merging the PC version's rule fixes across)
  const rules = { timer: false, order: 'bag' };

  // A fresh table, with nothing moving yet
  function setTable(seed, mode, mapId) {
    useGame(Sim.newGame(seed, mode, mapId, rules));
  }
  // A game put on the table, new or kept from before
  function useGame(game) {
    gameNumber++;
    drawing = false; computerPicked = null; shownMove = null; resultWaiting = false; asking = false;
    Board.reset();
    st = game;
    G.state = st;
    UI.closeMenu();
    UI.setState(st);
  }

  // Which battle (Steve): asked with the sides, and remembered on this computer; to begin with, the first of the campaign
  const MAP_KEY = 'hedgerow-map';
  function rememberedMap() {
    try {
      const saved = localStorage.getItem(MAP_KEY);
      return MAPS.some(m => m.id === saved) ? saved : CAMPAIGN[0];
    } catch (e) { return CAMPAIGN[0]; }
  }
  function rememberMap(choice) {
    try { localStorage.setItem(MAP_KEY, choice); } catch (e) { /* not remembered: this game still plays it */ }
  }
  let chosenMap = rememberedMap();
  // A Paris street plan to try (Steve, 2026-11-13: tools/paris-maps.html links here): ?paris=<design> plays Paris with it
  const tryParis = new URLSearchParams(location.search).get('paris');
  if (PARIS_DESIGNS[tryParis]) {
    MAPS.find(m => m.id === 'paris').design = tryParis;
    chosenMap = 'paris';
  }

  // mode: who plays each side; left out, as now. mapId: one of MAPS; left out, as chosen
  function start(seed, mode, mapId) {
    setTable(seed, mode || st.mode, mapId || chosenMap);
    Save.forget();                                                      // the battle kept from before is given up
    keptWaiting = false;
    aimHeld = false;                                                    // no aim left waiting from the last game
    gameStarted = true;
    keepAwake();
    Sim.startRound(st);
    changed();
    // The first round's tokens fly into the bag once the pieces are on the table
    later(() => UI.returnTokens(() => pause(drawNext, BETWEEN)), 700);
  }

  // ---------- A battle kept from before (phone version, Steve 2026-12-19: js/save.js) ----------

  const VERSION = $('#ver').textContent;                                // a battle is only played on by the version that kept it
  let keptWaiting = false;                                              // a battle kept is on the table, waiting for Carry on
  // The battle kept put on the table, if there is one. True if there was
  function layKeptBattle() {
    const kept = Save.load(VERSION);
    if (!kept) return false;
    useGame(kept.game);
    Tutorial.carryOn(kept.game, kept.lessons);
    chosenMap = st.map.id;
    keptWaiting = true;
    return true;
  }
  // Carry on with it: its next token is drawn
  function carryOn() {
    keptWaiting = false;
    gameStarted = true;
    phoneScreen();
    keepAwake();
    changed();
    pause(drawNext, BETWEEN);
  }

  // The screen kept on during a battle, where the browser can (Steve, 2026-12-19: the phone went to sleep during the
  // computer's go). The browser lets go of it whenever the page is hidden, so it is asked again on coming back
  let awake = null;
  async function keepAwake() {
    const fighting = gameStarted && !st.won && !st.lost;
    if (!navigator.wakeLock || document.hidden || !fighting) return;
    try { awake = await navigator.wakeLock.request('screen'); } catch (e) { /* not allowed (a low battery): as it was */ }
  }
  function letSleep() {
    if (awake) awake.release();
    awake = null;
  }
  document.addEventListener('visibilitychange', keepAwake);

  // The lit fields and red targets of what is picked, worked out afresh when the game has changed
  function freshView() {
    if (!viewStale) return;
    shownSpots = UI.spots();
    shownTargets = UI.targets();
    viewStale = false;
  }
  // Every field the piece picked could go to, shoot at or (the captain) rally in now: the camera keeps them all in the
  // picture (Steve, 2026-12-16). After its move, only its shots are left
  function inReach() {
    freshView();
    return shownSpots.concat(shownTargets, UI.rallies()).map(f => ({ x: f.x, y: f.y }));
  }

  // Something changed: the panel now, the table on the next frame. If that was the American token's piece finishing its
  // move, the next token is drawn
  let drawing = false;
  function changed() {
    UI.update();
    redraw();
    gameChanged = true;
    viewStale = true;
    Tutorial.check();
    if (!drawing && Sim.activationOver(st)) {
      drawing = true;
      Sim.passToken(st);
      UI.view.mode = null;
      UI.update();
      Board.clearToken();
      // (a hand-to-hand fight still being shown on the table is seen to the end first)
      pause(() => whenSeen(() => { drawing = false; drawNext(); }), TOKEN_SEEN);
    }
  }

  // The fields your shot at the target under the pointer would land on, when it can hit more than one piece:
  // mortars the whole field, artillery the field and the four next to it, a tank's high explosive at men the whole field
  function blastFor(shooter, target) {
    // The bomber: its line where you have dragged it
    if (aimingBomber()) {
      const line = Sim.bomberLine(UI.view.bombAt.x, UI.view.bombAt.y, Sim.bomberHeading(st, st.human));
      return line.map(f => ({ x: f.x, y: f.y, main: true }));
    }
    // Nothing under the pointer, or it has left the table
    if (!target || target.x === null) return [];
    const mode = UI.view.mode || '';
    // German mortars drop on the one piece (Steve: the differences between the sides stay)
    if (mode === 'fire:mortars' && st.human === 'de') return [];
    // Mortars or artillery chosen
    if (mode.startsWith('fire:')) return Sim.shellFields(mode.slice(5), target.x, target.y, st.human);
    // A tank shooting at men: its burst catches every other enemy piece on foot in that field
    if (shooter && Sim.isTank(shooter) && !Sim.isTank(target)) return [{ x: target.x, y: target.y, main: true }];
    // Every other weapon hits only the one piece
    return [];
  }

  // The compass to show now, and which way it points: your bomber being aimed, or theirs on its token; null if neither
  function compassNow() {
    if (aimingBomber()) return Sim.bomberHeading(st, st.human);
    const move = st.computer && st.computer.move;
    if (move && move.gun === 'bomber') return Sim.bomberHeading(st, Sim.computerSide(st));
    return null;
  }

  // The bomber's line to draw on the table: yours where you have dragged it, or the one theirs has chosen
  function flightLineNow() {
    if (aimingBomber()) return { x: UI.view.bombAt.x, y: UI.view.bombAt.y, heading: Sim.bomberHeading(st, st.human) };
    const run = st.computer && st.computer.run;
    return run ? { x: run.x, y: run.y, heading: Sim.bomberHeading(st, Sim.computerSide(st)) } : null;
  }

  // Draw the table whenever something changed or pieces are still gliding; place the hamlet's name over it
  let viewStale = true, shownSpots = [], shownTargets = [];
  function frame() {
    if (dirty) {
      // (they take some working out, and only change when the game does: not every frame)
      freshView();
      const spots = shownSpots.slice();
      let targets = shownTargets;
      // Your bomber's line: every piece under it, with its score
      if (aimingBomber()) targets = underBombLine();
      // The shooter, for the lines of sight to its targets
      // (just picked, a piece that can shoot from where it stands shows its targets too)
      const aiming = ['shoot', 'halfShot'].includes(UI.view.mode) || (UI.view.mode === 'go' && targets.length > 0);
      let shooter = aiming ? UI.selected() : null, mortarAim = null, aimWhich = null;
      // The fields a shot that hits more than one piece would land on, shown round its target (Steve)
      let blast = blastFor(shooter, hotTarget);
      // The German's chosen target while it aims (see below), shown like the one under your pointer
      let aimedAt = null;
      // During the German move, show who is aiming at whom (Steve): the shooter's field, a line of fire to the target,
      // its red cross-hair with the score needed. German mortars: the line comes from their mortar off the board.
      // Aiming (before it fires): every target it could hit, with its score and why, as yours show (Steve)
      // A German piece just picked: where it could go, as yours show (Steve)
      if (computerPicked && st.computer) spots.push(...UI.moveSpotsFor(Sim.unitById(st, computerPicked)));
      // (a Move & shoot's aim waits, hidden, until the piece has got there: aimHeld)
      const shownAim = aimHeld ? null : st.computer && st.computer.aim;
      const planned = st.computer && (st.computer.ask || shownAim);
      let others = [];
      // Their bomber: nothing lit while it chooses (as with yours), then its line, and any piece of yours asked
      const bombing = planned && (planned.bomber || planned.bombed);
      if (bombing && st.computer.run) {
        const line = Sim.bomberLine(st.computer.run.x, st.computer.run.y, Sim.bomberHeading(st, Sim.computerSide(st)));
        blast = line.map(f => ({ x: f.x, y: f.y, main: true }));
        if (planned.bombed) {
          const t = Sim.unitById(st, planned.target);
          t.needNow = Sim.bombNeed(st, t);
          t.needWhy = Sim.bombWhy(st, t);
          targets = [t];
        }
      }
      if (planned && !bombing) {
        const shot = planned, t = Sim.unitById(st, shot.target), s = shot.shooter && Sim.unitById(st, shot.shooter);
        if (s) spots.push({ x: s.x, y: s.y, kind: 'charge' });
        spots.push({ x: t.x, y: t.y, kind: 'shoot' });
        if (s) {
          // (a shot after a move needs one more, and says so)
          const moving = !!shot.moving;
          t.needNow = Sim.needFor(st, s, t, moving) + Sim.armourOf(t);
          t.needWhy = Sim.needWhy(st, s, t, moving);
          shooter = s;
          // A German tank's high explosive: the whole field
          blast = Sim.isTank(s) && !Sim.isTank(t) ? [{ x: t.x, y: t.y, main: true }] : [];
          // Still aiming: the other pieces it could have fired on, each with its score
          if (st.computer.aim) others = Sim.targets(st, s).filter(o => o.id !== t.id).map(o => {
            o.needNow = Sim.needFor(st, s, o, moving) + Sim.armourOf(o);
            o.needWhy = Sim.needWhy(st, s, o, moving);
            return o;
          });
        } else {
          t.needNow = Sim.shellNeed(st, t);
          t.needWhy = Sim.shellWhy(st, t);
          mortarAim = t;
          aimWhich = shot.artillery ? 'artillery' : 'mortars';
          // Still aiming: every other piece it could have shelled, each with its arc and score, as yours show when you
          // pick your guns (Steve, 2026-12-18: only the one it chose showed)
          if (st.computer.aim) others = gunChoices(t);
          // Shells on a whole field: where they will fall. German mortars drop on the one piece only
          // (a piece asked may not be the target: they fall round the target)
          const shelling = st.computer.shelling;
          blast = shelling ? Sim.shellFields(shelling.which, shelling.x, shelling.y, Sim.computerSide(st)) : [];
        }
        targets = [t, ...others];
        // (phone version) Its aim in sight: the camera pulls back if the shooter or target is out of view
        // (a gun with more than one target: the whole board, so every arc is seen)
        frameAim(shot, s, t, !s && others.length > 0);
        // The one it picked stands out, as the target under your pointer does
        if (st.computer.aim && others.length) aimedAt = t;
      }
      // Green rings under pieces that can still act this round, grey under those that have
      const ready = st.computer || st.won || st.lost || st.mode === 'none' ? null : u => Sim.canAct(st, u) || Sim.captainCanRally(st, u);
      const guns = st.computer || st.won || st.lost || st.mode === 'none' ? null : UI.supportState();
      // Something done during the draw (a token landing starts the Germans' move) asks for another draw: keep that
      dirty = false;
      const same = !viewChanged, stateChanged = gameChanged;
      viewChanged = false; gameChanged = false;
      const mode = UI.view.mode || '';
      const more = Board.render(st, {
        same, stateChanged, spots, hover, targets, ready, shooter, mortarAim, aimWhich, guns, blast,
        // (the other targets the computer's gun could have shelled, each with an arc)
        otherAims: mortarAim ? targets.filter(o => o !== mortarAim) : [],
        selected: UI.selected(),
        chosenGun: UI.chosenGun(),
        hotTarget: aimedAt || hotTarget,
        rallies: UI.rallies(),
        computerMove: (st.computer && st.computer.move) || shownMove,
        // (arcs only from the mortars or artillery: the bomber flies its line, Steve 2026-12-18)
        fireFrom: mode.startsWith('fire:') && mode !== 'fire:bomber' ? mode.slice(5) : null,
        compass: compassNow(),
        flightLine: flightLineNow(),
      });
      if (more) dirty = true;
      // (phone version) A glide to a picked piece over: its menu back by it
      if (menuAfterGlide && !Board.gliding()) { menuAfterGlide = false; menuToPiece(); }
      // (phone version) The card while something is picked
      document.body.classList.toggle('picked', !!(UI.selected() || UI.chosenGun()));
      // Every new pick's card starts folded, its facts hidden until tapped (Steve, 2026-12-18)
      foldCardOnNewPick();
      // The card at the bottom of the screen (Steve, 2026-12-12)
      const pickedNow = UI.selected();
      const pickedSide = pickedNow ? pickedNow.side : UI.chosenGun() ? UI.view.supportSide || st.human : null;
      // The card in the bottom corner of the side of the screen whose piece or gun it is, whoever picked it (Steve,
      // 2026-12-18): the left player's bottom left, the right player's (the computer's) bottom right
      const cardSide = pickedSide && Board.screenSideOf(pickedSide);
      if (pickedSide) document.body.classList.toggle('card-right', cardSide === 'right');
      // Red score bubbles just put on the table: the menu and the hover box move off any they cover (Steve, 2026-11-24)
      if (!same) clearRedBubbles();
      const p = Board.screenPoint(st.objective.x + 0.5, st.objective.y, 0.35), r = board.getBoundingClientRect();
      // No goal on this map (Steve: the beach): no label for it
      $('#label').style.display = st.noGoal ? 'none' : '';
      Object.assign($('#label').style, { left: p.x - r.left + 'px', top: p.y - r.top + 'px' });
      // Taken: the round it must be held through, so nobody has to remember
      // (and once it is won, just its name with the cup)
      $('#label').textContent = st.won && st.holdUntil ? `🏆 ${st.objective.name}` : st.holdUntil ? `🚩 ${st.objective.name}: hold all of round ${st.holdUntil}` : `🎯 ${st.objective.name}`;
    }
    requestAnimationFrame(frame);
  }

  function fit() {
    const r = board.getBoundingClientRect();
    Board.resize(Math.max(200, r.width), Math.max(200, r.height));
    redraw();
  }

  // ---------- Both sides' turns alike (Steve, 2026-12-15) ----------

  // Once everything going on has been seen to its end: shots landed and fights over, the dice read, the piece that moved
  // arrived and seen there, the words on the table read. Then do `next`. The same for your tokens and the computer's
  function whenSeen(next) {
    const left = Math.max(Board.busyFor(), Board.diceLeft(), Board.moveLeft(), Board.wordsLeft());
    if (left > 0) { pause(() => whenSeen(next), left + 50); return; }
    next();
  }

  // Your shot (Steve, 2026-12-15: as the computer's): the camera goes over to the target first, and then it is fired.
  // If your piece has more to do after it, the camera comes back to it
  const LOOK_FIRST = 600;              // ms for the camera to get there
  function lookThenFire(target, fire) {
    const shooter = UI.selected();
    asking = true;                                                      // the table waits meanwhile
    Board.closeInOn(target.x + 0.5, target.y + 0.5);
    redraw();
    later(() => {
      asking = false;
      fire();
      if (shooter) later(() => whenSeen(() => backToPiece(shooter)), TOKEN_SEEN);
    }, LOOK_FIRST);
  }
  // The camera back on your piece after its shot, if its token isn't over (a captain with a rally left, say) and you
  // haven't moved the table yourself
  function backToPiece(shooter) {
    const stillGoing = st.activeId === shooter.id && st.drawn === st.human && shooter.x !== null;
    if (!stillGoing) return;
    if (Board.movedByHand()) return;
    Board.closeInOn(shooter.x + 0.5, shooter.y + 0.5, shooter.side, inReach());
    redraw();
  }

  // ---------- The bag ----------

  // Draw the next token: it grows and floats to the middle of the table, then that side moves. An empty bag ends the round
  function drawNext() {
    // One side wiped out: the game stops at once (Steve: the round isn't finished)
    if (st.won || st.lost) return showResult();
    // Shots still flying (a tank turns before it fires), or their dice only just down: the next token waits, so every
    // roll can be read
    // (and a piece on its way gets there first, and any words are read)
    const flying = Math.max(Board.busyFor(), Board.diceLeft(), Board.moveLeft(), Board.wordsLeft());
    if (flying > 0) { pause(drawNext, flying + 100); return; }
    // Basic training: a lesson being read holds the next token until "Got it"
    if (Tutorial.holds()) { later(drawNext, 300); return; }
    // Nothing moving and nobody asked: the battle kept as it stands, in case the page is shut
    if (gameStarted) Save.keep(st, VERSION, Tutorial.place());
    const side = Sim.drawToken(st);
    if (!side) return nextRound();
    // Every token drawn: the camera right out to the whole board (Steve, 2026-12-12)
    Board.wholeBoard();
    // Every token drawn: the last piece or gun picked is let go, and its card closes (Steve, 2026-12-12)
    letGo();
    // (no timer token in the phone version, but a game Sim made with one still ends its round)
    if (side === 'timer') { nextRound(); return; }
    UI.flyToken(side, () => {
      if (Sim.isRobot(st, side)) return chooseComputer();
      // No American piece able to move on it: the token is used up
      if (!Sim.humanCanMove(st)) { Sim.passToken(st); Board.clearToken(); changed(); pause(drawNext, BETWEEN); return; }
      changed();
    });
  }

  // The bag is empty (or the timer came out): the round ends, then a new one starts with a full bag
  function nextRound() {
    Sim.endRound(st);
    changed();
    if (st.won || st.lost) return showResult();
    Sim.startRound(st);
    changed();
    // The whole board, to see them all go
    Board.wholeBoard();
    // Every piece's token flies back into the bag (Steve), then the first is drawn
    UI.returnTokens(() => pause(drawNext, BETWEEN));
  }

  // Pass on an American token (no button for it now, Steve: each piece has Skip turn; the screenshot tool still uses it)
  function pass() {
    if (st.won || st.lost || st.computer || st.drawn !== st.human) return;
    UI.closeMenu();
    UI.view.mode = null;
    Sim.passToken(st);
    Board.clearToken();
    changed();
    pause(drawNext, BETWEEN);
  }

  // The computer picks its German piece as you would (Steve): the pick-up sound and the ring round it, then a moment
  // later it moves (its moving sounds are the same as yours: men running, tanks driving)
  // (and, as yours show when picked, where it could go: Steve)
  const COMPUTER_PICK_PAUSE = 870;
  let computerPicked = null;           // the German piece picked, until it moves: its moves show on the table
  function chooseComputer() {
    const move = st.computer && st.computer.move;
    // A piece, or their mortars or artillery off the board
    if (move && move.id) { Sound.play('select'); Board.bounce(Sim.unitById(st, move.id)); computerPicked = move.id; }
    if (move && move.gun) { Sound.play('select'); Board.bounceGun(Sim.computerSide(st), move.gun); }
    // Its card comes up as yours does when you pick one (Steve, 2026-12-18: both sides alike), with the same white ring;
    // it stays until the next token is drawn (letGo in drawNext)
    showComputerCard(move);
    // (phone version, Steve 2026-12-12) The camera closes in on the piece it picked, as on one of yours
    closeInOnComputer(move);
    // The dice of the last attack go once the next piece is chosen (Steve), theirs as yours
    Board.clearDice();
    changed();
    pause(runComputer, COMPUTER_PICK_PAUSE);
  }

  // The computer's pick on the card, as a pick of yours is: the piece's card, or its gun's (mortars, artillery, bomber)
  function showComputerCard(move) {
    // Nothing picked on this token
    if (!move) return;
    // A piece: picked as you would look at one of theirs (its card, no buttons, as it isn't yours)
    if (move.id) {
      const u = Sim.unitById(st, move.id);
      if (u && u.x !== null) UI.inspect(u);
      // (its card reads Ready until it has had its go, though its token already counts it as moved)
      UI.view.beforeGo = move.id;
      return;
    }
    // A gun off the board: its card, on its own side, as yours is
    if (move.gun) UI.inspectGun(Sim.computerSide(st), move.gun);
  }

  // The German piece moves; before it fires, its targets show as yours do (Steve), then if it fires on a piece that
  // could take cover, ask first
  const COMPUTER_AIM_SHOWN = 930;
  function runComputer() {
    // The piece it picked, and where it stood, to follow it if it moves
    const picked = computerPicked ? Sim.unitById(st, computerPicked) : null;
    const stoodAt = picked ? { x: picked.x, y: picked.y } : null;
    computerPicked = null;
    // Its go now: its card shows what it did from here on
    UI.view.beforeGo = null;
    const r = Sim.computerStep(st, true);
    // A Move & shoot: the move first, then its aim
    if (r.aim && r.aim.moving) return arriveThenAim(r.aim);
    if (r.aim) {
      changed();
      pause(runComputer, COMPUTER_AIM_SHOWN + Board.busyFor());
      return;
    }
    if (r.ask) return ask(r.ask);
    // Keep what it did on the table a moment after the token ends, so you can see it (Steve)
    shownMove = st.computer && st.computer.move;
    Sim.endComputerToken(st);
    changed();
    // It moved (Steve, 2026-12-13): the camera goes with it
    followIfMoved(picked, stoodAt);
    // The Germans' move wiped one side out: the game is over
    if (st.won || st.lost) return showResult();
    pause(() => whenSeen(() => { shownMove = null; redraw(); Board.clearToken(); pause(drawNext, BETWEEN); }), TOKEN_SEEN);
  }

  // A piece of yours under fire: Stand fast or Take cover, in a word bubble by it (Steve: no dialog)
  function ask(shot) {
    const t = Sim.unitById(st, shot.target);
    UI.closeMenu();
    changed();
    // Once the table shows the shot (its score bubble placed), put the choice by the piece
    requestAnimationFrame(() => requestAnimationFrame(() => UI.openAsk(t, answer)));
  }

  function answer(pull) {
    Sim.answer(st, pull);
    changed();
    // A moment to see the dice before the Germans carry on
    later(runComputer, 350);
  }

  // The game is over: the message waits until the table has shown the last shot landing (Steve: it came up before the
  // last piece was hit), then a moment more to see it
  const RESULT_PAUSE = 900;
  let resultWaiting = false;
  function showResult() {
    // Called once for the end, however many ways it is reached
    if (resultWaiting) return;
    resultWaiting = true;
    Save.forget();                                                      // it is over: nothing to carry on
    // Paris taken (Steve): fireworks over the Eiffel Tower, and the message waits a few seconds more so they can be seen
    const liberated = parisLiberated();
    const wait = () => Board.settledIn() + RESULT_PAUSE + (liberated ? FIREWORKS_FIRST : 0);
    // Two frames, so the table has started showing the shots, then until they land
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (liberated) later(celebrate, Board.settledIn() + RESULT_PAUSE);
      later(openResult, wait());
    }));
  }

  // The Americans have taken Paris: the last battle of the campaign won
  const parisLiberated = () => st.won && st.map.id === 'paris';
  const FIREWORKS_FIRST = 4500;      // how long the fireworks go before the message comes up
  const FIREWORKS_FOR = 14;          // how many seconds of fireworks
  function celebrate() {
    Board.fireworks(st.objective.x + 0.5, st.objective.y + 0.5, FIREWORKS_FOR);
    // A rocket going up and bursting about every 0.6 seconds, a little off the beat
    for (let k = 0; k < FIREWORKS_FOR / 0.6; k++) Sound.play('firework', k * 0.6 + Math.random() * 0.3);
    changed();
  }

  // Did the player win this battle (Steve: only a win goes on to the next one)? Playing the Germans: the Americans lost,
  // and not a draw. Otherwise, one human or two, or two robots: the Americans won (the campaign is theirs)
  function playerWon() {
    if (st.mode === 'de') return st.lost && !st.draw;
    return st.won;
  }
  // The battle to play next: won, the one after this in the campaign (after Paris, back to the beach), or the next
  // bonus battle that can be played (after the last, back to the first, the Winter War, Steve 2026-11-21); otherwise
  // this one again
  function nextMapId() {
    if (!playerWon()) return st.map.id;
    return nextInList(st.map.id);
  }
  // The battle after this one in its own list, going round from the end to the start
  function nextInList(id) {
    // The campaign, or the bonus battles that have a map
    const campaign = CAMPAIGN.includes(id);
    const list = campaign ? CAMPAIGN : BONUS.filter(b => !b.stamp && MAPS.some(m => m.id === b.id)).map(b => b.id);
    const here = list.indexOf(id);
    // (a battle in neither list: itself)
    if (here < 0) return id;
    return list[(here + 1) % list.length];
  }

  // The end of a battle (Steve, 2026-11-21: no Next battle button): the New game screen, how it ended at its top, the
  // battle to play next lit, and the same commanders
  function openResult() {
    resultWaiting = false;
    letSleep();
    const twoAlike = st.mode === 'both' || st.mode === 'none';
    const ending = parisLiberated() ? PARIS_LIBERATED : st.evac ? evacEnding() : twoAlike ? plainEnding() : st.mode === 'de' ? germanEnding() : americanEnding();
    $('#result-title').textContent = ending.title;
    $('#result-text').textContent = ending.text;
    // The next battle lit on the screen
    chosenMap = nextMapId();
    askSide(true);
  }

  // The end of the campaign (Steve: something historically suitable): de Gaulle at the Hôtel de Ville on the evening of
  // 25 August 1944, and the bells
  const PARIS_LIBERATED = {
    title: '🎆 Paris is liberated!',
    text: '25 August 1944. "Paris! Paris outraged! Paris broken! Paris martyred! But Paris liberated!" (General de Gaulle, at the Hôtel de Ville that evening). The bells of Notre-Dame ring out across the city for the first time in four years.',
  };

  // How Dunkirk ended (Steve): the British got away or were trapped, said for whoever is playing
  function evacEnding() {
    if (st.draw) return { title: '🤝 A draw', text: st.report[0] };
    // Playing the Germans, the British getting away is a loss
    const germanPlayer = st.mode === 'de';
    if (st.won) return { title: germanPlayer ? '💀 The British got away' : '⛵ The British get away', text: st.report[0] };
    return { title: germanPlayer ? '🏆 The beach is yours' : '💀 The British are trapped', text: st.report[0] };
  }

  // How it ended with no one player to win or lose it: two humans, or two robots
  function plainEnding() {
    if (st.draw) return { title: '🤝 A draw', text: st.report[0] };
    // (the 'de' side by its own name: the Finns in the Winter War)
    if (st.lost) return { title: `🏆 The ${Sim.sideName(st, 'de')} win`, text: st.report[0] };
    const germansLeft = st.units.some(u => u.side === 'de' && u.x !== null);
    const us = Sim.sideName(st, 'us');
    return { title: germansLeft ? `🏆 The ${us} take ${st.objective.name}` : `🏆 The ${us} win`, text: st.report[0] };
  }

  // How it ended for a player commanding the Americans: a side wiped out, the village taken, or time run out
  function americanEnding() {
    const germansLeft = st.units.some(u => u.side === 'de' && u.x !== null);
    const usLeft = st.units.some(u => u.side === 'us' && u.x !== null);
    const winTitle = germansLeft ? `🏆 ${st.objective.name} is ours` : '🏆 The Germans are wiped out';
    const loseTitle = usLeft ? '⌛ The attack has failed' : '💀 The company is wiped out';
    return { title: st.draw ? '🤝 A draw' : st.won ? winTitle : loseTitle, text: st.report[0] };
  }

  // How it ended for a player commanding the Germans: every American piece gone (their guns off the table don't count),
  // or the village lost, or every German gone
  function germanEnding() {
    if (st.draw) return { title: '🤝 A draw', text: st.report[0] };
    const round = Sim.roundText(st.turn);
    const us = Sim.sideName(st, 'us');
    // Held out (Steve, 2026-11-15): nobody of theirs left to take the goal, and nothing of yours can hurt what is left
    const usLeft = st.units.some(u => u.side === 'us' && u.x !== null);
    if (st.lost && usLeft) return { title: '🏆 The attack has failed', text: st.report[0] };
    if (st.lost) return { title: `🏆 The ${us} are destroyed`, text: `🏆 Nothing is left of the ${us} on the table, in ${round}. The attack has failed.` };
    const germansLeft = st.units.some(u => u.side === 'de' && u.x !== null);
    if (germansLeft) return { title: `💀 ${st.objective.name} has fallen`, text: `💀 The ${us} took ${st.objective.name} and held it for the whole of ${round}.` };
    return { title: '💀 Your company is wiped out', text: `💀 Every German on the field is destroyed, in ${round}.` };
  }

  // ---------- Input ----------

  // Two humans (Steve): each piece under fire is asked in turn, Stand fast or Take cover, by the other player; then the shot
  let asking = false;
  function askThenFire(pieces, fire) {
    if (!pieces.length) { asking = false; fire(); return; }
    asking = true;
    const t = pieces.shift();
    UI.closeMenu();
    changed();
    requestAnimationFrame(() => requestAnimationFrame(() => UI.openAsk(t, pull => {
      if (pull) Sim.takeCover(st, t);
      askThenFire(pieces, fire);
    })));
  }

  board.addEventListener('click', e => {
    if (e.target.closest('#menu')) return;
    // Waiting for Stand fast or Take cover: the rest of the table waits too
    if ((st.computer && st.computer.ask) || asking) return;
    // Two robots: nothing to command, any piece clicked just shows what it is
    if (st.mode === 'none') {
      const piece = Board.pieceUnder(st, e.clientX, e.clientY);
      if (piece) { Sound.play('select'); Board.bounce(piece); UI.inspect(piece); changed(); return; }
      // Or any gun off the board, either side's; or nothing: the wait is cut short (Steve, 2026-12-19)
      if (!lookAtGun('us', e) && !lookAtGun('de', e)) hurry();
      return;
    }
    // Nothing for you to do yet (the computer's go, or a go still being shown): a tap on no piece or gun cuts the wait
    // short (Steve, 2026-12-19)
    const watching = !!st.computer || !st.drawn || drawing;
    if (watching && !st.won && !st.lost && !Board.pieceUnder(st, e.clientX, e.clientY)) {
      if (!lookAtGun('us', e) && !lookAtGun('de', e)) hurry();
      return;
    }
    // (one tap does an order, Steve 2026-12-12: no tapping twice to move)
    // The bomber being aimed: a tap on the board lays its line there, as a drag does; off the board puts it down
    if (aimingBomber() && Board.fieldAt(e.clientX, e.clientY)) { layBombLine(e.clientX, e.clientY); return; }
    const enemy = Sim.computerSide(st);
    UI.closeMenu();
    // The captain rallying: the blue target nearest the click (Steve)
    const rallied = Board.targetAt(UI.rallies(), e.clientX, e.clientY);
    if (rallied && UI.rallyTarget(rallied)) { changed(); return; }
    // Shooting: the red cross-hair nearest the click, even one over a house. In a field it can charge into for hand to
    // hand (Steve: clicking the ground there fired instead), only a click right on the cross-hair shoots
    const ground = Board.fieldAt(e.clientX, e.clientY);
    const fightThere = ground && UI.chargesInto(ground.x, ground.y);
    const aimed = Board.targetAt(UI.targets(), e.clientX, e.clientY, fightThere ? AIM_EXACT : undefined);
    const shotAsks = aimed ? UI.asksForShot(aimed) : null;
    if (shotAsks) {
      askThenFire(shotAsks, () => lookThenFire(aimed, () => {
        if (UI.shootTarget(aimed)) hotTarget = null;
        changed();
        if (st.won || st.lost) showResult();
      }));
      return;
    }
    // Your mortars or artillery off the board: choose them like a piece
    const gun = !st.computer && Board.gunAt(e.clientX, e.clientY, st.human);
    if (gun) {
      Sound.play('select'); Board.bounceGun(st.human, gun); Board.clearDice(); UI.selectSupport(gun);
      // Picked again: the compass spins again, to the same direction (Steve)
      // (the whole board, to lay its line anywhere on it)
      if (gun === 'bomber') { Board.respinCompass(); Board.wholeBoard(); }
      changed();
      // (phone version, Steve 2026-12-12: no menu by it; its card at the side of the screen has Skip turn)
      return;
    }
    const f = Board.fieldAt(e.clientX, e.clientY);
    // The other side's gun off the board (Steve, 2026-11-23): ring it and show what it is, as their pieces are, when the
    // click is on no piece and isn't the chosen piece's action
    const onPiece = Board.pieceUnder(st, e.clientX, e.clientY);
    const onAction = f && UI.actsOn(f.x, f.y);
    if (!onPiece && !onAction && lookAtGun(enemy, e)) return;
    // Off the table: whatever was picked is put down, and its card goes (Steve, 2026-12-12)
    if (!f) { letGo(); return; }
    // The enemy's piece clicked, when the click isn't the chosen piece's action: ring it and show what it is (Steve).
    // Its model under the pointer, or the nearest of them in a field with none of yours
    const under = Board.pieceUnder(st, e.clientX, e.clientY);
    const foeField = !Sim.at(st, f.x, f.y, st.human).length && Sim.at(st, f.x, f.y, enemy).length;
    const foe = under && under.side === enemy ? under : !under && foeField ? Board.pieceAt(st, e.clientX, e.clientY, enemy) : null;
    if (foe && !UI.actsOn(f.x, f.y)) { Sound.play('select'); Board.bounce(foe); UI.inspect(foe); changed(); return; }
    // A click on a lit field that fires: the other player is asked first, then the click goes through
    const clicked = { x: e.clientX, y: e.clientY };
    const fieldAsks = UI.asksForField(f.x, f.y);
    if (fieldAsks) { askThenFire(fieldAsks, () => lookThenFire(f, () => clickOnField(f, clicked))); return; }
    clickOnField(f, clicked);
  });

  // A tap on nothing that acts (Steve, 2026-12-12): the piece or gun picked is let go, so its card and menu go
  function letGo() {
    UI.dropSupport();
    UI.view.sel = null;
    UI.view.beforeGo = null;
    UI.view.mode = null;
    UI.closeMenu();
    changed();
  }

  // A side's gun under the pointer, if there is one: ringed, its card shown, no orders. True if there was one
  function lookAtGun(side, e) {
    const gun = Board.gunAt(e.clientX, e.clientY, side);
    if (!gun) return false;
    Sound.play('select');
    Board.bounceGun(side, gun);
    UI.inspectGun(side, gun);
    changed();
    return true;
  }

  // How close to a cross-hair, in pixels, a click must be to shoot rather than charge into that field (Steve)
  const AIM_EXACT = 26;

  // Your piece at a click: the one under it; for a finger, less sure of its aim, one still to go near by counts too
  function pieceTapped(clicked) {
    const under = Board.pieceAt(st, clicked.x, clicked.y, st.human);
    if (fingers.lastKind() !== 'touch') return under;
    const ready = st.units.filter(u => u.side === st.human && u.x !== null && Sim.canAct(st, u));
    return Touch.pieceMeant(clicked, under, ready, Board.pieceScreen);
  }
  // A click on a field: the chosen piece's action there, or the piece under the pointer chosen
  function clickOnField(f, clicked) {
    // The piece picked before, and where it stood, to follow it if this moves it
    const chosen = UI.selected();
    const stoodAt = chosen ? { x: chosen.x, y: chosen.y } : null;
    // The one piece under the pointer (the nearest in the field if the click misses the models)
    const mine = UI.clickField(f.x, f.y, pieceTapped(clicked), f.side);
    changed();
    // Your piece moved (Steve, 2026-12-13): the camera goes with it
    followIfMoved(chosen, stoodAt);
    // Your piece picked: its card at the side of the screen, with what it can do besides moving and shooting (phone
    // version, Steve 2026-12-12: no menu by it). Picking the next piece clears the last shots' dice; the pick-up sound
    // as you choose it (Steve)
    if (mine) {
      Sound.play('select'); Board.bounce(mine[0]); Board.clearDice(); UI.closeMenu(); $('#tip').style.display = 'none';
      // (phone version) Picked: the camera closes in on it (with the mouse too, Steve 2026-12-13)
      zoomToPick(mine[0]);
    }
    if (st.won || st.lost) showResult();
  }

  // (the captain's Rally after his move, the PaK's ambush after moving and the T-35's hull MGs are on the card now)
  // ---------- Fingers (phone version, layer 1) ----------

  // A computer's Move & shoot (Steve, 2026-12-12): the camera goes with the piece as it moves, and only once it has
  // got there does its aim show (the red target, its score), the camera then going over to the target
  function arriveThenAim(shot) {
    aimHeld = true;                                                     // the aim waits
    const mover = Sim.unitById(st, shot.shooter);                       // the piece moving (already there in the rules)
    changed();                                                          // the move plays on the table
    if (mover.x !== null) Board.followPiece(mover.id);                 // the camera goes with it, field by field
    pause(() => whenSeen(showHeldAim), TOKEN_SEEN);                     // until it is there (and any ambush shown)
  }
  // The piece is there: its aim shows, the camera goes to the target (frameAim), then it fires
  function showHeldAim() {
    aimHeld = false;                                                    // the aim is shown now
    changed();                                                          // draws it, and frames the target
    pause(runComputer, COMPUTER_AIM_SHOWN + Board.busyFor());           // a moment to see it, then the shot
  }

  // A piece that has just moved to another field (Steve, 2026-12-13: "when a piece moves we must follow it"): the
  // camera goes with it, as close as on a pick, until it stands still
  function followIfMoved(u, stoodAt) {
    // Nothing picked, or it was killed on its way
    if (!u || !stoodAt || u.x === null) return;
    // Still in the same field: nothing to follow
    const moved = u.x !== stoodAt.x || u.y !== stoodAt.y;
    // (or gone to another hedge of it, with a shot still to choose: the camera shows every shot, Steve 2026-12-16)
    const shotToChoose = UI.selected() === u && UI.view.mode === 'halfShot';
    if (!moved && !shotToChoose) return;
    // Yours, with a shot still to choose: every one of them in the picture
    Board.followPiece(u.id, shotToChoose ? inReach() : []);
  }

  // The computer's aim (Steve, 2026-12-12): once it has picked its target, the camera goes over to it, as close as on a
  // piece picked, the way you would look at it on your own turn. Once for each aim
  let framedAim = null;
  function frameAim(shot, shooter, target, wide = false) {
    if (framedAim === shot) return;
    framedAim = shot;
    // A gun with a choice of targets: the whole board, every arc in sight (the camera closes in as its shells land)
    if (wide) { Board.wholeBoard(); return; }
    Board.closeInOn(target.x + 0.5, target.y + 0.5);                    // (off the piece it was going with, if any)
  }
  // The other pieces the computer's mortars or artillery could fire on besides `t`, each with its score and why
  function gunChoices(t) {
    // Every one its guns could fire on, but the one it chose
    const choices = Sim.gunTargets(st, Sim.computerSide(st)).filter(o => o.id !== t.id);
    // Each with its score and why, as yours show
    for (const o of choices) {
      o.needNow = Sim.shellNeed(st, o);
      o.needWhy = Sim.shellWhy(st, o);
    }
    return choices;
  }
  // The computer's pick: the camera closes in on its piece. A gun off the board hops where it is, the whole board still
  // in sight, as when you pick one of yours
  function closeInOnComputer(move) {
    if (!move) return;
    const u = move.id ? Sim.unitById(st, move.id) : null;
    if (!u || u.x === null) return;
    // (everywhere it could go and everything it could shoot at in the picture, as with yours)
    const reach = UI.moveSpotsFor(u).concat(Sim.targets(st, u));
    Board.closeInOn(u.x + 0.5, u.y + 0.5, u.side, reach);
  }

  // A piece of yours picked (phone version): the camera glides in on it (ZOOM.pick times the whole board, or nearer if
  // you have pinched in), so its fields are big enough to tap. Its menu waits until the camera is there
  let menuAfterGlide = false;
  function zoomToPick(u) {
    Board.closeInOn(u.x + 0.5, u.y + 0.5, u.side, inReach());
    if (!Board.gliding()) return;
    UI.parkMenu();
    menuAfterGlide = true;
  }
  // The parked menu back by the piece picked, wherever it is on the screen now
  function menuToPiece() {
    const u = UI.selected();
    if (!u || u.x === null) return;
    const box = board.getBoundingClientRect(), spot = Board.pieceScreen(u);
    UI.unparkMenu(spot.x - box.left, spot.y - box.top, box);
  }

  // ---------- The bomber's line (Steve, 2026-12-16: drag it, then Send) ----------

  const aimingBomber = () => UI.view.mode === 'fire:bomber';
  // The line laid through the field under a finger, keeping the way the compass points. Off the board: it stays put
  function layBombLine(clientX, clientY) {
    const f = Board.fieldAt(clientX, clientY);
    const now = UI.view.bombAt;
    if (!f || (f.x === now.x && f.y === now.y)) return;
    UI.view.bombAt = { x: f.x, y: f.y };
    redraw();
  }
  // Every piece under the line, yours too, each with the score its bomb needs
  function underBombLine() {
    const at = UI.view.bombAt;
    const line = Sim.bomberLine(at.x, at.y, Sim.bomberHeading(st, st.human));
    const pieces = line.flatMap(f => Sim.at(st, f.x, f.y));
    for (const t of pieces) {
      t.needNow = Sim.bombNeed(st, t);
      t.needWhy = Sim.bombWhy(st, t).concat(t.side === st.human ? ['⚠ yours'] : []);
    }
    return pieces;
  }
  // Send pressed on its card: it flies along the line
  function sendBomber() {
    if (!aimingBomber() || asking) return;
    const at = UI.view.bombAt;
    const r = Sim.actFire(st, 'bomber', at.x, at.y);
    if (!r.ok) return;
    UI.view.mode = null;
    changed();
    if (st.won || st.lost) showResult();
  }

  // Drag to move about the table, pinch (or the mouse wheel) to zoom. The menu by a piece steps out of the way meanwhile
  const fingers = Touch.attach(board, {
    start() {
      // (not the Take cover question: it waits where it is)
      if (!(st.computer && st.computer.ask) && !asking) UI.parkMenu();
      $('#tip').style.display = 'none';
    },
    pan(fromX, fromY, toX, toY, count) {
      // The bomber being aimed: one finger drags its line, not the table (two still move and zoom the table)
      if (aimingBomber() && count === 1) { layBombLine(toX, toY); return; }
      Board.panFromTo(fromX, fromY, toX, toY);
      dirty = true;
    },
    zoom(factor, x, y) { Board.zoomAt(factor, x, y); dirty = true; },
    end() {
      // Labels placed again for the new view; the menu back by its piece
      redraw();
      menuAfterGlide = false;
      menuToPiece();
    },
  });
  // The click a drag or pinch ends with is not a click on the table (caught before the table's own click)
  board.addEventListener('click', e => {
    if (!fingers.swallowClick()) return;
    e.stopImmediatePropagation();
    e.preventDefault();
  }, true);
  // The piece or gun the card was last shown for, so a new pick's card starts folded
  let cardFor = null;
  function foldCardOnNewPick() {
    // What is picked now: a piece's id, or a gun's side and name
    const gun = UI.chosenGun();
    const u = UI.selected();
    const now = u ? u.id : gun ? gun.side + ':' + gun.which : null;
    // The same as before: left as it is (open if you opened it)
    if (now === cardFor) return;
    cardFor = now;
    // Something else: folded
    document.body.classList.remove('card-open');
  }
  // The card on a phone: a tap opens its facts and buttons, another closes them (its buttons work as ever)
  $('#card').addEventListener('click', e => {
    if (e.target.closest('button')) return;
    document.body.classList.toggle('card-open');
  });

  board.addEventListener('mousemove', e => {
    // The cross-hair under the pointer grows, so it is clear which target a click will fire on
    const hot = Board.targetAt(viewStale ? UI.targets() : shownTargets, e.clientX, e.clientY);
    if ((hot && hot.id) !== (hotTarget && hotTarget.id)) { hotTarget = hot; redraw(); }
    const f = Board.fieldAt(e.clientX, e.clientY);
    const sameField = f && hover && f.x === hover.x && f.y === hover.y;
    if ((sameField && f.side === hover.side) || (!f && !hover)) return;
    hover = f; redraw();
    // (phone version, Steve 2026-12-12: no box describing each field)
  });
  board.addEventListener('mouseleave', () => { hover = null; redraw(); $('#tip').style.display = 'none'; });

  // The hover box's line for a thing in a field: what it does
  function featureLine(thing) {
    const kind = FEATURES[thing.kind];
    // A minefield (Steve, 2026-11-14): going in or out, a roll of MINES.need or more sets off a mine
    if (kind.mines) return `${thing.name}: movement damage on ${MINES.need}+`;
    // A tank trap: tanks can't go in, men in it have cover
    if (kind.stopsTanks) return `${thing.name}: no tank can enter; men here +1 cover`;
    // Something tall: it hides what is behind it
    if (thing.blocksView) return `${thing.name}: blocks the view, +1 cover past its corner`;
    // Anything else takes up the ground
    return `${thing.name}: nobody can stand there`;
  }

  // A field's name on hover, and what it does: houses' and trees' cover (see PLACE_COVER) and the view; the river. forest:
  // the map's orchards are pine forest (Steve, 2026-11-16: the Bulge), which no tank can go into
  function fieldWords(t, forest) {
    const NAMES = { field: 'Field', orchard: 'Orchard', village: 'Village', hamlet: 'Hamlet', river: 'River', sea: 'Sea', beach: 'Beach', street: 'Street', square: 'Square', court: 'Courtyard', yard: 'Railway tracks', bridge: 'Bridge', laneEW: 'Lane', laneNS: 'Lane', crossroads: 'Crossroads' };
    // The pine forest
    if (forest && t === 'orchard') return { name: 'Pine forest', note: "Tanks can't go in. Nobody sees through it" };
    const place = PLACE_COVER[t];
    // Houses or trees
    if (place) return { name: NAMES[t], note: `${t === 'orchard' ? 'Trees' : 'Houses'}: +${place.men} to hit men here, +${place.tank} a tank, +${place.shells} with mortars or artillery; none for an enemy in this same field. Seen into and out of, never through` };
    // The river
    if (t === 'river') return { name: NAMES[t], note: 'Nothing can cross except at a bridge' };
    return { name: NAMES[t], note: '' };
  }

  // What is in a field, on hover
  function tooltip(e, f, extra = '') {
    const tip = $('#tip');
    if (!f) { tip.style.display = 'none'; return; }
    const here = Sim.at(st, f.x, f.y);
    // (Dunkirk's 'us' side is British, Steve)
    const usWord = { us: 'US', uk: 'British', su: 'Soviet' }[Sim.armyOf(st)];
    // (the Finns, Steve: the Winter War)
    const deWord = Sim.deArmyOf(st) === 'fi' ? 'Finnish' : 'German';
    const lines = here.map(u => `${u.side === 'us' ? usWord : deWord} · ${u.name}${u.kind === 'company' ? ` · ${u.platoons} sections` : ''}${u.ambush ? ' · in ambush' : ''}${u.shocked ? ' · shaken' : ''}`);
    // A wreck in the field: it is there to be hidden behind
    if (Sim.wreckAt(st, f.x, f.y)) lines.push('Burnt-out tank: blocks the view, +1 cover past its corner');
    // A café, a barn, a fountain or a pond: what it takes, and whether it blocks the view
    for (const thing of Sim.featuresAt(st, f.x, f.y)) lines.push(featureLine(thing));
    const t = Sim.tileType(f.x, f.y);
    const words = fieldWords(t, !!st.map.forest);
    // A village field takes the name of the nearest village
    const village = t === 'village' ? st.map.villages.slice().sort((a, b) => (Math.abs(a.x - f.x) + Math.abs(a.y - f.y)) - (Math.abs(b.x - f.x) + Math.abs(b.y - f.y)))[0].name : null;
    tip.innerHTML = `<b>${village || words.name}</b>${words.note ? `<br><span style="color:var(--muted)">${words.note}</span>` : ''}${lines.length ? '<br>' + lines.join('<br>') : ''}${extra ? `<br><b class="tap-again">${extra}</b>` : ''}`;
    const r = board.getBoundingClientRect();
    tip.style.display = 'block';
    tipPointer = { x: e.clientX - r.left, y: e.clientY - r.top };
    placeTip(r);
  }

  // The piece's menu and the hover box, placed again if a red score bubble is now under them
  function clearRedBubbles() {
    UI.keepMenuClear();
    const tip = $('#tip');
    const tipShows = tip.style.display === 'block' && tipPointer;
    if (!tipShows) return;
    const r = board.getBoundingClientRect();
    if (UI.onARedBubble(tip, r)) placeTip(r);
  }

  // Where the hover box goes, for the pointer it was opened by
  let tipPointer = null;
  function placeTip(r) {
    const tip = $('#tip'), pointer = tipPointer;
    // Beside the pointer, but clear of the fields lit for the chosen piece, its targets and the pieces to rally (Steve:
    // it covered them): the same search as the piece's menu (Labels.menuSpot)
    const lit = UI.litFieldRects(r);
    if (!lit.length) {
      Object.assign(tip.style, { left: Math.min(r.width - 290, pointer.x + 14) + 'px', top: pointer.y + 14 + 'px' });
      return;
    }
    const blocked = lit.concat([{ x: pointer.x - 20, y: pointer.y - 20, w: 40, h: 40, weight: 4 }]);
    const spot = Labels.menuSpot({ w: tip.offsetWidth, h: tip.offsetHeight }, pointer, blocked, r);
    Object.assign(tip.style, { left: spot.x + 'px', top: spot.y + 'px' });
  }

  // The order half given dropped (Esc, or ✕ on a phone); not while Take cover is being asked
  function cancelOrder() {
    if ((st.computer && st.computer.ask) || asking) return;
    UI.view.mode = null;
    UI.closeMenu();
    changed();
  }
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') cancelOrder();
  });
  $('#help-btn').onclick = openHelp;
  // The rules all on the screen at once: the text gets a little smaller until it fits (Steve: no scrolling)
  // How to play, all on the screen with no scrolling (Steve): three tabs of short bullets (Steve, 2026-12-10). The open
  // tab is in three columns (two on a narrow screen), in the biggest type that fits (16 px down to 7)
  let helpTab = 'rules';
  function fitHelp() {
    const help = $('#help'), card = help.querySelector('.card');
    const list = help.querySelector(`.help-tab[data-tab="${helpTab}"] ul`);
    const fits = () => card.scrollHeight <= card.clientHeight + 1;
    list.style.columns = window.innerWidth < 900 ? 2 : 3;
    let size = 16;
    card.style.fontSize = size + 'px';
    // (a phone held sideways: no smaller than 12 px, scrolling instead; it can't all fit there)
    const smallest = window.innerHeight <= 520 ? 12 : 7;
    while (!fits() && size > smallest) {
      size -= 0.25;
      card.style.fontSize = size + 'px';
    }
  }
  function showHelpTab(tab) {
    helpTab = tab;
    for (const el of document.querySelectorAll('#help .help-tab')) el.hidden = el.dataset.tab !== tab;
    for (const b of document.querySelectorAll('#help .help-tabs button')) b.classList.toggle('on', b.dataset.tab === tab);
    fitHelp();
  }
  for (const b of document.querySelectorAll('#help .help-tabs button')) b.onclick = () => showHelpTab(b.dataset.tab);
  function openHelp() {
    $('#help').hidden = false;
    showHelpTab(helpTab);
  }
  // How to play's own New game button (Steve): straight to the choice of battle
  $('#help-new').onclick = () => { $('#help').hidden = true; askSide(); };
  // A click outside a dialog closes it (Steve), as its close button does; New game only once a game is on the table
  for (const id of ['help', 'newgame']) {
    $('#' + id).addEventListener('click', e => {
      if (e.target !== e.currentTarget) return;
      if (id === 'newgame' && !gameStarted) return;
      e.currentTarget.hidden = true;
    });
  }
  // Graphics: Fast or Detailed (Steve, v248; remembered on this computer). The button shows the one in use; click to swap
  const gfxLabel = () => { $('#gfx-btn').textContent = Board.graphicsTier() === 'fast' ? '⚡ Fast' : '✨ Detailed'; };
  $('#gfx-btn').onclick = () => { Board.setGraphics(Board.graphicsTier() === 'fast' ? 'detailed' : 'fast'); gfxLabel(); redraw(); };
  Board.onGraphicsChange(gfxLabel);                                     // (it can swap to Fast by itself when frames are slow)
  gfxLabel();
  // Sound on or off (remembered on this computer)
  const soundIcon = () => { $('#sound-btn').textContent = Sound.isOn() ? '🔊' : '🔇'; };
  $('#sound-btn').onclick = () => { Sound.wake(); Sound.toggle(); soundIcon(); };
  soundIcon();
  $('#help [data-close]').onclick = () => { $('#help').hidden = true; };
  // ---------- New game (phone version, Steve 2026-12-12) ----------
  // The battles in a list scrolling up and down, each a big picture with four points about it and its own Start button;
  // down the left, who plays the player on the left of the screen (Human or Computer), down the right the same for the
  // right. Which army is on which side depends on the battle (the Germans are on the left at Stalingrad)
  let gameStarted = false;
  const PLAYERS_KEY = 'hedgerow-players';
  // Who plays each side of the screen, remembered on this computer; to begin with a human on the left
  function rememberedPlayers() {
    try {
      const saved = JSON.parse(localStorage.getItem(PLAYERS_KEY) || '{}');
      const left = saved.left === 'robot' ? 'robot' : 'human';
      const right = saved.right === 'human' ? 'human' : 'robot';
      return { left, right };
    } catch (e) { return { left: 'human', right: 'robot' }; }
  }
  function rememberPlayers() {
    try { localStorage.setItem(PLAYERS_KEY, JSON.stringify(players)); } catch (e) { /* not remembered: this game still plays that way */ }
  }
  const players = rememberedPlayers();
  // Who plays each side of the screen in a battle: as chosen, unless the battle sets it (Basic training: a human on the
  // left against the computer, Steve 2026-12-12)
  function playersFor(map) {
    return (map && map.locked) || players;
  }
  // The Human or Computer buttons: whichever plays is lit; a battle that sets who plays can't be changed
  function lightPlayers() {
    const map = MAPS.find(m => m.id === chosenMap);
    const playing = playersFor(map);
    const locked = !!(map && map.locked);
    for (const screenSide of ['left', 'right']) {
      for (const who of ['human', 'robot']) {
        const button = $(`#${screenSide}-${who}`);
        button.classList.toggle('on', playing[screenSide] === who);
        button.disabled = locked;
      }
    }
  }
  for (const screenSide of ['left', 'right']) {
    for (const who of ['human', 'robot']) {
      $(`#${screenSide}-${who}`).onclick = () => { players[screenSide] = who; lightPlayers(); };
    }
  }
  // Who plays each army in a battle, from who plays each side of the screen: the Americans (or British, Soviets) are on
  // the left, unless the battle is seen from the far side
  function modeFor(map) {
    const playing = playersFor(map);
    const usWho = map.flip ? playing.right : playing.left;
    const deWho = map.flip ? playing.left : playing.right;
    if (usWho === 'human') return deWho === 'human' ? 'both' : 'us';
    return deWho === 'human' ? 'de' : 'none';
  }
  // The two armies in a battle (us, uk, su, de or fi), left one first
  function armiesOf(map) {
    const usArmy = Sim.armyOf({ map });
    const deArmy = Sim.deArmyOf({ map });
    return map.flip ? [deArmy, usArmy] : [usArmy, deArmy];
  }
  // Under each player's buttons: their army's round token, and their country under it (Steve, 2026-12-12)
  function showArmies(map) {
    const armies = armiesOf(map);
    const screenSides = ['left', 'right'];
    screenSides.forEach((screenSide, i) => {
      const army = armies[i];
      $(`#${screenSide}-army`).innerHTML = UI.TOKEN[army] + `<span class="country">${ARMY_COUNTRY[army]}</span>`;
    });
  }

  // One battle in the list: its picture, title and date, four points, and Start
  function levelRow(id, title, date) {
    const map = MAPS.find(m => m.id === id);
    const row = document.createElement('div');
    row.className = 'level';
    row.id = 'map-' + id;
    row.dataset.map = id;
    const points = (LEVEL_BULLETS[id] || []).map(p => `<li>${p}</li>`).join('');
    row.innerHTML = `<img src="assets/maps/${id}.jpg" alt="">`
      + `<div class="level-text"><h3>${title} <span class="map-date">${date}</span></h3><ul>${points}</ul>`
      + `<div class="level-go"><button class="start">Start</button></div></div>`;
    // A tap anywhere on it picks it, with the click a piece makes when picked (Steve, 2026-12-12); Start plays it
    // and glides it to the middle of the list (Steve, 2026-12-12)
    row.onclick = () => { Sound.wake(); Sound.play('select'); chosenMap = id; lightLevel(true, true); };
    row.querySelector('.start').onclick = ev => { ev.stopPropagation(); chosenMap = id; startChosen(); };
    $('#levels').append(row);
  }
  // A heading in the list
  function levelHeading(text) {
    const h = document.createElement('h3');
    h.className = 'levels-head';
    h.textContent = text;
    $('#levels').append(h);
  }
  levelHeading('The campaign: from the beaches to Paris, summer 1944');
  CAMPAIGN.forEach((id, i) => {
    const map = MAPS.find(m => m.id === id);
    levelRow(id, `${i + 1}. ${map.name}`, map.date);
  });
  levelHeading('Bonus battles');
  for (const bonus of BONUS) levelRow(bonus.id, bonus.name, bonus.date);

  // The battle picked (or next, after a win) lit, and scrolled to the middle of the list
  // glide: a tap on a battle slides it there; opening New game jumps straight to it
  function lightLevel(scroll = false, glide = false) {
    for (const row of document.querySelectorAll('#levels .level')) row.classList.toggle('on', row.dataset.map === chosenMap);
    const lit = $(`#levels .level[data-map="${chosenMap}"]`);
    const behavior = glide ? 'smooth' : 'auto';                         // slide, or jump
    if (scroll && lit) lit.scrollIntoView({ block: 'center', behavior });
    // The tokens under the players, and who plays (Basic training sets it), follow the battle picked
    const map = MAPS.find(m => m.id === chosenMap);
    if (map) showArmies(map);
    lightPlayers();
  }
  // ended: a battle has just ended, and how is shown at the top; otherwise that is hidden
  function askSide(ended = false) {
    $('#result').hidden = ended !== true;
    lightPlayers();
    // Back to the battle on the table; or one kept from before, named, to carry on with (Steve, 2026-12-19)
    const back = $('#newgame [data-close]');
    back.hidden = !gameStarted && !keptWaiting;
    back.classList.toggle('carry-on', keptWaiting);
    back.textContent = keptWaiting ? `▶ Carry on: ${st.map.name}, round ${st.turn}` : '✕ Back to the table';
    $('#newgame').hidden = false;
    lightLevel(true);
  }
  $('#new-btn').onclick = () => askSide();

  // On a phone (phone version): the game fills the whole screen, held sideways, where the browser allows it
  function phoneScreen() {
    if (!window.matchMedia('(pointer: coarse)').matches) return;
    const page = document.documentElement;
    if (!document.fullscreenElement && page.requestFullscreen) {
      page.requestFullscreen({ navigationUI: 'hide' })
        .then(() => (screen.orientation && screen.orientation.lock ? screen.orientation.lock('landscape') : null))
        .catch(() => { /* not allowed here (an iPhone): the page as it is */ });
    }
  }
  // Start on a battle: who plays each army from the two sides, all remembered
  function startChosen() {
    phoneScreen();
    const map = MAPS.find(m => m.id === chosenMap);
    const mode = modeFor(map);
    $('#newgame').hidden = true;
    rememberMode(mode);
    rememberPlayers();
    rememberMap(chosenMap);
    start(undefined, mode);
  }
  $('#newgame [data-close]').onclick = () => {
    $('#newgame').hidden = true;
    if (keptWaiting) carryOn();
  };
  window.addEventListener('resize', fit);

  // ---------- Start ----------
  Hud.init(board);                                                      // the token and dice on the screen, over the table
  Tutorial.init();                                                      // Basic training's lessons, over the table
  Board.init(board);
  gfxLabel();                                                           // the tier Board picked (or the one remembered)
  UI.init(changed, sendBomber);
  // The table waits behind the question (Steve: the game starts by asking which side)
  // (or the battle kept from before, ready to carry on with)
  if (!layKeptBattle()) setTable(undefined, rememberedMode(), chosenMap);
  changed();
  askSide();
  fit();
  // The rules don't open at the start (Steve): How to play opens them
  requestAnimationFrame(frame);

  G.pass = pass;
  G.restart = start;
  G.refresh = changed;
  return G;
})();
