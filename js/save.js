// Hedgerow (phone version): the battle being fought, kept in the browser so a reload, or the phone shutting the page,
// doesn't lose it (Steve, 2026-12-19). Kept just before each token is drawn, when nothing is moving or being asked.
// No page needed to pack and unpack a game, so that is tested

const Save = (() => {
  const KEY = 'hedgerow-battle';
  // What isn't kept: the last shots for the table to show, and the dice (a function; their place is kept instead)
  const SKIP = ['fx', 'fxShown', 'fxCount', 'rand'];

  // ---------- Packing (plain text, every object once, so two things that were the same one still are) ----------

  function pack(game) {
    const nodes = [];                  // every object and list in the game, in the order they were met
    const places = new Map();          // each one → its place in nodes
    const packValue = value => {
      if (value === undefined || typeof value === 'function') return [];
      if (value === Infinity || value === -Infinity) return ['big', value > 0 ? 1 : -1];
      if (value === null || typeof value !== 'object') return value;
      // An object or a list: where it is in nodes
      return [placeOf(value)];
    };
    const placeOf = thing => {
      if (places.has(thing)) return places.get(thing);
      const place = nodes.length;
      places.set(thing, place);
      nodes.push(null);                // its place taken before its insides are packed, as they may point back at it
      if (Array.isArray(thing)) {
        nodes[place] = { list: thing.map(packValue) };
        return place;
      }
      const insides = {};
      for (const key of Object.keys(thing)) {
        const skipped = thing === game && SKIP.includes(key);
        if (!skipped) insides[key] = packValue(thing[key]);
      }
      nodes[place] = { insides };
      return place;
    };
    placeOf(game);
    return nodes;
  }

  function unpack(nodes) {
    // Every object and list made empty first, then filled in
    const things = nodes.map(node => (node.list ? [] : {}));
    const unpackValue = value => {
      if (!Array.isArray(value)) return value;
      if (!value.length) return undefined;
      if (value[0] === 'big') return value[1] * Infinity;
      return things[value[0]];
    };
    nodes.forEach((node, place) => {
      const thing = things[place];
      if (node.list) for (const value of node.list) thing.push(unpackValue(value));
      else for (const key of Object.keys(node.insides)) thing[key] = unpackValue(node.insides[key]);
    });
    const game = things[0];
    game.fx = [];                      // nothing for the table to show again
    return game;
  }

  // ---------- In the browser ----------

  // version: the game's own number; lessons: how far Basic training has got
  function keep(game, version, lessons) {
    const battle = { version, dice: game.rand.place(), lessons, game: pack(game) };
    try { localStorage.setItem(KEY, JSON.stringify(battle)); } catch (e) { /* no room or no storage: not kept */ }
  }
  // The battle kept, ready to play on, or null: none, or kept by another version, whose rules may differ
  function load(version) {
    try {
      const battle = JSON.parse(localStorage.getItem(KEY));
      if (!battle || battle.version !== version) return null;
      const game = unpack(battle.game);
      Sim.carryOn(game, battle.dice);
      return { game, lessons: battle.lessons };
    } catch (e) { return null; }
  }
  function forget() {
    try { localStorage.removeItem(KEY); } catch (e) { /* no storage: nothing kept */ }
  }

  return { pack, unpack, keep, load, forget };
})();

if (typeof module !== 'undefined') module.exports = Save;
