// Hedgerow: start-up, input, drawing the table, and the rounds: tokens drawn from a blind bag one at a time, each side
// moving one piece a token (the Germans with their "take cover?" questions)

window.Game = (() => {
  const G = {};
  let st, hover = null, hotTarget = null, dirty = true;
  // viewChanged: what is marked on the table has changed, not just the cross-hairs' pulse. gameChanged: the game itself has
  let viewChanged = true, gameChanged = true;
  function redraw() { dirty = true; viewChanged = true; }
  // The German move just made ({ id or gun, what }), kept on the table for COMPUTER_MOVE_SHOWN ms after its token ends
  let shownMove = null;
  const COMPUTER_MOVE_SHOWN = 2200;
  const $ = s => document.querySelector(s);
  const board = $('#board');

  // Timers for the game in play: a new game drops those of the last one (they drew a second chain of tokens)
  let gameNumber = 0;
  function later(fn, ms) {
    const game = gameNumber;
    setTimeout(() => { if (game === gameNumber) fn(); }, ms);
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

  // How the bag plays (Steve, 2026-11-15: picked with the sides, the same for both): the timer token in or out, and the
  // blind draw or I go, you go. Remembered on this computer
  const RULES_KEY = 'hedgerow-rules';
  function rememberedRules() {
    try {
      const saved = JSON.parse(localStorage.getItem(RULES_KEY) || '{}');
      // Anything not saved yet: as the game always played (timer in, blind draw)
      const timer = saved.timer !== false;
      const order = saved.order === 'turns' ? 'turns' : 'bag';
      return { timer, order };
    } catch (e) { return { timer: true, order: 'bag' }; }
  }
  function rememberRules(r) {
    try { localStorage.setItem(RULES_KEY, JSON.stringify(r)); } catch (e) { /* not remembered: this game still plays that way */ }
  }
  const rules = rememberedRules();

  // A fresh table, with nothing moving yet
  function setTable(seed, mode, mapId) {
    gameNumber++;
    drawing = false; computerPicked = null; shownMove = null; resultWaiting = false; asking = false;
    Board.reset();
    st = Sim.newGame(seed, mode, mapId, rules);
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
    gameStarted = true;
    Sim.startRound(st);
    changed();
    // The first round's tokens fly into the bag once the pieces are on the table
    later(() => UI.returnTokens(() => later(drawNext, 400)), 700);
  }

  // Something changed: the panel now, the table on the next frame. If that was the American token's piece finishing its
  // move, the next token is drawn
  let drawing = false;
  function changed() {
    // (a first tap shown, then the game moved on: the next tap starts afresh)
    armed = null;
    UI.update();
    redraw();
    gameChanged = true;
    viewStale = true;
    if (!drawing && Sim.activationOver(st)) {
      drawing = true;
      Sim.passToken(st);
      UI.view.mode = null;
      UI.update();
      Board.clearToken();
      // (a hand-to-hand fight still being shown on the table is seen to the end first)
      later(() => { drawing = false; drawNext(); }, 700 + Board.busyFor());
    }
  }

  // The fields your shot at the target under the pointer would land on, when it can hit more than one piece:
  // mortars the whole field, artillery the field and the four next to it, a tank's high explosive at men the whole field
  function blastFor(shooter, target) {
    // The bomber: its line through the field under the pointer, anywhere on the board
    if (UI.view.mode === 'fire:bomber') {
      if (!hover) return [];
      const line = Sim.bomberLine(hover.x, hover.y, Sim.bomberHeading(st, st.human));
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
    if (UI.view.mode === 'fire:bomber') return Sim.bomberHeading(st, st.human);
    const move = st.computer && st.computer.move;
    if (move && move.gun === 'bomber') return Sim.bomberHeading(st, Sim.computerSide(st));
    return null;
  }

  // The bomber's line to draw on the table: under your pointer while you aim, or the one theirs has chosen
  function flightLineNow() {
    if (UI.view.mode === 'fire:bomber') {
      return hover ? { x: hover.x, y: hover.y, heading: Sim.bomberHeading(st, st.human) } : null;
    }
    const run = st.computer && st.computer.run;
    return run ? { x: run.x, y: run.y, heading: Sim.bomberHeading(st, Sim.computerSide(st)) } : null;
  }

  // Draw the table whenever something changed or pieces are still gliding; place the hamlet's name over it
  let viewStale = true, shownSpots = [], shownTargets = [];
  function frame() {
    if (dirty) {
      // (they take some working out, and only change when the game does: not every frame)
      if (viewStale) { shownSpots = UI.spots(); shownTargets = UI.targets(); viewStale = false; }
      const spots = shownSpots.slice();
      let targets = shownTargets;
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
      const planned = st.computer && (st.computer.ask || st.computer.aim);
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
          // Shells on a whole field: where they will fall. German mortars drop on the one piece only
          // (a piece asked may not be the target: they fall round the target)
          const shelling = st.computer.shelling;
          blast = shelling ? Sim.shellFields(shelling.which, shelling.x, shelling.y, Sim.computerSide(st)) : [];
        }
        targets = [t, ...others];
        // (phone version) Its aim in sight: the camera pulls back if the shooter or target is out of view
        frameAim(shot, s, t);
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
        selected: UI.selected(),
        chosenGun: UI.chosenGun(),
        hotTarget: aimedAt || hotTarget,
        rallies: UI.rallies(),
        computerMove: (st.computer && st.computer.move) || shownMove,
        fireFrom: mode.startsWith('fire:') ? mode.slice(5) : null,
        compass: compassNow(),
        flightLine: flightLineNow(),
      });
      if (more) dirty = true;
      // (phone version) A glide to a picked piece over: its menu back by it
      if (menuAfterGlide && !Board.gliding()) { menuAfterGlide = false; menuToPiece(); }
      // (phone version) Whole board shows while zoomed in; ✕ while an order is half given; the card while something is picked
      $('#whole-btn').hidden = !Board.zoomedIn();
      $('#cancel-btn').hidden = !UI.view.mode || !!(st.computer && st.computer.ask) || asking;
      document.body.classList.toggle('picked', !!(UI.selected() || UI.chosenGun()));
      // The card on the side away from the piece picked, so it never covers it
      const pickedNow = UI.selected();
      if (pickedNow && pickedNow.x !== null) {
        const at = Board.pieceScreen(pickedNow), box = board.getBoundingClientRect();
        document.body.classList.toggle('card-right', at.x - box.left < box.width / 2);
      }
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

  // ---------- The bag ----------

  // Draw the next token: it grows and floats to the middle of the table, then that side moves. An empty bag ends the round
  function drawNext() {
    // One side wiped out: the game stops at once (Steve: the round isn't finished)
    if (st.won || st.lost) return showResult();
    // Shots still flying (a tank turns before it fires), or their dice only just down: the next token waits, so every
    // roll can be read
    const flying = Math.max(Board.busyFor(), Board.diceLeft());
    if (flying > 0) { later(drawNext, flying + 150); return; }
    const side = Sim.drawToken(st);
    if (!side) return nextRound();
    // Two humans: the last player's choice goes with their token
    if (st.mode === 'both') { UI.view.sel = null; UI.view.support = null; UI.view.mode = null; }
    changed();
    // The timer token (Steve): it lands on the table, and the round ends at once
    if (side === 'timer') {
      UI.flyToken(side, () => later(() => { Board.clearToken(); nextRound(); }, 900));
      return;
    }
    UI.flyToken(side, () => {
      if (Sim.isRobot(st, side)) return chooseComputer();
      // No American piece able to move on it: the token is used up
      if (!Sim.humanCanMove(st)) { Sim.passToken(st); Board.clearToken(); changed(); later(drawNext, 600); return; }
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
    // Every piece's token flies back into the bag (Steve), then the first is drawn
    UI.returnTokens(() => later(drawNext, 400));
  }

  // Pass on an American token (no button for it now, Steve: each piece has Skip turn; the screenshot tool still uses it)
  function pass() {
    if (st.won || st.lost || st.computer || st.drawn !== st.human) return;
    UI.closeMenu();
    UI.view.mode = null;
    Sim.passToken(st);
    Board.clearToken();
    changed();
    later(drawNext, 400);
  }

  // The computer picks its German piece as you would (Steve): the pick-up sound and the ring round it, then a moment
  // later it moves (its moving sounds are the same as yours: men running, tanks driving)
  // (and, as yours show when picked, where it could go: Steve)
  const COMPUTER_PICK_PAUSE = 1300;
  let computerPicked = null;           // the German piece picked, until it moves: its moves show on the table
  function chooseComputer() {
    const move = st.computer && st.computer.move;
    // A piece, or their mortars or artillery off the board
    if (move && move.id) { Sound.play('select'); Board.bounce(Sim.unitById(st, move.id)); computerPicked = move.id; }
    if (move && move.gun) { Sound.play('select'); Board.bounceGun(Sim.computerSide(st), move.gun); }
    // The dice of the last attack go once the next piece is chosen (Steve), theirs as yours
    Board.clearDice();
    changed();
    later(runComputer, COMPUTER_PICK_PAUSE);
  }

  // The German piece moves; before it fires, its targets show as yours do (Steve), then if it fires on a piece that
  // could take cover, ask first
  const COMPUTER_AIM_SHOWN = 1400;
  // A Move & shoot: the piece gets there before its shot is aimed at for that long
  const COMPUTER_ARRIVES = 1100;
  function runComputer() {
    computerPicked = null;
    const r = Sim.computerStep(st, true);
    if (r.aim) {
      changed();
      const arriving = r.aim.moving ? COMPUTER_ARRIVES : 0;
      later(runComputer, COMPUTER_AIM_SHOWN + arriving + Board.busyFor());
      return;
    }
    if (r.ask) return ask(r.ask);
    // Keep what it did on the table a moment after the token ends, so you can see it (Steve)
    shownMove = st.computer && st.computer.move;
    Sim.endComputerToken(st);
    changed();
    // The Germans' move wiped one side out: the game is over
    if (st.won || st.lost) return showResult();
    later(() => { shownMove = null; redraw(); Board.clearToken(); later(drawNext, 400); }, COMPUTER_MOVE_SHOWN + Board.busyFor());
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
      // Or any gun off the board, either side's
      if (!lookAtGun('us', e)) lookAtGun('de', e);
      return;
    }
    // A finger can't hover (phone version): the first tap on an order shows what it would do, a second tap does it
    if (fingers.lastKind() === 'touch' && !tapConfirmed(e)) return;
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
      askThenFire(shotAsks, () => {
        if (UI.shootTarget(aimed)) hotTarget = null;
        changed();
        offerRally();
        if (st.won || st.lost) showResult();
      });
      return;
    }
    // Your mortars or artillery off the board: choose them like a piece
    const gun = !st.computer && Board.gunAt(e.clientX, e.clientY, st.human);
    if (gun) {
      Sound.play('select'); Board.bounceGun(st.human, gun); Board.clearDice(); UI.selectSupport(gun);
      // Picked again: the compass spins again, to the same direction (Steve)
      if (gun === 'bomber') Board.respinCompass();
      changed();
      // Its menu by the click, with Skip turn (Steve)
      const r = board.getBoundingClientRect();
      UI.openGunMenu(gun, e.clientX - r.left, e.clientY - r.top, r);
      return;
    }
    const f = Board.fieldAt(e.clientX, e.clientY);
    // The other side's gun off the board (Steve, 2026-11-23): ring it and show what it is, as their pieces are, when the
    // click is on no piece and isn't the chosen piece's action
    const onPiece = Board.pieceUnder(st, e.clientX, e.clientY);
    const onAction = f && UI.actsOn(f.x, f.y);
    if (!onPiece && !onAction && lookAtGun(enemy, e)) return;
    // Off the table: a gun or the bomber chosen is put down (Steve)
    if (!f) {
      if (UI.dropSupport()) changed();
      return;
    }
    // The enemy's piece clicked, when the click isn't the chosen piece's action: ring it and show what it is (Steve).
    // Its model under the pointer, or the nearest of them in a field with none of yours
    const under = Board.pieceUnder(st, e.clientX, e.clientY);
    const foeField = !Sim.at(st, f.x, f.y, st.human).length && Sim.at(st, f.x, f.y, enemy).length;
    const foe = under && under.side === enemy ? under : !under && foeField ? Board.pieceAt(st, e.clientX, e.clientY, enemy) : null;
    if (foe && !UI.actsOn(f.x, f.y)) { Sound.play('select'); Board.bounce(foe); UI.inspect(foe); changed(); return; }
    // A click on a lit field that fires: the other player is asked first, then the click goes through
    const clicked = { x: e.clientX, y: e.clientY };
    const fieldAsks = UI.asksForField(f.x, f.y);
    if (fieldAsks && fieldAsks.length) { askThenFire(fieldAsks, () => clickOnField(f, clicked)); return; }
    clickOnField(f, clicked);
  });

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

  // A click on a field: the chosen piece's action there, or the piece under the pointer chosen
  function clickOnField(f, clicked) {
    // The one piece under the pointer (the nearest in the field if the click misses the models)
    const mine = UI.clickField(f.x, f.y, Board.pieceAt(st, clicked.x, clicked.y, st.human), f.side);
    changed();
    // Your pieces there: open their menu by the click
    // Picking the next piece clears the last shots' dice off the table
    // The pick-up sound as you choose it (Steve)
    if (mine) {
      Sound.play('select'); Board.bounce(mine[0]); Board.clearDice(); const r = board.getBoundingClientRect(); UI.openMenu(mine, clicked.x - r.left, clicked.y - r.top, r); $('#tip').style.display = 'none';
      // (phone version) Picked with a finger: the camera closes in on it
      if (fingers.lastKind() === 'touch') zoomToPick(mine[0]);
    }
    else offerRally();
    if (st.won || st.lost) showResult();
  }

  // The captain has moved or fired and can still rally someone (himself too): offer it straight away (Steve), his menu
  // with Rally by him and blue targets on who he can rally
  function offerRally() {
    const cap = UI.selected();
    // The PaK has just moved within its field: its menu by it, to lie in ambush on the same go (Steve)
    if (cap && cap.mayAmbush && st.activeId === cap.id) {
      const box = board.getBoundingClientRect(), spot = Board.pieceScreen(cap);
      UI.openMenu([cap], spot.x - box.left, spot.y - box.top, box);
      return;
    }
    // The T-35 after its move, its hull machine guns still to fire (Steve): its menu by it, with Hull MGs and Hold
    if (cap && cap.acted && st.activeId === cap.id && Sim.canHullMg(st, cap)) {
      const box = board.getBoundingClientRect(), spot = Board.pieceScreen(cap);
      UI.openMenu([cap], spot.x - box.left, spot.y - box.top, box);
      return;
    }
    // Only the captain, after his move, on his own token, with someone to rally
    if (!cap || cap.kind !== 'captain' || !cap.acted || st.activeId !== cap.id || !Sim.captainCanRally(st, cap)) return;
    const r = board.getBoundingClientRect(), p = Board.pieceScreen(cap);
    UI.openMenu([cap], p.x - r.left, p.y - r.top, r);
  }
  // ---------- Fingers (phone version, layer 1) ----------

  // The computer's aim, framed once: its shooter (or its gun off the board) and its target
  let framedAim = null;
  function frameAim(shot, shooter, target) {
    if (framedAim === shot) return;
    framedAim = shot;
    const from = shooter ? { x: shooter.x + 0.5, z: shooter.y + 0.5 } : null;
    const to = { x: target.x + 0.5, z: target.y + 0.5 };
    // (guns off the board: their own side of the table, level with the target)
    const gun = !shooter ? { x: Sim.computerSide(st) === 'us' ? -0.7 : COLS + 0.7, z: to.z } : null;
    Board.showPoints([from || gun, to]);
  }

  // A piece of yours picked with a finger (phone version): the camera glides in on it (PICK_ZOOM times the whole board,
  // or nearer if already nearer), so its fields are big enough to tap. Its menu waits until the camera is there
  const PICK_ZOOM = 1.8;
  let menuAfterGlide = false;
  function zoomToPick(u) {
    const zoom = Math.max(PICK_ZOOM, Board.view().zoom);
    Board.glideTo(u.x + 0.5, u.y + 0.5, zoom);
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

  // The order a tap would give, as a key: a rally, a shot, or a field (and the place in it) the chosen piece acts on.
  // Null when the tap only picks or looks at something, which happens at once
  let armed = null;                 // the order the last tap showed, waiting for a second tap
  function orderAt(e) {
    // Rallying: the blue target nearest the tap
    const rallied = Board.targetAt(UI.rallies(), e.clientX, e.clientY);
    if (rallied) return { key: 'rally:' + rallied.id };
    // Shooting: the red cross-hair nearest the tap (only right on it in a field it could charge into)
    const ground = Board.fieldAt(e.clientX, e.clientY);
    const fightThere = ground && UI.chargesInto(ground.x, ground.y);
    const aimed = Board.targetAt(UI.targets(), e.clientX, e.clientY, fightThere ? AIM_EXACT : undefined);
    if (aimed) return { key: 'shoot:' + aimed.id, target: aimed };
    // A lit field: moving, charging, lining a hedge, guns firing on it
    if (ground && UI.actsOn(ground.x, ground.y)) return { key: `field:${ground.x},${ground.y},${ground.side}` };
    return null;
  }
  // Is this tap the one that does it? The first on an order shows it (the field as under a pointer, the target grown,
  // the hover box saying tap again) and says no; the second on the same order says yes
  function tapConfirmed(e) {
    const order = orderAt(e);
    // Not an order: straight through
    if (!order) { armed = null; return true; }
    // The same order again: do it
    if (armed === order.key) { armed = null; return true; }
    // A new order: show it and wait
    armed = order.key;
    const f = Board.fieldAt(e.clientX, e.clientY);
    hover = f;
    hotTarget = order.target || null;
    UI.closeMenu();
    redraw();
    tooltip(e, f, 'Tap again to do it');
    return false;
  }

  // Drag to move about the table, pinch (or the mouse wheel) to zoom. The menu by a piece steps out of the way meanwhile
  const fingers = Touch.attach(board, {
    start() {
      // (not the Take cover question: it waits where it is)
      if (!(st.computer && st.computer.ask) && !asking) UI.parkMenu();
      $('#tip').style.display = 'none';
    },
    pan(fromX, fromY, toX, toY) { Board.panFromTo(fromX, fromY, toX, toY); dirty = true; },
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
  // The card on a phone: a tap opens its facts and buttons, another closes them (its buttons work as ever)
  $('#card').addEventListener('click', e => {
    if (e.target.closest('button')) return;
    document.body.classList.toggle('card-open');
  });
  // Whole board: glide back out
  $('#whole-btn').onclick = e => { e.stopPropagation(); Board.wholeBoard(); redraw(); };
  // ✕: the order half given is dropped, as Esc does on a computer
  $('#cancel-btn').onclick = e => { e.stopPropagation(); cancelOrder(); };

  board.addEventListener('mousemove', e => {
    // The cross-hair under the pointer grows, so it is clear which target a click will fire on
    const hot = Board.targetAt(viewStale ? UI.targets() : shownTargets, e.clientX, e.clientY);
    if ((hot && hot.id) !== (hotTarget && hotTarget.id)) { hotTarget = hot; redraw(); }
    const f = Board.fieldAt(e.clientX, e.clientY);
    const sameField = f && hover && f.x === hover.x && f.y === hover.y;
    if ((sameField && f.side === hover.side) || (!f && !hover)) return;
    hover = f; redraw();
    if (!sameField && $('#menu').hidden) tooltip(e, f);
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
  // Who plays each side (Steve: human or robot, all four variations); what they had last is lit. Before the first game
  // there is nothing to cancel back to
  let gameStarted = false;
  const picked = { us: 'human', de: 'robot' };
  function lightSides() {
    for (const side of ['us', 'de']) for (const who of ['human', 'robot']) $(`#${side}-${who}`).className = picked[side] === who ? 'on' : '';
  }
  // The two bag choices: whichever is in use is lit
  function lightRules() {
    $('#timer-on').className = rules.timer ? 'on' : '';
    $('#timer-off').className = rules.timer ? '' : 'on';
    $('#order-bag').className = rules.order === 'bag' ? 'on' : '';
    $('#order-turns').className = rules.order === 'turns' ? 'on' : '';
  }
  $('#timer-on').onclick = () => { rules.timer = true; lightRules(); };
  $('#timer-off').onclick = () => { rules.timer = false; lightRules(); };
  $('#order-bag').onclick = () => { rules.order = 'bag'; lightRules(); };
  $('#order-turns').onclick = () => { rules.order = 'turns'; lightRules(); };
  // ended: a battle has just ended, and how is shown at the top; otherwise that is hidden
  function askSide(ended = false) {
    $('#result').hidden = ended !== true;
    const mode = st.mode;
    picked.us = mode === 'us' || mode === 'both' ? 'human' : 'robot';
    picked.de = mode === 'de' || mode === 'both' ? 'human' : 'robot';
    lightSides();
    lightRules();
    lightMap();
    $('#newgame [data-close]').hidden = !gameStarted;
    $('#newgame').hidden = false;
  }
  $('#new-btn').onclick = () => askSide();
  for (const side of ['us', 'de']) for (const who of ['human', 'robot']) {
    $(`#${side}-${who}`).onclick = () => { picked[side] = who; lightSides(); };
  }
  // A card for each map, in the campaign's order, with its picture (made by tools/map-pictures.js) and date; what the one
  // lit does is said under them
  function lightMap() {
    for (const b of document.querySelectorAll('#map-choice button, #bonus-choice button')) b.classList.toggle('on', b.dataset.map === chosenMap);
    const map = MAPS.find(m => m.id === chosenMap);
    $('#map-note').textContent = map.note;
    // Who the 'us' side is in this battle (Steve: the British at Dunkirk)
    $('#us-side-name').textContent = (map.names && map.names.us) || 'Americans';
    // (the Finns in the Winter War, Steve)
    $('#de-side-name').textContent = (map.names && map.names.de) || 'Germans';
  }
  // A battle that says which side the player is (Steve: the Soviets at Stalingrad): picked, the sides are set to that
  // (one human, the other side the robot); they can still be changed before Start
  function playerFor(id) {
    const map = MAPS.find(m => m.id === id);
    if (!map || !map.player) return;
    picked.us = map.player === 'us' ? 'human' : 'robot';
    picked.de = map.player === 'de' ? 'human' : 'robot';
    lightSides();
  }
  // One card, for the campaign or the bonus battles. stamp: a word across the picture of one that can't be played yet
  function mapCard(id, title, date, picture, into = '#map-choice', stamp = '') {
    const b = document.createElement('button');
    b.id = 'map-' + id;
    b.className = 'map-card';
    b.dataset.map = id;
    // The stamp sits over the picture
    const stampHtml = stamp ? `<span class="map-stamp">${stamp}</span>` : '';
    b.innerHTML = `<span class="map-pic"><img src="${picture}" alt="">${stampHtml}</span><b>${title}</b><span class="map-date">${date}</span>`;
    // Not ready: it can't be picked
    if (stamp) b.disabled = true;
    else b.onclick = () => { chosenMap = id; playerFor(id); lightMap(); };
    $(into).append(b);
    return b;
  }
  CAMPAIGN.forEach((id, i) => {
    const map = MAPS.find(m => m.id === id);
    mapCard(id, `${i + 1}. ${map.name}`, map.date, `assets/maps/${id}.jpg`);
  });
  // The bonus battles, top right. One not ready yet says what it is when the mouse is over it, as it can't be lit
  for (const bonus of BONUS) {
    // (a bonus battle with its map built has a picture of its table, as the others do, Steve; a drawing until then)
    const hasMap = MAPS.some(m => m.id === bonus.id);
    const picture = hasMap ? `assets/maps/${bonus.id}.jpg` : `assets/maps/${bonus.id}.svg`;
    const card = mapCard(bonus.id, bonus.name, bonus.date, picture, '#bonus-choice', bonus.stamp);
    if (bonus.note) card.title = bonus.note;
  }

  // The four variations, from the two choices
  function pickedMode() {
    if (picked.us === 'human') return picked.de === 'human' ? 'both' : 'us';
    return picked.de === 'human' ? 'de' : 'none';
  }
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
  $('#start-game').onclick = () => {
    phoneScreen();
    const mode = pickedMode();
    $('#newgame').hidden = true;
    rememberMode(mode);
    rememberMap(chosenMap);
    rememberRules(rules);
    start(undefined, mode);
  };
  $('#newgame [data-close]').onclick = () => { $('#newgame').hidden = true; };
  window.addEventListener('resize', fit);

  // ---------- Start ----------
  Board.init(board);
  gfxLabel();                                                           // the tier Board picked (or the one remembered)
  UI.init(changed);
  // The table waits behind the question (Steve: the game starts by asking which side)
  setTable(undefined, rememberedMode(), chosenMap);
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
