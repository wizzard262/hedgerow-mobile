# Hedgerow: the prompts

How the game was made: each prompt, what was built, and the assumptions made.

## 1. The idea

- Steve: what kind of game works at a lower level in the bocage, still maybe division level, like an O group, with sectors and command points; might have to be top down
- Proposed a division-level orders game round the O group; Steve chose to build it at company level instead (below)

## 2. The first rules

- Steve: artillery and mortars are the only things short of ammunition; reinforcements arrive. A battalion is three companies; companies of three platoons, of different quality (one elite, two standard). A Sherman platoon and a Firefly platoon of two tanks each. MG and bazooka teams attach to a company. Pieces can be shocked and need rest or rallying; each company has a captain who moves into rallying distance. Each company gets orders each turn and can save them. US against Germans. Moves: charge (no shooting), move and shoot at half power, shoot, rally. Controls on the left, board on the right
- Built: the rules in `js/sim.js`, a field grid with hedges on the edges, lanes and a hamlet, a headless bot and balance sweep
- Assumption: Fireflies kept for the Americans as asked (historically British; the US equivalent was the 76 mm Sherman)

## 3. Command points and reacting

- Steve: when fired on, a piece whose company has a point left can spend it to try (not always succeed) to withdraw and take less damage, so there are choices in the enemy's turn. With full points only about two thirds of the pieces should act each turn
- Points per company: two thirds of its pieces an hour (fractions carry over), saved up to 3; each piece acts once an hour. In the German hour the game stops and asks "Pull back?" (60%, elite 75%: it falls back a field and takes half the hits)

## 4. German armour, hedge cutters

- Steve: the Germans similarly armed, with Panzer IVs and Panthers. Shermans and Panzer IVs have hedge cutters and go through a hedge, making a hole; other tanks and infantry can do the same but struggle and take a turn
- Panzerschreck teams for the Germans; the Panther's armour needs one more on the dice. Cutter tanks drive through and leave a gap; Fireflies, Panthers and companies can Break through (their whole hour); infantry climbing a hedge can't shoot that hour

## 5. The look

- Several rounds: pixel art like Stardew Valley, then muted and smooth, then "much more like a photograph, a 3/4 view from the top", then "more like a tabletop wargame" with Steve's photo of his own table (the Sherman in it was toppled)
- Settled on real 3D with three.js: wooden table, flocked mat, clump-foam hedges, model tanks and painted figures, dice. Camera E (slanted, the whole board) chosen; models more detailed and bigger
- Scales (Steve): a 4-inch tank on a 4-foot table; men 1:54, tanks 1:76, houses 1:144. Four men to a platoon base on a flocked base, three platoons move together as a company, tanks in pairs; formations loose, shuffling when they move
- Whole board on the table, no fog of war

## 6. The map and the aim

- Steve: lanes, rivers with bridges, fields; small villages that hold one company or one tank platoon in the yard; barbed-wire fences that tanks flatten; pieces start at random in the first 20% of their side, in cover if they can; the aim is to occupy a village in six moves
- Map: a river with two stone bridges, two villages (one is the objective each game), hamlets, orchards, lanes. The German garrison starts dug in round the objective (assumption: otherwise nobody would be defending it in six moves); the rest of the Germans start at the east end and march to posts round it
- Shooting is now real dice: 5+ to hit, +1 behind a hedge or in a village, elite −1
- Balance: the bot wins about 40% within six moves; doing nothing never wins

## 7. One captain, a menu, hedges that stop you

- Steve: Move & shoot only worked when there was nothing to shoot; there's no point in a captain for each company as they are one to one: just one captain who can use his move to rally; clicking a unit should open a menu of its options; I can charge through a hedge, so what's the point of Break through: Break through should be a shorter move, like Move & shoot; MG teams should be three men on one base with a tripod gun, to be more obvious
- Moving and shooting now always offers the half-dice shot (climbing no longer stopped it)
- One captain for the battalion (battalion points): Move, or use his move to Rally a piece in his field or the next. Companies earn a point an hour for themselves, plus two thirds for each attached team; the tank company two thirds a platoon
- Clicking your piece on the table opens a menu by it: each of your pieces in that field, its state and points, and the actions it can take now
- Hedges now stop Charge and Move & shoot into an empty field (only Shermans and Panzer IVs drive through). Break through takes any other piece through a hedge or wire into the next field, leaving a gap, with no shooting. Charging across a hedge is still allowed to assault Germans behind it (they get the hedge bonus). The Germans break through on the march when they must
- More gaps in the hedges (30%) so the six moves are possible; the bot wins about 30%, doing nothing never
- MG teams: three men (gunner, loader, ammunition carrier with boxes) round a tripod-mounted gun on one big base

## 8. Bazooka teams and longer charges

- Steve: bazooka teams like the MG teams: two men on one base, a big obvious bazooka, the other man with a big suitcase-like bag; a charge moves twice as far as Move & shoot
- Bazooka and Panzerschreck teams: the gunner with a big tube (the Panzerschreck with its blast shield), the loader in front with a big square bag of rockets
- Charge now reaches up to two fields; the second can be an assault. Move & shoot stays one field
- Fixed: the German helmet showed only its inside (it now looks like a Stahlhelm)
- Balance: the bot wins about 38%

## 9. Red targets

- Steve: once I've moved, how do I shoot, and how do I see who I can shoot? We need a red target over whoever can be shot when the move is done
- After Move & shoot the game goes straight to "Fire on the move": a red cross-hair floats over every German piece in reach, with a red ring on the table under it; click one to fire at half the dice, or Esc to hold fire. The same red targets show when choosing Shoot
- If nobody is in reach after the move, "This hour" says so instead

## 10. Who has acted

- Steve: make it more obvious, in the menu and on the piece, who has moved
- On the table: a green ring under every piece that can still act this hour; a grey ring and a big grey ✓ token by every piece that has
- In the menu and the panel: a green "Ready · 2 points", grey "✓ Done this hour" or red "Shaken" badge; pieces that have acted are struck through in the list

## 11. Company level

- Steve: it's not battalion level, is it? That would be three companies of three platoons; this is a company, so three platoons
- Steve chose: company level, names only. You command a rifle company: 1st (elite), 2nd and 3rd Platoons, each three section bases of four men, with 4th Platoon arriving later; the captain is the company commander; "Battalion" is now Company HQ; tanks come in sections of two; the Germans are Züge. Rules, numbers and map unchanged (the code still calls a rifle platoon `company`)

## 12. Lining the hedges

- Steve: a piece at a hedge can fire through it without penalty; a piece away from the hedge shooting at an opponent lining it gets a cover penalty; if both are away from the hedge they can't shoot each other; if both are at the hedge both shoot with the cover penalty
- Each piece now either lines one hedge of its field or stands in the open. Moving into a field leaves it lining the far hedge (the way it was going); both sides start lining the hedge towards the enemy. A new action, "Line the … hedge", moves a piece to another hedge of its field (its move for the hour). On the table the pieces stand close to the hedge they line
- The German pieces with nobody to shoot line the hedge facing any American just across one

## 13. Moving and shooting, and seeing further

- Steve: Move & shoot still happens and I can't shoot
- The reason: you could only shoot into the next field, or two fields along a gap-free line, so after a move there was almost never anyone in reach. Pieces now see and shoot up to three fields over open fields and lanes; villages, hamlets and orchards in between block the view, and so does any hedge except the one the shooter or the target lines. Beyond the next field: one more on the dice
- Captains no longer get red targets (they can't shoot)

## 14. One captain

- Steve: only one captain, with a flag, for the whole company
- There is one: the company captain (company HQ). He now carries a tall blue company guidon so he is easy to find on the table

## 15. One unit to a field, no time limit

- Steve: only one unit per square unless it's hand-to-hand combat; don't limit to six moves, we can't complete the game: leave it unlimited for now
- One unit to a field for each side. A team joins a rifle platoon from the field next door (it moves in and goes with it); leaving puts it in a free field next door. The German garrison has a field each round the village (the PaK 40 now beside it)
- No time limit (TURNS = 0): the game ends when the village is taken and held at the end of an hour, or the company has no rifle platoons left. The clock runs on past midnight
- The test bot (capped at 20 hours) wins about 73%, in about 7 hours; doing nothing never wins

## 16. Tracers and shells

- Steve: shooting needs a graphic of tracer bullets and muzzle flash; tank on tank is a shell, but on men it is high explosive
- Every shot now plays on the table: a muzzle flash at the shooter, then red tracer (American) or green tracer (German) streaking to the target, a stream for machine guns, a few for rifles; tanks and guns fire one white-hot shell, which strikes armour in a bright spark or bursts as high explosive with fire and smoke among men; bazookas and Panzerschrecks fly a rocket with a smoke trail. Bullets kick up dust; mortar and artillery fire bursts as high explosive

## 17. Greyed out

- Steve: grey out a piece that has had its move
- A piece that has moved this hour turns grey on the table until the next hour (the ✓ token is gone)

## 18. No activation tokens

- Steve: lose the tokens to activate: it's one move per turn per piece
- Command points are gone: every piece moves (acts) once an hour. Pulling back in the German hour now costs the piece its next move. The mortars and the guns each fire once an hour (while the ammunition lasts); a team joining or leaving a platoon uses its move

## 19. Move & shoot only where you can shoot

- Steve: don't allow Move & shoot if you can't shoot; if you can, put red hatching on the move that allows the shot
- Move & shoot now only offers the fields from which the piece will have someone to fire at, red-hatched on the table; if there are none, the button is off. Plain moves into empty fields are Charges (up to two fields)
- The test bot (capped at 20 hours) wins about 79%, in about 7 hours

## 20. Tanks through hedges, charges for everyone

- Steve: tanks have both Charge and Break through; let's say all tanks just break through; Charge for all pieces is twice a movement
- Every tank (Firefly and Panther too) now drives straight through a hedge as part of its move or charge, leaving a gap; tanks no longer have a separate Break through
- Every piece can Charge, twice a move (up to two fields): teams and the captain too. Only rifle platoons and tanks can end a charge in a hand-to-hand fight; teams and the captain charge into empty fields

## 21. No plain move

- Steve: there is no Move: it's Charge, Move & shoot, Shoot or Rally
- The plain Move is gone from the menus. The captain Charges or Rallies; a team on its own Charges, Moves & shoots or Shoots; a team with a platoon moves with it and can Shoot. (Break through and Line a hedge stay, for getting through hedges and wire and lining them)

## 22. Teams and the captain with a platoon

- Steve: the bazooka and MG teams and the captain can occupy a platoon's position
- They can now stand in the same field as a rifle platoon (up to three with it). Otherwise it is still one unit to a field; tanks always have a field to themselves
- Steve: forget attaching to a platoon. Gone: teams always move on their own (the German MG teams start in their platoons' fields instead)

## 23. One piece at a time

- Steve: select only one piece at a time, not a square, so we see only one piece's menu at a time
- A click now picks the one model under the pointer (or the nearest piece in that field if it misses the models); the menu shows just that piece, and a white ring goes round it instead of the field

## 24. Charging through friends

- Steve: pieces can move through others with a charge: a tank can move through a friendly unit and vice versa, the same with infantry
- A two-field charge can now pass through a field held by your own pieces on the way; it can't stop there

## 25. Range, cover and moving

- Steve: long range is less effective, as is firing into cover, as is firing on the move
- Steve chose: the same for all three: each adds one to the score the dice need (they stack; a 6 always hits). Firing on the move now rolls full dice but needs one more (it used to be half the dice). Each red target now shows the score needed ("5+", "6")

## 26. Words off the target, tanks that turn and recoil

- Steve: show the words coming off the characters, miss or hit and the fire's effect, like "miss, hit, wound" for three shots from a platoon; make tanks turn and recoil to fire
- Every shot now sends words floating up off the target: "Hit!" or "Miss" for each die in turn, then what it did, bigger: Missed, No effect, Pinned, Section lost, Tank knocked out, Wiped out (and "Pulled back" first if it got away)
- A tank or anti-tank gun turns to face what it fires at and rocks back with the recoil; it keeps facing that way until it moves

## 27. Rallying

- Steve: pieces can self-rally, or the captain has a rally range of three squares and can rally friendlies
- A shaken piece can now use its move to "Rally itself" (50%, elite 65%). The captain's Rally reaches any shaken friendly piece up to three fields away (70%, elite 90%). Resting an hour unhit still recovers it

## 28. Machine guns don't fire on the move

- Steve: machine guns cannot move and fire
- MG teams no longer have Move & shoot: they Charge to a new spot, then Shoot from there the next hour

## 29. Clicking a target behind a building

- Steve: make it easier to hit the red circle to shoot when the enemy is in cover behind a building
- A click now fires on the red cross-hair nearest the pointer on the screen (within a thumb's width), wherever the click lands, even on a house in front. The cross-hair under the pointer grows, so it's clear which one a click will fire on

## 30. Move & shoot is one action

- Steve: it's just Move & shoot, no "Fire on the move"
- The separate "Fire on the move" button is gone. After the move, the piece's menu still shows Move & shoot (lit), and the red targets are up straight away: click one to finish the action

## 31. Tanks shrug off small arms

- Steve: tanks are impervious to infantry and MG
- Rifle platoons and MG teams can no longer fire on tanks (no red targets on them) and their hits never shake a tank; only bazookas, Panzerschrecks, anti-tank guns, tanks and the artillery can. Infantry can't charge a field held only by tanks

## 32. More gaps; an organic board later

- Steve: make more gaps in the hedges, and draw an organic, non-grid board, with pathfinding to allow free movement
- More gaps now: 45% of the edges between fields are gaps (was 30%)
- The organic board was costed: about 1–2 hours to draw curving, irregular fields over the hidden squares; about 5–7 hours for true free movement with pathfinding (every rule reworked for distances). Steve put both on his to-do list for later

## 33. No charging through houses

- Steve: you can't charge through a house
- A two-field charge can't pass through a village or hamlet field (it can still charge into one and stop there)
- Fixed on the way: a charge that passed through friends and was then beaten back could end up sharing their field; it now ends back where it started

## 34. Twice the squares (left for later)

- Steve: make double the squares and twice the move distance; then: leave it for now: with pathfinding coming later there's no point
- Nothing changed; it goes with the organic board and free movement on the to-do list

## 35. Machine guns fire five

- Steve: an MG can't move (and fire) but fires five bullets
- MG teams (American and MG 42) now fire 5 dice. Steve chose: they still Charge to a new spot, but never Move & shoot

## 36. Why it can't move; hand to hand

- Steve: sometimes a piece can only shoot and not move; and can we move into hand-to-hand combat?
- Why: a piece boxed in by hedges, wire or friends has no Charge; it has to Break through first. The menu now says so ("Hedges or wire all round…: Break through to get out")
- Hand to hand: a rifle platoon or tank charges into a field the Germans hold. The menu now says "Charge (hand to hand)" when it can reach Germans, and those fields are bright red on the table (the hint line explains). Teams and the captain can't fight hand to hand, and infantry can't charge a field of tanks alone

## 37. Sounds

- Steve: let's have some rifle, machine gun, bazooka, tank, mortar and artillery sounds
- Sounds made on the spot with the browser's Web Audio (no sound files): rifle cracks, a machine-gun rattle, a bazooka's whoosh, a tank gun's boom, a mortar's thunk, artillery's incoming whistle, and on landing: bullets kicking up dirt, a clang on armour, or a high-explosive burst. They follow the pictures' timing. 🔊 at the top turns them off and on (remembered on this computer); sound starts after the first click, as browsers require

## 38. Select and move sounds

- Steve: select and move noises like the ones in Future City Battle
- Copied Future City Battle's own recordings (pieceUp.mp3 when you pick a piece, pieceSlide.mp3 when a piece moves) into `assets/audio/`. Picking one of your pieces plays the pick-up; any piece changing field (yours or the Germans') plays the slide

## 39. Running and tank sounds

- Steve: keep the select noise, but for men a running noise and for tanks a tank noise
- The pick-up stays. Moving now sounds like what moved: men running (boots on soft ground, kit rattling), or a tank's engine growl and track clatter. The slide recording is no longer used (removed)

## 40. Twisty barbed wire

- Steve: make the barbed wire more twisty
- The strands now kink and wander with little barbs along them, and a loose coil of concertina wire rolls along the foot of each fence

## 41. A tank ka-boom

- Steve: more of a tank ka-boom noise for shooting
- Tank and anti-tank guns now crack, then a deep boom and blast, then an echo rolling back off the hedges

## 42. Nothing under End the hour

- Steve: lose all the text below End the hour
- Gone: the "This hour" log, the "Last hour" report and the list of your pieces. The version number sits by the title now

## 43. A better running noise

- Steve: a better running noise
- Now four men's boots at slightly different paces, each step a heel thud and a crunch of grit, with kit rattling, fading as they go

## 44. What the dice show

- Steve: what do the dice show? Then: yes, add a label, and make the dice bigger
- They are the real rolls of the last three shots. Now nearly twice the size, six to a row in the target's field, with a tag: who fired, the score each die needed, and the hits ("1st Platoon · needs 5+ · 2 hits"); blue for ours, grey for the Germans'. Bright dice hit, dark ones missed

## 45. Louder, more real battle sounds

- Steve: tanks need a loud engine, a ka-boom; different rifle shots for infantry and the machine guns; realistic sounds
- Every shot now has a crack, a bark, a thump and an echo; riflemen fire single shots at their own pace; the American .30-cal chugs about eight rounds a second, the German MG 42 rips at twenty; the tank engine is a loud growl with cylinder chug, exhaust and clanking tracks, pitched so small speakers can play it; a compressor lets the big guns be loud without cracking. Still made in the browser, not recordings

## 46. A battle in the distance

- Steve: some background battle ambience
- Every few seconds, far off and muffled: guns rumbling, shells landing, a machine-gun burst or a few rifle shots. The 🔊 button turns it off with the rest

## 47. Mortars and artillery arcing in, and real explosions

- Steve: mortars and artillery must be heard coming and seen arcing in to hit; tanks on men, artillery and mortars show explosions
- A mortar mission: a pop far off, then each bomb drops almost straight down from over its own side of the table, whistling, glowing, with a smoke trail. Artillery: a distant thud, then shells on a longer, flatter curve, whistling louder as they come. Each burst: a white flash, a fireball, a blast ring across the ground, clods of earth thrown up and falling back, and a column of smoke that rises and thins over about three seconds. A tank's high explosive on men and a bazooka rocket burst the same way, smaller

## 48. Sherman and Firefly by name; do bigger tanks do more damage?

- Steve: label the US tanks Sherman and Firefly; do each army's bigger tanks do more damage?
- The tank sections are now "Sherman pair" and "Firefly pair" (like the Germans' "Panzer IV pair" and "Panther pair")
- Bigger guns roll more dice, not bigger hits: against tanks a pair rolls Sherman 2, Panzer IV 3, Firefly 4, Panther 6, and each hit knocks out a tank; the Panther's armour also needs one more to hit it. Against men they are much alike (Sherman, Firefly 2, Panzer IV 2–3, Panther 3)

## 49. Clear the dice on the next pick

- Steve: remove the hit count on the dice when the next piece is selected
- Picking the next piece clears the dice and their tags off the table; the next shot brings new ones

## 50. Targets for the mortars and guns

- Steve: when guns or mortars are selected, show the pieces they can target highlighted
- Choosing 💥 Mortars or 💣 Guns now puts a red target over every German piece in reach (seen by your troops, with none of yours in the field), with the score the dice need (5+, or 6 in a village). Click a target, or the field, to fire

## 51. Real recordings

- Steve chose: use real recordings (free to use) for realistic sounds
- Rifles, both machine guns, tank guns and explosions are now real recordings (CC0 or public domain; who made them is in assets/audio/CREDITS.md), slowed a little and given a deep thump under the big ones. No CC0 tank engine was found, so the engine, the whistles, mortars firing, bazookas, men running and armour struck are still made in the browser. The distant battle uses the recordings too, muffled

## 52. Do all shots need a 6? Tanks' high explosive hits the whole field

- Steve: do all shots need a 6? And: a tank on men does an area attack, like the mortars or artillery
- No: 5 or 6 hits in the open, but cover, long range and firing on the move each need one more, so a target lining a hedge or in a village needs a 6 (and a 6 always hits). The Germans mostly sit in cover, so in 60 test games about 6 in 10 American shots needed a 6
- A tank firing on men now hits every piece on foot in the field (a platoon and the teams with it), each rolling the tank's dice, like a mortar. Not the captain, as with the mortars

## 53. 3+ to hit (v34); pinned, not stopped; a coin toss to wound

- Steve: 3+ to hit, +1 for moving, long range or cover. If hit it's shaken: this doesn't stop it acting, but it is −1 to its shooting while pinned and it can't charge. After a hit it's 50/50 whether it wounds
- Dice now hit on 3+ (one more each for cover, long range, firing on the move, and being shaken; elite one less; the Panther's armour one more; a 6 always hits)
- Every hit pins (shakes) the target. Then a coin toss for each hit: heads, it wounds: a rifle platoon loses a section, a team is gone, a tank is knocked out (tanks still only by anti-tank hits)
- A shaken piece can act as usual, except Charge, and it shoots needing one more. Rallying (itself, or the captain) or resting an hour clears it. The Germans play by the same rules
- Steve kept the made-in-the-browser tank engine (no CC BY-SA recording)

## 54. Further moves; men climb hedges, tanks destroy them (v35)

- Steve: allow one more field per move and one more per charge; don't box me in on break through as much; men just climb the hedge losing one move, tanks destroy it
- Move & shoot now goes up to two fields, a Charge up to three. Men climb a hedge bank (it stays) or cut through wire as part of a move, using one more move; tanks drive through hedges (leaving a gap) and flatten wire at no extra cost. Routes still pass through friends but not stop there, and don't go on through villages or hamlets
- So pieces aren't boxed in by hedges any more. Break through stays: one field through a hedge, leaving a gap for others

## 55. Click where in the field; cover shown; more orchards (v36)

- Steve: where I click in a square decides where the piece goes in it, so I can move up to a hedge; remove the Line hedge move, it's implicit; highlight cover as we move into it. And: I like the orchards as cover, a few more
- Charge and Move & shoot now go where you click: near a hedge, the piece lines it; in the middle, it stands in the open. While choosing, a bright green bar shows the hedge it would line and a label says "Cover: hedge", "Cover: houses", "Cover: trees" or "In the open"
- The Line a hedge buttons are gone: in Charge, the piece's own field is marked green too; click one of its hedges to line it (its move for the hour)
- Pieces lining a hedge now stand right up against it
- Orchards are cover now (one more needed to hit, like houses), and there are four more of them

## 56. No moving or firing through houses; why a shot needs what it needs (v36)

- Steve: no one can move through a house or fire through it. And: note when shooting if −1 for cover, long range, moving
- The rules already stopped both (routes can end in a village or hamlet but not go on through one; villages, hamlets and orchards in between block the view, now checked by a test over 20 games). But a piece making a longer move used to slide straight across the table, over the houses: now it goes through each field of its route in turn
- The red score on each target now says why under it: "−1 cover · −1 long range · −1 moving", and "−1 shaken", "−1 armour" (Panther) or "+1 elite" where they apply

## 57. Tiny roof overhang; lines of sight

- Steve: make the roof overhang tiny so we can see better, and see the line of sight between
- Roofs now sit almost flush with the walls (they used to stick out well past them front and back), so pieces in the yard and the view past the houses show
- When a piece is shooting, a dashed red line runs from it to each target it can see; the one under the pointer is brighter

## 58. Pieces stay until the shot lands; the captain can shoot

- Steve: don't remove pieces before they're hit (when destroyed). And: the captain can shoot
- A piece that is wiped out, or loses a section or a tank, now keeps its look until the bullets, shell or bomb actually arrive; then it goes
- The captain now has Move & shoot and Shoot as well as Charge and Rally: his HQ fires one die. The Germans still can't target him

## 59. Mortars and artillery off the board (v39)

- Steve: call the guns Artillery. Put a mortar and an artillery gun for each side, of WW2 type, off the board at top left (US) and top right (German); shots come from those models; beside each, rounds to its shot count
- The 💣 Guns button is now 💣 Artillery
- Beyond the top-left corner: an American 81 mm M1 mortar team and a 105 mm M2A1 howitzer with crew, in olive drab. Beyond the top-right: a German 8 cm GrW 34 mortar team and a 10.5 cm leFH 18 howitzer in dark yellow camouflage. Each has its name on the table
- Mortar bombs and shells now fly from those models in a high arc to the target, with a flash and smoke at the muzzle
- Beside each stands its pile of rounds: shells in rows of three, mortar bombs in rows of four, one for every shot left (the German artillery has none: the Germans only have their mortar in the rules for now)

## 60. Take cover, not pull back (v40)

- Steve: change "pull back" to "take cover": don't slide back; all figures crouch and are in cover for the rest of the round, and miss the next turn, unless the captain can revive them with his move
- When a piece is fired on in the German hour, the question is now "Take cover?". If yes, it stays where it is, every figure crouches, and one more is needed to hit it for the rest of that German hour (always works; it no longer halves the hits)
- It misses its move next hour (still crouched), unless the captain uses his move to Rally it (up to three fields away): that gets it up and moving at once, no dice. Then it stands up again
- Also: the off-board guns and their rounds are bigger, their names readable, and the arcs a little lower so they stay on screen

## 61. The captain's rallies; two pins kill (v41)

- Steve: the captain can rally twice if he doesn't move (himself included), once if he moves or shoots, and either before or after the shot. And: two pins = kill, a second pin on a pinned piece kills it
- Rally is no longer the captain's move: two rallies an hour if he neither moves nor shoots, one if he does (before or after). He can rally himself. His green ring stays while he still has a rally to use
- Every hit pins; on a piece already pinned, a hit kills: a section of a platoon, a whole team, or a tank. The first hit on an unpinned piece still pins it with a coin toss to wound as well. The Germans play by the same rule

## 62. Bazookas and tanks kill; longer reach; tanks as cover; no Break through; wire; hopping hedges (v41)

- Steve: a bazooka hit on infantry is a kill, not a pin, as it's powerful; same with a tank. MGs and tanks have longer range. Tanks are cover for infantry. There's no Break through now, it's just a Charge. When men charge over a hedge they hop up over it (and still lose a move). Only tanks get through barbed wire
- Every hit on men from a bazooka, Panzerschreck, tank gun or the PaK kills (a section or a team); against tanks they still pin, with the coin toss to knock one out
- Long range starts beyond two fields for machine guns, tanks and the PaK (beyond one for everyone else)
- Men are in cover (one more to hit) when a tank stands in a field between them and the shooter, or beside them in their own field
- The Break through buttons are gone: pieces climb hedges as part of a Charge or Move & shoot (one more move), and hop up over the hedge on the table as they cross
- Barbed wire now stops men completely: only tanks get through, flattening it, which opens the way

## 63. Who is aiming at whom (v41)

- Steve: show a line of who is shooting at whom for the take cover question; I need to know who is aiming at whom
- While "Take cover?" is asked, the German shooter's field is marked, a dashed red line of fire runs from it to your piece, and your piece has a red cross-hair with the score the Germans need and why ("4+ · −1 cover"). For German mortars the line comes from their mortar off the board

## 64. Blue hatching on the village to take (v41)

- Steve: make it clear with blue hatching when a valid piece is moving onto the capture goal
- When a rifle platoon (the only piece that can take the village) is choosing a Charge or Move & shoot and can reach the village, that field shows blue stripes instead of the usual mark; the hint line says so

## 65. Moves shown as soon as a piece is picked (v42)

- Steve: show the Charge and Move & shoot positions by default when a piece is selected; the move defines which was chosen (onto red hatching it's Move & shoot)
- Clicking one of your pieces that can still move now shows both at once: red-hatched fields for Move & shoot, the other fields for a Charge (bright red: hand to hand; blue: the village). Clicking a field does that action, standing where you clicked. The menu still opens for Shoot, Rally and the rest; Esc clears the marks
- A click on a field where more of your pieces stand picks that piece instead (to join a platoon's field, use Charge from the menu)
- The names of the off-board guns are bigger

## 66. Win by destroying the Germans; artillery friendly fire (v42)

- Steve: destroying all the opposition is a win (so we can carry on with no infantry). Artillery can hit friendly pieces in its blast radius
- Winning: hold the village at the end of an hour, or have no Germans left on the field at the end of an hour. Losing rifle platoons no longer ends the game: it ends only when nothing of the company is left
- Artillery: the shells that fall on the fields round the target now hit your own pieces there too ("⚠️ friendly fire" in the report). When choosing an artillery target, a target with your men next to it says "⚠ your men in the blast"

## 67. Fill the screen; controls along the bottom; guns behind the back lines (v43)

- Steve: fill the screen, put the toolbar horizontal at the bottom, put the mortars and artillery behind their back lines, and spread the board to the full width and height with the thinnest table border above and below
- The controls are now one bar along the bottom (title and clock, fire support, the chosen piece with its buttons, the hint, End the hour); the table fills the rest of the screen
- The camera moves in as close as it can: the board fills the height, with only a sliver of table above and below
- The mortars and artillery stand behind each side's back line near the top: the Americans' left of the board, facing it, the Germans' right; their rounds are piled behind them. Shells still fly from them

## 68. Score in a word bubble (v44)

- Steve: the shoot indicator summary blocks the view: put it in a word bubble about three squares away with a pointed tail
- The score and its reasons ("4+ · −1 cover · −1 long range") now sit in a red word bubble about three fields from the target (up the board for targets in the near half, down it for the far half), with a pointed tail and a thin line running to the target's cross-hair

## 69. Elite 2+; no shooting at 7+ (v45)

- Steve: so an elite can get to 2+. And what do we do about 7+ or more? Options? Steve chose: can't shoot at 7+
- Yes, elite troops at close range at a target in the open need 2+ (3, less one), the easiest any shot gets; a 1 always misses
- A shot that would need 7 or more can't be taken: that target gets no red cross-hair, Move & shoot only goes where a shot of 6 or less is possible, the Germans follow the same rule, and a tank's blast spares pieces it would need 7+ to hit. (It used to count as 6+, so a 6 always hit)

## 70. Longer rifle range; MGs and tanks to 6; a sniper (v46)

- Steve: increase rifle range by one field, it's too short (chose: both further sight and long range starting later). MGs and tanks should exceed rifles by two, so 6 max range. Add a sniper who can see the full range of the board and ignores cover and long range
- Rifle platoons (and the captain) now see and shoot 4 fields, long range beyond 2. Machine guns, tanks and the PaK: 6 fields, long range beyond 4. Bazookas and Panzerschrecks stay at 3, long range beyond 1. Hedges, houses and trees still block the view
- New piece: a US sniper team (a kneeling sniper with a long scoped rifle and a spotter with binoculars). He sees as far as the board goes; cover, taking cover and long range don't help his target, so he needs just 3+ (one die). The red target bubble says "sniper: no cover or range"

## 71. Fire support by clicking the guns (v47)

- Steve: remove fire support from the toolbar at the bottom; clicking the pieces activates them like any other piece
- The Fire support box is gone from the bar. Click your mortars or artillery on the table (left of the board): they're chosen like a piece, a ring under each shows whether it can still fire this hour (green) or not (grey), and if it can, its red targets show at once. The bar shows its rounds left, its dice and a Fire button

## 72. German artillery with its rounds; no rounds, no gun (v48)

- Steve: the German artillery needs to show its shells like the Allies'; if it's at zero for a round, the piece doesn't appear on the table
- The Germans now have artillery in the rules: a 10.5 cm battery, 6 dice and 1 on each field round the target (theirs too), 2 rounds to start and one more every 4 hours. Once an hour it shells the Americans it can see with the most men in and round the field, never next to its own men. You're asked "Take cover?" with a line from the German guns, as with their mortar
- Its rounds are piled beside it like ours. Any mortar or gun (either side) with no rounds left isn't on the table until more arrive

## 73. Rules: not at the start, two columns (v49)

- Steve: don't show the instructions on startup; when they're opened, make them two columns of text with no scrolling
- The game opens straight on the table; How to play (top of the bar) opens the rules, now wide, in two columns, all on the screen at once

## 74. Nine places in a field; guns lower (v50)

- Steve: when moving pieces let me choose where in the square they end up, so I can push them against a hedge: any corner, the middle of an edge or the centre, where other pieces allow it. And: bring the mortars and artillery two squares down the screen
- A field now has nine places: four corners, four edge middles and the centre. Where you click is where the piece goes (a ring shows the place, green bars the hedges it would line). Against an edge it lines that hedge; in a corner it lines both; the centre is the open. If another piece already stands there, it takes the nearest free place; pieces sharing a field (a platoon and its teams) always stand in different places. On the table each piece now stands at its own place
- To move to another place in its own field: Charge, then click there in its own field (its move for the hour)
- The mortars and artillery of both sides moved two fields down the side of the board

## 75. The blind bag (v51)

- Steve: the game should be ordered by a random token draw from a blind bag containing each side's pieces (US 7, German 4, say); keep drawing one at a time, that side takes a move, until all tokens are drawn (a destroyed piece's token is removed); then round 2. Shorten the info bar and right of the button show a grid of green circles with a gold star for the Allies and grey tokens with a black cross for Germany, US stacked left, Germany right. Each turn one is drawn at random, grows to about a field's size, floats to the middle of the board and disappears. Next to the grid in big letters: ROUND 5, etc
- Each round the bag holds a token for every piece on the table that can still move. One is drawn at a time: on a green token you pick one piece and give it its move (or Pass); on a grey one a German piece moves (one with a target first), with their mortar and artillery firing on their first token of the round. A piece destroyed, or one that loses its move by taking cover, takes a token out. An empty bag ends the round (the hour): the village and win checks, then the next round
- The bar is shorter; right of the button (now Pass, or Done once the piece has moved) the tokens left in the bag are shown, American left, German right, with ROUND n in big letters. Each drawn token grows to about a field's size and floats to the middle of the table, then fades
- Your mortars and artillery can fire on any of your tokens without using it up. Taking cover now loses this round's move if the piece still has one (otherwise next round's)
- (The test player still plays whole hours, so its win rate isn't comparable any more)

## 76. Guns in the bag; Skip turn (v52)

- Steve: if the mortars and artillery run out of shots they come out of the token pool; their menu has Skip turn, as we may not want to use them; everyone can skip a turn
- Each side's mortars and artillery now have a token each in the bag while they have rounds; out of rounds, no token. On one of your tokens you can choose them and Fire (that uses the token) or Skip turn. The Germans' guns move on their tokens the same way (they fire when they have a target)
- Every piece's menu has Skip turn: it gives up its move this round and the token is used (Pass in the bar still uses a token without tying it to a piece)

## 77. Pointed bubble arrows; the dice tag as a long bubble; arcs for the guns (v53)

- Steve: make the word bubble's arrow pointier, a triangle not just a line; the same for the blue panel by the dice (put it in a long word bubble). And: make the mortar and artillery shot lines an arc
- The score bubble's arrow is now a long red triangle, wide at the bubble and coming to a point at the target's cross-hair
- The tag by each shot's dice is now a long one-line word bubble (who fired · score needed · hits), a little up the board from the dice, with the same kind of pointed arrow down to them; blue for ours, grey for the Germans'
- Mortar and artillery lines of fire are arcs now (Steve): a dashed curve from the gun off the board to the target, the way the rounds fly, both for the Germans' "Take cover?" and when you choose a target for your own mortars or artillery
- Also fixed: a sound could be asked to start a hair before the audio clock's zero, which stopped it

## 78. The token as a coin on the table (v54)

- Steve: each side's move token flies from its storage list to land on the table above that player's artillery, sits on the table, and disappears when the move is complete; as it flies it arcs up and back down, growing then shrinking; on the table it's about twice the size of a one-man base; make it 3D, with depth like a thick coin
- The drawn token is now a thick 3D coin (green with a gold star, or grey with a black cross). It leaves its place in the bar, arcs up over the table turning over as it goes (growing as it rises, shrinking as it drops) and lands flat above that side's artillery, about twice the size of a one-man base, with the pick-up sound. It stays there while that move is made, then shrinks away

## 79. A bigger token on the table (v55)

- Steve: make the token on the table three times the radius
- The coin on the table is now three times the radius (about a field across); it lands a little higher up the side so it clears the artillery, and grows a little less in flight

## 80. What the Germans do; target bubbles kept apart (v57)

- Steve: some Germans still move and don't tell me what they are doing. And: try not to let several red target bubbles hide other targets
- (Started by another session, finished here.) Each German move now shows on the table: an orange ring round the piece (or their gun off the board) and a grey word bubble with its name and what it does ("Fires on 2nd Platoon", "Marches to its post", "Lines the hedge facing…", "Holds its ground", "Shells…"), kept for a couple of seconds after the move
- The red score bubbles are now placed together: each tries spots two or three fields round its target and takes the first that covers no other target's cross-hair and no other bubble, and stays on the screen (otherwise the one with least in the way)

## 81. Sharing a field; words not clipped (v57)

- Steve: I still can't move a piece into a space with another of mine that has moved in it. And: some text like "Tank knocked out" is clipped
- Your pieces can now share a field much more freely: at most one rifle platoon and one tank pair, and four pieces in all, each at its own place (a team or the captain no longer needs a platoon there, and tanks and infantry can stand together, so the tanks give the men cover). Never with the enemy except hand to hand; a dug-in gun stands alone
- The words that float off a target are as wide as they need to be, so "Tank knocked out" and the like fit

## 82. Tanks can't take cover; README (v59)

- Steve: tanks cannot take cover
- A tank fired on is no longer offered "Take cover?"; it just takes the fire
- The README now says what the game is and where to play it (wizzard262.github.io/hedgerow), for the GitHub repo

## 83. Score bubbles stacked; on GitHub (v61)

- Steve: make the red word bubbles stack the text, not all on one line: one row per modifier. And: push this to a GitHub repo "hedgerow" and add it to the Harrier Carrier website home page and portfolio
- The red score bubble now has the score on top and one row under it for each modifier ("−1 cover: hedge", "−1 long range", …), so it is narrow instead of wide
- The game is on GitHub (github.com/wizzard262/hedgerow) and playable at wizzard262.github.io/hedgerow

## 84. No reinforcements (v62)

- Steve: no reinforcements should appear; keep it as it is at the start of the game
- Nobody arrives during the game any more, on either side: no 4th Platoon, extra teams or replacements for you, no Panzer IVs, Panthers or 4. Zug for the Germans. (The list is still in data.js, empty, if they're wanted back.) The rules no longer mention them

## 85. Small targets, hard cover, houses round the square, stop at a wipe-out (v63)

- Steve: small target +1 (2 or fewer men): sniper, captain and bazooka, not the MG (3 men). Stop the game if all the opponents or all the friendlies are destroyed; don't finish the round. Houses are hard cover, +2. Make the buildings smaller, about figure height, several on each side of the square with gaps between; don't let pieces stand under a building. Strange tokens, little yellow stars: misplaced shaken markers?
- A piece of two men or fewer (sniper, bazooka and Panzerschreck teams, the captain) needs one more to hit, sniper shots included; the label says "−1 small target". (Assumed: shells, which hit the whole field, ignore it. The captain still can't be fired on, as before.)
- Villages and hamlets give +2 (shells on the village too)
- The game ends the moment one side has no pieces left, mid-round: no more tokens, the result shows at once
- Houses: two small houses (about as tall as a figure) along each side of a village or hamlet field, gaps between, fronts facing in; pieces in those fields keep to the yard in the middle, so none stands under a house (they stand closer together there). The hamlet's yard wall went
- The yellow stars were the elite marker of 1st Platoon, drawn nearly a field away from it (and the shaken marker at the field's corner). Both now ride on the piece's base (see 86)

## 86. The shaken token on the base; shaken, not pinned (v63)

- Steve: put the red shaken token on the base edge, or on the back of a tank; it was at the edge of the square. Always call it shaken, not pinned
- The red ! token sits on the back edge of the piece's first base, or on a tank's back deck, and moves with it; it keeps its colour when the piece is greyed out. The elite ★ sits on the side edge of the platoon's base
- Every "pinned" on screen and in the rules now says shaken

## 87. The captain's rally targets (v63)

- Steve: don't show or wait for a captain's rally if nobody (himself included) in reach can be rallied. When the captain is chosen, mark the pieces he can rally, himself too, with a blue target circle
- No Rally button with nobody to rally, and his token no longer waits for a rally nobody needs (nor is an American token held for it)
- Picking the captain puts a blue ring and blue cross-hair on each piece he can rally; clicking one rallies it

## 88. No river (v63)

- Steve: remove the river for now; it ruins the Germans' strategy
- The river and its bridges are off the map (open fields and lanes instead); the code for them stays for later

## 89. Taking cover halves the dice (v63)

- Steve: taking cover halves damage: half the attacking dice, an odd one left over a 50/50 chance
- A piece taking cover no longer needs one more to hit: every shot at it (and mortar or artillery fire) rolls half the dice, and an odd die left over rolls on a coin toss. The label says "½ dice: taking cover"

## 90. No pick-up sound for the moves (v63)

- Steve: remove the piece-sliding sound when the move indicators spin out
- Picking a piece (or your guns) no longer plays the pick-up sound. (The drawn token still makes it as it lands)

## 91. The timer token (v63)

- Steve: add one black token with a white sand-timer in the blind bag (between the green and grey tokens); drawn, it resets the round
- One black timer token goes in the bag each round, shown between the two sides' tokens in the bar. When it is drawn it flies to the table between the two sides' artillery and the round ends there and then; the rest of the tokens go back unused and a new round starts

## 92. Brown German bases; Germans greyed out too (v63)

- Steve: Germans have brown bases, Americans green. Grey out the Germans as each piece completes its turn, like the Americans
- German figure bases (platoons, teams, mortars) are brown earth, American ones green flock
- A German piece greys out once its token's move is done, until the next round

## 93. No bright glare; rounds, not hours (v63)

- Steve: don't add the bright light fade on the table on the left side (keep all shadows). There are no hours, just rounds
- The wooden table is matt now, so the lamp's shine no longer shows as a bright patch; the lamp and its shadows are unchanged
- Everything on screen says round, not hour: the bar shows "Round n", results say which round, the rules talk of rounds

## 94. Tokens fly back into the bag (v63)

- Steve: when a new round starts, a token flies from each piece, with a short overlapping delay between tokens on each side, back into the token display, like the token coming out but a third of the size
- At the start of every round (the first too) a small coin rises off each piece and each gun with rounds and arcs into its side's tokens in the bar, one after another with an overlap, both sides at once, then the timer; the bar counts them in as they land, and the first token is drawn once all are home

## 95. One round from each base; the bazooka's rocket; tanks turn then fire one at a time (v63)

- Steve: each base shoots one bullet (sniper, captain; a bazooka a rocket with a roar and flames that explodes on impact), but the MG fires 5. Tanks turn at medium speed to aim before shooting, then one shell from each tank, like the bazooka's, one at a time
- A rifle platoon sends one tracer from each of its sections' bases, the sniper, captain and bazooka one, an MG team five
- The bazooka's rocket flies with flames at its tail, smoke behind it and a back-blast at the tube, a louder roar, and explodes where it lands
- Tanks turn more slowly onto the target, wait until they face it, then each tank fires one shell (trailing smoke) in turn, each with its own flash, sound and burst

## 96. Tanks face the nearest enemy and stand side by side; no Pass button (v63)

- Steve: a tank's move always ends facing the nearest visible enemy (or the enemy's side of the board if none; at random if two are as near). Tanks side by side don't overlap. The Pass button in the bottom panel isn't needed: each piece shows Skip
- After every move a tank turns to the nearest enemy it can see (east for the Americans, west for the Germans with nobody in sight; a tie picked at random)
- A tank pair stands side by side across the way it faces, far enough apart not to overlap (one left: in the middle)
- The Pass button and the Enter key are gone: each piece's menu has Skip turn, and after a Move & shoot a "Skip the shot" button ends the token without firing
- Balance (the test player still plays whole rounds, not tokens): it now wins 99% in about 4 rounds (was 78%); doing nothing never wins

## 97. Hand to hand to the finish (v63)

- Steve: hand-to-hand combat should be both sides pushing at each other in turn, attacker first, inflicting damage, and the surviving bases fight on until one side remains. Shaken doesn't count, and doesn't remain at the end of the fight
- A charge into the enemy's field is now a fight to the finish: the attacker strikes, then the defenders, and so on. Every base still standing rolls a die (3+; the attacker needs one more against men behind the hedge it crossed or in houses; elite one less), each hit takes off a base (rifle platoons and tanks first, teams and the captain last; only tanks and anti-tank weapons can hurt tanks). The winner is the side with anyone left; a winning attacker takes the field. Nobody falls back any more
- Being shaken makes no difference in the fight, and every survivor comes out of it no longer shaken
- (Assumed: only the charging piece fights for the attacker, tanks next door no longer help; if neither side can hurt the other the attacker stays back.) Balance: the test player wins 99% in about 3.7 rounds

## 98. Stand fast or Take cover in a word bubble (v64)

- Steve: Stand fast or Take cover should offer just that choice, in a word bubble on the attacked piece; remove the other dialog
- The "Under fire" dialog is gone: a word bubble by the piece being fired on holds just two buttons, Stand fast and Take cover, placed clear of the shot's score bubble; the rest of the table waits until one is picked
- Also fixed: the shot's red target and line of fire sometimes didn't show while the question waited (the table wasn't redrawn after the German token landed)

## 99. Rally only when someone can be rallied; offered after the captain moves (v64)

- Steve: Rally doesn't appear as an option unless a unit can be rallied now (itself or by the captain). If the captain moves and can rally, it is offered
- Rally itself shows only for a shaken piece that hasn't moved; the captain's Rally only with someone in reach to rally (as in 87)
- After the captain charges, moves and shoots, or shoots, and can still rally someone, his menu opens again by him with Rally, and the blue targets show who

## 100. Villages and orchards block the view like hedges (v64)

- Steve: the orchard can't be seen through, and neither can the village. A hedge can be seen through by a unit at the hedge, and a unit at the hedge can be seen; otherwise it can't be seen through (this also applies to units at the edge or corner of a hedge)
- Villages, hamlets and orchards still block the view across them, and now their edges work like hedges: a piece at the edge (along that side, or in a corner on it) sees out and can be seen; a piece in the middle of the field can't see out or be seen. No hedge cover from those edges (the houses and trees are the field's own cover)
- Hedges as before: seen through only by a piece lining them, and a piece lining one can be seen across it. Balance: the test player wins 99% in about 4 rounds

## 101. The timer token easier to see; the coin not washed out (v65)

- Steve: I don't see the black token. The green token on the table is still washed out by the lighting
- The timer token in the bar is bigger than the others, black with a pale rim and a soft glow, with TIMER under it
- The drawn token's coin is matt now (no shine from the lamp), so its green and gold stay rich on the table; it still takes light and shadow

## 102. No crowding in a field; no sound for the token (v66)

- Steve: to stop pieces crowding, only one tank piece (2 tanks) can occupy a field; any other field can have up to one platoon and two smaller pieces, or four smaller pieces; no two platoons in the same field. And: we still have the piece-move sound for the token flying out: remove it
- A tank pair now stands alone in its field (so men no longer shelter beside a tank in the same field; behind one, in a field in between, still counts). Otherwise a field holds one rifle platoon with up to two smaller pieces (teams, the captain), or up to four smaller pieces. A dug-in gun still stands alone. Both sides, at the start and in every move
- The drawn token lands on the table without the pick-up sound
- Balance: the test player now wins 87% in about 6 rounds (was 99% in 4)

## 103. Look at a German piece; pictures in the panel (v67)

- Steve: let me highlight a German piece and see its info in the bottom panel. For a highlighted piece, ours or German, show the piece's picture on the left of the panel
- Clicking a German piece (when the click isn't your chosen piece's charge or shot) rings it and shows its card in the bottom panel: name, kind, strength, dice, where it stands and whether it has moved; no actions
- Every piece's card, and your mortars' and artillery's, now has a picture of its model at the left, made from the same 3D models as the table

## 104. Shaken: half moves, never stopped (v67)

- Steve: does shaken prevent a move? It should be −1 to shoot and half move or charge, always
- A shaken piece can always move and charge now, but only half as far (rounded down, at least one field: Charge 1, Move & shoot 1); it still needs one more to hit. It can charge into hand to hand too

## 105. Sounds: picking a piece, and moves for both sides (v67)

- Steve: the select-piece sound should still play for selecting a piece, and move sounds (tank, walk) for both Germans and Americans
- The pick-up sound is back when you choose a piece, your guns, or a German piece to look at (still none as the drawn token lands). Men running and tanks driving already sound for both sides' moves

## 106. The timer token lands in the middle of the board (v67)

- Steve: the timer token stops not in the centre of the board but a couple of squares above it
- The drawn timer token now lands in the middle of the board

## 107. Word bubbles near the top of the screen hang below (v67)

- Steve: a word bubble for a piece in the top row can disappear off the top of the screen; it should appear below it
- The German move bubble and the dice tag hang below the piece (tail pointing up) when above it they would reach the top of the screen; they also slide in from the left and right edges

## 108. Bombers in the distant battle (v67)

- Steve: put some bombers flying past in the ambient battlefield sound
- Every minute or two a flight of heavy bombers drones over, far off: sixteen engines beating against each other with a rumble of air, swelling and fading as they cross from one side to the other, the pitch dropping a little as they pass (made in the browser, no file)

## 109. The prompts as a page (v68)

- Steve: put a link next to the version for the prompts, opening in a new page
- A Prompts link beside the version number in the bar opens prompts.html in a new tab: this file shown as a page in the game's colours, with a link back to the game

## 110. The Germans' picks and moves sound like yours; pieces hop when picked (v69)

- Steve: the computer's German piece selection and movement should play the sounds as for the Americans. Selected pieces bounce up slightly and back down when selected
- When a German token comes out, the piece the computer picks plays the pick-up sound and gets its orange ring, then a moment later it moves (men running and tanks driving, as for yours)
- Any piece picked, yours, a German one you click to look at, or the computer's German pick, hops up a little and drops back

## 111. The timer token hovers over the board; louder bombers (v69)

- Steve: the timer piece must stop above the board when flipped. And: the bomber sound in the ambience
- The drawn timer token now stops in the air over the middle of the board (its shadow on the table under it), so it hides nothing; its sand-glass stands upright
- The bombers are easier to hear: they come over soon after the start and then every half a minute to a minute, straight to the speakers (not through the muffled far-off battle), with more of the engines' growl so they carry on small speakers

## 112. Your moved pieces light green, the Germans' grey (v70)

- Steve: American pieces used this turn should be a light green, not grey, so we can tell German and American apart
- A piece of yours that has moved this round (and your mortars or artillery once they have fired) now turns pale green; a German piece that has moved, or their guns once fired, still turns grey

## 113. The guns hop when picked too (v71)

- Steve: artillery and mortars obey the same bounce-when-selected behaviour
- Your mortars or artillery hop when you click them, and the Germans' hop (with the pick-up sound) when the computer picks them on a German token

## 114. The elite token explained; each tank recoils with its own shot (v72)

- Steve: what is the small yellow token on some Americans? (Keep it, explain it in the rules.) And: each tank recoils individually with its shot
- The small gold ★ token is the elite marker, on the side of one base of an elite platoon (1st Platoon, and the Germans' 1. Fallschirmjäger-Zug). How to play now says so: elite troops need one less to hit, in shooting and hand to hand, and rally more easily
- A tank pair firing: each tank rocks back with the recoil of its own shell, one after the other, instead of both at once

## 115. Hand to hand shown blow by blow (v73)

- Steve: did we do the hand-to-hand push-each-other behaviour? (The rules, yes, in 97; nothing showed on the table.) Show each exchange. And: even pieces that have moved or are taking cover take part in hand to hand
- On the table each blow now plays in turn, about a second each, attacker first: the striking side's bases lunge at the other side, Hit! or Miss rises over them for each die with a puff of dust, and each base a hit takes drops away; at the end "Field taken!", "Overrun!" or "Charge beaten" over the field. Pieces lost in the fight stay on the table until their last base goes
- The next token waits until the fight has been shown
- Every defender in the field fights, whether it has moved or is taking cover (it already did; now tested)

## 116. Tinted only when the move is complete (v73)

- Steve: pieces only go light green or grey when their move is completed
- A piece is tinted only once its token is over: not while one of yours still has its shot after a Move & shoot or the captain a rally to come, not while a German is making its move, and not while its fight or shot is still being shown. (Steve also asked whether the Germans go grey: they do)

## 117. The timer is never first out of the bag (v74)

- Steve: the timer can't be the first token out of the bag
- The timer token only joins the draw once a piece's token has come out that round (with nothing else left in the bag, it comes out as before)

## 118. German tanks back (v75)

- Steve: do we never see German tanks now? Put them back in
- They only ever came as reinforcements, which went in 84. Now the Germans start with a Panzer IV pair and a Panther pair on the table, in their own end of the board, moving up towards the nearest Americans
- Balance: the test player now wins 53% in about 7 rounds (was 88%)

## 119. Pieces in a village see out and are seen (v76)

- Steve: if I'm at a hedge and Germans are in the village I can see them, and vice versa
- Undoes part of 100: the edges of villages, hamlets and orchards no longer block the view. A piece in one sees out and is seen wherever it stands in it; nobody sees across one; hedges as before (seen through only by a piece lining them, and a piece lining one can be seen)
- Balance: the test player wins 46% in about 7 rounds

## 120. A German captain with a red flag (v77)

- Steve: do the Germans not have a captain? Give them one with a red flag
- The Germans now have a Hauptmann (company HQ) with a red flag on his pole, in the objective with the garrison. On his token he rallies the nearest shaken German within three fields (himself too), with the same chances as yours; with nobody to rally he fires or holds his ground. Like yours, he can't be fired on, and fights if his field is charged

## 121. The Germans move by your rules (v78)

- Steve: the Germans, like the Americans, don't knock down a hedge; all game behaviours are the same for both sides
- German pieces no longer break through hedges and wire. They move by the same rules as yours: as far as a Charge (three moves, half when shaken), men climbing hedge banks for one more move (the hedge stays) and stopped by barbed wire, tanks driving through hedges (leaving a gap) and over wire, passing through friends but not houses; the table shows the way they went
- Balance: the test player now wins 29% in about 7.5 rounds (the Germans reach their posts and your men faster)

## 122. A rally shows whether it worked (v78)

- Steve: the captain rallied a tank but it didn't lose the red token or become unshaken
- A rally can fail (a standard piece 70%, elite 90% with the captain; 50% or 65% on its own), and the log that said so isn't on the screen. Now every rally, yours or the German captain's, floats words up off the piece: "Rallied!" in green (the red token goes) or "Still shaken" in red

## 123. Tanks don't fight hand to hand; men fall back from a tank (v79)

- Steve: tanks can't fight hand to hand. If a tank charges troops, the troops retreat
- Only rifle platoons charge into hand to hand now. A tank can still charge a field of enemy men: they fall back to the field next to them furthest from the tank that they could move into (no wire, room for them, no enemies there), "Falls back" floating off them, and the tank takes the field; a piece with nowhere to go is overrun. A tank can't charge other tanks or a dug-in gun. The German AI's charges are rifle platoons only

## 124. Captains can be shot and shelled (v79)

- Steve: (the German captain can't be shot or shelled) yes, he dies like all others
- Both captains are ordinary targets now: fired on (a small target, one more to hit), shelled by mortars and artillery, caught in a tank's high-explosive burst, and one wound kills his HQ. Your captain can take cover when fired on, like the others
- Balance: the test player wins 29% in about 5.5 rounds

## 125. Only a rally clears shaken, and it always works (v80)

- Steve: rally is the only way to remove shaken and always removes shaken. Turn end does not remove shaken
- A rally never fails now: the captain's (yours or the German's) and a piece rallying itself. "Rallied!" floats off the piece every time
- Shaken no longer wears off at the end of a round (both sides), and (assumed, from "the only way") it lasts through a hand-to-hand fight too, undoing that part of 97

## 126. The end waits for the last shot (v80)

- Steve: wait to show the Americans / Germans wiped out message until they are actually hit by the shot
- The end-of-game message now waits until the table has shown every shot landing and every fight, then a moment more

## 127. Elite gold band; German tanks grey (v80)

- Steve: a gold edge ring on the bases of elite units, both sides, and remove the token on the base. Make the German tanks grey
- Elite pieces (1st Platoon, 1. Fallschirmjäger-Zug) have a gold band round the edge of every base; the ★ token is gone (the ★ after the name stays). The Panzer IVs and Panthers are panzer grey; the German howitzer keeps its camouflage

## 128. A cleaner sand-glass (v80)

- Steve: a better sand timer icon: just the top and bottom with the bulge in the middle
- The timer token (in the bar and on the coin) is now the two bars and the glass bulging out between them, pinched at the waist; no crossing lines, no sand

## 129. The PaK 40: three crew, turns to fire (v80)

- Steve: 3 men on the PaK 40, and it turns to shoot in the correct direction
- The PaK has a crew of three (gunner at the sight, loader, one at the trail). It swings round onto its target before firing, as a tank does, and stays facing that way

## 130. Fire support never comes back (v80)

- Steve: artillery, bomber and mortar never replenish (the bomber is a new piece we'll add later)
- Mortars and artillery, both sides, start with their rounds and get no more. (Bombers: not yet in the game)

## 131. The table a little lower (v80)

- Steve: the top of the board is slightly out of sight; bring the whole board down slightly, better to lose a little at the bottom
- The whole picture is moved down 5% of the screen's height (clicks and labels move with it)

## 132. Is the timer random? (v80)

- Steve: is the timer really random, it often comes last; the timer has the same odds as all the other pieces left in the bag
- Checked: it already does. Each draw, every token left in the bag (the timer included) is equally likely; the only exception is that the timer can't be the very first draw (prompt from session 2). Over 300 simulated rounds it came out last 13 times, against 12 expected by chance. A test now checks this

## 133. Two fields longer, the village at the back (v80)

- Steve: the board can be 2 squares longer; put the target village right back in the German area
- The board is 12 fields long (was 10). Both villages, Saint-Jean and La Haye, are now at the back of the German end (fields 11 and 12), so the German garrison starts there; the hamlets moved towards the middle
- Balance: the test player now wins 13% in about 13 rounds (was 29% in 5.5); doing nothing never wins

## 134. Picked again after Move & shoot: its targets come back (v81)

- Steve (passed on from another session): reselecting the active piece after a move, but before it shoots, should highlight the enemy pieces it can shoot again
- Clicking the piece again while its Move & shoot shot is still to come puts its red targets back on the table

## 135. One tank to a tank unit (v81)

- Steve: every tank unit should be 1 tank, not 2
- The Sherman, the Firefly, the Panzer IV and the Panther are each one tank now (named without "pair"), with that one tank's dice
- Balance: the test player wins 9% in about 13 rounds (was 13%); doing nothing never wins

## 136. Tanks drive in curves, and never spin a whole turn (v81)

- Steve: a single tank should drive in normal driving arcs. Tanks sometimes spin a full 360 when they move or shoot; they shouldn't
- A moving tank now turns a little at a time towards where it is going and drives forward the way it faces (slowing while it turns, turning on the spot if the way is behind it), so it goes round in curves instead of sliding sideways. Once there it turns to face the nearest enemy as before
- Every turn on the table (tanks, the PaK, everyone) now goes the short way round, so nothing spins a whole turn

## 137. Shaken after winning hand to hand (v81)

- Steve: still lose shaken after winning hand to hand
- Checked: since v80 the rules keep shaken after a fight (40 of 40 test fights). The page was probably still v79 from the browser's cache just after the push; a refresh (Ctrl+F5) loads the new version

## 138. Never "pinned", always shaken (v81)

- Steve: we don't say pinned anywhere any more, it's just shaken
- The last "Pinned" (a colour name in the table's code) and the test names now say shaken. (Older prompts in this file still quote "pinned" as it was said then)

## 139. The villages three fields nearer (v82)

- Steve: the German villages are now too far back; bring them forward 3 squares
- Saint-Jean and La Haye now stand on fields 8 and 9 of 12 (three fields in from the German end, was 11 and 12); the fields behind them are open fields, an orchard and a hamlet. The German garrison starts round the village, the rest at the back as before
- Balance: the test player wins 17% in about 9 rounds (was 9% in 13)

## 140. Only the used tokens fly back (v83)

- Steve: when tokens fly back at the end of a round, only those that were activated by a token fly back (correction: they don't need to have moved, only been activated)
- At a new round, a token flies back into the bag only from each piece or gun a token activated last round (moved, fired, rallied or skipped). The tokens never drawn stay in the bag in the bar, and stay there when the timer ends the round. The timer flies back only if it came out. If the bag gains more (a piece that took cover, say), the extra come from the side's other pieces. The first round, the whole bag flies in as before

## 141. The game no longer stalls at the start (v84)

- Found while checking: since v81 the first round's tokens never flew into the bag (the table only redraws when something changes, and nothing did once the tanks stopped gliding for ever), so the first token was never drawn. Fixed: the table redraws as the tokens set off. v81–v83 were never pushed

## 142. The Germans show their aim first (v84)

- Steve: before the Germans shoot, they show the same targeting and info as the Americans. Both sides behave identically, except we don't see the Germans' pop-up menu (Skip turn etc.)
- Before a German piece fires, the table shows what yours does: red targets on every piece it could hit, each with its score and why, the one it picked picked out, a line of fire to it; then it fires (or asks Stand fast / Take cover first). Their mortars and artillery show their target and blast the same way

## 143. The red label reads top to bottom (v84)

- Steve: the red label should read 3+, +1 small target, +1 long range, then 5+ (large)
- The label now lists the start (3+), then each thing that makes it harder as +1 (elite −1), a line, then the score in big figures at the bottom. Everywhere else that said −1 for those now says +1

## 144. Taking cover on the dice tag (v84)

- Steve: if the target takes cover, the grey info box should say so and adjust the numbers
- The tag by the dice now says "taking cover: 3 of 6 dice" (the dice it really rolled, of those it would have faced standing), for shots, mortars and artillery, both sides

## 145. The last roll in the corner (v84)

- Steve: show the dice result for a roll at the top corner above the artillery; the right dice count and numbers, each hitting die with a yellow glow border
- Each side's last roll shows in a small panel at the top corner of the table above its artillery (yours left, the Germans' right), once the shot has landed: who fired at whom, the score and hits, and every die with its pips; the hits ringed in a yellow glow, the misses faded. (Assumed: one panel a side, the Germans' above theirs)

## 146. The American MG is the .50 cal (v84)

- Steve: refer to the American MG as the ".50 cal"
- The American machine-gun team is called ".50 cal" (in the menus, cards and log), and the rules say so

## 147. Seeing has no limit (v84)

- Steve: line of sight is the full length of the board: two pieces at opposite edges with nothing blocking can see each other, for the mortars for example, even if a piece has moved already
- Any piece sees as far as the board goes where nothing blocks the view (hedges, villages, orchards as before), moved this round or not, and that is enough to call fire on a field, both sides. Shooting with a piece's own weapon still reaches only its range (rifles 4, MGs and tanks 6, bazookas 3)

## 148. Orchards (v84)

- Steve: a couple more trees in orchards, staggered more at random; the grass underneath darker, tufty, mixed shades
- Six trees an orchard (was four), each pushed off its spot at random, a little different in size; the orchard floor is a darker grass of mixed shades covered in tufts

## 149. Three men a base; elite camouflage; Fallschirmjäger (v84)

- Steve: three infantry a base; elite squads, German and American, in camouflage; the Germans can look like Fallschirmjäger paratroopers; black helmets
- Every section base has three men (was four). Elite platoons wear camouflage (the Americans two-tone green and brown spots, the Germans a splinter pattern). Every German wears the paratrooper's grey-green jump smock, longer over the hips, and the round, rimless paratrooper's helmet in black. (Assumed: black helmets for the Germans)

## 150. The elite ring shows (v84)

- Steve: do the elites have a yellow ring round the bases? I can't see it
- They did, but it was thin and dull. It is now brighter gold, taller, with a flat gold rim round the top edge of each base, so it shows from above

## 151. The red dice in the corner (v85–v86)

- Steve: the dice of the last attack in the top corner should be the same red dice that sat on the table, and they should not appear on the board elsewhere; they appear for all attacks; they only appear when a shot happens, to show the result, and stay until the active player chooses a piece
- The red dice no longer go in the target's field. Every attack's dice (shots, mortars, artillery and each blow of a hand-to-hand fight, both sides) land in the top corner of the table above the attacking side's artillery once the attack has struck: six to a row, bigger than before, with the tag over them (who rolled, the score needed, the hits, taking cover). Hits are outlined in yellow on a glow, misses dimmed; up to three rolls a side stacked. They go as soon as the next piece (or gun) is chosen, yours or the Germans'. The HTML panel from 145 is gone

## 152. The Germans show where they can go (v85)

- Steve: the Germans show the same move indicators as yours (the fields they can move to and shoot from)
- When a German piece is picked, the table marks its fields for a moment, as yours: red hatching where a Move & shoot could fire from, the rest a Charge, a fight where it would charge into your field; then it moves

## 153. Villages, hamlets and orchards: one rule, different cover (v86)

- Steve: villages and orchards are basically the same: seen into and out of, not through (you can see from a village into the next field if it's an orchard). Only the cover differs: two enemies inside the same village or orchard get no cover; an orchard +1 for every piece from every weapon; a village +2, except a tank +1 and mortars or artillery +1. Tidy the code so both are the same with slightly different cover rules
- One table (PLACE_COVER) now holds each place's cover for men, a tank and shells, and one function gives it: village and hamlet +2 men / +1 tank / +1 shells, orchard +1 / +1 / +1; none against an enemy inside the same one (its fields joined together). Sight was already the same for all three. The labels and the field tooltip say so. (Assumed: a hamlet counts as a village)

## 154. Tanks snagged on barbed wire (v86)

- Steve: a move penalty for a tank over barbed wire? A 1 in 3 chance of getting snagged: it stops, but the wire is destroyed so no further effect
- A tank driving over wire on its way (Charge or Move & shoot, both sides) gets snagged one time in three: it stops in that field (it can still fire after a Move & shoot); the wire is flattened either way

## 155. Rangers and Fallschirmjäger; round bases (v86)

- Steve: only the elite Germans wear the Fallschirmjäger outfit, on the board and in the info panel; the elite Americans are Rangers, in brown I think: accurate but noticeably different. Each infantry base is round, with 3 men
- 1st Platoon are Rangers: a brown jacket and trousers, the orange Ranger diamond on the back of the helmet. 1. Fallschirmjäger-Zug wear the camouflage jump smock and the black rimless helmet; the other Germans are back in field grey with the flared helmet. Every section base is round with three men in a triangle. The info panel's picture shows elite troops as they are, gold band included

## 156. One shot a base, five from an MG, sounds too (v86)

- Steve: each base fires 1 shot except the MG, which fires 5, in the graphics and the sounds
- The tracers already went one a base (five from an MG); now the sounds match: a rifle shot for each base that fires, five rounds for the .50 cal or the MG 42

## 157. Why the bazooka showed 0 dice against men (v86)

- Steve: it says the bazooka has zero dice vs men, this can't be right, what is it?
- It rolls one die at men: half its two anti-tank dice (and every hit kills). The panel only counted its own anti-infantry dice; it now shows the real number (one place, Sim.menDice, used by the panel and the shot)

## 158. "Elite" in the info panel (v86)

- Steve: write elite in the info panel when an elite piece is selected
- Under the name: "Elite (Rangers: −1 to hit)" or "Elite (Fallschirmjäger: −1 to hit)" in gold

## 159. Each tank's armour, in the panel and on the label (v87)

- Steve: in the info panel write the armour each tank has; it should also appear in the label when shooting at them: 3+, +1 armour, 4+ (big)
- Every tank's panel says "🛡️ Armour +1" (the Panther) or "+0" (the others). The red label already said "+1 armour" for shots at the Panther; now mortars and artillery on it do too, and their dice need it (only their anti-tank dice roll against a tank). One helper (Sim.armourOf) gives a tank's armour everywhere

## 160. No hedges round villages and orchards (v87)

- Steve: don't place hedges against the edges of villages or orchards
- No hedge (and so no wire) grows on any edge of a village, hamlet or orchard field. (Assumed: hamlets too, as they follow the village rules.) Balance: the test player wins 22% in about 9 rounds

## 161. Nine areas a field (v88)

- Steve: each field is basically 9 mini squares (areas), so a move can take a piece to any of them; the 8 edge areas give hedge protection if against one or more hedges. Most pieces take 1 area, the PaK 40 2, tanks and platoons of 2 or 3 sections 4 (a platoon down to 1 section takes 1). These rules supersede the old ones on who can share a field. A piece can move to another area within its own field. Clicking the area to move to sometimes picked a piece already there instead, so the move couldn't be made: fix it. Come back with radio options if this causes contradictions
- Asked (big pieces in the middle would have blocked all four edges, 5 areas, not 4): Steve picked a 2×2 block; the PaK on any 2 areas side by side; a move inside the field uses the piece's move but it may still fire (+1 for moving); keep hamlets
- Every field is now a 3×3 grid of areas. A tank or a platoon of 2–3 sections takes a 2×2 block in a corner (the corner, its two edges and the middle), so it always lines the hedges of its corner; the PaK two areas side by side; everyone else one. Pieces share a field while their areas don't overlap (one big piece a field; small pieces in the free areas). Clicking an area moves there (the nearest place the piece fits); only a click on the very area another of your ready pieces stands in picks that piece. A piece's own field is marked when it is picked: click another area of it to move there, then it may fire. The Germans use the same rules
- Balance: the test player wins 17% in about 8 rounds

## 162. Hamlet and village (v88)

- Steve: what is the difference between a hamlet and a village?
- In play none now (same sight, cover and no hedges). A village is a gravel square ringed by houses and can be the objective; a hamlet is a few houses round a grass yard and never is. Steve chose to keep both

## 163. Seeing round the end of a hedge (v89)

- Steve: an MG in the bottom-right corner of field X, with field Y to its right whose bottom edge has hedge Z: as each field is 3×3 areas, he sees past the first third of Z at an angle. Clarified: he sees into W (below Y) along the 45° line through it and below it, 6 of its 9 areas but not the top-right 3, and the line goes on at 45° to the edge of the board. A piece in W's top-left area touching the hedge sees him back and neither gets cover; any other piece on the 45° line can see and shoot him but Z covers him; pieces below the line see him with no cover. Any piece in a corner; both ways (Z covers both on the 45° line); a big piece from whichever of its areas does best
- Line of sight is now straight lines between area middles. Each hedge is three thirds; a third blocks a line that crosses it unless the piece at either end stands against that third (a target against it is in cover, +1). A line exactly through a field's corner isn't blocked; a hedge ending at that corner gives both +1 unless either touches that hedge at the corner. Villages, hamlets and orchards in between still block; tanks in between still shelter men beyond. This also makes lining a hedge work by thirds: a piece sees across only the third its area touches
- Balance: the test player wins 39% in about 8 rounds (was 17%)

## 164. A big piece can hide in the middle (v90)

- Steve: so a tank can't hide in the middle of a field bounded by 4 hedges, unseen by every piece not touching a hedge? Asked: let big pieces stand in the middle as well? Steve: yes
- A tank or a platoon of 2–3 sections can stand in a 2×2 corner block as before, or in the middle of the field: there it stands in the centre only, keeps the four edge areas clear (only the corners left for small pieces) and touches no hedge, so pieces across the hedges don't see it (nor it them) unless they stand against the hedge. At the start big pieces stand in the middle
- Balance: the test player wins 39% in about 8 rounds

## 165. The captain's rallies (v91)

- Steve: the captain still activates but strangely can't move, still has a rally? His rules: he can rally up to 2 times if he stays still or charges; if he moves and shoots he can only rally once, before or after the Move & shoot. Charging he can rally twice then charge, once then charge then once, or charge then twice (or charge and skip the rallies). So a captain not wanting all his rallies must pick Skip in the menu
- After two rallies he could no longer act at all (that was the old rule); now he can still charge, but not shoot or move and shoot. Two rallies a round if he stays put or charges, in any order; one if he shoots or moves and shoots (before or after it); moving to another area of his field counts as a Move & shoot. His token stays with him until he has used what he may or picks Skip turn, which also gives up the rallies left. (Assumed: Shoot without moving counts like Move & shoot, one rally, as before)

## 166. The Germans take cover (v91)

- Steve: do the Germans ever take cover? They should when it's tactically advisable
- They didn't (only you were asked). Now a German piece fired on, or shelled, that still has its move this round takes cover when it is wise: a shaken one (one more hit kills) as soon as a hit is likely, a weakened one against a fair volley (one hit expected), a whole one only against a heavy one (about two hits expected). It gets down (half the dice at it) and loses its move, as yours do
- Balance: the test player wins 17% in about 8.5 rounds (was 39%)

## 167. Corner to corner (v92)

- Steve: two fields directly diagonal to each other let pieces see each other along the 45° line (villages, hamlets and orchards too), but not through a hedge unless touching its corner
- A line through the point where four fields meet runs on between the diagonal fields, as before; but where a hedge ends at that point it now gets past only if one of the two pieces stands in a corner area at that very point (then the hedge covers both, +1, unless either touches it there). Lines from the middle of a field past the end of a hedge are blocked

## 168. Tanks block sight (v93)

- Steve: the 45° line also applies to sitting at the back of a tank's corner, the edge of a tank acting like the hedge; otherwise tanks block line of sight through the areas they occupy. Asked about the old tank cover: blocking only (no more +1 behind or beside a tank); a tank in the middle blocks only its centre area
- Any tank (either side) blocks every line through the areas it stands in. A line just past a tank's corner gets by only for a piece in an area touching that corner; both then get +1 ("tank's corner" on the label), unless either is right beside that side of the tank there. The old +1 for men behind or beside a tank is gone
- Balance: the test player wins 17% in about 8.6 rounds

## 169. Only the areas it can fire from are hatched (v94)

- Steve: a field shown red-hatched because a piece can shoot from it lets the piece move to an area it can't shoot from; of the 9 areas only those that can be shot from must be hatched
- A Move & shoot field is now marked area by area: red hatching on each area a click would leave it able to fire from, a Charge's wash on the others where it can charge there. A click on a hatched area is a Move & shoot; on another area of that field a Charge (or nothing, using the Move & shoot button)

## 170. One arrow to each red label, no crossings (v94)

- Steve: the red bubbles show two arrows, their own short one and a bigger, longer one: remove the short one and have the long one come out from behind the box; when many show (a mortar's targets, say), don't cross the arrows, ring them round, each nearest the piece it points to
- The red label has no tail now; the long arrow starts behind the middle of the bubble. After the bubbles are placed, any two whose arrows cross swap places until none do

## 171. Taking cover is +2 (v95)

- Steve: a piece that has taken cover should say +1 cover in its info panel, and anyone targeting it gets +1 on their label (3+, +1 take cover, 4+). Asked whether that replaces the half dice: Steve answered +2
- Taking cover no longer halves the dice: every shot or shell at the piece needs two more for the rest of the round. The red label says "+2 take cover", the info panel "Taking cover: +2 cover", the dice tag "taking cover". (Assumed: it replaces the half dice; the sniper ignores it, as he ignores all cover)
- Balance: the test player wins 13% in about 10.5 rounds

## 172. A tank's dice (v95)

- Steve: a tank shooting is not showing dice
- A tank turns before it fires, so its shot lands late; by then the next token had often been drawn, which cleared the list of attacks, and its dice were never put in the corner. The rolls are now kept until they are shown, and the next token waits until every shot has landed

## 173. The captain greyed out when done (v95)

- Steve: the captain has moved but hasn't turned light green (light grey for the Germans); he looks selectable
- A captain who only rallied never counted as having moved, so he looked ready and could even take another token. Now whatever a token's piece did, it is done when its token passes, shows as moved, and gets no second token

## 174. The piece menu: only Skip and Rally (v95)

- Steve: Move & shoot should never appear in a piece's menu; it should only ever be Skip / Rally; Move & shoot is always chosen on the board
- After a Move & shoot move the menu showed "Move & shoot" again (for the shot). The menu now only ever has Skip turn, Skip the shot, Rally and Rally itself

## 175. Mortar and artillery dice (v96)

- Steve: when a mortar or artillery fires, what should we show for its dice? Options? Steve chose a row per piece hit
- Each piece a mission catches has its own row of dice in the corner, with a tag naming it ("Our artillery → 2. Zug · needs 4+ · 2 hits"); the stack is as long as the mission, up to the top of the screen. Every other shot's tag names its target too. German artillery now says so (it said German mortars)

## 176. Past the corner of a village, hamlet or orchard (v96)

- Steve: did we say the 45° rule also lets pieces at the corner of a village, hamlet or orchard see through at 45°, like hedges? We hadn't; Steve chose: the same as a hedge end
- A line that only touches the corner of a village, hamlet or orchard beside it gets by only if one of the two pieces stands in a corner area at that point, and both then get +1 ("+1 village's corner" on the label). Lines through the field stay blocked
- Balance: the test player wins 14% in about 10.5 rounds

## 177. Red bubbles clear of the other targets (v97)

- Steve: when many targets show, a red box or its arrow should not cover any other targetable piece
- Each target now tries 80 spots ringing it (near first). The choice weighs what is in the way: a box or arrow on another target counts most, then boxes on boxes, arrows through boxes and crossing arrows, then distance; each bubble looks again until none wants to move. js/labels.js does this with no 3D, so it has its own test. It is worked out once for each set of targets, not every frame
- Checked in a browser on 10 games with the hedges removed (up to 10 targets): no box on another target, no boxes overlapping, no arrows crossing. Still left: 2 arrows clipped another target, and where two pieces stand so close their cross-hairs overlap (usually the German captain and MG in the village) an arrow's point lands on the neighbour, which no bubble position can fix

## 178. Assumptions confirmed

- Steve confirmed: +2 replaces the halved dice; the sniper ignores taking cover; a captain who shoots without moving gets 1 rally; moving to another area of his own field counts as firing, so 1 rally

## 179. Cross-hairs nudged apart (v98)

- Steve chose: where two pieces stand so close that their cross-hairs overlap, spread the cross-hairs
- Cross-hairs that would sit on another's cross-hair or base are nudged apart on the screen, with a thin red line down to their own piece; the pieces stay put. The bubbles are also tried in several orders, keeping whichever leaves the least in the way
- Checked in a browser on 10 games with the hedges removed (up to 10 targets): no box on another target, no boxes overlapping, no arrows crossing, no arrow point on a neighbour. Still left: in most of those crowded set-ups one arrow clips another target in the tight cluster in the village

## 180. Only the tokens used fly home (v98)

- Steve: pieces not used this round when the timer comes up still returned a token to the bag; if only 3 pieces moved and then the timer was drawn, only 3 tokens should fly back, from those pieces
- Tokens fly home only from pieces and guns a token activated. Any other token in the new bag is already there, none flying from a piece that didn't act (a piece that took cover, say, used to send one). One list (Sim.tokensHome) decides, for the table and the bar

## 181. Into a village at any angle (v99)

- Steve: a piece moved to the bottom-right of an orchard and looked diagonally into a village holding a 3-section platoon: touching a village corner, should we see in? Then: from the side we see all the pieces in a village, so the same from the corner: all in it but not through, and all in the village can see out and see us. In fact the piece need not be in corner contact: it has full line of sight into but not through a village at any angle or distance
- Then: if we are at 45° to village X and another village Y is next to it, we can't see through Y to see all of X, only what we can see directly (asked with the areas numbered, Steve confirmed 3 hidden, 6 seen)
- So straight lines decide. A field of village, hamlet or orchard at either end of the line is open: all its areas can be seen from any angle or distance, and those in it see out, keeping their cover. Any such field in between blocks, including the next field of the same village. From the corner at 45° with a village beside the line, the 3 areas behind that village are hidden, the other 6 seen
- Balance: the test player wins 14% in about 10.5 rounds

## 182. "The same village" means the same field (v100)

- Asked whether two enemies in the same village get no cover across the whole joined block or only in one field; Steve: only the same field
- A piece in the next field of a block of village fields keeps its house cover (+2 men, +1 a tank). Only an enemy in the very same field gets none, which in practice means hand to hand
- Balance: the test player wins 7% in about 7.3 rounds (was 14% in 10.5), so the Germans in the village are now much harder to shift

## 183. A tidy-up: errors and waste (v101)

- Steve: can you look at tidying the game, errors and inefficiencies? Also, while it was going on: we are still not always seeing dice; a shot at 7 after taking cover still cost a section; once a piece has taken cover it can't move and it wears off next round; a figure disappeared before a mortar had shot it
- Errors fixed. A German who took cover never got up again (since v91, so +2 for the rest of the game), which made the Germans far too hard. A German mortar bomb didn't say who it was at, so its target vanished before it landed. Taking cover that puts the score at 7 or more now stops the shot: no dice, nothing lost (a 6 used to hit). New game during a move left the old game's timers running, which could draw tokens twice. A piece the captain gets up lost its token from the bag, and so could cost another piece its go
- Dice: they now appear even if nothing else is moving on the table (a fight could end with its dice never drawn), the next token waits 2.5 seconds so they can be read, and mortars show no target on a tank as they roll nothing at one
- Waste: the marks on the table were rebuilt every frame and never freed, about 1,700 objects a second while targets showed (now flat); moves and targets are worked out when the game changes, not every frame
- Dead code gone: groups, attached teams, plain moves and Break through, none of them in the game any more; old wording in comments
- The test player now plays as the page does, token by token, with every piece (it used to play whole hours, with only platoons and tanks). So its numbers are not comparable with before: it now wins 38% in about 11 rounds

## 184. Germans in cover stay put (v102)

- Steve: the captain getting a piece up from cover is fine as it is, but a German piece ran along in cover, which is not correct
- A German who took cover could never get up (183), so from then on it moved crouched, in later rounds. That was fixed in v101; now a German down in cover gets no move, checked over whole games. The one way it still leaves its field is being driven out by a tank: it is then up and running, not crouched

## 185. Just "cover" on the label (v103)

- Steve: instead of +1 hamlet, village or orchard, say +1 cover
- The red label says "+2 cover" or "+1 cover" for a village, hamlet or orchard, and "+1 corner" for a line past the corner of one

## 186. Hail Mary (v104)

- Steve: taking cover must not stop the shot: if you commit to the shot and the opponent ducks, the shot completes and fails. In fact any shot past 6 in the whole game is a HAIL MARY: throw a 6, then follow up with another 6 to hit, so about a 3% long shot. Asked: from 7 up (6+ stays a plain 6), and any target in reach can be chosen. Also: +1 corner should say +1 cover too
- A shot needing 7 or more is no longer refused: every target a weapon can see and reach has a cross-hair, the red label says HAIL MARY, and each die that throws a 6 throws again, only a second 6 hitting; both throws show in the corner. A target ducking after the shot is committed can turn it into one. Shots, mortars and artillery, both sides. The Germans take one only when they have nothing better to do
- Balance: the test player wins 35% in about 10.6 rounds

## 187. A better frame rate (v105)

- Steve: can we improve the frame rate?
- Every model was many small parts, each drawn on its own, twice a frame (once for its shadow): over 5,400 draws a frame. Now each piece, and the fields, houses and trees, are merged into one mesh for each material (about 600 draws). Shadows are worked out only while something moves. The marks on the table are built when something changes, and between times only the cross-hairs pulse. The sharpest screens are drawn at 1.5 times, not 2
- Measured in the same test window: from about 15 frames a second to 60-70 (as fast as that screen shows), with memory steady, while playing and with targets showing. No change to the rules

## 188. Checks, and a bomber estimate (no change)

- Steve: don't say +1 hamlet, it must be +1 cover: did we do this? Yes, v103 (the corner label too in v104)
- Steve: 6+ should be a long shot, named Hail Mary: did we do this? Yes in v104, but from 7 up, as Steve chose then: 6+ stays a plain 6. Asked again whether 6+ should change
- Steve: a bomber: a B-17 / Ju 88 below the mortars with a token; a 16-way compass spin when picked (the same result if picked again that round); pick any field round the edge; it flies straight through that field, a bomb at 5+ on each piece in each field it crosses. Asked if it fits the rules and how long: it fits, with six things to settle (how many runs; do cover and take cover add to the 5+; what a hit does, as one die at 5+ is far weaker than a mortar's four at 3+; which fields a slanted line counts; skipping after the spin; take-cover bubbles along the line), about 2-3 hours. Not built yet

## 189. Bazookas go further (v106)

- Steve: the bazooka can move one space further, he's got to get to the tank: on Move & shoot and Charge
- Move & shoot three fields, Charge four. Shaken, half of that, as for everyone. (Assumed: the Panzerschreck too, as both sides behave the same)
- Balance: the test player wins 38% in about 10.8 rounds; doing nothing wins 0%

## 190. The bomber (v107)

- Steve picked: not pushing yet; 6+ stays a plain 6; build the bomber with a hit that works like a mortar's
- Each side has one, a B-17 or a Ju 88 on a flying stand below its mortars, with its own token and one run a game. Picked, a 16-point compass spins above the board (picked again it spins to the same direction; a new round spins afresh). Every edge field lights up; pointing at one draws the line; clicking sends it in from off the screen, straight through that field and off the other side, with its own loud engine sound
- One bomb, one die, on every piece in every field the line crosses (a clipped corner counts, a touched corner doesn't), either side: 5+, plus the same cover, armour and take cover as against shells. A hit shakes, a coin toss says if it wounds; on a tank, it counts as an anti-tank die
- Skip turn uses the token and keeps the run. Your pieces under a German bomber's line are each asked Stand fast or Take cover before it arrives. (Assumed: a side's own men under its own bomber aren't asked, as under its own artillery; the computer flies only a line catching at least 2 more enemies than its own, each of those counting 1.5)
- Played in a visible browser, both bombers, by real clicks: no errors. Balance: the test player wins 35% in about 10.9 rounds; doing nothing wins 0%

## 191. Ambush (v108)

- Steve: any piece (not the bomber, artillery or mortars) can go into ambush, from the same pop-up menu as Skip turn. It shoots the first enemy that moves into sight and can be hit on 6 or less. Pieces in sight when it goes in aren't shot unless they move or shoot. When it has fired it turns normal light green or grey, finished for the round. It doesn't carry over to the next round. Asked how to mark it: Steve picked a pulsing amber ring only
- Steve on the timing: it shoots as soon as it can, anywhere along a piece's move; the piece carries on if not killed, stops if shaken, and can still shoot if not charging. Asked if that is consistent: yes
- A dashed amber ring pulses under the piece, either side. It checks at setting off, at each field along the way, on arriving, on moving within a field, and after a shot. Each ambusher fires once; a piece on the move can't take cover, as it has already used its move
- (Assumed: a hit on a piece already shaken also stops it; shaken in a field of friends it can only pass through, it stops at the next field it can, as for a wire snag; a stopped charge gets no fight; a piece it can't hurt doesn't set it off, nor a shot needing 7 or more, and it keeps waiting; driven out by a tank it stops waiting; the captain gives up his rallies, as when he skips; the Germans lie in wait when they have no shot and nowhere to go; Ambush is in the pop-up menu only, as the panel has no room for a fifth button)
- Balance: the test player, which never uses ambush itself, wins 32% in about 11.2 rounds; doing nothing wins 0%

## 192. Could the player be the Germans, or two players? (question, nothing built)

- Steve asked how much work it would be, hoping both sides work the same, then asked for it to go on the to-do list
- Found: shooting, moving, cover, hand to hand and ambush are shared. The player's moves only work for the Americans, the Germans run on separate computer logic, and a player's shot fires at once while only the German computer's shots stop to ask the target
- Found as well: mortars (US 4 dice on the whole field, 6 rounds; German 3 dice on one piece, 8 rounds), artillery rounds (3 v 2), Bazooka v Panzerschreck (2 v 2.5), no Move & shoot for the German computer, and the Germans win only by wiping out the company
- Estimate: two players on one screen about 2–3 h; playing the Germans about 2–3 h more; online about 3–5 h more, with a small relay service

## 193. The rules as tables (no change)

- Steve: list the basic rules in tables. Given in the chat from js/data.js and How to play

## 194. How to play catches up (v109)

- Steve: do these two apply: the bomber's token in the bag, and the PaK killing men outright? Yes, both were already in the rules; How to play now says so. No change to the rules

## 194b. Holes in the rules? (question, nothing built)

- Steve: are there any holes in the game logic? Checked against v108 with test games: a game can go on for ever (4 of 60 still unfinished after 60 rounds); German men charge across barbed wire (Americans can't); a machine gun, or a captain with no shots left, can move inside its field and then fire; an ambush firing doesn't set off another ambush; when a bomb kills the last of both sides, whoever is hit first decides it; under German artillery only the main target is asked about taking cover; shaken Germans never rally themselves

## 195. The Germans Move & shoot (v110)

- Steve: the Germans never move and shoot, and they need to. Weapon differences between the sides stay as they are, as they are easy numbers to change later
- A German piece with no shot where it stands now uses the same Move & shoot as yours: up to two fields, then it fires needing +1. It picks the place with the shot it most wants, nearer its goal if that is close. The shot is aimed first, showing "+1 moving", and the word bubble says "Moves up, fires on …". Lining a hedge can now fire too, as yours can
- It goes on a token after pieces with a shot, before pieces with neither. An ambush can stop it, as yours
- (Assumed: a piece standing in the objective doesn't leave it this way; other pieces may leave their posts to fire and march back later; a piece with a shot where it stands takes that rather than moving; proper shots only, no Hail Mary on the move; machine guns and the PaK don't Move & shoot, as yours don't)
- Balance, before the number changes below: the test player falls from 32% to 18%, in about 10.1 rounds; doing nothing wins 0%

## 196. Longer ranges, mortars on tanks, less artillery (v110)

- Steve: bazooka and Panzerschreck teams shoot 4 fields, not 3; tanks 7, not 6; artillery 5 dice, not 6, both sides. No balance test, by request
- Steve: all mortars have 1 anti-tank die, which only shakes a tank, or knocks it out if it is already shaken. Your mortars can now target a tank
- (Assumed: long range starts where it did, beyond 1 field for those teams and beyond 4 for tanks; the PaK stays at 6; the German mortar fires first on a shaken tank, then a platoon, and on an unshaken tank only with nothing else; the Panther's armour counts against the die, as with artillery)

## 197. Closing the holes (v111)

- Steve picked all of them: the Germans follow the same rules, machine gun and captain shots, the ambush chain, game endings and a draw
- German men no longer charge across barbed wire. Every American the German artillery will fall on is asked Stand fast or Take cover in turn, then it fires once. A shaken German uses its move to rally itself, unless it has a shot and its captain is within 3 fields
- Moving inside its field: a machine gun, or a captain with no shot left, can't fire after
- An ambush firing sets off any enemy ambush that can see it, each firing once
- A mission or bomb taking the last of both sides is a draw. You lose at the end of a round with no rifle platoon left and nothing left that can hurt the German tanks (a piece with anti-tank dice, or mortars, artillery or bomber with some left)
- Not a hole after all: the German mortars. A piece next to a field always counts as seeing it, for both sides, and they only fire next to a German. Taken back
- Played in a visible browser: both pieces asked under shells; a draw by real clicks; no errors. Test player, 60 rounds at most: 2 of 60 still unfinished (was 4). Balance: the test player wins 11% in about 11.9 rounds (v110 alone: 15% in about 10.6); doing nothing wins 0%

## 198. Burning wrecks (v112)

- Steve: when a tank is destroyed, a fire like Future City Battle's but less blocky. The tank stays, blocks line of sight, and we can take cover at its corner. If it dies in a village or hamlet field, how can a full 3-base platoon still occupy it? Also blacked out and scorched
- Asked what room a wreck should take, as every 2×2 block needs the field's centre, so a full 2×2 wreck would shut platoons and tanks out for good, and the objective is one field. Steve picked three squares, centre free, in every field
- A knocked-out tank stays as a wreck in its corner: that corner and the two edges beside it. A full platoon or a tank fits at the opposite corner. It blocks sight through its squares, with the same corner rule as a live tank (+1 past it from a piece touching that corner)
- One wreck to a field: a second clears the older one away, so there is always room. A tank that dies in the middle of a field rolls to a corner nobody stands in
- The look (js/fire.js): soft painted flames in three fires on the hull, as on the Future City wreck, black smoke, a flickering glow, a burnt patch on the ground, and a hull scorched black with patches of rust and ash, sitting a little askew. It stays in its paint until the shot that kills it lands
- (Assumed: flames burn hard to the end of the next round, then small flames and thin smoke for the rest of the game; the wreck squares up to the nearest quarter turn; in a yard a platoon stands further out to clear the hull; hover on the field names the wreck; the score label still says "tank's corner")
- Played in a visible browser: a real shot from one tank killing another, burning, smouldering, a new game with nothing left over; 60 frames a second with three fires; no errors. Balance: the test player wins 13% in about 11.8 rounds (v111: 11% in about 11.9); doing nothing wins 0%

## 199. Big screens on small machines (v113)

- Steve: on a low-power Surface laptop with a 4K screen it ran poorly; in a smaller window it was good
- The table is now drawn with at most about 4 million pixels (about 2560×1600) and stretched to fill the window; ordinary windows, up to that size, look exactly as before
- If frames stay slow while the table is moving (the middle of 40 frames over 40 ms, about 25 a second), it draws with fewer pixels, in steps, down to 1.2 million. It stays there until the page is reloaded
- With only fires moving it draws about 30 frames a second, not 60, so a wreck doesn't keep a laptop's graphics chip flat out all game
- (Assumed: softer pictures are a fair price on a slow machine, no setting for it, nothing remembered between visits; the numbers are PIXELS in data.js)
- Tried in a visible browser at 3840×2160: 4.0 million pixels from the start; frames made slow on purpose took it down to 1.2 million in about 16 seconds; clicks still land on the right piece; no errors. Not yet tried on the real laptop

## 200. Playing as the Germans (v114)

- Steve: playing as the Germans. They win by killing all the Americans, not counting their artillery, mortars and bomber
- New game now asks which side you command; the side is remembered on the computer, and Play again keeps it (see 201: the game now starts by asking too)
- Win as the Germans: every American piece on the table gone, whatever guns they have left. You lose if a rifle platoon of theirs holds the village at the end of a round, or if every German is destroyed. A draw works as before
- The computer plays the Americans with a new attacking player in sim.js (americanAct): the captain rallies; a rifle platoon charges an empty village, or storms it or any other field when it has more bases there; otherwise fire, line a hedge, Move & shoot, or march on its goal (platoons the village, the captain after his strongest platoon, the rest the nearest German). Nothing but a rifle platoon stops in the village, so it stays free for them
- It shows its moves as the German computer does: the token, the ring, the word bubble, the aim; your pieces are asked Stand fast or Take cover under its shots, shells and bomber
- Weapon differences stay (Steve, 2026-11-04): you get the German guns and rounds. German mortars drop on one piece, three dice, eight rounds; American mortars on the whole field, four dice, six rounds
- In the code: st.human is the player's side, st.computer (was st.de) the computer's token in play. st.won still means the Americans won and st.lost the Germans did, on either side
- (Assumed: the Americans still win only as before; playing the Germans the "company can no longer win" loss doesn't apply, so you must finish them off, as Steve asked; playing the Americans it still does; no rule or number changed; the camera stays where it is, so the Germans fight from the right; the village's blue hatching only shows for the Americans)
- Played in a visible browser as the Germans with real clicks: the pop-up, moves, the mortars, Stand fast and Take cover, the win with American guns left, the loss of the village, Play again and a reload keeping the side, then back to the Americans; no errors. Tests: 150 pass, 15 of them new
- Balance as the Americans is unchanged: the test player wins 13% in about 11.8 rounds; doing nothing wins 0%. As the Germans, 150 games of up to 20 rounds with a simple test player who mostly stays put and shoots: the test player wins 30%, the American computer 58% in about 8.9 rounds, 12% unfinished; doing nothing wins 0%. Not yet played by a person, so no balance change made

## 201. The game starts by asking which side (v115)

- Steve: start the game with the dialog to choose your side, German or US
- The page opens on the table with nothing moving, and asks; the side you had last is lit, and there is no Cancel until a game has started. New game still asks; Play again keeps the side

## 202. The captain's menu over his rally targets (v115)

- Steve: captain cannot rally if taken cover
- Tried both sides with real clicks: a captain down in cover could rally. But a click on a blue target could do nothing, because the captain's own menu sat on top of it (it kept clear of lit fields and red targets, not blue ones). The menu now keeps clear of them too; rallied 12 times out of 12 afterwards, both by the blue target and by the Rally button
- Steve's words could also mean a new rule, so he was asked: he chose the rule (see 204). The menu fix stands, for rallies from out of cover

## 203. The PaK moves within its field (v115)

- Steve: allow the PaK 40 to move within its allotted field; let it move and ambush on the same go; when it moves make it face out of its square, 45 degrees out of a corner or straight out of a side, eight directions; in the centre, just the direction it came from to get there
- On its token the PaK can move to another place in its field: its own field lights up and a click there moves it. It never leaves the field
- It faces out of the area clicked, one of eight ways, until it next fires. A click on any of the eight areas always moves it, even one it already stands on, so every way can be faced. Sent to the middle it takes the pair of areas nearest where it was, and faces the way it came, to the nearest of the eight
- After the move its menu opens with **Ambush** or **No ambush**, on the same token
- (Assumed: it can't fire after moving, as a machine gun can't, Steve didn't ask for that; "the direction it came from" means it points back where it was, not on the way it was going; the German computer's PaK can do the same, Steve's rule that both sides play alike: with no shot from where it stands it moves to a place in the field that has one, faces out and lies in ambush)
- Played in a visible browser with real clicks: all eight areas and the middle, close-ups of the drawn gun, Ambush and No ambush; no errors. Tests: 154 pass. Balance as the Americans: the test player wins 13% in about 11.8 rounds; doing nothing wins 0%. As the Germans: the test player wins 30%, the American computer 58% in about 8.9 rounds, 12% unfinished; doing nothing wins 0%. All as before

## 204. A captain in cover can't rally (v116)

- Steve chose it as a rule: a captain who has taken cover can't rally anyone, himself included, on either side, until the cover wears off next round
- His menu says why, and his panel says no rallies until next round. A captain out of cover can still get other pieces up from their cover

## 205. Close range and the captains' submachine guns (v116)

- Steve: give both captains a submachine gun, 3 shots but only at close range. Everyone gets −1 on the dice needed at close range: 4 of the areas across, 1⅓ of a big square. Show the red hatching differently to indicate this. It applies to all but mortar, bomber and artillery
- Close range: the nearest areas of the two pieces no more than four areas apart in a straight line. One less on the dice for every shot, the sniper's too; "−1 close range" on the red label. A target at close range is never at long range as well (it could be for a bazooka, two fields off, edge to edge)
- A Move & shoot: areas where it would have a shot at close range have crossed red hatching, the others the old stripes
- Each captain throws three dice at men at close range; the panel says so
- (Assumed: the same rifle sound; hand-to-hand dice don't change; the computer's pieces get the −1 and the guns too, and prefer such shots a little)
- Played in a visible browser with real clicks, both sides: three dice close, one die two fields off, the labels, the hatching; no errors. Balance as the Americans: the test player wins 13% in about 13.1 rounds (was 11.8); doing nothing wins 0%. As the Germans: the test player wins 24%, the American computer 60% in about 8.5 rounds, 16% unfinished after 20 rounds; doing nothing wins 0%
- To watch: an elite platoon in the open at close range, standing still, needs 1+ (3, −1 elite, −1 close): every die hits

## 206. Moved colours by army (v116)

- Steve: the grey and green washouts for the USA and the Germans seem the wrong way round now
- v114 made them yours green, theirs grey, so playing the Germans swapped them. Now moved Americans are always light green and moved Germans grey, pieces and guns, whichever side you play

## 207. Captains shoot at close range only; a 1 always misses (v117)

- Steve: a captain can't shoot beyond close range at all (205 had kept his one die there). He throws three dice at close range and has no target further off
- Steve picked it from three choices: an elite platoon standing still at close range in the open added up to 1+, so every die hit. No shot now needs less than 2+: a 1 always misses
- Steve: don't confuse a player doing the maths in the score box. It adds up: 3+, −1 elite, −1 close range, +1 a 1 always misses, 2+
- Steve said to forget his report of a hit on a 5 under artillery (6,742 shell rolls in test games never hit below the score they needed)
- Balance as the Americans: the test player wins 13% in about 12.4 rounds; doing nothing wins 0%. As the Germans: the test player wins 27%, the American computer 57% in about 8.4 rounds, 16% unfinished after 20 rounds; doing nothing wins 0%

## 208. Human or robot, each side: all four variations (v118)

- Steve: when choosing sides make both USA and German selectable as robot or human, so we can play all four variations. He picked all of it from the choices
- The opening question (and New game) has a row for each side: Human or Robot, then Start. What was picked last is lit and remembered; Play again keeps it
- **Two humans** share the screen, token by token, and the panel says whose token it is. A shot at the other player's piece stops first and asks by the piece, Stand fast or Take cover; artillery, mortars and the bomber ask every piece of theirs they will fall on, in turn. Then the dice. A German player must still destroy every American
- **Two robots** play it out while you watch, each with its own computer player and nobody asked anything; any piece clicked only shows what it is. A draw after 30 rounds (ROBOT_ROUNDS in data.js), so a game can't run for ever
- In the code: `st.mode` is 'us', 'de', 'both' or 'none'; `Sim.isRobot(st, side)` says who plays a side; with two humans `st.human` changes with each token
- (Assumed: a shot from an ambush doesn't stop to ask, as ambushes never have; with two humans or two robots the end message names the winner, not "you"; the robots go at the same pace as the computer does against you)
- Played in a visible browser with real clicks: the choices, both players' tokens, a shot and Take cover, artillery asking two pieces, the American win, Play again, two robots moving on both sides to the draw, a reload remembering it, and a human German against the robot; no errors. Tests: 169 pass. Two robots, 150 games: the Americans win 31%, all by taking the village, the Germans 69%, no draws, about 11.5 rounds

## 209. Shots drawn in order (v119)

- Steve: why do pieces sometimes move and then get shot? I shot at a platoon, the platoon then moves to the hedge and is shot. And: I ambushed, and the target disappeared before being shot. He chose to keep the ambush rule and fix the drawing
- A platoon down to one section takes one area instead of a block, so it stands somewhere else; the rules work that out as the shot is fired, and the table moved it straight away. A piece being shot now stays where it stands until the shot lands; a survivor then moves to its new place
- An ambush on a piece on the move: the rules work it all out at once, then the table drew the move and the shot together. Now the piece goes to where it was seen, stops, the shot lands, and it carries on (or stops, or dies, there). Killed on the way, it no longer vanishes where it started
- Measured in a visible browser, the piece at the moment the shot lands: where it set off, the field it was passing, or where it arrived, as the case may be; killed on the way or on arriving, there and still showing; a platoon losing a section still in its old place. No rule changed

## 210. The PaK round the large village (v119)

- Steve: let the PaK 40 in the large four-field village move all around it
- Its other fields light up as a Charge does; a click goes straight there, even across the corner, into any with room and no enemy. It faces as it does moving within a field, the middle of another field facing back the way it came, can't fire after, and can lie in ambush on the same go. In the small village or an open field it stays in its field
- (Assumed: one go reaches any field of the village; the German computer's PaK can do it too, when that is where a shot is: both sides play alike)
- Played in a visible browser with real clicks, no errors. Tests: 171 pass

## 211. Tank shots sound like the bazooka (v120)

- Steve: change the tank shot noise to match the bazooka
- Every tank, both sides, now fires with the bazooka's launch and roar, one for each shell. (Assumed: the PaK 40 keeps its cannon, as Steve said tank; what a shell does when it lands sounds as before)

## 212. A tidy (v121)

- Steve: look at the game for efficiency and good code structure, then picked the tidy with no splitting of files. A round's rules take about 28% less time; drawing was already fast (about 5.4 ms a frame)
- Gone: code nothing used (canStep, the log nobody read, reinforcements, the "power" of a shot that was always 1); rounds, not hours, in the names; the old German-hour helpers moved into the tests
- One way to store each side's ammunition and what it has fired (st.ammo.us, st.ammo.de, st.fired.us, st.fired.de); shared pieces for what both computer players do, the distance between fields, the areas of a field, a piece's badge, the test player's guns; the worst long lines broken up
- Faster: line of sight keeps its hedge keys and works out what is in the way once a look
- tools/check-page.js: the browser checks, kept in the repo
- Proved no rule changed: 300 test games, all five ways of playing, seed by seed, ended exactly as before. Tests: 172 pass; the browser check, no errors. Balance from v120: as the Americans the test player wins 13% in about 11.8 rounds; as the Germans 27%, the American computer 57%, 16% unfinished; two robots: the Germans 71%, the Americans 29%, about 11.6 rounds
- Found while proving it, and left for Steve to decide: a German gun or bomber that fired in one round had no token in the next round's bag, while an American one did (see 213)

## 213. German guns get their token (v122)

- Steve picked the fix: a German gun or bomber that fired used to miss the next round's bag, so it could only fire every other round; the American ones didn't. The marks of what has fired are now cleared for both sides before the bag is filled
- Balance, 150 games: as the Americans the test player wins 14% in about 11.8 rounds (was 13%); as the Germans 32% (was 27%), the American computer 52%, 16% unfinished; two robots: the Germans 71%, the Americans 29%, about 11.5 rounds. Tests: 173 pass

## 214. More maps (v123)

- Steve: some more maps, four of them, chosen in the opening dialog or at random. The others should vary the pieces and positions to make them interesting; sometimes two bomber runs
- Besides the usual Hedge country, unchanged (300 test games ended exactly as before):
  - River crossing: two bridges the only way over. The Americans have 2 bomber runs and a fourth artillery round; the Germans an extra MG 42 and no Panther
  - Crossroads town: a town each side of the crossroads, both sides starting further forward. The Germans have a second PaK 40 and no Panzer IV; the Americans a third tank
  - Open farmland: few hedges and long shots. An extra tank each, and 2 bomber runs each
  - Deep bocage: hedges nearly everywhere. A fourth American platoon and second bazooka, a sixth German platoon and second Panzerschreck; no Firefly, no Panther
- The opening dialog has a row of maps and Random, and says what each one changes; it is remembered. Computer players and the test player now walk by the bridges on a river map (walkDistance)
- (Assumed: "sometimes two bomber runs" means on some maps, not by chance in a game; all the maps are the same size; the village names are made up)
- The bridge (Steve: wider, more arched, rustic, stone): a wide humped road the length of the field over one low arch, rough-cut blocks with moss, a ring of wedge stones, buttresses and uneven parapets. Pieces stand up on the road; what is marked in its field shows through. A tank knocked out on a bridge rolls to a corner, partly over the edge
- Balance, 60 games each: Hedge country: test American 18%, test German 32%, two robots the Germans 73%. River crossing: 38%, 13%, the Americans 73%. Crossroads town: 23%, 25%, the Americans 53%. Open farmland: 5%, 45%, the Germans 75%. Deep bocage: 15%, 18%, even. No change made until a person has played them. Tests: 179 pass; the browser check, no errors

## 215. Paris, barns, a duck pond, reeds and cobbles (v124)

- Steve: a level that is a tight city of just village pieces and lanes with random maze roads, called Paris; cobbled streets, not lanes. Little squares with a café and a fountain: the café is its own building, blocks line of sight like a tank, and takes a few of the nine areas. A duck pond and a few barns on the farm level, acting like the café. Reeds along the river here and there. A few more cobbled streets on the other maps
- Paris: a new maze each game from the game's dice, every street joined to every other, with a few more streets so there is more than one way round. Three little squares. No hedges or wire. No Firefly and no Panther; a second bazooka for the Americans, an extra MG 42 for the Germans. The village to take is a block of houses on a street, towards the German end
- A café or a barn takes the three areas along one side of its field, leaving a block free for a platoon or a tank, and blocks the view as a tank does, corners and all. A fountain (one area) or a duck pond (three) can't be stood on, but can be seen over. Four barns and the pond on Open farmland
- Cobbles: the streets of Paris, flagstones in its squares, and on every other map a lane is cobbled where it runs beside a village or hamlet. Only to look at. Reeds along both banks, here and there
- (Assumed: as anywhere, men can still go into a block of houses, one field a go, so the maze slows them rather than walling them in; a square has no cover of its own; the café faces any way, so one with its front to the far side shows its roof; "a few bars" was a slip for barns, as Steve confirmed)
- Hedge country plays exactly as before (300 test games). Tests: 183 pass; the browser check, no errors. Balance, 60 games each: Paris: test American 17%, test German 32%, two robots the Americans 55%. Open farmland now: 7%, 35%, the Germans 67%

## 216. Tanks go further on the road (v125)

- Steve: tanks move and charge one space more if the full move starts, stays and ends on the road: road or lane, either or a mix of both
- A Charge goes four fields instead of three, a Move & shoot three instead of two, both sides, the computer's too. Road or lane: a lane, a crossroads, a bridge, a street, or a square on the streets
- (Assumed: not a shaken tank, as it goes half as far)
- Tests: 184 pass; played in a visible browser, no errors. Balance, 60 games each, test American / test German / two robots: Hedge country 17% / 38% / the Germans 70%. River crossing 42% / 15% / the Americans 73%. Crossroads town 22% / 25% / the Americans 58%. Open farmland 8% / 28% / the Germans 67%. Paris 20% / 33% / the Americans 58%. Deep bocage 17% / 20% / the Germans 53%

## 217. Cafés and barns of different lengths, some in the middle (v126)

- Steve: make the cafés and barns not all the full square length; put some in the centre of the square, not just the edges
- A café in Paris is along a whole side (three areas), along part of a side (two), or in the middle (the centre and one area beside it), one way in three each. Open farmland has one barn along a whole side, one along part of a side, and two in the middle
- With a building in the middle every block a platoon or a tank needs is taken, so only smaller pieces can stop there; big ones go past it. Garrisons don't start in such a field
- Hedge country plays exactly as before (300 test games). Tests: 185 pass. Balance, 40 games each, test American / test German / two robots: Open farmland 13% / 28% / the Germans 65%; Paris 23% / 33% / the Americans 50%, the Germans 48%

## 218. Things just to look at (v127)

- Steve picked them from a list of ideas: cows, sheep, parachutes in trees, lamp posts, poster columns and market stalls, with no effect on the rules
- Cows and sheep in some plain fields, more of them on the farm; parachutes caught in the trees of some orchards; lamp posts and poster columns at the corners of Paris's streets; one or two market stalls in its squares. Each game has its own, worked out without touching the game's dice (js/scenery.js)
- (Assumed: cows, sheep and stalls would stand in a piece's way, so they vanish while a piece is in their field and come back when it leaves; no sound for them)
- 300 test games ended exactly as before. Tests: 186 pass

## 219. No parachutes (v128)

- Steve: the white tree top in the orchard looks poor; remove it. The parachutes are gone

## 220. The train station (v129)

- Steve: a train station level: villages, and everything else tracks, several of them, with joining pieces where they merge. Many trucks interspersed on the tracks, a few signal boxes, signals and other things. The track has no effect on movement. All the items block and are static, like a tank or a café. One or two engines, but mostly carriages and goods wagons, some loaded with coal, wheat and so on
- Each yard field has a track along its north row of areas and one along its south, with slanting pieces joining them, in new places each game. On the tracks, in new places each game: one or two steam engines (the full length of a field), carriages, and goods wagons: closed vans, tanks, and open wagons of coal, wheat or timber. They take two or three areas along their track. Between the tracks: signal boxes, signals, water towers and coal heaps, one area each
- All of them block the view as a tank does and can't be stood on, with a block free beside them for a platoon or a tank. The tracks themselves are open ground: not a road for a tank either. No hedges or wire. The usual pieces on both sides
- (Assumed: "trucks" are railway wagons; "cola" is coal)
- Hedge country plays exactly as before (300 test games). Tests: 188 pass; the browser check, no errors. Balance, 40 games: Train station test American 8% | test German 38%, American computer 57%, unfinished 5% | robots: Americans 20%, Germans 80%, draws 0%, 11.0 rounds

## 221. Signals don't block the view (v130–v131)

- Steve: signals do not block line of sight. A signal still takes its area, but pieces can see and shoot past it
- (v130 had a slip in the words for the map that stopped the game loading; v131 puts it right. Neither was pushed)

## 222. The beach landing (v132)

- Steve: landing craft in the water, the water animated moving in and out, much damage, tank traps, proper German gun bunkers. Asked how a bunker works, Steve picked: a fixed gun with a weak back. The Americans must capture the main bunker. Germans fewer, but with some loose MGs and infantry; no German tanks, but artillery
- The beach is now four fields of sand deep (Steve: two fields longer). The board stays twelve fields wide, so the land is two fields shorter (assumption: "longer" means more sand to cross, not a bigger board)
- The Americans all start in the sea, one landing craft to a field, and can only go forward. The surf runs in and out, with foam along its edge and smoke from the wrecks. Tank traps stop tanks, and men among them have one more to hit; lanes are always clear
- The sea wall stands where the sand meets the land. A bunker is built into it, and the wall stops either side
- Forces: the Germans lose the PaK, three MG teams' worth of pieces and the tanks, and have three bunkers on the sea wall, the main bunker, and more artillery. Measured over 80 games each: two robots, Americans 53%, Germans 30%, 18% unfinished after 30 rounds

## 223. Bunkers you can see into (v132)

- Steve: a U of concrete with a slit, an MG team or a PaK 40 to be seen inside. It must be obvious the sides are easier to shoot
- The front is a thick, tall wall with a slit down it, the gun through the slit; the sides are thin and low; the back and top are open. Each is named for what is in it (MG bunker, PaK 40 bunker)
- Painted on the ground round each: FRONT +3 in red, SIDE: EASY and BACK: EASY in green. The label on a shot says "+3 bunker front" or "+0 bunker side"
- No hedge grows round a bunker's field, so its sides really are open to get at (assumption, to make the point clear)
- Knocked out, it stays where it stands, scorched and burning, with nobody in it and no signs

## 224. The campaign (v132)

- Steve: order the levels as a campaign, a picture for each, in geographical order from the beach through the bocage and farms to the station and Paris. Remove Random. Two rows of pictures in a bigger dialog
- Eight battles with dates, 6 June to 25 August 1944: Beach landing, Deep bocage, Hedge country, Open farmland, River crossing, Crossroads town, Train station, Paris. Any can be played, in any order (assumption: no locked levels). The pictures are made by tools/map-pictures.js

## 225. Sherman 75mm and Sherman 76mm (v132)

- Steve: rename the Firefly to Sherman 76mm, and give the first Sherman a name for its smaller gun. The Sherman is now the Sherman 75mm. Their dice and models are unchanged

## 226. The Eiffel Tower (v132)

- Steve: Paris needs an Eiffel Tower at the back of the map to capture; tall, but it cannot hide the board. Steve picked: over the target
- It stands in the middle of the back row, always, on open paving with a street to it. The pieces stand between its legs, it takes none of the field's areas, it is open ironwork so it blocks no view, and men there have one more to hit
- The camera backs off in Paris just enough for its top to show, in a window of any shape, and comes back on the next map. tools/check-page.js checks that

## 227. A Hail Mary in weaker red (v132)

- Steve: weaker red hatching where a piece would be moving to a shot that is a Hail Mary, if a Hail Mary is the only option from that space
- An area is pale only if every shot from it would be a Hail Mary; one real shot from there and it is the usual red. If the whole field is pale, its rim is too

## 228. No more old tank noises (v132)

- Steve: the old tank shot noise is still there; make it like a bazooka. Then: it might be the tank being hit
- v120 had changed only the tanks' own shots. The PaK and the new gun bunkers still used the old cannon, and a shell hitting a tank still used the old clang. Now every gun fires with the bazooka's sound, and a hit on a tank is the same burst as a bazooka's. The old cannon and clang are gone from the code (the two recordings stay in assets/audio, unused)

## 229. Hold the goal for the whole of the next round (v132)

- Steve: I moved into the depot on the last move of the round and won after holding it for one move. All goals must be held for the whole of the next round
- Taking the goal at the end of a round now only starts the count. It must be held after every move of the next round (a rifle platoon in it, no Germans), and at that round's end you win. Lost at any moment, it must be taken and held all over again
- The name over the goal says which round to hold it through. Both sides alike: a human German loses the same way

## 230. The bomber aims anywhere (v132)

- Steve: for a bomber, do not highlight the board edges; the mouse anywhere on the board draws the bomber line
- Nothing is lit. The line runs through the field under the pointer, at the compass's heading, and a click anywhere flies it. Both sides alike: the computer's bomber chooses from every field too, and shows no lit edges while it chooses

## 231. A bunker's arc is 120 degrees (v132)

- Steve: bunkers can only fire like 120 degrees to the front. It was 90: now 60 either side of straight ahead. The thick front covers the same arc (assumption: where it can shoot is where its front faces), so the +3 and the no-charge rule use it too, and the sides are what is left

## 232. The Eiffel Tower in the centre (v132)

- Steve: move the Eiffel Tower to the centre of the board: at the top it wasted too much space; let's see how it looks. It now stands at field 6,4. Its top is always well inside the picture, so Paris has the same view as every other map, and the camera code for backing off (226) is gone
- Its ironwork passes in front of the fields behind it. It still blocks no shots

## 233. Guns only fire on pieces their side can see (v133)

- Steve: I am sure the artillery is targeting pieces no one on that side can see. Steve was right: in test games, 23% of the chances to fire were on a piece nobody could see
- It was enough to see any one of a field's nine areas, or just to stand next to the field, even across a hedge. Now one of your pieces must have a line of sight to that very piece. Both sides, people and robots; mortars as well as artillery
- A shell still falls on the whole field, so a piece nobody could see can still be caught by a shot at a piece beside it (assumption: that is the blast, not the aim). Only pieces you can see get a red target

## 234. A Hail Mary is just pale (v134)

- Steve: pale crossed stripes (close range, but still only a Hail Mary) were confusing: make it just a Hail Mary
- An area where every shot is a Hail Mary is now always pale stripes one way, close range or not. Crossed stripes only ever mean a real shot at close range

## 235. The captain can take the goal too (v134)

- Steve: make it so the captain also can capture a goal
- A rifle platoon or the captain in the goal, with no Germans there, takes it, and must hold it for the whole of the next round as before. Tanks and teams still can't. With no platoon left but the captain, the attack can still win. The blue hatching shows for the captain too, and the American computer no longer keeps its captain out of the goal
- (The captain still can't fight hand to hand, so he can only walk into a goal the Germans have left)

## 236. Fainter railway tracks (v134)

- Steve: make the train tracks slightly fainter on that level. The sleepers and rails are now closer in tone to the ballast; nothing else changes

## 237. Half the bomber runs (v134)

- Steve: there are too many bomber runs, halve them; how best to share them out? Steve picked: to the side that needs it
- From 20 runs over the eight maps to 10, never more than one a side on a map. Each map's runs go to the side the robots were losing with there: the B-17 alone on the Beach landing, Deep bocage, Open farmland and Crossroads town; the Ju 88 alone on River crossing and in Paris; both on Hedge country and the Train station. 6 B-17 runs and 4 Ju 88 in all

## 238. Mortars and artillery cut back, and no taking cover from them (v134)

- Steve: the guns are too accurate, too powerful and too many; it is annoying to be asked Take cover for five pieces for three or four artillery rounds coming in. Half the rounds of mortar and artillery, all one more to hit, the same dice. Nobody takes cover from artillery, mortars or the bomber. Asked what to do about pieces already down, Steve picked: it still counts, +2
- Rounds: American mortars 6 to 3, artillery 3 to 2; German mortars 8 to 4, artillery 2 to 1. River crossing's American artillery 4 to 2, the Beach landing's German artillery 3 to 2 (assumption: odd numbers rounded up)
- Mortar and artillery dice need 4+ before cover, not 3+. The bomber stays 5+ (assumption: "all +1" meant the mortars and artillery)
- Nobody is asked, and no robot gets down, under mortars, artillery or bombs, either side. A piece already down from an earlier shot keeps its +2 against them

## 239. A new tank engine sound (v134)

- Steve asked to hear new options for a tank moving, the bomber and men running (a page of four each, A being the present sound), then: only change the tank noise, to option B
- A tank moving is now a deep diesel rumble: two low engine notes revving up and settling, a slow chug, a deep exhaust, and heavy track clanks with no squeal. The bomber and men running stay as they were

## 240. The bombers throb (v134)

- Steve: add some throbbing drones to the bomber as well as the 16 engines. Under the drone there are now four pairs of deeper engines, each pair just out of step so they beat against each other (option B from the sound page), on the bomber over the table and the far-off ones alike

## 241. A bunker's arc back to 90 degrees (v134)

- Steve: reduce the beach bunker guns to 90 degrees, 45 each left and right. Where it can fire and where its thick front faces both use the new arc

## 242. Every die of a fire mission or bomber run on show (v134)

- Steve: when the mortars fire we don't see all the dice afterwards; they should sit in rows so we can see them all, one row per target. Also for the bomber
- A mortar or artillery mission, or a bomber run, now puts one row of dice for each piece it caught, each with a small label (the piece, the score needed, the hits), under one label for the guns or plane. The rows are closer together, and when they reach the top of the screen they carry on in a second or third column further out, instead of the older ones being dropped

## 243. No signs round the bunkers (v134)

- Steve: remove the FRONT +3, SIDE and BACK EASY from the bunkers. They are gone; the label on a shot at a bunker still says "+3 bunker front" or "+0 bunker side"

## 244. One more artillery round where the Americans struggle (v135)

- Steve: Hedge country, Deep bocage and the Train station: give the Americans one more artillery round on each. They have 3 there; 2 elsewhere
- (Steve also saw an MG bunker fire on infantry in a landing craft with no Take cover question, then worked it out: it was robot against robot, where the robots choose for themselves)

## 245. Every die on the screen (v135)

- Steve: a mortar hit two of my tanks and men and killed both tanks, but I could only see 2 dice, a 1 and a 2. Checked: in 600 test missions a tank was never knocked out without a die hitting it (a shaken tank dies to one hit). The dice were there, but the extra columns of 242 went further out to the side, off the edge of the screen. Now a new column starts on the table just behind the board and runs towards the middle, where there is room, up to four columns a side

## 246. A mission's dice in upright columns (v135)

- Steve: for the bomber and artillery, smaller dice if needed; an upright column for each set of dice in a throw; remove the word bubble saying who was hit
- A mortar or artillery mission, or a bomber run, now lays its dice smaller, one upright column for each piece it caught, side by side, with one label over them: who fired, how many pieces, how many hits. No label for each piece. A shot from a piece keeps its row of dice and its label (assumption: the bubbles to go were the ones on each piece of a mission)

## 247. Next battle, and Paris liberated (v135)

- Steve: at the end don't say Play again, just load the next level with the same human and robot choice. When Paris is taken show fireworks and a victory message, something historically suitable
- The end of a battle now has one button, Next battle, naming it: it starts the next map in the campaign with the same commanders on each side, and remembers it (after Paris, back to the beach). Assumption: the next battle comes whoever won, and the message still says who did
- Paris taken by the Americans: rockets go up over the Eiffel Tower and burst in red, white, blue and gold, with whistles, bangs and crackles, for about fourteen seconds; after a few seconds the message: "Paris is liberated!", 25 August 1944, de Gaulle's words at the Hôtel de Ville that evening ("Paris! Paris outraged! Paris broken! Paris martyred! But Paris liberated!") and the bells of Notre-Dame

## 248. Crossroads town harder for the Americans (v135)

- Steve: Crossroads town is too easy: take the bomber and one artillery round off. The Americans there now have no bomber (and the Germans never did) and 1 artillery round instead of 2

## 249. A bunker fires across 90 degrees (v135)

- Steve: Hedgerow v135 limits bunker shots to a 90 degree front range. Checked, no change: every way a piece can fire (a shot, firing on the move, an ambush) goes through the same list of targets, and a bunker's list holds only pieces within 45 degrees either side of straight out of its front. The tests for it pass

## 250. The dice beside the token (v136)

- Steve: make sure the dice never appear at the top of the board, where we can't see them, but next to the German or American token
- The dice of every attack now sit on the table right beside that side's drawn token (the star or the cross), on the side away from the board, the newest level with the token and older ones stacked above it. When they reach the top of the screen, older ones go above the token; past that they are left off. Their tags run away from the token so they don't cover it, and are slid back onto the screen if they would go off a side. On a narrow screen the dice slide in towards the token rather than go off the edge

## 251. The compass over the board, gone once it has settled (v136)

- Steve: the bomber's compass should appear over the board where the timer stops, then disappear when set
- The compass now hovers flat over the middle of the board, at the timer token's spot, drawn over everything. Its needle spins and stops on the way the bomber will fly, it stays a moment, then fades away, so it hides nothing while the line is aimed. Picking the bomber again spins it again (assumption: "set" means once the needle has stopped)

## 252. A tank's machine guns are a coin toss (v137)

- Steve asked whether a tank, bazooka and so on hitting infantry always kills or is 50/50, then whether tanks shoot machine guns. Answered: every hit from a bazooka, Panzerschreck, PaK, gun bunker or tank killed outright, and a tank's machine guns were rolled in with its gun
- Steve: machine-gun shots from a tank 50/50. A tank firing at men now rolls its machine-gun dice and its gun's dice apart, in one row on the table (the machine guns' first). Machine-gun hits shake and toss a coin like anyone's; the gun's hits (half its anti-tank dice, as before) still kill outright. The same in the burst that catches the other pieces on foot in the field

## 253. One section lost to one attack (v137)

- Steve: infantry can only lose one section at a time in an attack, unless they lose hand to hand
- A rifle platoon now loses at most one section to one shot, one mortar or artillery mission, or one bomber run, however many hits; a team or captain is one base, so nothing changes for them. Hand to hand is unchanged: each hit there still takes a base. MAX_SECTIONS_LOST in data.js sets it
- Balance with both changes, 150 games: as the Americans the test player wins 10% in about 12.9 rounds (was 14% in 11.8); as the Germans 30% (was 32%), the American computer 52%, 18% unfinished; two robots: the Germans 72%, the Americans 27%, about 13.6 rounds; doing nothing wins 0%. A little harder for the attacker, and games run about a round longer

## 254. A bunker's 90 degrees measured from where it stands (v138)

- Steve: in v137 bunkers still fire more than 90 degrees in all
- Found: the arc was measured from field to field, middle to middle, so the whole next field along the diagonal counted as in front (exactly 45 degrees), even a piece in its near corner, about 68 degrees off. Now it is measured from where the bunker stands in its field to where the target stands in its own (the middle of its areas): no more than 45 degrees either side of straight out of the front. The same arc still decides the +3 for the front and where it can be stormed
- Balance, two robots on the Beach landing, 60 games each: before, the Americans won 65%, the Germans 18%, 17% unfinished, about 14.7 rounds; now the Americans 83%, the Germans 7%, 10% unfinished, about 11.6 rounds
- Steve also saw a shot from the side of a bunker say 3+ and a 5 miss. Not reproduced: about 6,000 test shots at bunkers from all round, v137 and v138, every label matched its dice and every die at or over it hit (likely rifle or machine-gun hits, which only shake a bunker). Steve: leave it

## 255. A third MG bunker on the beach (v139)

- Steve (asked whether to rebalance the beach after 254, then): put another MG bunker on the beach
- A third MG bunker stands in the sea wall at the middle of the beach (field 5,4), between the PaK 40 bunker and the southern MG bunker, facing the way up to the main bunker (assumption: where; the gap there was the widest)

## 256. No cover for a bunker (v139)

- Steve: the bunker side is still +1 cover
- Found: a shot crossing the sea wall a bunker is built into counted the wall as a hedge, +1. Now a bunker never takes cover from the sea wall, hedges, houses or trees: from the side or back it needs the plain score, from the front 3 more (assumption: from the front too, as its concrete is its cover)
- Balance with both, two robots on the Beach landing, 60 games: the Americans 52% (was 83% at v138), the Germans 13%, 35% unfinished after 30 rounds, about 19.8 rounds

## 257. Matt dice (v140)

- Steve: I can't read the American dice, too much reflection
- The lamp hangs over the top left of the table, right above the American dice, and the dice were a little glossy, so their tops glared. The dice and their pips are now matt, like the drawn token: they take light and shadow but never shine. Both sides' dice look the same

## 258. A bunker's sides are +1 (v141)

- Steve: what about bunker sides, they should be +1 cover (256 had read "the bunker side is still +1 cover" as a complaint and taken the +1 away; this is what was meant)
- A bunker now has three faces, each 90°: its front (+3, as before), its two sides (+1 each) and its back, the 90° straight behind it (+0). The label says which: "+3 bunker front", "+1 bunker side", "+0 bunker back". It still takes no other cover (sea wall, hedges, houses, trees), so a side is +1 in all. Shells and bombs still need the +3 whatever side they come from; storming is still from a side or the back
- Balance, two robots on the Beach landing, 60 games: the Americans 45% (was 52% at v139), the Germans 15%, 40% unfinished after 30 rounds, about 20.8 rounds

## 259. Two hits on an MG (v141)

- Steve: I hit an MG with 2 dice, 2 and 2, and it ended up shaken; shouldn't shaken and shaken be dead? Checked: yes, for an MG team: in 133 test shots with two hits on a fresh MG 42 team, every one wiped it out (the first hit shakes, the second kills). An MG bunker is different: rifles and machine guns only ever shake a bunker; it takes an anti-tank weapon, artillery or a bomb to knock one out. No change

## 260. No goal on the beach (v142)

- Steve: to win the beach you can't capture the bunker, it's kill everyone. OK, this is good: remove the main bunker label
- The Beach landing has no goal to take and hold now: the Americans win only by destroying every German, bunkers and all. The "Main bunker" label is gone, and so is the blue hatching for taking it; the goal line in the bar says so. The main bunker still stands in its field, and the German reserves still gather there. The game is lost for the Americans once a German bunker or tank is left that nothing they have can knock out (anti-tank weapons, artillery or a bomber run; mortars only for tanks). The other maps keep their goals
- Balance, two robots on the Beach landing, 60 games: the Americans 45%, the Germans 30%, 25% unfinished after 30 rounds, about 17 rounds

## 261. Shaken counts in hand to hand (v142)

- Steve: the winner of a hand-to-hand fight started shaken and still had it at the end; also shaken is -1 in hand to hand
- A shaken piece now needs one more to hit in hand to hand, attacking or defending, as it does when shooting (before, being shaken made no difference in a fight). It is still shaken after the fight: only a rally clears it (unchanged, from 125; assumption: the first message was about it fighting as if fresh)

## 262. Only a win goes on to the next battle (v143)

- Steve: we don't go to the next level if we lost, only if we won
- The end of a battle now offers Next battle only if you won it; lost or drawn, the button says Try again and plays the same battle again, with the same commanders. Playing the Germans, a win is the Americans failing. With two humans or two robots it goes on when the Americans win (assumption: the campaign is theirs), so a draw replays

## 263. Winning hand to hand clears shaken (v143)

- Steve: the hand-to-hand winner started shaken and still had it at the end; winning hand to hand makes you lose any shaken. I want the winner to lose any shaken
- Whoever wins a hand-to-hand fight is no longer shaken: the attacker if it wiped out the defenders, the defenders left if the attacker was wiped out. If the attacker can't get at them and stays back, nobody's shaken changes. This replaces the "still shaken after the fight" of 125 and 261; a shaken piece still needs one more to hit during the fight
- Balance with 261 and 263, 150 games on Hedge country: as the Americans the test player wins 11% in about 12.9 rounds (was 10%); as the Germans 29%, the American computer 52%, 19% unfinished; two robots: the Germans 72%, the Americans 27%, about 13.6 rounds; doing nothing wins 0%. Next to no change

## 264. The PaK round a two-field village too (v144)

- Steve: the PaK 40 can move in the full block of houses it is in; this works for the 2 × 2 village but not the 2 × 1
- The PaK can now go anywhere in any village of two fields or more (the whole block of houses it stands in), not only the large one of four. A field on its own: still only within that field

## 265. No moving penalty inside a field (v144)

- Steve: a piece can move within the square it's in and suffers no Move & shoot penalty
- Moving to another area of its own field is still the piece's move for the round, but the shot after it needs nothing more for moving (it was one more). The label, the button's tip and the hint say so. A Move & shoot into another field still needs one more. Machine guns still can't fire after moving at all, and the PaK still only lies in ambush (assumption: Steve meant the +1, not those rules)

## 266. Pale hatching with no shot (not reproduced)

- Steve: some pale red hatching shows a Hail Mary is possible, but when I get there no shot is available. Checked about 8,600 pale (Hail Mary only) areas and 54,000 plain hatched areas across every map: moving there always left a shot. Asked Steve for a screenshot next time

## 267. Cover on the beach (v147)

- Steve asked whether the landing craft on the beach or the tank traps give cover (the traps +1 for men; the wrecks only +1 past a corner), then: remove the tank trap cover, and make the landing craft more obvious with the cover indicator a hedge gets. Asked how, Steve picked: beside it, like a hedge
- Tank traps give no cover now; they still stop tanks
- A piece right beside a burnt-out landing craft (an area touching the wreck, in its field or the next) has +1 cover, as by a hedge, against shots but not shells or bombs. The label says "+1 wreck". Moving there shows a green bar along the wreck and "Cover: wreck", as a hedge shows "Cover: hedge". Shots straight through a wreck are still blocked, and its corners no longer give cover

## 268. Sand crater options

- Steve: show me different options for the sand craters. A page of four, the same patch of beach each, three craters on each, from the game's angle: A as now (a flat dark disc in a pale ring), B a bowl with a raised lip and a scorched bottom, C a fresh blast with black streaks and thrown lumps, D a soft dip in the sand. Steve picked B (see 271)

## 269. Barbed wire in big loose loops (v147)

- Steve: barbed wire is unclear, it's too tight, it needs to be in big loose loops. The concertina along the foot of each wire fence is now about eight big loops, each a little different in size, leaning so they overlap (it was some 25 small tight turns)

## 270. A round duck pond (v147)

- Steve: duck pond to be round, not oval. The pond is now round, as wide as the row of areas it lies in, with reeds in clumps round the bank and three ducks. It takes the same areas as before (assumption: smaller rather than taking more of the field, so platoons and tanks still fit there)

## 271. Bowl craters on the beach (v148)

- Steve picked option B: every crater on the sand is now a bowl, a raised sandy lip sloping down to a dark scorched bottom, a little uneven all round so no two look alike (it was a flat dark disc in a pale ring)

## 272. A tank caught half way through the wire (v148)

- Steve: can a tank stuck on barbed wire stretch and drag it in a V shape, so the tank gets half way through and stops with the wire stretched either side?
- A tank snagged on wire now stands across the edge it was crossing, half way through, facing on the way it was going, with the fence's two end posts still standing and the wire, two taut strands and a stretched coil, dragged from each post to its front corners in a V. It tears free when it next moves. The rules don't change: it is in the field it was going into, and the wire is gone for anyone else

## 273. Craters never overlap (v149)

- Steve: don't allow beach craters to overlap. Each crater now goes where its middle is at least 0.42 of a field from every other crater's, this field's or the next one's (about the widest two can be); a few places are tried, and if none is clear that crater is left out

## 274. A rocky sea wall (v150)

- Steve: make the sea walls between the bunkers rocky. Every stretch of the sea wall is now a bank of rough boulders in greys and browns, big ones at the foot and smaller ones piled on top, about as high as before, piled differently in each field. The rules don't change: it is still climbed like a hedge bank, or driven through

## 275. Wire torn open by tanks (v151)

- Steve: show the tank stuck on the wire, I cannot get it (a 1 in 3 chance each time a tank crosses a wire fence). Then: every time a tank hits wire it goes from straight to stretched; the tank either goes through it, leaving a gap and showing it left open (it is then ignored), or stops this turn, and next turn continues unhindered with the wire left open
- The rules were already that (a snagged tank stops; the wire stops nobody after a tank has been through). Now the table shows it: wire a tank has crossed stays on the table, each half dragged from its end post the way the tank went, with a gap in the middle. While a tank is snagged in it, both halves run in to the tank's front corners in a V, the tank across the middle of the edge; when it moves on, the V becomes the open gap
- Picture: screenshots/108, a snagged Sherman on the left, a fence a tank has gone through on the right

## 276. A trampled hedge (v152)

- Steve: do the same for hedges: if a tank tramples one, it remains but has its middle 50% trampled
- A hedge a tank with hedge cutters drives through now stays on the table: its two outer quarters as before, and in the middle half only a few bits of it pressed flat into the ground, no bank under them. It is a gap for everyone from then on, as before. The sea wall driven through keeps its two outer quarters the same way

## 277. Men can't cut wire (v153)

- Steve: (after I wrote that men cutting wire still clear it away) men can't cut wire. Checked: they already can't, barbed wire stops men (only tanks get through it); that line was wrong. Put right: a tank driving in on men over wire, or a fight won over it, now tears the wire open and leaves it on the table like any other tank crossing (before, those two cases just cleared it away). The rules page says men can't cut wire and describes the torn wire

## 278. A collapsed sea wall (v153)

- Steve: tanks can go through sea walls? OK, put a collapsed section, similar to the hedge. Yes: a tank with hedge cutters (every one on the beach) drives through it as through a hedge. Where one has, the wall's two outer quarters still stand and its boulders lie tumbled across the gap between

## 279. A Dunkirk map (shelved)

- Steve asked how the Dunkirk retreat would differ, over the same ground? It isn't: Flanders, 300 km north-east, 1940; flat land cut by canals (the front line), flooded fields, dunes; the Allies holding the canal while men get off the beach, the Germans attacking with Panzer IIs, IIIs, 38(t)s and Stukas. Steve: shelve that as an idea (in the to-do list)

## 280. Armoured cars (v154)

- Steve: what about an armoured car for both, the Puma for the USA and the Sd.Kfz. 234 for the Germans? What would they shoot, move and armour? Put right: the Puma is the Sd.Kfz. 234/2, German; the American one is the M8 Greyhound. Steve picked the numbers offered, then: only on some maps, and drop a tank when we do
- M8 Greyhound (American): 1½ dice at men, ½ at tanks. Puma (German): 1 at men, 1 at tanks. Both move like tanks but go two fields further on the road (tanks one); on wheels, so no hedge cutters (no driving through hedges) and barbed wire stops them; thin armour, so machine guns (MG teams and MG bunkers) can hurt them as anti-tank weapons do; rifles still can't. They block the view like a tank, and burn as a wreck
- On the open maps only, each in place of a tank: River crossing (the Sherman 75mm, and the Germans' Panzer IV, their only tank there), Crossroads town (the third Sherman, and the Panther, the Germans' only tank there), Open farmland (the extra Sherman and the extra Panzer IV). Assumption: which tank each one replaces
- Two new models: the Greyhound on six wheels with its open turret and 37 mm; the Puma on eight, pointed hull, long 50 mm
- Two robots, 40 games a map, before → after: River crossing Americans 48% → 43%, Germans 43% → 50%; Crossroads town Americans 28% → 30%, Germans 70% → 45% (25% unfinished); Open farmland Americans 15% → 13%, Germans 83% → 83%

## 281. A train on Open farmland (v155)

- Steve (relayed from another session): on Open farmland add a train on the 2nd square up, from left to right: 1 engine pulling 4 carriages; it moves 3 squares a round from left to right; when it has moved 3 times another appears from the left
- A railway now runs right across the second row of fields up from the bottom, along their north row of areas, and nobody can stand on it. A train, the station's engine and four carriages, a field each, comes on from the left and moves three fields right at the start of every round, running there steadily on the table; after its third move the next one comes on behind it, and one that has run off the right-hand edge is gone. The trains block the view like the station's (assumptions: the line's row of areas, and blocking the view)
- To keep room for a tank in every field along it, the duck pond moved up a field. Placing the pieces at the start now settles each one's place in its field before the next is put in, so a field that has lost a row of areas never gets too many
- Two robots, 40 games: the Americans 10%, the Germans 90% (was 13% / 83% with the armoured cars, before the train)
- Steve also asked (relayed): farm life, a church, a crashed glider, stone walls, fog or dusk. Steve: shelve those (in the to-do list); just the train and airdrops for now

## 282. The train never through hedges, orchards or villages (v156)

- Steve: don't run the train through hedges or orchards or villages etc. The railway's row on Open farmland is now open fields and the lane only: the two orchards on it moved down a row, and no hedge or barbed wire grows across the line

## 283. The guns by their names (v156)

- Steve: give the German mortar (88 cm?) and the US one, and the artillery, appropriate period names; then: 105 mm howitzer and 105 leFH; US M1 81 mm mortar. (The 88 was the German anti-aircraft and anti-tank gun; their mortar was the 8 cm Granatwerfer 34)
- On the table, in the panel and on the dice tags: M1 81 mm mortars and 105 mm howitzers for the Americans, 8 cm GrW 34 mortars and 10.5 cm leFH 18 howitzers for the Germans. One home for the names: MORTARS and the rest in data.js

## 284. A truer howitzer (v156)

- Steve: change the artillery graphic to look more accurate. The howitzer model now has big rubber tyres on wheel discs, a saddle, a long split trail spread wide with a spade at each end, the barrel on a long cradle, and a breech. The American 105 mm M2A1: a small two-part shield, two recoil cylinders under the barrel, the equilibrators either side. The German leFH 18: a taller shield with a plate hanging below it, the recuperator above the barrel as well as below, and the 18M's muzzle brake, in camouflage

## 285. Airdrops (v157)

- Steve (relayed from another session, then picked the details): add airdrops, both kinds: paratroopers on some maps, supply crates on others. Asked where, how often and the crate's reward, Steve picked: paratroopers on the bocage maps, crates on the open ones; once a game, in round 2 to 4; one extra artillery round
- Paratroopers (Hedge country, Deep bocage): at the start of the drop round a C-47 (a new model, with invasion stripes) flies over west to east and a section of the 101st Airborne, elite, one base, comes down by parachute in a field in the middle of the board with no Germans in it, off target (a field next to the one meant) half the time. It gets its token that round. Assumption: one base, elite
- Supply crate (Open farmland, Crossroads town, River crossing): the C-47 drops a crate on an empty field in the middle of the board; it lies there, its parachute beside it, until the first piece of either side goes into the field: that side gets one more artillery round, and "+1 artillery round" rises off the field
- The parachutes come down as the plane passes, swaying, then collapse. Each drop goes in the round's report. The drop's round comes from the game's seed, so the game's own dice are not changed by it

## 286. Nothing on the line when the train comes (v158)

- Steve: forgot to think about it: if anything is on the track when the train gets there, what do we do? Then: I think nothing can stop on the track, so nothing gets hit. Right: nobody can stand on the line's row of areas, a wreck never lies there (it keeps to the areas left free), and neither the crate nor the paratroopers come down there; pieces only cross it on their move, and trains move only at the start of a round. A new check plays robot games token by token and finds nothing on the line, ever
- One case put right: a tank snagged in wire on the edge the railway runs along used to be shown half across that edge, over the line; there it now stays clear in its field, the wire shown torn open

## 287. Open farmland evened up; a start-up crash put right (v159)

- Steve: (with usage to spare) do the game balance on Open farmland, which had gone to the Germans (two robots, 60 games: Americans 22%, Germans 75%). Tried, 60 games each: no Panther 58/42, no Panzer IV 37/62, a 4th American platoon 47/52, both 63/33, one more American artillery round 27/73. Steve picked the 4th platoon
- Found while checking every map: since v155 a Beach landing game could fail to start on some seeds (34, 50, 85, 97 of the first hundred): placing the pieces at the start put a big piece in the middle of its field, leaving no room for the next. Each piece now starts by the hedge towards the enemy, in a corner block, as it always did. A new check sets up every map 120 times
- Two robots, 40 games a map, Americans/Germans, with both changes: Beach landing 43/40 (18% unfinished), Deep bocage 35/63, Hedge country 30/70, Open farmland 40/55, River crossing 40/50, Crossroads town 53/23 (25% unfinished), Train station 33/68, Paris 53/45. The test player, 150 games on Hedge country: 13% as the Americans in about 11.3 rounds, 24% as the Germans; doing nothing wins 0%

## 288. Wire opens only when the tank gets there (v161)

- Steve: don't open any barbed wire until the tank pushes it open. On the table the torn wire showed the moment the move was made, while the tank was still driving up to it. Now the fence stands until the tank reaches it, then it is pushed open (or, snagged, stretched round the tank). The rules are as before

## 289. Nothing crosses a train (v161)

- Steve: nothing can cross the train or its carriages; it blocks the line of sight, or at the ends 45-degree firing and cover. The view was already blocked, and a shot past either end of a train already gets the +1 of a tank's corner. Now no piece can cross the line where an engine or carriage stands: not into the line's field from the far side, nor over it; where no train stands, pieces cross as before

## 290. Pieces both sides of the line (v161)

- Steve: always start some pieces on each side of the train track. On Open farmland each side now starts with a rifle platoon and one more piece (not a tank) south of the line, the rest wherever they would have gone

## 291. Mixed trains (v161)

- Steve: mix the train carriages for variety, and some trains only 3 long, not 4. Each train is now three long behind its engine two times in five, four otherwise, each car a passenger carriage or a goods wagon (a van, or open with coal, wheat, timber or a tank on it), half and half. Made up from the game and the train's number, so the game's own dice are not touched

## 292. Armoured cars through wire (v162)

- Steve: the armoured car can go through barbed wire, 50% chance of snagging. It now gets through wire as a tank does, tearing it open, but is snagged half the time (CAR_WIRE_SNAG; a tank one time in three)

## 293. Ambush after moving within its field (v162)

- Steve: when a piece moves in its own square it can not only shoot but can also lay ambush. Every piece that can fire now gets the choice after moving within its field: fire (nothing more needed for moving), or lie in ambush; one rules out the other. Before, only the PaK could lie in ambush after moving. The panel's button to give up both says Neither

## 294. Trains in the station, and a field a turn (v162)

- Steve: in the train yard, three tracks clear from left to right; two trains run left to right, one right to left, one near the top, then the middle, then the bottom; more random length and timing; after each piece's move they move one square forward. Also the train on Open farmland moves one space for each piece's turn
- The station has three lines clear right across: row 1 (its lower track), row 6 (its upper track) and row 8 (its lower track), counting from the top; nothing stands in those fields' rows of track, and no stock at all in those fields, so a tank still has room. Trains run left to right on the outer two and right to left in the middle, two to five cars behind the engine, mixed carriages and wagons, the next coming on after 4 to 11 fields. The middle line in row 6 because rows 2 to 5 have the station's houses in them (assumption)
- Every train, on both maps, now moves one field after every piece's turn (each token drawn after the first) instead of three a round. On Open farmland the next comes on when the last has gone nine fields. Everything else holds: nothing stands on a line, nothing crosses where a train stands, trains block the view
- Steve: don't bother running balance tests; when done, just push

## 295. Ideas for new maps (shelved)

- Steve, 2026-11-10: add to the ideas the Battle of the Bulge (just many different tanks), Stalingrad, a stealth mission (SAS or French partisans against German guards) and the Dunkirk idea. Nothing built; they're in the to-do list (`C:\DEV\Claude\Direction_next.md`, Maybe / someday)

## 296. Parachute variations

- Steve: I don't like the parachute; show me variations; it's got to be bigger and less uniformly round, and swing on the way in a bit
- `tools/chute-variants.html` (open it straight from the folder): the one in the game now beside four new ones, each with a real man of the table's size (or the crate) under it. A: silk panels with a scalloped hem, gentle swing; B: breathing, uneven, wider swing; C: olive drab panels, a vent hole, a slow turn; D: biggest, lopsided, a flapping hem, a big swing. Every new one is 4 to 5 times the old canopy's width, swings like a pendulum (less near the ground), drifts with the wind, has its own shape so no two are alike, and on landing the canopy falls over and flattens before it goes
- Steve picked C, for the paratroopers and the supply crate alike (v164). Its shape and swing are in `js/chute.js`; `board3d.js` makes each drop's parachutes once and keeps them until the last has gone (the old ones were made again every frame). Each man hangs at a little under the size of the platoon he lands as (2.0 against 2.45), since the plane flies so low; the canopy starts just above the plane. The three of a field land half a second apart. The crate's parachute lying beside it on the table is olive drab too (assumption)

## 297. A shaken tank hit but not destroyed (checked, left as it is)

- Steve, 2026-11-11: I hit a tank that was shaken, got "Shaken", and it didn't die
- Checked the rules: every hit on a shaken tank knocks it out (400 shots from each kind of piece, and mortar and artillery missions, all did). A tank stops being shaken only when its captain rallies it, it pulls itself together, or it wins a charge; most likely one of those happened just before the shot. Steve: leave it. Nothing changed

## 298. Two bonus battles: Dunkirk and Stalingrad (v166)

- Steve, 2026-11-11: in the level select at the top right add two bonus battles, Dunkirk on the left and Stalingrad on the right; Stalingrad in the to-do list and its card says TBC. For Dunkirk: what should we do? Early-war British (Bren guns, Universal Carriers; a Cromwell, or is that later?), Germans with Panzer Is and IIs; a new game dynamic, both sides still playable: the British have machine-gun posts and try to drive the Germans back before everyone gets off the beach; in later levels British arrive on the beach in trucks and run on their own to random boats that come to help. Give options of cool elements
- Built: a **Bonus battles** box at the top right of the New game choice, beside who commands each side, the same cards and widths as the campaign's. Dunkirk (May to June 1940) stamped **Coming soon**, Stalingrad (Winter 1942) stamped **TBC**; neither can be picked yet, and the mouse over one says what it is. Stand-in pictures drawn as SVGs (`assets/maps/dunkirk.svg`, `stalingrad.svg`) until the maps are built. Their names, dates and stamps are in `BONUS` in `js/data.js` (assumption: Dunkirk is stamped too, as it can't be played until it is designed)
- Answered: the Cromwell is too late (first in action 1944); the British tank of 1940 is the Matilda II (the Arras counter-attack, 21 May 1940). Germans in 1940: Panzer I, II, III, 38(t) and a few IVs; MG 34s, not MG 42s (1942); the 3.7 cm PaK 36; Stukas. Design options for Dunkirk sent to Steve
- Steve's picks for Dunkirk (2026-11-11): one bonus battle, both sides playable as usual
  - **Little ships**: each round 2 or 3 small boats pull into the surf at random places; a British piece that reaches one is saved; a boat sails when full or shot up
  - **Win**: the British win by getting a set number of pieces away on boats before the last round; the Germans win by stopping that
  - **Armour**: British one Matilda II (very hard to knock out, slow) and Universal Carriers with Brens; Germans Panzer I, Panzer II, one Panzer III and an Sd.Kfz. 231 armoured car
  - **Destroyer guns** offshore in place of the British artillery
  - **Trucks** in later rounds of the one battle: from about round 3, a truck or two a round drives onto the beach and drops men, who run on their own to the nearest little ship
  - Not picked: the East Mole and a destroyer, a lorry jetty, Stuka raids, burning oil smoke, flooded fields, a canal line. Numbers (how many to save, how many rounds) to be set by trying it

## 299. Dunkirk, part 1: playable (v168)

- Steve: build part 1 now: the map, little ships, lorries and the win rule first, with other pieces' models as stand-ins. The lorries must come in from the side, on a road behind the front line
- **The map**: the sea down the left, two columns of sand, the coast road behind the front (the lorries' road), then flat Flanders fields with few hedges and little wire. The British start along the front (columns 5 to 7), the Germans at the far end; nobody has a village to take
- **Little ships**: 2 or 3 a round, each in a different field of the sea, new places every round. Men (rifle platoons, the captain, teams) go out to one as to any field; tanks, carriers and guns can't. Aboard, a piece takes no orders and can't take cover; the boats sail at the end of the round with everyone aboard, who are safe and counted. Germans can still shoot men waiting aboard (assumption: that is the "shot up" part for now; a boat itself can't be sunk yet)
- **Winning**: the British win with 8 pieces away within 12 rounds (or every German destroyed); the Germans win once too few are left to make 8 (counting every lorry still to come) or when the 12 rounds run out. 8 because the lorries can bring at most 6, so the stragglers alone can never win it: doing nothing never wins (assumption; Steve said numbers by trying it)
- **Lorries**: from round 3 to 8, one a round comes in at the top or bottom of the coast road and drops 1 or 2 sections of stragglers in the first field along it with room. They run for the boats on their own at the start of each round (onto one in reach, or as near as they get), with no orders and no token. No lorry model yet: they just appear
- **Pieces**: British: the 1st Platoon of the Coldstream Guards (elite), two platoons with Brens, the captain, a Matilda II (armour +2, one field slower), two Universal Carriers, a Vickers MG, a Boys anti-tank rifle team. Germans: four platoons, the Hauptmann, two MG 34 teams, a Panzer I (machine guns only), a Panzer II, a Panzer III and an Sd.Kfz. 231 armoured car. Stand-in models (`look` in PIECES): the Matilda is a Sherman, the carriers M8s, the Panzers Panzer IVs, the 231 a Puma, the Boys a bazooka team, the Vickers the .50 cal. The British mortars are 3-inch mortars; the British artillery is the Royal Navy destroyers (same numbers, stand-in model); no bombers
- **New model**: the little ship itself, a painted wooden boat with a wheelhouse, funnel and mast, a different paint each, shown only in the fields with a boat this round
- The British computer: men go out to a boat they can reach, otherwise shoot; with nothing to shoot they fall back towards the boats once the Germans are within 3 fields or from round 4; the Matilda and carriers fight. The Germans march on the beach. Twelve robot games: the British won 4. No balance runs (Steve)
- The sides are named for the map: British and Germans on the New game choice, the panel, the tokens and the endings

## 300. Dunkirk, reworked: lorries to the boats, strongpoints, the sea off the board (v169)

- Steve (many messages while it was being built): the men at the front don't go to the boats, they just fight; the men come on lorries, from a road at the top, that drive to the boats on the beach, and the men run out of the back into the boats; we see the boats move in and out; the boats are closed-top tugs and cabin cruisers, the men aboard shown as icons over them; the sea back to the table's edge, the waves along the whole shore, a brown wet sand strip the full length, none round the headland; a headland for the mortars, in the beach's sand; the artillery a proper warship broadside to the shore (Normandy the same: a battleship, a headland for the mortars, the bomber on the sea is fine); the Matilda much flatter; the carrier a small open tracked vehicle; Panzer I and II too alike, both need shorter turrets; the Sd.Kfz. 231's turret further forward; the Boys rifle a really big gun, not a bazooka; the British need their own flag, a Union Jack on their token; light brown uniforms, green helmets; the British are defending, so more strongpoints; carriers with MG range; tanks firing at carriers miss and lose their turn; the lorry said US; a flat roof on the back of the lorry
- **Rules**: no sea on the board: the beach is the first three columns, the coast road the fourth. Lorries come in at the top of the road from round 2, one a round, each with 1 or 2 sections, and drive themselves up to 4 fields a round to the field off which a boat lies; there the men run out of the back into the boat (aboard: in no field, not seen, not shot at), and the boats sail at the end of the round. The lorry is left on the beach. The Germans can shoot a lorry on the way: each hit loses a section. 8 lorry-loads away within 12 rounds wins; a German on the coast road or the beach at the end of a round loses (Steve: the British must keep them back); so does too few left to make 8. Boats never lie off the headland's two rows
- **Strongpoints**: six sandbagged fields along the front; men in one need two more to hit (one more against shells); none for tanks; the British start in them
- **The computers**: the British fight (shoot, line hedges, Move & shoot; the Matilda and carriers go for the Germans; the men hold their strongpoints); the Germans at Dunkirk push on for the beach, firing as they go, rather than stand and shoot
- **The fix**: a tank or armoured car with half an anti-tank die (Panzer II, Sd.Kfz. 231, M8) often rolled no dice at all, so its shot was wasted: any anti-tank weapon now rolls at least one die. A tank's machine guns now count against armoured cars and carriers, as a machine gun team's do. Carriers shoot as far as a machine gun (6 fields, long range past 4)
- **On the table**: the sea from the board's edge to the table's, the beach and coast road running on past the top and bottom of the board, the surf and wet sand the whole length but not across the headland; a headland of the beach's sand with the mortars on it; the British artillery a Royal Navy destroyer broadside to the shore, its shells on its deck; the little ships (tugs and cabin cruisers, painted differently) sail in to lie off their field and out again; an icon of a man in a tin hat over a boat for each section aboard; lorries drive in from off the top of the road and the men run from the back to the boat; lorries left on the beach once their men have sailed. New models: Matilda II (low, full skirts), Universal Carrier (open, crew and Bren showing), Panzer I (four wheels and a girder, a low turret off to the right with twin MGs), Panzer II (five big wheels, a low turret with the 2 cm), Panzer III, Sd.Kfz. 231 (turret well forward, bed-frame aerial), the lorry (flat canvas roof, open back), the Boys rifle team (a very long rifle with its muzzle brake and monopod), the destroyer, the battleship. British men in light brown battledress and green Brodie helmets; the British captain carries a Union Jack; the British tokens, on the table and in the bar, are Union Jacks; RAF and British in the names, not US or American
- **Normandy beach**: the American artillery is the battleship USS Texas out at sea, the mortars on a headland, the sea out to the table's edge
- Numbers tried (no balance runs, Steve): with the British doing nothing, the Germans win every one of 16 games; robot against robot, the British win 13 of 16 in about 9 rounds

## 301. The destroyer's name off the ship, its shells in a line beside it (v170)

- Steve: move the Royal Navy destroyers text so we can read it off the boat, then line up the shells next to it so we can see how many shots we get; the shells on the boat: line them up next to it instead (he also asked why a destroyer shot showed only 3 dice, then saw it was at a tank: no change)
- **On the table**: the warship's name now sits on the water just off its bow (north), not across the ship; its shells stand in one line on the water between the name and the bow, a little bigger and further apart, one per shot left (Dunkirk 3, the Normandy beach's USS Texas 2). The drawn token lands a little further up to clear them
- Assumed: the same for the battleship on the Normandy beach, as it shares the warship's place

## 302. The beaches: no mortars or headland, more shells, the beach past the board; Dunkirk's Blenheim, boats, score and lorries; at least one die (v171)

- Steve (several messages while it was being built): on both beach levels lose the US and British mortars and the land spit, and give the destroyer one more hit; extend the beach to the top of the screen on the US beach as on Dunkirk; Dunkirk had UK bombers, one run of the right plane ("Lancaster?"); with the spit gone boats can land there, and they should come in forwards, pull up sideways and leave forwards; the score is too small, put "0 of 8 ... evacuated" on the beach above the board; round up all dice under one (half a die) to one, everyone should shoot; a solid lorry overlapped a ghost lorry
- **Both beaches**: no American or British mortars, no headland; the warship has one more round (Dunkirk's destroyer 4, the Normandy beach's USS Texas 3). Boats can now come in off every field of the Dunkirk shore
- **Normandy beach**: the sand, surf and wet sand run on past the top and bottom of the board to the table's edge, with the sea wall and a strip of grass behind it, as at Dunkirk
- **Dunkirk's bomber**: one run of an RAF **Bristol Blenheim** (new model: twin radial engines, short glazed nose, dorsal turret, dark earth and green, blue and red roundels). Assumed: the Lancaster only came into service in 1942, so the Blenheim, which bombed the German columns round Dunkirk, is the right plane for 1940. No German bomber
- **Boats**: come in bow first, turn to lie alongside the beach for the last stretch, then turn and sail out bow first; the icons of the men aboard line up along the boat whichever way it points
- **The score**: written large on the beach just above the board: "0 of 8 lorry-loads evacuated". Assumed: lorry-loads, not sections, because that is what the rules count (each lorry carries 1 or 2 sections)
- **Dice**: less than one die (half a die, say) is now always one die, so every shot rolls. This means a Sherman 75mm's gun at men (half a die) always rolls one die that kills on a hit
- **Lorries**: a lorry left on the beach is not drawn while another piece stands in its field, and only the last one left in each field is drawn (they were overlapping the next lorry in)

## 303. Dunkirk counts sections; the boats by type, the top of the beach; the warship at the bottom; the table picture (v172)

- Steve: it's sections we need to count, does this change the maths? adjust how many we need to get away; boats coming in near the top sail through the destroyer, fix it; the little boats can be called by some boat type; they have a glitch from the sea below, fix it; bring the plane and destroyer down to the bottom so the little boats can use the top half of the beach; change the Dunkirk picture so it is a screenshot like all the other levels
- **Sections count**: each section that sails counts (a lorry brings 1 or 2, fewer if shot up on the way). The maths: 11 lorries at 1.5 sections each is about 16.5; 8 lorry-loads came to about 12 sections, so **12 sections** are now needed in 12 rounds. Robots against robots (40 games): need 11 wins 25, 12 wins 24 (before the boats moved), 27 of 40 after it, about the same as before; the score on the beach reads "0 of 12 sections evacuated"
- **Boats**: named by type in the messages, "gets away on a tug" or "on a cabin cruiser", and "Aboard a tug" on the piece; they sit a little lower in the water, so the sea no longer flickers through their bottoms
- **The warship and bomber at the bottom** (both beaches): the destroyer (USS Texas on the Normandy beach) lies off the bottom three rows, its name and shells off its bow, with the bomber below it, both moved in towards the shore so they stay on the screen. At Dunkirk the boats now only come in off the top five rows (noBoats 5, 6, 7), so none sails through them. The British token lands out at sea at the top left, clear of the boats
- **Picture**: Dunkirk's card on New game is now a picture of its table, as the others are (tools/map-pictures.js can now make just the ones named); the Normandy beach's picture made again without its mortars and headland
- Not done (no balance runs asked beyond the quick robot check above)

## 304. The score on two lines, higher up; the bomber above the destroyer (v173)

- Steve: half the distance of the "0 of 12" text from the top, and wrap it over 2 lines; keep the destroyer's position, put the bomber above it and label it
- **The score**: "0 of 12 sections" over "evacuated", moved up the beach so it sits half as far from the top of the screen. Assumed: "from the top" means the top of the screen
- **The bomber**: now above the destroyer's name (its name beside it, towards the shore); the destroyer stays at the bottom. Dunkirk's boats now only come in off the top four rows (the top half), clear of both. Robots (40 games): the British win 27, as before

## 305. Stalingrad, the basic battle (v174); the dice and the score kept on the screen

- Steve (several messages while it was being built): build the basic Stalingrad: bombed-out city streets, tall building fronts and corners several storeys high; a Russian army with a red token and a yellow five-pointed star; both sides a submachine-gun section (first three bases of three men, then two bases of three men but still six shots) with PPSh or MP 40, firing like the captains' guns but only at short range; a fixed-position German 88, pointing down an open street, with no "dug in" words or bits round it; Germans on the left, Soviets on the right; the buildings act as hedges, see-through from beside them, men climb through the windows, cover and sight when in contact; random rubble piles and lines and some minefields. Also: some artillery dice showed too high, off the top of the screen; the "0 of 12" text on the beach had disappeared
- **The board**: a fixed grid of cobbled streets (east-west at rows 2 and 5, north-south at columns 2, 6 and 10) with the ruined Univermag store (2 by 2 fields) to take. The hedge rules are the ruins: each wall is a ruined building front (two to five storeys, every bay broken off at its own height, windows gaping, brick and sooty plaster, rubble at its foot) or a line of rubble (one in four), with a tall corner (five to seven storeys) wherever walls meet; a tank driving through leaves rubble with the two ends standing. More walls than hedges (gap 0.35), a little wire. Made new each game: 10 piles of rubble (one area each, one more to hit for men in that field) and 3 minefields in the middle columns (boards on stakes, a cord, the mounds)
- **Mines**: every piece that goes into a minefield rolls a die: 5 or 6 sets one off, a hit on it (anti-tank under a tank), with a burst and the dice on the table
- **The Soviets** ('us' side, army 'su'): 1st Guards, 2nd and 3rd Platoons, the PPSh Section, the Kapitan with a red banner, a T-34/76 (new model), a Maxim, a PTRD anti-tank rifle, a sniper; khaki tunics and the green SSh-40 helmet; 122 mm howitzers and 82 mm mortars; no bomber. Red tokens with a yellow star, on the table and in the bar
- **The Germans**: 1., 2., 3. Zug, the MP 40 Section, the Hauptmann, two MG 34s, a Panzer IV and a Panzer III, and the **8.8 cm Flak 36** (new model): in the east-west street beside the store, looking west down it with nothing in the way; it never moves, not even within its field; 4 anti-tank dice, its hits on men kill as the PaK's do
- **Submachine-gun sections**: a rifle platoon of two bases of three men, 3 dice a base (6 in all), at close range only; they charge and fight hand to hand as platoons do
- **Germans on the left**: the camera looks from the other side of the table (flip), the off-board guns mirrored so they sit as usual, the dice and their tags stacked up the screen either way round
- **Fixes**: the newest roll's dice are moved down until their top is on the screen (a tall artillery column went off the top); Dunkirk's score is moved down the beach until its top line shows, and placed again when the window changes shape
- Robots (20 games): Soviets 9, Germans 9, draws 2, about 16 rounds. Assumed: the objective is the Univermag (where Paulus surrendered, January 1943); the Soviet bomber is left out until it has its own plane

## 306. Stalingrad: the tokens' sides, the Soviets by default, the 88 on a crossroads, "ruin" for "hedge" (v175)

- Steve: swap the grey and red tokens' sides in the pile at the bottom of the screen; the player defaults to the Russians; put the 88 on a crossroads; for Stalingrad change "cover: hedge" to "cover: ruin". (Passed on from another session: the 88 needs to point down an open street)
- **Tokens**: with the table seen from the far side, the German tokens sit on the left of the bar and the Soviet ones on the right, as on the table
- **The player**: picking Stalingrad on New game sets the sides to you as the Soviets against the German robot (they can still be changed before Start)
- **The 88**: on the crossroads behind the store, looking west down the open street at the Soviets, nothing in the way; no sandbags round it, and no "dug in" in its name
- **Words**: at Stalingrad the hedge is a ruin everywhere it is named: "+1 ruin", "Cover: ruin", "climbs through the ruin", "smashes through the ruin", "lining its ruin", and no "hedge cutters"

## 307. Stalingrad: the 88's shield, it turns, dead centre of the crossroads, a quarter bigger (v176)

- Steve: the Flak 88 has 2 cover from the front, and it can turn; put the 88 dead centre of the crossroads, make it 25% larger (he first typed 335%, then said 25%)
- **Gun shield**: a shot at the 88 from in front of it, within 45° either side of the way it faces, needs 2 more ("+2 gun shield" in the reasons); none from the side or behind. It faces what it fires at, so the shield swings with it
- **Turning**: it still never moves, but its move can be a turn: click an area of its own field and it faces out that way, and may lie in ambush. The German computer, with no shot, turns it to face the nearest Soviet it can see and lies in ambush
- **On the table**: drawn in the very middle of its crossroads, and 25% bigger
- Robots (20 games) after the shield: Soviets 6, Germans 13, a draw. Not tuned (no balance runs asked)

## 308. The piece's menu and the hover box kept off the lit fields (v177)

- Steve: sometimes the brown word bubble when a piece is selected covers important areas (spaces to shoot from, to move to, pieces to rally, an enemy to target)
- **The menu by a piece**: it already tried spots round the piece out to 300 pixels; now it goes on out to 900, then the table's corners, until it covers nothing. Targets, pieces to rally, score bubbles and the piece itself count four times a field to move to, so when it has to cover something it is a field to move to (Labels.menuSpot, tested)
- **The box shown on hover** (what is in a field): with a piece chosen, it is placed the same way, clear of the lit fields, targets and pieces to rally, instead of always just below and right of the pointer
- Assumed: "the brown word bubble" is the piece's pop-up menu; the hover box got the same fix in case it was that one

## 309. The Univermag an open courtyard; ground clicks charge; Dunkirk's boats raised; the menu clear of red bubbles (v178)

- Steve: in the Univermag there seem to be invisible walls: I can see someone across it diagonally, or go in for hand to hand; it should be a fully open courtyard, not like villages, just 4 squares surrounded by ruins (that is, hedges); I want hand to hand, so I click the ground, but it shoots instead; the small boats at Dunkirk still glitch, the sea under them, raise them up a few pixels; add the red info bubble on a target to the things the brown word bubble must not cover
- **The Univermag**: no longer village fields (houses' cover, seen only at their edges). Four plain fields (a courtyard in the map) with no walls between them and ruined walls on every edge out of it, three to five storeys, always building fronts; no rubble or mines inside. Assumed: no gap in the outside walls (men climb in through the windows, tanks smash through)
- **Charging**: in a field the chosen piece can charge into to fight hand to hand, a click on the ground charges; only a click right on the red cross-hair (within 26 pixels) shoots
- **Dunkirk's boats**: raised a little above the sea and the surf (they had been lowered into the water last time, which made it worse)
- **The menu**: placed again once the table has drawn the targets' red score bubbles, so it keeps clear of those too

## 310. No half dice in the panel (v179)

- Steve: the Panzer II still has a 0.5 dice
- **The panel**: shows the dice as they are rolled: less than one die is one (the Panzer II: 1 vs tanks, and 2 vs men, its machine guns' die and its gun's high explosive, each at least one). Other fractions still show as they are (1.5: one die and a half chance of a second)

## 311. The Panzer II's cannon and the Matilda's armour (checked, left as it is)

- Steve: I don't think the Panzer II has any anti-tank, just a machine gun; it's got to be weaker than the Matilda; why does the Matilda have armour 2 when the Shermans have less, is it rebalanced as these are early-war tanks?
- **Answered**: the Panzer II did carry a 2 cm cannon (and a machine gun). Armour is how hard a tank is for the guns it faced: the Matilda II's 78 mm front shrugged off the German 2 cm and 3.7 cm guns of 1940 (armour 2), while by 1944 the Germans' 7.5 cm and 8.8 cm guns went through a Sherman (armour 0). Not rebalanced by period
- **Steve's choice: leave it as it is**: the Panzer II keeps 1 anti-tank die, needing 5 or more against the Matilda

## 312. Whole dice in the numbers (v180)

- Steve: which pieces roll under one die, shown or in the data; can't we just change the underlying data rather than store 0.5 and round it up?
- **The numbers**: no piece has less than one die in PIECES now: the Panzer II, M8 Greyhound and Sd.Kfz. 231 have 1 anti-tank die (was 0.5); each tank has its own `he`, its gun's dice at men (was half its anti-tank dice: 0.25 to 0.75 for most), 1 for most, 1.5 for the Panther, 0 for those with no gun; the Boys/PTRD rifle has `vsMen` 1 (was half a die); the PaK 40 and its bunker 1 rifle die and `vsMen` 2 (was 0.5 and 2). What every piece rolls is the same as before (it was already rounded up); a test checks every number is 0 or at least 1

## 313. Balance: snipers and rifles against crewed guns, small guns against tanks (v181)

- Steve: do any of these rounding-ups ruin the balance between the relative strengths of the pieces; does anything seem unbalanced; I wonder about a sniper against the 88; we want realistic ratios but also a good game. His picks: small arms only shake a crewed gun, but a shaken on top of shaken kills, as everywhere else; small guns need 1 more to hit, listed in the red bubble as "+1 small gun"
- **Found**: a sniper ignores cover (the 88's shield too) and needed only 3+ from anywhere on the board, and any wound wiped a gun out: about one round in three it destroyed the 88; a rifle platoon two fields off about 4 times in 10. The small guns (Panzer II and Sd.Kfz. 231 2 cm, the M8's 37 mm) rolled the same anti-tank die as a 75 mm. Also noted, not changed: the Matilda's 2-pounder had no high explosive yet rolls 1 at men; the Sherman 75 mm's high explosive was better than the 76 mm's, both 1
- **Crewed guns** (the PaK, the 88): a hit from rifles, machine guns, submachine guns or a sniper only shakes it (no coin toss for a wound); a hit on one already shaken kills it. Tank guns, anti-tank weapons, shells, bombs and hand to hand as before
- **Small guns**: one more needed against any tank (armoured cars and carriers too), "+1 small gun" in the red bubble
- Robots at Stalingrad (20 games): Soviets 12, Germans 8

## 314. Stalingrad: a KV-2 for the Soviets, the Germans rebalanced (v182)

- Steve: give the Russians at Stalingrad a KV-2 and rebalance the German force to account for it
- **The KV-2** (new model: the long KV hull on six road wheels, the huge tall turret, the short fat 152 mm howitzer): armour 2, as the Matilda; one field slower; 1 die against tanks (slow to load, few rounds) and 1.5 for its gun at men (its hits kill)
- **The Germans**: two PaK 40s by the store (each side of it) and the Panzer IV now a long-gunned Panzer IV F2 (2.5 anti-tank dice, the Panzer IV's model)
- **The numbers tried** (robots, 40 games each): the KV-2 at armour 2 with 2 anti-tank dice and 3 at men, Germans unchanged: Soviets 36, Germans 2; with one PaK 40 more: 34 to 6; the KV-2 at 1.5 and 2, and the F2: 32 to 7; armour 1: 29 to 11; without the KV-2 at all (with the German additions): 18 to 21. **Chosen**: armour 2 kept (realistic), its guns cut to 1 and 1.5, and a second PaK 40: Soviets 23, Germans 15, 2 draws (before the KV-2, 12 to 8 in 20). The KV-2 still survives most games (24 of 40): the German computer does not go after it hard

## 315. The M5 Stuart; Paris buildings to pick from (v183)

- Steve: in hedgerow add on some levels for USA stuart tank: small tank with round turret. Then: come up with some different design for the village / hamlet piece for Paris, classic traditional Paris buildings, show me choices
- **The M5A1 Stuart** (new model: about three quarters of a Sherman, a low hull with one big sloped front plate, two bogies a side, the big idler at the back, a round turret with a radio bustle, the slim 37 mm, a .30 cal on the turret side, white stars): on **River crossing, Open farmland and Paris** (in Paris in place of the Sherman 76mm). Claude's picks: those three maps (not Hedge country, the usual map the tests compare against); its numbers as the M8's 37 mm (small gun, 1 die at tanks, 1.5 at men) but tracked, so it cuts hedges, and a light tank's speed: a field further on a Move & shoot or a Charge, as the bazooka. No robot balance runs (Steve's standing wish)
- **Paris buildings**: `tools/paris-variants.html` (open it straight from the folder): the cottages in the game now beside four takes on Paris, each a city block with cobbled streets round it, a rifle platoon or the Stuart in the middle, a table view and close ups (◀ ▶). A: Haussmann (pale stone, iron balconies, zinc mansard with dormers, chimney pots), two to a side as now; B: one unbroken Haussmann block with a domed corner; C: old Paris (narrow houses in soft plaster, shutters, slate roofs, little shops); D: boulevard shops (Haussmann a floor taller, painted shopfronts, striped awnings, round dormers). Waiting for Steve to pick

## 316. Paris rebuilt: rows of buildings as hedges, four street plans to pick from (v184)

- Steve (picking from the Paris buildings): I like all of A, B, C, D. Make a section of each like the pieces in Stalingrad, and rewrite the Paris map to use not village placement but a set of blocks made up of these hedge / Stalingrad-ruin-like Paris pieces, some straight road blocks but a few corners and dead ends like now; show me a few map designs like this
- **The board**: streets are cut through a board of courtyards (a new ground, pale gravel); a row of buildings stands on every edge between a courtyard and a street and works as a hedge does (see over only from beside it, men climb through, lining it is cover, a tank smashes through and leaves rubble with the two ends standing). No houses in fields any more. The Eiffel Tower, the café squares and the fountains stay
- **The buildings**: each row is one of the four looks, picked by the game's seed for that row of its block (Claude's choice, so a long block isn't all one look): A Haussmann (three buildings to a field), B one long Haussmann front with a dome on the block's outer corners, C old Paris (narrow houses of mixed heights), D boulevard shops. A corner building, a storey taller, wherever two rows meet. Rows running across the screen 3 floors (old Paris 2), up the screen 4 (3), so they hide less, as at Stalingrad. Blocks that reach the edge of the board are closed with a row there too, only to look at
- **Four street plans** (PARIS_DESIGNS): Maze (as Paris was), Old quarter (twisting, many dead ends), Grid (mostly straight streets, the odd corner and dead end), Boulevards (two straight boulevards across the board meeting at the tower). `tools/paris-maps.html` shows each in the game with the same seed, and "Play it" opens the game on it (`index.html?paris=grid` and so on). Steve picked **Old quarter**, now Paris's plan (v185)
- No robot balance runs (Steve's standing wish); the rules tests cover every plan: streets all joined, a row of buildings exactly where a courtyard meets a street, the boulevards straight across

## 317. Paris: buildings stop tanks and block sight; tanks on the streets; cafés in dead ends and corners; a new picture (v186)

- Steve: Paris: tanks cannot move through walls; all block sight completely; tanks all start on the street; do not block roads with cafés, put them in dead ends and corners only. Then: change the Paris thumbnail
- **Tanks**: no driving through a row of buildings at all (no hedge cutters in Paris), so they keep to the streets; every tank starts on a street or square
- **Sight**: a row of buildings blocks every line across it, even for pieces right beside it, and past its end at a corner too
- **Cafés**: only in a dead end (one way out) or on a corner (two ways out at right angles), away from where the sides start and off the board's edge rows, along a side closed by buildings, never in the middle of the field. Three of them as before
- The map's note says so; hovering a courtyard now says "Courtyard"; the Paris picture in the opening dialog (`assets/maps/paris.jpg`) made again from the new Paris

## 318. Paris says building, not hedge (v187)

- Steve: it said hedge in Paris, has this gone? Then: ok push
- Everywhere the game names a hedge it now says **building** in Paris (the menus, the hints, the score bubble, the computer's moves); a platoon going over one "climbs in through the windows of the building"; no green "cover" bars along a building when choosing where to stand, as a building gives no cover (nobody sees across it)
- Pushed v183 to v187

## 319. Gaps in the Paris buildings (v188)

- Steve: add some gaps in the Paris walls, just 1 or 2 per island group of walls
- Each block of courtyards (an island of buildings) gets one or two gaps, at random, in the rows round it: a way in from the street for men and tanks alike, and a way to see in. Never beside a café's square, so a café always has a building behind it. The Paris picture in the opening dialog made again
- Pushed (2026-11-13)

## 320. Airdrops show once they are down (v189)

- Steve: when supply or paratrooper drop the icon appears before the drop has completed
- The paratroopers' piece and the supply crate now stay off the board until the last parachute is on the table; then they appear, the men under the canopies go, and the canopies fall over and fade as before. No green "can move" ring round the paratroopers before then, and the game waits for the drop to land before going on
- Pushed (2026-11-13)

## 321. New artillery: Nebelwerfer, raised howitzer, Katyusha (v190)

- Steve: show me artillery options: the 15 cm Nebelwerfer 41 for the Germans, the US 105 mm howitzer pointed upwards, the Soviet Katyusha rocket lorry. Pictures first (made outside the game), then: put them in the game, replace all artillery, but not the boats on the beaches
- New models (`nebelwerfer`, `katyusha` in models.js; `howitzer('us', true)` for the raised barrel): the Nebelwerfer's six tubes in a ring on a two-wheeled carriage with split trail and front prop, in camouflage, two crew; the M2A1's barrel at about 57°, slid forward on its pivot so the breech stays off the ground; the BM-13 on a ZiS-6 lorry, eight rails raised over the cab, a rocket on top of and under each, the jacks down at the back. `Models.artillery(side)` picks each army's gun for the table and the piece picture
- Names: the German artillery is now "15 cm Nebelwerfer 41s", the Soviet "Katyusha rockets"; the American stays "105 mm howitzers". The rules and numbers are unchanged
- The pile beside the Nebelwerfer and the Katyusha is rockets standing on their fins (`round('rocket')`); the howitzer and the warships keep shells
- The warships stay: USS Texas on the Normandy beach, the Royal Navy destroyers at Dunkirk
- The howitzer's wheels now stand on their edge (`standingWheel`): `at()` was undoing the wheel's turn
- Assumption: Stalingrad's Germans get the Nebelwerfer too (it is the German artillery everywhere)

## 322. Minefields: a mine stops the move; a roll in and a roll out (v191)

- Steve: minefields are not unpassable but a danger to pieces crossing them: a chance of setting off a mine that stops the move, and the next move out is still a risk. Picked: stop and roll going in and going out; standing still is safe. Then: a piece can move through and leave on the same move if it doesn't set one off. And: make sure the piece is in the minefield before the mine goes off
- Going into a minefield and going out of one each roll a die: 5 or 6 sets off a mine, a hit on it as before (anti-tank under a tank), and the move ends there, in the minefield. Getting through, it carries on, so crossing one on the way is two rolls
- Standing still in a minefield is safe; the next move out rolls. A piece driven out by a tank runs out without a roll (it still rolls going into one)
- Routes: of two ways as long, the one with fewer mine rolls; a route never passes through a minefield it couldn't stop in (friends filling it). The robots too: of moves ending as near their goal, the one with fewer mine rolls
- The table: the mine waits until the piece has got to the minefield along its way, and the piece stays there while it goes off (a little longer if it does), keeping its men until then
- Assumptions: leaving one minefield straight into another is two rolls; the 1 in 3 chance is unchanged (MINES.need in data.js); no balance run (Stalingrad only)

## 323. Artillery rounds easy to see; the minefield's hover line (v192)

- Steve: at Stalingrad make sure the artillery shells are more easily, obviously visible (the Katyusha's, and maybe the warships'). And for a minefield, remove the text "nobody can stand here"; it should say: movement damage on 5+
- The artillery's rounds (every map) stood behind the gun on the screen, small and dark, so the gun hid them. They now stand in a line in front of the gun, between it and its name (the name moved down to make room), twice as big; the first either side of the gun's middle, more going on towards the board, six to a line (`pileSpot` in board3d.js)
- The rounds are lighter: rockets in bare metal with a lighter olive warhead, shells with polished brass cases, each with a yellow high-explosive band (`ROUND_LOOK` in models.js). The warship's line of shells stays where it was, a little bigger again
- Hovering over a minefield now says "Minefield: movement damage on 5+" (the number from MINES.need; `featureLine` in main.js). Other things keep their lines
- Assumptions: done for every army's artillery, not just Stalingrad's, so the piles all match; the mortar bombs are unchanged; rubble still says "nobody can stand there"

## 324. Timer token and I go, you go; the goal in big letters; off the table puts the bomber down (v193)

- Steve: when picking human or computer, options to 1. remove the timer token, 2. I go, you go (the side with fewer pieces goes first, the side with more carries on until done); assume it doesn't change the balance as it is the same for both sides. Make the goal more prominent on every battle, as at Dunkirk (capture X or destroy all). And: clicking off the board should put the bomber down (with no artillery or mortars it could not be put down)
- New game has two more rows under the sides: **Timer token** (In the bag / Left out) and **Turns** (Blind draw / I go, you go), remembered on this computer (`hedgerow-rules`). `Sim.newGame(seed, mode, map, rules)`: `st.noTimer` leaves the timer out of each round's bag; `st.alternate` picks whose token comes out (`alternateSide` in sim.js)
- I go, you go: the round's first token goes to the side with fewer tokens in the bag (pieces and guns), a coin toss if level; then the other side each time while both have tokens; then the side with tokens left takes the rest. The tokens still fly in and out as before
- The goal is written large above the top left of the board on every battle (`Sim.goalLines`, drawn where Dunkirk's count is; mirrored on Stalingrad's flipped table): "Capture <village>" / "or destroy all Germans"; playing the Germans "Hold <village>" / "or destroy all Americans"; the beach "Destroy all Germans". Once taken, a third line: "Held: keep it all round N" (the Germans: "Lost: retake it in round N")
- A click off the table puts down a chosen gun or the bomber (`UI.dropSupport`); its token stays unused
- Assumptions: the timer still works with I go, you go if it is left in; "pieces" counted as tokens (guns with rounds left count); the sign speaks for the player's side, and for the attackers with two humans or two robots; no balance run (Steve: same for both sides)

## 325. The Germans hold out; take cover against the sniper; the goal on one line above the board (v194)

- Steve: as the Germans in Paris I've no anti-tank left to destroy his tank, so can I not win? Picked: the Germans win when nobody is left to take the goal; apply it to all relevant battles. Then: a sniper hit Germans who had taken cover in a village on a 3: taking cover should add +2 for the sniper. Then: "Hold La Gare" is on the board: put it in the gap above the board, same for all; then: as big as it was, but on one line
- The Germans hold out (`germansHoldOut` in sim.js, every battle with a goal and the beach; not Dunkirk, which has its own ending): at the end of a round, if the Americans have no rifle platoon or captain left to take the goal (on the beach there is none to take) and nothing German can hurt any American piece left (no anti-tank weapon; no machine gun when the piece is an armoured car; no mortar, artillery or bomber run left), the attack has failed: a German win. It works whoever plays each side. The German player's end screen says "The attack has failed"
- The sniper: taking cover now adds +2 against him too (the label says "+2 take cover"); houses, hedges and range still don't help against him
- The goal sign is one line ("Hold Le Dépôt or destroy all Americans"; once taken "… · Held: keep it all round N"; Dunkirk "0 of 12 sections evacuated"), as big as the first sign, over the middle of the board in the gap between its top edge and the top of the screen (`signFit` in board3d.js). On a small window it gets smaller rather than going over the board
- Assumptions: the hold-out is checked at the end of a round, as the attackers' own "cannot win" is; with Americans who can't be hurt but could still wipe out the Germans, the Germans still win (Steve's pick)

## 326. Dunkirk: matt shells by the destroyer; the little ships' decks stop flickering (v195)

- Steve: on Dunkirk remove the reflection on the destroyer's shells; also the small boats still glitch on the deck surface
- The warship's line of shells (the destroyers at Dunkirk, USS Texas on the Normandy beach) is matt now: the same brass, olive and yellow, with no shine (`navalShell` in models.js). The land artillery's shells keep their polish
- The little ships' decks: on the tug the deck's top was level with the bow's, and on the cabin cruiser the deck, the trim and the bow all topped out at the same height, so they fought to be seen and flickered. Each layer is now a clear step above the one below it (hull and bow level, trim above, deck above that), and the cruiser's cabin roof a little thicker
- Assumption: the battleship on the Normandy beach gets matt shells too, as it is the same line of shells

## 327. Dunkirk's dice in view; submachine guns Move & shoot as far as a Charge; Panzer I 2 dice (v196)

- Steve: the destroyer's dice at Dunkirk are too high in the corner and out of view. Submachine guns (the captains and the Stalingrad sections) can shoot at full Charge distance, with the movement penalty they already have. The Panzer I can have 2 dice against men: it only has machine guns
- Dunkirk: the British token (and so the dice beside it) now lands lower down the sea, about level with the third row, clear of the boats' lane, not in the top corner (`coinSpot` in board3d.js)
- Submachine guns (anyone `closeRangeOnly`: the captains and the SMG sections): a Move & shoot goes as far as a Charge, three fields, still one more needed on the move (`moveShootFields` in sim.js)
- Panzer I: 2 dice at men (was 1½)
- Assumptions: no balance run (Steve); the robots use the longer Move & shoot too, as both sides play by the same rules

## 328. Stalingrad round 3: a T-35 for the Soviets, a StuG III for the Germans (v197)

- Steve: at Stalingrad on round 3 the Soviets get reinforcements at their board edge (if no space, move them forward until there is); a T-35 tank, long, so it takes 3 by 2 areas; check, but I think it has a small anti-tank gun, and its small turrets can make 1 MG shot as well per turn; slow, so -1 move. The Germans also get reinforcements: give me options to balance. Picked: a StuG III assault gun; the extra MG shot as a second shot each turn
- Checked: the real T-35 had a short 76.2 mm gun in the big turret, two 45 mm anti-tank guns in two of the small turrets and five or six machine guns; thin armour (about 30 mm at most); very slow and unreliable. (They were all lost in 1941, so none fought at Stalingrad: here it is a what-if)
- **Reinforcements** (`reinforce` in the map, `reinforceNow` in sim.js): at the start of round 3 each piece comes on at its own side's edge (the Soviets' x 0, the Germans' last column), in the field nearest the middle row with room for it and no enemy in it; with none on the edge, one column further in, and so on. On the table it drives on from off the edge. It moves that round
- **The T-35** (`t35`): soft 1, hard 1 (a small gun: one more against tanks), he 1, armour 0, slow (-1), and `long`: it takes 3 by 2 areas, lying along one half of its field (n, s, e or w; `LONG_PLACES`), so it fits only where those six areas are free (never with a wreck in the field). The model: the long hull behind armoured skirts, five turrets (the big one with the short 76 mm and the handrail aerial, two 45 mm, two MG turrets); it always points along its areas
- **Hull MGs** (`hullMg: 2`): once a round, on the T-35's token, before or after its move, a shot of their own: 2 dice, men only, any target in its reach. In its menu: **Hull MGs**, then click a red target; after its move the token waits for them, and **Hold MG fire** ends it. The robot fires them after its move on the target it needs least for
- **The StuG III Ausf. F** (`stug3`): no machine gun (soft 0), the long 7.5 cm (hard 2.5), he 1, armour 1; a new model on the Panzer III running gear with a low casemate, the long gun with its muzzle brake
- Robots (6 games, a quick look, no balance run): the Soviets won 4, the Germans 2
- Assumptions: the reinforcements are placed by the rules (no choosing where); the hull MGs use the T-35's own reach and need (one more if shaken, none for moving); the T-35's main shot at men rolls its 1 MG die plus its 76 mm, as other tanks do

## 329. The StuG III: a full-width sloped casemate with skirts (v198)

- Steve: the StuG III still looks as if it has a turret: make the gun structure full width and sloped; show me options
- Options in `tools/stug-variants.html` (all four side by side, turning): Now (the narrow, tall casemate), A a sloped wedge, B the boxy Ausf. F, C the wedge with the rounded "pig's head" mantlet and side skirts. Steve picked **C**
- The casemate is now one sloped block (`frustum` in models.js: a box whose top is smaller than its bottom) as wide as the hull over the track guards, the front sloping well back, the sides leaning in, a low flat roof; the cast mantlet on the slope, the long 7.5 cm out of it; side skirts in four plates over the running gear. `Models.stug3(look)` keeps the other looks for the variants page
- Assumption: the "pig's head" mantlet and skirts are a later (1943 to 1944) look than the Ausf. F of 1942; kept as Steve picked it, the name and numbers unchanged

## 330. Tank variations; the Sherman's welded hull; wheels the right way up (v199)

- Steve: all the German tanks look too similar: show me variants for each. And the Sherman looks wrong again: show variants. Then: Sherman B looks good, but the wheels at the ends are on their sides, and I don't like the big drum cylinder at the front centre; the same for the 75 mm and the 76 mm
- `tools/tank-variants.html` (`?set=german` or `?set=sherman`): one tank at a time, big, Now beside A and B, each with what it is; buttons along the top switch tanks. German: Panzer I (A Ausf. A, B Ausf. B), Panzer II (A Ausf. C, B Ausf. F), Panzer III (A Ausf. J 1942, B Ausf. E 1940), Panzer IV (A Ausf. H in Normandy camouflage with skirts, B Ausf. F2 grey), Panther (A Normandy camouflage with skirts, B grey and a size bigger), and the StuG. Sherman: A the M4A1 cast hull, B the M4 welded hull; on the 76 mm both with the bigger T23 turret and the long gun with its muzzle brake. The German picks are still to come; the game keeps their old models until then (`look` on each model function: 'now', 'A', 'B')
- **The Sherman is now B** for both the 75 mm and the 76 mm: the welded hull with flat slab sides and one straight glacis, a squat round turret with its flat mantlet and the bustle over the back (no longer a dome), three VVSS bogies a side with the return roller on top; the 76 mm with the T23 turret and cupola (no box on its back)
- **Wheels**: `wheel()` turned its cylinder with the mesh's rotation, and `at()` (which places every part) set the rotation back, so every wheel in the game lay flat on its side: road wheels, the curved ends of every track, armoured cars, lorries. It is now turned in its geometry, so all of them stand upright. The same fault stood the Sherman's transmission cover, the Panther's mantlet, the Panzer II's nose and the M8's gun ring on end; all fixed. The Sherman's nose is now a low rounded cover right across the front, not a drum in the middle
- Assumption: the wheel fix changes how every tank, car and lorry looks (for the better), not only the Sherman

## 331. The German tanks picked; Soviet and British variations to pick from (v200)

- Steve picked: Panzer I B (Ausf. B); Panzer II B but without the flat front's visors; Panzer III B (Ausf. E, 1940); Panzer IV A (skirts) but in grey; the Panther B, made bigger so it stands out. Note: almost all the German tanks had their road wheels lying flat (Panzer III's were right). Then: show variants for the Soviets and the British
- In the game now: Panzer I Ausf. B; Panzer II Ausf. F (flat front plate, no visors); Panzer III Ausf. E; Panzer IV Ausf. H with skirts down the sides and round the turret, panzer grey (Normandy); Stalingrad's Panzer IV F2 its own grey model with no skirts and the round muzzle brake (no longer borrowing the Panzer IV's); the Panther grey, no skirts, 1.18 times its old size (it now hangs a little past its 2 by 2 areas)
- The wheels lying flat were the `wheel()` fault fixed in v199 (the page needed a refresh to show it)
- `tools/tank-variants.html` has **Soviet** (T-34: A the 1942 hexagonal turret with its two round hatches, B the same in winter whitewash; KV-2: A with spare track links and the turret door, B whitewash; T-35: A with the parade bands round its turret, B whitewash) and **British** (Matilda II and the Universal Carrier: A the BEF's 1940 khaki green with dark green bands, B plain khaki with kit). New paints: `whitewashPaint`, `befPaint`. Their picks are still to come
- Assumption: "lose the flat front vi..." read as: no visors on the Panzer II's flat front plate

## 332. Soviet tanks in winter whitewash; the British in the BEF's 1940 bands (v201)

- Steve picked: the Soviets B (winter whitewash), the British A (the BEF's 1940 bands)
- At Stalingrad the T-34 (now with the 1942 hexagonal turret and its two round hatches, fuel drums on the back), the KV-2 (spare track links, the turret door) and the T-35 are in rough winter white with the green showing through. At Dunkirk the Matilda II and the Universal Carrier are khaki green with bold dark green bands
- Every tank model now has the look Steve picked as its default; `tools/tank-variants.html` still shows Now, A and B for each

## 333. The Panzer II without its flat front plate (v202)

- Steve: no, remove the whole front plate (not just the visors)
- The Panzer II (look B) has no flat front plate now: the superstructure's own sloped front shows, over the lower hull's nose

## 334. Reinforcements and airdrops announced in big letters (v203)

- Steve: when reinforcements come in at Stalingrad, pop up text like the level's goal text for 4 seconds over the game; the same for airdrops of paratroopers or supplies
- A banner in the middle of the table, in the goal's lettering (cream Georgia with a dark edge), fades in, stays 4 seconds and fades out: "Reinforcements!" with a line for each side's newcomer under it ("Soviets: T-35", "Germans: StuG III Ausf. F"); "Paratroopers drop in!" (", off target" when they are); "Supplies dropped by parachute!". More than one waits its turn
- `announce` in sim.js keeps them in `st.announce` (no DOM); the page's `banner` in ui.js shows each once (`#banner` in index.html)

## 335. The Battle of the Bulge: tanks only in the snowy Ardennes (v204)

- Steve: would the Battle of the Bulge work with mainly or just tanks? Win by destroying all the opposition. What terrain would it be? Then: make it; put it before Dunkirk on the new-game screen (there is space if you move some text); we want new tanks; make a balanced force, and reinforcements come in. Make the dialog a tiny bit wider for the new picture if needed, and make a nice picture
- **The map** (`bulge`, a bonus battle, first of the three): December 1944, the Ardennes in snow. Pine forests (the 'o' fields, with `forest`: no tank can get into one, nobody sees through one, nobody starts in one), open snowy fields, two roads each way meeting at crossroads round a village in the middle; no hedges and no wire. Every open field joins every other round the forests (two that were cut off are forest now). `winter`: snow on the ground, slushy roads, snow-dusted pines (`Models.pine`, `forestTrees`)
- **Tanks only**, nothing to take (`noGoal`): destroy every enemy tank. Low cloud: no bombers, no mortars; artillery as usual. Germans: a King Tiger, a Panther, two Panzer IVs, a StuG III; a second Panther in round 3. Americans: three Shermans 75 mm, a Sherman 76 mm, two M10 Wolverines; in round 3 an M36 Jackson, a Sherman 76 mm and a Sherman 75 mm (each side at its own edge, with the big announcement)
- **New tanks**: the **King Tiger** (`kingtiger`: armour 2, 3 dice against tanks, slow, and long like the T-35: 3 by 2 areas; long sloped hull, nine interleaved wheels, the long Henschel turret, the very long 8.8 cm; in dark yellow camouflage, the biggest model on the table); the **M10 Wolverine** (`m10`: 2 dice against tanks; open-topped five-sided turret, wedge counterweights, the 3-inch) and the **M36 Jackson** (`m36`: 3 dice against tanks; round open-topped turret with a box counterweight, the 90 mm with its muzzle brake), both on the Sherman's running gear with sloped hull sides and thin armour (0)
- Balance (robots, 40 games each try): first try 15 to 23 (Germans); a fourth Sherman for the Americans 14 to 25; one Panzer IV fewer 16 to 21; settled on the forces above (both sides reinforced): **Americans 19, Germans 21**, about 9 rounds a game
- New-game dialog a little wider (1240 px), the bonus battles three across; the Bulge's picture fills its frame with the board (no wood round it)
- Assumptions: tank destroyers' open tops not modelled beyond armour 0; the German side's paint as picked before (Panzer IVs and Panthers grey), the King Tiger in camouflage so it stands out; animals still wander the snow

## 336. The Bulge's forest named as a forest (v205)

- Steve: the forest is called an orchard; it should say tanks can't go in, not "tanks +1 cover". And: what other new tanks can we have?
- Hovering over a forest field on the Bulge now says **Pine forest: Tanks can't go in. Nobody sees through it** (`fieldWords` in main.js); orchards elsewhere are unchanged

## 337. Six more tanks; the Bulge rebalanced (v206)

- Steve picked new tanks: German Panzer 38(t), Jagdpanther, Hetzer; American M18 Hellcat, Sherman Jumbo, M24 Chaffee (none of the British, French or Soviet ones). Then: rebalance so it's still a good fight
- New models and numbers: **Panzer 38(t)** (riveted 1940 light tank, four big wheels on leaf springs, 3.7 cm and MG: 1½ dice at men, 1 at tanks); **Jagdpanther** (the Panther hull carried up into one sloped casemate, the long 8.8 cm: 3 at tanks, armour 1, camouflage); **Hetzer** (small, low wedge, the gun off to the right: 2 at tanks, armour 1, camouflage); **M18 Hellcat** (long and low, five big wheels, open sloped turret, 76 mm with muzzle brake: 2 at tanks, a field further); **Sherman Jumbo** (the welded Sherman with a thick glacis plate and a bigger straight-sided turret: armour 2, a field less); **M24 Chaffee** (low light tank, five big wheels, wide low turret: a field further)
- **The Bulge** now: Germans King Tiger, Panther, Panzer IV, StuG III, Jagdpanther, Hetzer, and a second Panther in round 3; Americans two Shermans 75 mm, a Sherman 76 mm, the Jumbo, an M10 and the Chaffee, and in round 3 the M36, the Hellcat, a Sherman 76 mm and a Sherman 75 mm. Robots, 80 games: **Americans 40, Germans 37, 3 draws** (other tries: 14 to 22, 14 to 24, 12 to 24)
- **Dunkirk**: the Germans get the Panzer 38(t) as well. Robots (40 games): British 31, Germans 9 (30 to 10 before it): Dunkirk still favours the British, as it did; left for Steve to try
- Assumption: the M18 and the M24 get a field more like the Stuart; the Jumbo a field less

## 338. The Winter War: a motti in the Finnish forest (v207)

- Steve: what can we have in the Winter War? Very early interwar tanks, ski troops and so on. Picked: a motti in the forest; Soviet T-26, T-28 and T-38 tankettes; Finnish Vickers 6-ton, ski troops, a Bofors 37 mm and a Lahti anti-tank rifle; Molotov cocktails and deep snow. Then: a Soviet aerosan, two men sitting in it, a machine gun at the front and a fan at the back: the RF-8-GAZ-98. Then: put the bonus battles in date order
- **The map** (`winterwar`, January 1940, the Raate road): one road straight across through deep snowy pine forest, a few clearings beside it (`winter`, `forest`: tanks and the aerosan keep out of the forest). Nothing to take: destroy the other side
- **The motti** (`motti` in the map, `mottiDeploy` in sim.js): the Soviets start strung out along the road; the Finns in the forest at least two rows off it, their tank in a clearing beside the road, their gun just beside it
- **Soviets** ('us', army 'su', names Soviets/Finns): three rifle platoons, the Kapitan, a Maxim, two **T-26s** (45 mm), a **T-28** (three turrets: the short 76 mm, and two MG turrets that fire a shot of their own once a round, as the T-35's: `hullMg`), two **T-38 tankettes** (one MG, thin: machine guns hurt them) and the **RF-8-GAZ-98 aerosan** (a plywood propeller sled on three skis, two crew, an MG at the front, the engine and big two-bladed propeller behind: two fields further, machine guns hurt it). All in winter whitewash. Their guns: 76 mm regimental guns and 82 mm mortars, 2 rounds each
- **Finns** ('de', `deArmy: 'fi'`): men in white snowsuits and hoods (`setDeArmy`), the token the blue cross on white, the captain's flag Finland's. Three ski platoons and a Suomi submachine-gun section (`ski`: a field further; `molotov`), the Kapteeni, two Maxims, two **Lahti** 20 mm anti-tank rifle teams, a **Bofors 37 mm** anti-tank gun and the **Vickers 6-ton** in three-colour camouflage. Field guns 1 round, mortars 2
- **Deep snow**: Soviet men starting off the road go a field less (`reach`). **Molotov cocktails**: a Finnish platoon with `molotov` can charge a field of tanks hand to hand, needing 5+ (`MOLOTOV` 2 more); each hit takes a tank
- No rockets in 1940: field guns for both sides' artillery here; no herds in the snow (here or in the Ardennes)
- Balance, robots (30 to 40 games): first 24 to 5 for the Soviets; with a fourth platoon and a second Maxim 19 to 9; all elite 23 to 5; settled on a second Maxim and a second Lahti: **20 to 19** (then 22 to 17 on a second run)
- **Bonus battles in date order**: the Winter War, Dunkirk, Stalingrad, the Bulge
- Assumptions: the RF-8 itself only came in 1941, a little after the Winter War (Steve asked for it by name); the Finns' robot uses its usual moves (it closes in, it may not use Molotovs as often as a person would)

## 339. The Bulge with infantry; Kursk, the all-tanks battle; the New game screen rearranged (v208)

- Steve: when I said the Bulge I was thinking of Kursk: was making the Bulge all about tanks wrong? (Claude: the Bulge was mostly an infantry battle in snowy forest, with some big tank fights; Kursk is the classic all-tanks one.) Keep the Bulge but add infantry to make it more correct, then make Kursk; add the tanks suggested (Tigers, Ferdinands, against T-34s). Keep the other battles (Monte Cassino, Pegasus Bridge...) as ideas, not placeholders. No scrolling on the New game screen, smaller pictures if need be; the eight Normandy battles at the top, the controls and bonus battles at the bottom; Start, How to play and New game bigger and a more obvious colour
- **The Bulge** keeps its tanks and gains infantry (men can go into the forest; no tank starts in it): two elite platoons of the 101st Airborne, their captain, a .30 cal and two bazookas; three Volksgrenadier platoons, their Hauptmann, an MG 42 and a Panzerschreck. Robots (40 games): Americans 21, Germans 16, 3 draws (with one bazooka, 12 to 26)
- **Kursk** (`kursk`, 12 July 1943, Prokhorovka): tanks only on open steppe (`steppe`: wheat in most fields), a few copses and a state farm, roads across, no hedges or wire. Destroy the other side. Soviets ('us', army 'su'): six T-34s in summer green (`t34s`, the T-34's own look A), three **T-70s** (new: small, 45 mm, a field further), a **KV-1** (new: armour 2, slow); in round 3 two more T-34s and a T-70. Germans: two **Tiger Is** (new: armour 2, the 8.8 cm, slow; camouflage), a **Ferdinand** (new: the long 8.8 cm in a big casemate at the back, armour 2, slow, long: 3 by 2 areas), a Panther, two Panzer IV F2s, a StuG III. Il-2 and Stuka bombers, no mortars. Robots (80 games): **Soviets 41, Germans 38, 1 draw** (one T-34 more 60 to 20, one fewer 31 to 49)
- **Bonus battles** in date order: Winter War, Dunkirk, Stalingrad, Kursk, Bulge
- **New game screen**: the eight campaign battles in one row across the top; under them who commands each side (with the 'de' side's name: Germans or Finns) on the left and the five bonus battles in a row on the right; the battle's note and Start underneath; no scrolling (checked at 1280 by 720 and 1600 by 950). **Start**, **How to play** and **New game** are bigger and bright orange
- Ideas kept for later (in the notes): Monte Cassino, Pegasus Bridge, El Alamein, Tarawa, Burma, Iwo Jima, Arnhem

## 340. How to play in three tabs, no scrolling; click outside to close; pine forest options (v209)

- Steve: did we push? (No: v207 and v208 were waiting.) Fuzzier pine trees; How to play and New game: a click outside should close them; put the button in How to play, no scrolling. Then: fuzzier pines, show me options with men in them: at the moment they hide the men too much
- **How to play** is three tabs: How to play (the basics), Seeing, cover and dice, and The battles (the campaign and each bonus battle, in date order, each its own paragraph). Each tab fits the screen with no scrolling: two columns, the type smaller until it fits, three columns if need be (checked at 1280 by 720 and 1600 by 950). It has its own **New game** button beside To the table
- **A click outside** How to play or New game closes it (New game only once a game is on the table)
- **Pine forest options** in `tools/pine-variants.html`: Now, and three with fuzzy, tufty pines (`Models.fuzzyPine`): A on the lines between the nine areas so the men stand in the gaps, B the same thinner and smaller, C round the edge of the field with the middle clear (`Models.forestLayout`). The pick is still to come
- Steve: something much more feathery than all those options. New options: **D** feathery (three crossed cut-out cards painted with drooping boughs of fine needles and snow along them, their shadows cut out too: `Models.featherPine`), **E** the same, open below so men show through, **F** a taller, slimmer spruce. Still to pick
- Steve: E, but a bit taller like F, and a bit more open and feathery; show me. New options **G** (as tall as F, gaps between the boughs all the way up, longer finer needles) and **H** (more open again). Steve picked **H** (v210): every pine forest (the Winter War, the Bulge) is now tall, airy, feathery pines standing on the lines between the nine areas, so men in a forest field show between them

## 341. The motti starved out; the aerosan's crew and propeller guard; hull MGs after a rally (v211)

- Steve: in the Winter War, what happens when the Soviets have only tanks left and can't follow the last Finns into the forest? (It never ended: tanks can't go into a forest or see two fields into one, and with a person playing there is no round limit.) Picked: **the Finns win** once the Soviets have no men left, only tanks and the aerosan: "the motti is cut off and starved out" (`mottiStarved` in sim.js, checked the moment a piece goes, in `wipedOut`). The goal above the board and How to play say so
- Steve: the RF-8-GAZ-98 aerosan needs men in it, and a big wire frame disk round its fan at the back. The two crew now sit up in the open cockpit, heads and shoulders showing, in white smocks and fur hats (they were sunk out of sight); the propeller has a **wire guard**: a hoop just outside the blades, eight wire spokes to a small ring at the hub, four struts slanting in to the engine (`propGuard` in models.js); engine and propeller a little higher so the hoop clears the snow
- Steve: a tank with a second MG can't shoot after it rallied. The rules allowed it (rallying itself uses its move; its hull MGs are a shot of their own) but nothing offered it: after **Rally itself** the menu just closed. Now its red hull-MG targets come up at once with its menu by it (Hull MGs, Hold MG fire) (`offerHullMg` in ui.js)
- Assumptions: "tanks" includes the T-38 tankettes and the aerosan; the guns off the table don't count as men. Tests 267 pass; no balance runs (Steve). No game screenshot: starting a local web server was blocked this session; the aerosan was checked in a preview render

## 342. Four fixes: minefield sounds, shaken and moved, the shaken marker on time, anti-tank rifles boom (v212)

- Steve: men or tanks moving in the minefield make no noise. A mine going off now bangs as it bursts, and a piece a mine stops in the field it started from (or kills) is heard running or driving (`mineMoveSound` in board3d.js); it was silent because the table only hears a piece that changes field
- Steve: a shaken piece does not say on its card at the bottom that it has moved. It now shows both badges, Shaken and ✓ Moved this round (`statePill` in ui.js)
- Steve: a shaken tank either gets taken too soon or does not die from being shaken twice; then: do we sometimes see the token before the shot is fired? Yes: the red shaken marker followed the rules at once, so it showed before the shot that shook it was seen. It now waits until that shot (or the hand to hand) has landed (`shockShown`, `holdBases`, `startMelee`). The rules stay as they are (Steve picked): each hit on a tank not yet shaken shakes it and a coin toss may knock it out; any hit on a shaken tank kills it
- Steve: anti-tank rifles and the German 88 should boom like a tank, not crack like a rifle. The Boys, the PTRD and the Lahti (`atRifle` in PIECES) now fire with the tank sound and land with its burst (`fireSound` in sim.js); in hand to hand a blow by a tank, a gun or an anti-tank rifle booms too (`meleeSound` in board3d.js; it was always rifles, which is where the 88 cracked)
- Assumptions: the rules of anti-tank rifles are unchanged (still small arms against a crewed gun); only their sound. Tests: only the new checks, `node tools/test.js "2026-11-21 fix"` (4 pass; the name filter is new), plus the parse and old sound checks; not the full run (Steve). No screenshot or browser check (Steve is waiting to play)

## 343. Hand to hand in the field charged, Molotovs with no strike back, MGs in ambush face the nearest enemy, an orange and red ambush ring (v229)

- Steve: the Molotovs are thrown from where the men stop before they get there; only launch them when they get there. The bottles flew from the spot each base would end up in while the men were still running into the tank's field. Now a fight with Molotovs waits for the charging men to run in (`moloArrive` in board3d.js, 0.7 s) and each bottle flies from where its base really is on the table (`moloThrowers`)
- Steve: tanks cannot fight back in hand to hand against Molotovs. Picked: **one blow of bottles, then stay back**. The Finns throw one blow (a die for each section); the tank never strikes back; a tank still standing is left there and the men stay back beside it (`handToHand` in sim.js). How to play says so
- Steve: the ambush ring should not be plain orange, but orange dashes and a red pulsing circle; then "show both". Now both at once: the orange dashes stay still, a thin solid red circle just outside them pulses (`markAmbush`, `pulseAmbush`)
- Steve: weird hand to hand in the Winter War: the attackers don't go into the target's field but fight from a distance, with Molotovs or against infantry. On the table an attacker only moved into the field if it won, and then at once; one beaten off, wiped out, or (now) leaving a tank standing fought from its own field. Now every attacker runs in among them (`runInToFight` in board3d.js: 0.3 of a field inside the field charged, over the hedge if there is one), the first blow waits until it gets there (`chargeRun`, half a second a field), it stays there for the whole fight, then goes on into the field if it won or back to its own if not. The lunge works from where it really is
- Steve: an MG going into ambush will face the closest enemy. An MG team lying in ambush (picked, after its move, or by the computer) turns to the nearest enemy on the table (`faceNearestEnemy` in sim.js), until it fires or moves
- Steve: do units who can't start hand to hand, like MGs, still fight back like one regular section? Yes, unchanged: every defender in the field strikes back with a die for each base it has (a team, the captain or a tank has one), 3+ (elite 2+, shaken 4+), and is hit last
- Assumptions: "show both" means both rings together, not taking turns; "closest enemy" is any enemy on the table, seen or not. Tests: the new checks (`node tools/test.js "2026-11-22"`) and the full run; no balance runs, screenshot or browser check (Steve)

## 344. Long charges fought where they end; every piece faces its nearest enemy after a move (v230)

- Steve: (of the hand-to-hand fix) are you sure? This was over 3 or 4 squares. The Finns on skis charge 3 or 4 fields; the blows used to start at once, while the men were still where they set off. Since v229 the first blow waits for them to get there (half a second a field, `chargeRun`). Also fixed now: a long charge that was beaten off (or left a tank standing) had no way across the fields on the table, so it glided straight over them, hedges and all; it now runs field by field to where it fought from (`chargeAlong` in sim.js sets its trail)
- Steve: all pieces should face their nearest enemy after a move. Men on foot now turn to their nearest enemy after every move (charging, moving within a field, falling back) and when lying in ambush (`faceNearestEnemy`), as tanks already did; both use `nearestEnemy` in sim.js: the nearest it can see, or with nobody in sight the nearest on the table (tanks used to face the enemy's side then)
- Assumptions: anti-tank guns and the 88 keep their own aiming rules (they face out of their square). Tests: the new checks and the full run; no balance runs, screenshot or browser check (Steve)

## 345. Hand to hand right up against each other (v231)

- Steve: so all hand to hand should happen with both pieces right next to each other. Yes: the attacker used to stop 0.3 of a field inside the field it charged, wherever the other side stood in it. It now runs right up to them: its middle just short of theirs (the middle of all the defenders), coming at them from its place in the field it charged from, the two touching (`fightSpot` in board3d.js; `CHARGE_REACH`: 0.22 of a field from a platoon's or a tank's middle to its edge, 0.13 for a team or the captain). With nobody left on the table to run up to it still stops just inside the field
- Assumptions: none. Tests: only the hand-to-hand checks (`node tools/test.js "2026-11-22"`), as it changes only the table, not the rules; no balance runs, screenshot or browser check (Steve)

## 346. The other side's guns can be looked at (v232)

- Steve: allow highlighting on the opponent's artillery and mortars, like their other pieces, to see if they have fired this turn, and their stats. A click on one (the bomber too) hops it, rings it in white and shows its card: rounds left, dice, and Ready, Fired this round, Held fire this round or No rounds; no buttons. Works in the computer's turn too, and for either side's when two robots play (`lookAtGun` in main.js, `inspectGun`, `chosenGun` and `gunState` in ui.js, `gunRings` in board3d.js)
- Fixed on the way: a gun that held fire no longer says it fired (`st.fired` is 'held' then), and your own gun says Ready between your tokens, as pieces do
- Assumptions: their bomber as well; the compass isn't shown for theirs. Tests: only the gun checks (Steve: no full run, that comes later); no balance runs, screenshot or browser check

## 347. An umbrella for taking cover (v233)

- Steve: the take cover icon on the pieces' pop-up is missing; make it an umbrella? The steel helmet is a newer emoji that doesn't always show. Now ☂️ on the Take cover button, on the Taking cover badge (menu and card) and in How to play; the helmet by Pieces in How to play is 👥
- Assumptions: the ambush trap icon, as new as the helmet, is left as it is. Tests: only the badge and script checks; no screenshot or browser check (Steve)

## 348. A red and yellow striped, pulsing ambush circle (v234)

- Steve: ambush is not a red yellow striped pulsing circle yet. It was two rings since v229 (still orange dashes, a thin red circle pulsing outside them). Now one thicker circle of 16 red and yellow stripes, the whole of it pulsing, a little faster and further than before (`stripedRing`, `markAmbush`, `pulseAmbush` in board3d.js); its colours aren't dulled by the table's lighting
- Assumptions: both sides' the same. Tests: only the ambush circle's and the script checks; no screenshot or browser check (Steve)

## 349. The Puma's turret forward (v235)

- Steve: bring the turret on the Puma forward like it had in real life. It sat a little behind the middle of the hull; it is now forward of the middle, with the long engine deck behind it. The muzzle stays where it was, a little past the nose as on the real one, so more of the gun is over the hull (`puma` in models.js)
- Assumptions: how far, from the real one's proportions; still a little behind the Sd.Kfz. 231's, as Steve asked then. Tests: only the script check; no screenshot or browser check (Steve)

## 350. The attackers lose at once when they truly can't win (v236)

- Steve: no anti-tank left plus no goal-capturing pieces (is it only an infantry squad or the captain?); but on Crossroads, as the Americans, the game did not end. Yes, only a rifle platoon or the captain takes the goal. It ended only at a round's end, only with a German tank or armoured car left, and only with every shell gone; so a dead Puma or a spare mortar round kept it going. Asked when to lose, Steve picked: **only if you truly can't win**, at once
- Now (`beyondHarm`, `canDestroy`, `attackFailed` in sim.js): no one to take the goal (where there is one), no reinforcements or crate to come, and a German piece nothing left could ever destroy. Machine guns hurt an armoured car; the sniper only pins a crewed gun; one mortar round can't kill a tank that isn't shaken, two can; riflemen can storm a bunker. Looked at before every token. The Germans' holding out (v194) is now only for a person playing them: against a robot, an American tank they can't hurt may go on and win
- Assumptions: each German piece is judged on its own (one artillery round counts as able to destroy any of them, however many are left). As before, it isn't used when a person plays the Germans, two humans included: they must destroy every American. Tests: the new check and those that draw tokens or end rounds; no balance run, screenshot or browser check (Steve)

## 351. Take cover on its own token; the machine gun's dice checked (v237)

- Steve: take cover is always an option (holding the goal, say). Any piece that could take cover under fire can now do it as its move, without being fired on: ☂️ Take cover in its pop-up menu, between Ambush and Skip turn. It uses the token; +2 to hit it until the round ends; the captain can get it up, as ever. Not tanks, bunkers or men aboard, nor a piece that has moved (`canTakeCover`, `actTakeCover` in sim.js)
- The computer too, both sides: a platoon or the captain holding the goal, with no shot and nothing better to do, takes cover if an enemy could fire on it, rather than a Hail Mary or an ambush (`computerCoversGoal`)
- Steve: I think the German MG shot 6 dice. Checked: every German MG (MG 42, MG 34, the MG bunker) rolls 5. A Hail Mary (7 or more needed) that throws a 6 throws that die again, so 6 dice can lie on the table; nothing to fix. The MP 40 section rolls 6 (two bases of three), as set
- Assumptions: "always" means on its own token; under fire, a piece that has already moved still can't. The captain taking cover gives up his rallies. Tests: only the new checks, `node tools/test.js "2026-11-24"` (3 pass); no full run, balance run, screenshot or browser check (Steve)

## 352. Nothing over the red score bubbles (v238)

- Steve: sometimes the grey info box for a piece obscures the red boxes showing the shooting opportunity. Three boxes could, so all three are fixed:
  - The grey word bubble over the computer's piece ("MG 42 Team · Fires on ..."): drawn over the red bubbles, and they took no notice of it. It is now placed first, hangs below its piece if over it would hide a target's cross-hair, and the red bubbles keep clear of it and of the tags over the dice (`computerMoveMark`, `spriteBox`, `diceTagBoxes`, `buildMarks` in board3d.js; `others` in `Labels.place`)
  - The piece's pop-up menu: a small red bubble counted for less than a big lit field, so with lit fields all round it could cover one. Any red bubble, target or piece to rally now counts for far more (`MENU_WEIGHT` in ui.js)
  - The box shown on hover: it took no notice of the computer's targets. The menu and the hover box now keep clear of every red bubble on the table, and move if one comes up under them (`keepMenuClear`, `redBubbleRects` in ui.js; `clearRedBubbles`, `placeTip` in main.js)
- Assumptions: which box he meant (the grey one over the computer's piece first; the pop-up menu and the hover box got the fix too). Tests: the new check and those on bubbles, menus and hover; no full run, screenshot or browser check (Steve)

## 353. An ambush stops a piece only by killing it (v239)

- Steve: a piece subject to ambush should continue its move or shoot if it survives. Until now a piece shaken or losing a section stopped in the field where it was seen. Now only being wiped out stops it: it carries on with its move, its charge (into hand to hand too) or its shot, both sides (`springAmbushes`, `followRoute` in sim.js). Being shaken still counts as ever: one more needed for the shot after the move, and in hand to hand
- Assumptions: shaken on the way, it goes as far as it set out to, not half as far; a charge into the enemy still goes in to fight. Tests: the ambush and wire checks only, three changed and one new; no full run, balance run, screenshot or browser check (Steve)

## 354. Men face only enemies they can shoot at (v240)

- Steve: when turning to face the closest target, men do not face a tank (unless they are an anti-tank gun, Molotovs, a bazooka and so on); they only face enemies they can shoot at. Men turning after a move, or into ambush, now look only at enemies their weapons can hurt, or a tank if they carry Molotovs (`worthFacing`, `weaponsHurt` in sim.js, the second shared with `targets`). A machine gun faces an armoured car, as it can hurt one; riflemen don't
- Assumptions: the nearest such enemy in sight, or with none in sight the nearest on the table, as before; with none at all, they face the enemy's side after a move. Tanks are unchanged: they still face the nearest enemy of any kind. Tests: the new check and those on facing and targets; no full run, screenshot or browser check (Steve)

## 355. The defenders win at once when the attackers can't hurt them (v241)

- Steve, in the Winter War as the Finns: I've got a tank left, he's only got infantry; surely I've won, he's got nothing to destroy it with. The game went on: a person playing the Germans (or the Finns) had to destroy every piece of the other side (his rule of 2026-11-06, kept in v236). Asked, Steve picked: win at once, in every battle
- Now the v236 check (`beyondHarm` in sim.js) is used whoever commands either side, two humans included: no one of theirs to take the goal (where there is one), nothing still to come, and a piece of yours nothing they have left, shells and bombers included, could ever destroy. Looked at before every token. The two humans' end screen names the 'de' side by its own name (the Finns win, not the Germans)
- Assumptions: as before, each of your pieces is judged on its own, and one Soviet mortar round can't kill a tank, two can. Tests: the changed and new checks, filtered runs (German, win, two humans, Winter, the 2026-11-23 check) all pass; no full run, balance run, screenshot or browser check (Steve)

## 356. A piece's card says what marks it out (v242)

- Steve: is the Stuart the same as the Sherman 75mm? (the same dice and armour, but a small gun and fast). Then: put the markers (small gun, fast and so on) at the bottom of each piece's card, and drop "hedge cutters": every tank drives through hedges
- Now `traitLines` in sim.js gives one line for each marker in PIECES: small gun (needs 1 more to hit a tank), fast or slow (fields more or fewer on a Move & shoot or a Charge), extra MG turrets (their own shot, with their dice), armoured car (what wheels mean), long (3 × 2 areas). The card (ui.js) shows them at the very bottom, under the buttons, small and grey above a thin line; a piece with none shows nothing. "· hedge cutters" is gone from the line under the name
- Assumptions: armour stays where it was on the card (🛡️ Armour +N), not repeated; the bazooka and Panzerschreck teams say fast too (they have the same extra field); skis are left out (not a PIECES marker). Tests: the new check and those on the card and cutters pass; no full run, screenshot or browser check (Steve)

## 357. The anti-tank guns lie in ambush by themselves after moving (v243)

- Steve: does it make sense that if the PaK 40 moves it always ambushes? (it can't fire after moving, so the ambush is all it can do; the MG team already does it by itself). Asked, he picked yes, always, both sides; then, asked which others: the PaK, the Bofors and the 88
- Now `movesThenAmbushes` in sim.js takes in every `atGun` piece (the PaK 40, the Finns' Bofors 37 mm, the 8.8 cm Flak), so after its move (the PaK and the Bofors within their field or across a village) or the 88's turn it lies in ambush there and then, the token over, "and lies in ambush" in the report. Their cards say so ("After moving…", the 88 "After turning…"); How to play says so under Ambush and Sharing a field
- Assumptions: no "No ambush" choice is left for them (as with the MG team); bunkers and everything else are unchanged. Tests: two PaK checks changed to the new rule, a new check for all three guns; filtered runs (ambush, PaK, 88, machine-gun, computer, help) pass; no full run, balance run, screenshot or browser check (Steve)

## 358. Skip turn only when there's nothing better (v244)

- Steve: is Skip turn pointless? Don't we always really want to ambush or take cover? I think if ambush or take cover are an option, Skip turn can go, except for those with limited shots: bomber, artillery, mortar
- Now a piece's menu (and its card) shows ⏭️ Skip turn only when it could skip and can neither lie in ambush nor take cover (`offersSkip` in sim.js): a captain part way through his rallies after a charge, say. The mortars, artillery and bomber keep their Skip turn on their own card. The robots are unchanged. How to play and the hint under the board say Ambush or Take cover instead
- Assumptions: Skip turn is hidden, not greyed out, when it isn't on offer; staying hidden from enemy ambushes (the one thing Skip did that Ambush doesn't) is given up, as Steve chose. tools/check-page.js passes a piece with Ambush when there's no Skip turn. Tests: a new check; filtered runs (Skip, captain, menu, help, token, ambush, PaK) pass; no full run, balance run, screenshot or browser check (Steve)

## 359. Real tank tracks, heard only while a tank drives (v245)

- Steve: can you access the mp3 sound on the desktop (a tank track rattle); use it for the Hedgerow tanks; play it only long enough for the movement we need
- Now the recording is `assets/audio/tracks.mp3` (`tracks` in sound.js's FILES). The table asks every frame whether any tank is driving (`tankDriving` in board3d.js, which `Sound.tanksDriving` hears): the first tank to set off starts the engine rumble and the tracks, looped from a random point; once the last one stops it all dies away in a third of a second. A tank stopped by a mine where it started gets a short burst (1.2 s). The made-up clanking stays only until the file has loaded
- Assumptions: turning on the spot is silent (only driving across the table counts); lorries stay silent as before; several tanks moving at once share one sound; the recording's source is a guess from its file name (Pixabay), noted in assets/audio/CREDITS.md. Tests: a new check, then the quick checks; no balance run, screenshot or browser check (a sound change)

## 360. The sniper: one bang and its echo (v246)

- Steve: can we make the sniper sound one "bang" shot with shot echo, not several sounds like a sub MG
- Now `fireSound` in sim.js gives the sniper team its own sound, 'sniper' (in hand to hand too), and `sniper` in sound.js plays one rifle recording, a little louder and deeper, then the same take twice more, fainter and duller each time (0.34 s and 0.78 s later), as the echo off the hedges. It ignores how many bases fire
- Assumptions: the tracers on the table are unchanged (only the sound); the shot landing still sounds as before. Tests: a new check; filtered runs (sound, sniper, echo, heard) pass; no full run, balance run, screenshot or browser check

## 361. The sniper's shot rings on instead of echoing (v247)

- Steve: not so much an echo as a single shot can ring on for a bit
- Now the shot plays once and goes on into a ringing tail (`ringTail` in sound.js, through a convolver): noise that dies away over about 2.2 seconds, getting duller as it fades, at a little over half the shot's loudness (`SNIPER_RING`). The two repeats are gone
- Assumptions: the ring is made in code, not a recording; only the sniper rings on. Tests: the sniper check changed (one start, a ring that dies away); no full run, balance run, screenshot or browser check

## 362. Fast graphics for slower machines (v248)

- Steve: is there anything else the game is lacking in performance or features? Then: it still performed very poorly on my Dell Chromebook type low-power laptop with no GPU and (I think) a 4K screen; it's got to work well on lower-performance devices
- Measured first (a headless browser drawing in software, as a machine with no graphics chip does): about 630 draw calls and 250,000 triangles a frame; the pieces alone were 305 meshes, 293 of them casting shadows, so every frame with something moving drew most of the table twice; a 4096 × 4096 soft shadow; smooth (PBR) surfaces lit at every pixel; up to 4 million pixels
- Now two tiers (`GRAPHICS` in data.js). Detailed is as before. Fast: at most 1.2 million pixels (floor 0.7 million), never finer than 1 to 1, no edge smoothing, a 1024 shadow with plain edges, the men cast no shadow (tanks, lorries, guns and bunkers still do: 293 shadow casters down to 75 on the opening map), and every surface swapped for a plain matt one lit at its corners (`matchMaterials` in board3d.js, each made once and shared). In software drawing Fast drew about twice the frames of Detailed
- The game picks the tier by itself the first time (`graphicsGuess`: Fast on a Chromebook, on 4 cores or fewer, or on a software or small graphics chip such as Intel HD/UHD, Mali, Adreno); if Detailed is still slow at its pixel floor it drops to Fast by itself. A new **⚡ Fast / ✨ Detailed** button beside the sound button swaps them at once (edge smoothing only changes on the next visit); the choice is remembered on that computer
- Assumptions: Fast looks flatter (no shine) and men have no shadows; the battle is not saved yet, so nothing reloads the page. Not done (possible next steps): merging each piece's meshes into fewer draw calls, and a build step that shrinks the scripts. Tests: a new check; the full quick run; a screenshot of Fast in a headless browser; no balance run, and no tools/check-page.js (the local web server it needs wasn't allowed in this session)

## 363. Hills: four looks to pick from (tools page, no game change)

- Steve: would hills work in Hedgerow? Raised ground, or would it obscure too much of the map?
- Worked out first: the camera looks down at about 53°, so a hill hides ground behind it only where its back slope is steeper than that. A smooth hill hides nothing, even one four times a hedge's height; the real problem is the other way round, a low hill hardly shows from up there
- New page `tools/hill-variants.html`: the same 4 by 3 fields of bocage four times, from the game's camera, with Americans on the top, a Sherman at the near foot, and Germans and a Panzer IV just behind: A a gentle rise as high as a hedge, shaded; B stepped like foam, two flat levels on the field edges (each field level 0, 1 or 2); C a tall hill, four times as high; D the gentle rise with painted contour lines
- Assumptions: the shading is stronger than the game's lamp would give, so low hills show; the hedges ride over the ground. Not done: any rules (high ground seeing over hedges, shooting down), until Steve picks a look. Tests: none (a look-only page); a screenshot from a visible browser opened from the file, as the local web server wasn't allowed
- Steve: how would it affect gameplay? Then: store this as a to-do, with the screenshot and the ideas. The picture is `screenshots/hill-variants.png`; the rule ideas are in the to-do list (`Direction_next.md` in C:\DEV\Claude, "Hedgerow: hills")

## 364. The piece's card: New game never covered, the facts in columns (v251)

- Steve: on the bottom row the selected piece's picture overlaps the New game button; there is plenty of space to wrap the info about every piece without running it all in one long line
- The four buttons by the title (⚡, 🔊, How to play, New game) were wider than the 240px name block, so New game ran under the card's picture. Now the buttons stay on one row and set that block's width (about 300px), so nothing can cover them
- The card's facts (men, dice, armour, ambush, where it is) flow down into side-by-side columns, each fact wrapping in its own column, and the markers at the bottom (Fast and so on) wrap the same way; the state (Ready, Moved, Shaken) sits beside the piece's name. The action buttons stack three to a column, so the facts get the width. On a screen under 1450px wide the picture, hint and round lettering are smaller so the buttons stay in view
- Assumptions: on a 1600px screen every piece now fits with no scrolling; on 1280px the card is one column and can still scroll for the longest pieces. Tests: a new check, the two card checks updated, card/panel/Fast runs pass; a screenshot from a visible browser; no full run, balance run or tools/check-page.js

## 365. How to play cut to short bullets (v252)

- Steve: the How to play rules are a massive wall of text; reduce it to short bullets, maybe a quarter of the size. Keep all the icons
- All three tabs are now short bullets under a heading with its icon, in three columns (two on a narrow screen): about 6,770 words down to about 1,520. The type starts at 16 px (was 12.5) and shrinks only if it has to (`fitHelp` in main.js)
- Assumptions: the rules themselves are unchanged; the finest details (exact sight lines past corners, what every piece looks like, each battle's full list of pieces) are left out, as the cards, red labels and green bars show them in play. The long text is in git at v251
- Tests: a new check keeps each tab short; fits with no scrolling at 1600 × 950, 1366 × 768 and 1280 × 640 in a visible browser; no balance run or tools/check-page.js


## 366. Faster drawing: every plain colour of a piece drawn in one go (v253)

- Steve asked how well Hedgerow would work as a phone game (it would have to pan and zoom; the Chromebook is still slow; how would shots across the screen work, like the mortars). Claude's view: workable in landscape on a tablet or a good phone, a big job (touch in place of hover, a phone layout, a camera that pulls back for each long shot), and faster drawing helps everywhere. Steve picked faster drawing first
- Measured first, two robots playing, Fast, the processor slowed four times as a stand-in for the Chromebook: about 810 draw calls a frame, three quarters of the time spent in three.js handing them to the graphics card
- Now `Models.mergeParts` first puts every plainly painted part of a model, whatever its colour, into one mesh (`paintParts`): each part's colour, roughness and metalness go on its points, and one shared white material reads them (`paintMaterial`, `finishOnPoints`). Parts with a picture on them, see-through, glowing, decals and kept parts (markers, the elite band) stay as they were. A moved piece's tint (light green or grey) goes onto the points too (`tintPoints` in board3d.js)
- Result: draw calls 810 down to about 414, the time in a frame 24 down to 16 ms, about 39 to 58 frames a second in the same test. The piece pictures come out pixel for pixel as before, except the gun bunker, whose mirrored wall now shows its outside (it showed its inside before)
- Assumptions: the whole table goes through the same merge (fields, houses, hedges), as it already went through mergeParts
- Tests: a new check (painted parts); tools/check-page.js stops at "de fires: other player asked" (waiting for Take cover), on v252 as well, so not from this change; no balance run (no rule changed)

## 367. The phone version, layer 1: drag, pinch, tap twice, a slim bar (v254, hedgerow-mobile)

- Steve: start layer 1 of the phone list, in a new repo, as he doesn't want to change the PC version. He picked the name hedgerow-mobile, GitHub with Pages, and a copy with its history linked to the PC version (the `pc` remote, fetch only)
- Drag with one finger to move about the table, pinch to zoom (up to 4 times), ⤢ Whole board to glide back out; on a computer the mouse drags and the wheel zooms (`js/touch.js`, zoom and pan in board3d.js)
- A finger can't hover: the first tap on an order (a field to go to, a target, a rally, where the guns fire) shows it as a pointer would, with "Tap again to do it"; the second tap does it. Picking or looking at a piece is still one tap. A mouse click acts at once as before
- A phone held sideways: a slim bar along the bottom (buttons, hint, tokens, round); the card floats over the table on the side away from the piece picked, its facts and buttons a tap away; finger-sized menu buttons; ✕ Cancel in place of Esc, and the hint says tap; held upright it asks to be turned; Start goes full screen where the browser allows; phones start on Fast graphics
- Assumptions: the two-tap rule covers every order on the table; menus step out of the way during a drag and come back by the piece; the stacked layout for narrow screens is kept for tall ones only
- Tests: three new checks (fingers, the camera's limits, two taps and words); tried in a visible browser as a phone (844 × 390, touch) and as a computer (1366 × 768, mouse); no balance run (no rule changed)

## 368. The phone version, layer 1 finished: the camera follows long shots, closes in on a pick, short hints (v255)

- Steve: carry on with the rest of layer 1
- Zoomed in, a shot whose shooter or target is out of sight pulls the camera back just far enough to show both (mortars, artillery and the warship from off the board too; a bomber pass shows the whole board), then it glides back to where you were once the shots and dice are down. The computer's aim is framed the same way as it shows. A drag, a pinch or Whole board cancels the going back
- Picking one of your pieces with a finger closes the camera in on it (1.8 times the whole board, or nearer if already nearer), and its menu comes back by it once the camera is there
- The hint on a touch screen is short (one line on a phone): "Your token: tap a piece to give it its move", "Tap a lit field twice to go (red: Move & shoot), or a red target to shoot" and so on
- Assumptions: no edge arrow for the guns off the board, as the pull-back shows the gun itself; a mouse click never zooms in on a pick
- Speed, as a phone with the processor slowed 6 times (Fast): about 36 frames a second, 386 draw calls
- Tests: a new check (framing, going back, closing in), the hint check now covers every order; tried in a visible browser as a phone: the pick zoom with its menu, and a robot game zoomed into a corner (pulled back to 1.2 for a shot, back to 3.5 after)

## 369. The phone version: token and dice on the screen, close-ups, a list of battles, the card by the token (v256)

- Steve, in many short messages: remove the timer token and I go, you go; each token drawn zooms right out and lands bottom left or right of the screen for its player, not on the table; the dice land on the shooter's side of the screen in upright rows; New game a scrolling list of big pictures with four points and a Start each, left player and right player Human or Computer down the sides; more table round the board (about 5 fields each side, 4 top and bottom) to drag over, never losing a corner of the board; close in on the target just before a shot lands (a mortar or artillery mission: every piece hit), follow the bomber; no tapping twice to move; Kursk's rocket lorry named Katyusha (both versions); no rings round pieces that have moved; the piece's dialog at the bottom of its side, no Cancel or Whole board buttons; no grey word bubble; the computer's turn closed in on as yours is (its piece, then its target); the card holds Ambush, Take cover and so on, not Charge, Move & shoot or Shoot; a tap on nothing lets go; no boxes describing each field; no 📍 line on the card
- Done: the timer and I go, you go gone from New game and How to play (always a blind draw; Sim keeps both for merging the PC version); `js/hud.js` puts the drawn token (big, flying from the bar and turning over) in the bottom corner on its side, and each side's dice in upright rows of six above it with their tag (a mission one row a piece); every token drawn glides to the whole board; the table is bigger and the view can be dragged over 5 fields each side and 4 top and bottom, a quarter of the screen always on the board (`within`, `clampLook`, `seenFrom` in board3d.js); every shot is closed in on (2.4 times) 0.55 s before it lands, a mission framed whole, then back (`focusOnShots`, `moveFocus`); the camera follows the bomber at 2.2 times; the computer's pick and then its target are closed in on (`closeInOnComputer`, `frameAim`); one tap does an order (only the bomber still shows its line first); New game rewritten (`levelRow`, `modeFor`, LEVEL_BULLETS in data.js, players remembered as left and right); no menu by a piece: its card sits at the bottom of the screen on its side beside the token, its buttons always showing (CARD_ACTIONS), its facts a tap away; the Take cover question sits there too; a tap on nothing lets go (`letGo`)
- Assumptions (Claude): Human or Computer is by side of the screen, so at Stalingrad (seen from the far side) the left player commands the Germans; a battle's `player` no longer picks the sides; guns that can't fire lost their grey ring too; the gun card lost its Fire button (picking a gun lights its targets); the bomber keeps its tap-to-see-the-line, as a finger can't hover; the hover-box code stays in main.js (unused) to keep merges from the PC version easy
- Tests: the phone checks rewritten and three new ones (no timer, New game, the screen's token and dice, cards and rings); all pass. Tried as a phone (844 × 390, touch) in a visible browser: New game, two robots (close-ups, dice), a human pick, a move with one tap. No balance run or tools/check-page.js (its selectors updated). Screenshots 166

## 370. New game: each player's token and country, a full-width Start, a click on picking a battle; a new token lets go; token top, card far bottom (v257)

- Steve: under Left and Right player show each army's round token with its country printed below it; take the "Soviets (left) v Finns (right)" line off the battle; picking a battle clicks like picking a piece; Start can be the full width under the four points; when a move is done and a new token is drawn, nothing stays picked (the last piece's card goes); the player's token top right, the dialog far bottom left or right; the shooting info (the dice and their tag) up under the player's token, top right or left
- Done: `#left-army` and `#right-army` under the player buttons show the picked battle's armies (`armiesOf` now gives us, uk, su, de or fi, turned round at Stalingrad; `showArmies`; `UI.TOKEN` shared; `ARMY_COUNTRY` in data.js); the armies line gone from each battle; a tap on a battle plays the `select` click; Start fills the width; `drawNext` calls `letGo()` on every token, so the piece or gun picked is let go and its card closes; the drawn token now sits in the top corner, its side's dice and their tag hanging just below it, and the card (and the Take cover question) in the far bottom corner on the piece's side
- Assumptions (Claude): the countries read United States, Britain, Soviet Union, Germany and Finland; the Human and Computer buttons stay silent; "top right" read as the top corner on that player's side (left for the left player), as the token has always been on its own side
- Tests: a new check (tokens and countries, no armies line, the click, full-width Start, letting go on a draw); all pass. Looked at in a visible browser on a phone (844 × 390) and a wide screen. Screenshots 167

## 371. Basic training: a tutorial battle, the first of the campaign (v258)

- Steve: make a new basic bocage tutorial level, the first level; it is locked to a human USA against the German computer, and teaches all the basics
- Done: a new map `tutorial` ("Basic training", 1 June 1944, hedgerows in Devon before D-Day), first in CAMPAIGN; the same board every time (`seed: 1944`, Sim.newGame takes a map's own seed), more gaps in the hedges and no wire; the Americans with two platoons, the captain, a Sherman and a bazooka against an MG 42 dug in at Saint-Fromond, a platoon and a Panzer IV; only the American mortars (two rounds) fire. New game: `map.locked` sets Human left and Computer right (`playersFor`; the buttons can't be changed). `js/tutorial.js`: twelve lessons in a box at the top of the screen, each when the game gets to it (welcome, the bag, pick, move, the computer's go, cover, shooting, dice, the card's buttons, mortars, charges, how to win); a lesson to read holds the next token until Got it, one to do goes once done (or Skip); tips once each: shaken (rally with the captain), a German tank near (bazooka or Sherman), and two urgent ones that come over a lesson because the game waits on them: the Take cover question, and a token only the mortars can use. The box lets taps through to the table, only its button takes them. Its picture made with tools/map-pictures.js (which now backs out to the whole board first)
- Assumptions (Claude): the board, the pieces, the date and place, the lesson words and order; no German captain (nobody rallies the Germans while you learn), no German guns or bombers; after it the campaign goes on to the beach
- Tests: a new check (first in the campaign, locked players, the same board, the pieces, the guns, the lessons in order, the tips, the box, the robot wins it 7+ times in 10); the campaign and every-map checks allow for it; all pass. Played through as a phone in a visible browser: every lesson came up in turn. Screenshots 168

## 372. A battle tapped glides to the middle of the list (v259)

- Steve: selecting a battle's picture should scroll it into the centre of the view
- Done: a tap anywhere on a battle in New game now slides it to the middle of the list (`lightLevel(true, true)`: `scrollIntoView` with `block: 'center'`, smooth); opening New game still jumps straight to the battle picked
- Assumptions (Claude): the whole battle row, not just its picture, does it; it slides rather than jumps so you can see where it went
- Tests: the New game check now also checks the tap scrolls to the middle; it passes. No screenshot (a scroll doesn't show in one)

## 373. A computer's Move & shoot: the move first, then its aim (v260)

- Steve: when a computer piece moves we saw its move before the camera went to the piece it shoots at; he wants the piece to move with the camera on it, then its aim to show, then the red target on the target
- Done: a computer Move & shoot holds its aim (`aimHeld`) while the piece moves: the camera glides with the piece (`arriveThenAim`), and once it is there (COMPUTER_ARRIVES and anything still landing) the aim shows (`showHeldAim`): the red target and score, the camera going over to the target (`frameAim`), then the shot as before
- Assumptions (Claude): the camera goes to where the piece ends up, as close as on a pick; a shot without a move is unchanged
- Tests: a new check (the aim waits, the camera goes with the piece, then the aim shows; cleared on a new game); all pass. Two computers played 80 seconds as a phone in a visible browser: a Sherman moved and fired with no errors

## 374. The piece card on a phone: tall and thin (v260)

- Steve: the info box for each piece is too wide; make it taller and thinner by reorganising its content
- Done: on a phone held sideways the card is at most 215 px wide (was 330): the name with its state (Ready, Moved…) under it beside the picture, one fact a line, the markers one a line, one button a row; it stays clear of the token at the top
- Assumptions (Claude): only the phone layout (the wide-screen card sits in the bottom bar, where wide fits); 215 px is Claude's
- Tests: a new check (width, one column of facts, one button a row, state under the name); all pass. Looked at as a phone in a visible browser (a platoon, the captain, a Sherman, a Panzer IV, the .50 cal)

## 375. "In ambush" on the table (v262)

- Steve: when a unit ends in ambush, we need to see it say "in ambush"
- Done: every way into ambush (the card's Ambush, an MG team or anti-tank gun after moving, the computer's PaK, 88 and last resort) now goes through one `layAmbush` in sim.js, which puts "In ambush" on the table: yellow words rising off the piece for 2.6 s, riding with it if it is still on its way (`say` fx, `sayOver` and `liveCentre` in board3d.js)
- Assumptions (Claude): yellow, to go with the red and yellow ambush ring; either side's pieces
- Tests: a new check; the ambush checks pass

## 376. Closed in on with the mouse too; the camera follows a piece that moves (v262)

- Steve: playing the phone version on a computer, the camera must close in on each piece as it is picked, and follow a piece as it moves
- Done: a pick with the mouse closes in as a finger's does (`zoomToPick`). A piece of yours or the computer's that moves to another field is followed by the camera, field by field, until it stops (`followIfMoved` in main.js, `followPiece`, `followMover` in board3d.js); a shot shown close up takes the camera meanwhile; a drag, pinch or Whole board stops it; the computer's aim takes over from it
- Assumptions (Claude): followed as close as on a pick (1.8); a move within its own field isn't followed
- Tests: a new check; all pass

## 377. The phone version on a computer plays as on a phone (v262)

- Steve: on a desktop the phone version should play just like on a phone, the bottom bar and all, so he can give good feedback
- Done: on a computer `index.html` opens `phone.html`: the game in a phone held sideways (844 × 390, like an iPhone 14) in a black case, as big as the window allows. Inside it (`?phone`) the game lays itself out as on that phone, the hints are for fingers, the bomber asks twice, and graphics start on Fast with their own remembered choice. "Play in the whole window" (bottom right) opens `index.html?desktop`; the test tools use `?desktop`
- Assumptions (Claude): an iPhone 14's size; not on a touch screen or in a window already that short
- Tests: a new check; two screenshots (169)

## 378. Rings go with the piece (v262)

- Steve: the picked piece's ring and the ambush ring appear where a piece is going before it gets there
- Done: the white ring of a picked piece, the green ring of a ready one and the ambush ring are put under the piece where it is drawn, every frame (`ringOnPiece`, `keepRingsOnPieces` in board3d.js)
- Tests: a new check; all pass

## 379. Words on the table for what can't be seen (v263)

- Steve: show text when a piece takes cover, skips its go (especially the computer's) or does anything else that isn't obvious
- Done: "Takes cover", "Skips its go", "Holds fire", "Stuck in the wire" and "Turns, in ambush" rise off the piece, either side's, as "In ambush" does; a gun off the board says "Hold fire", the bomber "Stays away" (`says`, `gunSays` in sim.js; `sayingSpot`, `bringIntoView` in board3d.js). Under fire, "Takes cover" goes higher, clear of the shot's own words. The next token waits until they have been read (`wordsLeft`)
- Assumptions (Claude): a move and a shot are plain to see, so they get no words; a captain who moved or rallied and then stops hasn't skipped
- The sound for a rally: see 384

## 380. Men heard running (v263)

- Steve: some sounds are missing, the infantry walking he thinks
- Found: the old sound was made up, mostly a deep thud a phone's speaker can't play (heard for 3% of the time above 500 Hz, against a rifle's 20%), over in about a second, and not played at all for a move inside a field
- Done: recorded boots on gravel and stone (CC0), a few men out of step, for exactly as long as any men are moving (`menRunning` in board3d.js and sound.js), about as loud as a rifle

## 381. The camera the same for both sides (v263)

- Steve: the camera movement is still not right and seems inconsistent between player and enemy
- Found: your piece was left 0.7 s after its order, often before it got there, the computer's after 2.6 s; a computer's shot had its target looked at first, yours didn't; how near it went depended on where it had been before; after an ambush on the way it went back to where the piece had been
- Done: one set of steps for both. Pick: close in. Move: go with the piece until it has arrived, and 0.7 s more. Shot: over to the target first, then fire, then in on the hit. Then the whole board. One closeness (`ZOOM.pick`, or nearer if you pinched in), one way in (`closeInOn`), one wait at the end (`whenSeen`); it sets off and stops gently (`ease`)
- Assumptions (Claude): a gun off the board isn't closed in on when the computer picks it, as yours isn't (you need to see the targets); if your piece has more to do after a shot, the camera comes back to it

## 382. City walls that flashed as the table was dragged (v263)

- Steve: in Paris and Stalingrad the cover's top edges glitch and flash while panning
- Found: in Stalingrad parts sat in the very same place (soot on a pier, a wall's end on its last bay, a corner on a wall); in both the camera told close surfaces apart too coarsely; and Fast drew thin edges without smoothing at 1 pixel to a point
- Done: those parts stand out by a hair (`PROUD`), the camera's nearest distance is 1 field (`NEAREST`), and Fast in the phone version smooths edges and draws up to 2 pixels to a point within the same budget of pixels. Pixels that flash in a tiny pan: Paris 11,212 to 37, Stalingrad 1,986 to 11
- Tests for 379–382: five new checks; all pass. Played in a visible browser with both sides' camera logged. No balance run. Speed on a real phone not checked. Screenshots 170

## 383. The tutorial's words shorter and right (v264)

- Steve: show him the tutorial text, as some is wrong; then: change it, but shorter
- Done: every lesson and tip rewritten shorter. Put right: the mortars have a token too; a hit on a shaken piece always knocks something out; an ambush also fires at a German that shoots; tanks can't take cover; mortars need a German your men can see; red stripes (not red fields) are a Move & shoot; taking cover under fire only ever costs this round's go; a tank has no weaker side; the captain reaches three fields, and a shaken piece can rally itself
- Tests: one new check (lengths, numbers); all the tutorial's pass

## 384. A whistle for a rally (v265 and v266)

- Steve: a trumpet for a rally; six to choose from were "not right", think of something else; then, from a whistle, shouts, a cheer and drums: "whistle for rally"
- Done: an officer's whistle (CC0), one short blow and one long, on every rally that works, either side's (`Sound.play('rally')` in `startShots`, board3d.js). Men driven back by a tank get no whistle
- Tests: one new check

## 385. A war cry for a charge (v267)

- Steve: let's hear some war cries for the charge; then, of six: the first, "Charge!"
- Done: a crowd of men shouts "Charge!" (CC0) as men run in for hand to hand, either side's (`Sound.play('charge')` in `startShots`, board3d.js). It starts as they set off, before the first blow
- Assumption (Claude): a tank charges without a shout
- Tests: one new check

## 386. The camera looks ahead of a piece, and shows all it can do (v268)

- Steve: pieces always go forward, so don't centre on them: 25% of the screen from their back line, 75% the way they are going; 25% less default zoom; in the top or bottom two rows don't centre either, keep 75% of the screen's height board, not empty table; never closer than shows all of the piece's moves and shots, and after its move just its shots
- Done, for both sides' pieces picked and moving: the piece a quarter in from its own side's edge (`leadFor`); zooms 1.8, 2.4 and 2.2 down to 1.35, 1.8 and 1.65 (`ZOOM`); at most a quarter of the height is bare table, for targets and shots too (`mostlyBoard`, `ZOOM.bare`); the view slides, then backs off, until every move, shot and rally is in the picture (`viewOfPiece`, `slideToShow`, `pastTheEdge` in board3d.js, `inReach` in main.js)
- Assumptions (Claude): a target looked at stays in the middle across the screen; the 25 and 75 give way when a move or shot would be off the screen; the card moved to the other bottom corner, as on the piece's own side it now covered the piece; after a shot the camera comes back to a piece with more to do unless you dragged or pinched (it compared places before, which the new edges would have broken)
- Tests: two new checks; all pass. Played in a visible browser on a phone-sized screen (Hedge country, Stalingrad, Paris): every move and shot of each piece picked was on the screen

## 387. The bomber: drag its line, press Send; the plane slows over each piece (v269)

- Steve: change how the player deploys the bomber and how we focus on its attack, give me options; of four each he picked "Drag the line, then Send" and "Follow, slowing at each bomb"
- Done: the bomber picked, the whole board shows with its line through the middle; one finger (or a tap) lays the line through another field, its direction still the compass's; every piece under it shows the score it needs, yours marked "⚠ yours"; **Send** on its card flies it (`layBombLine`, `underBombLine`, `sendBomber` in main.js, `view.bombAt` in ui.js). The tap twice is gone. The plane slows to about a field a second over each piece it bombs and speeds up between (`flightPlan`, `FLIGHT.slow` in board3d.js), the computer's too
- Assumptions (Claude): the camera goes with the plane only as far as the board's edge; a gun's or the bomber's card stays on its own side, off the enemy
- Tests: two new checks. Flown in a visible browser: five pieces, about 8 seconds

## 388. The tokens fly home to the bar (v269)

- Steve: at a new round the tokens go to the middle of the screen, not the pile
- Found: where the pile is was worked out once, with the camera still close in; by the time they landed it had backed out
- Done: worked out every frame (`underBar`, `moveHoming`)
- Tests: one new check; filmed in a visible browser

## 389. A computer MG 42 moved and did not go into ambush (v269)

- Found: moving to another hedge of its own field was the one move that missed the ambush, and it could even fire after it, which a machine-gun team may not. In 168 robot battles: once in 709 moves
- Done: however a computer's machine-gun team (or crewed gun) moves, it lies in ambush (`computerStep`), and never fires after moving (`shotAfterMove`); now 708 of 708
- Tests: one new check, which fails on the old rules

## 390. Tokens home, the first view, the Finns' moved tank (v270)

- Steve: the tokens going back go to the middle of the screen, not the bar; the game should start right zoomed out, not on a piece; the Finnish tank looks white like the Soviet ones once it has had its go
- Found: the tokens were already fixed in v269 (not yet published); checked again on a phone-sized screen, they land in the bar. The first camera looked at the board's corner, not its middle, and a new game kept the last game's view
- Done: every game starts on the whole board, at once (`wholeBoardNow` in `reset`, and the first `resize`). A Finn that has had its go keeps its own colours, darker and solid (`movedTint`, tint `dim`): greyed and see-through on the snow, the green Vickers looked white
- Assumed (Claude): dimmed rather than grey only for the Finns; the Germans and the 'us' side keep grey and light green
- Tests: two new checks; seen in a visible browser at phone size

## 391. Both sides alike: the computer's pick shows its card (v271)

- Steve: make everything symmetrical, so the same words (Skips its go, Takes cover) rise over both sides whoever controls them; when the computer picks a piece, show its card with the details; all moves, sounds, camera, card and words should match for both sides
- Found: played a game at phone size and logged every word on the table: In ambush, Takes cover and Skips its go already rise over both sides alike (the same `says` in sim.js), and the pick sound, the bounce and the camera were already shared. What differed: the computer's pick had no card, and an orange ring where yours has a white one
- Done: the computer's pick brings up its card (`showComputerCard` in main.js), placed by the same rule as yours (the bottom corner away from the piece; a gun's on its own side), until the next token is drawn. It has the white ring a pick of yours has, not the orange one (`pickedAsYours` in board3d.js). Its card reads Ready until it has had its go (`view.beforeGo`), as its token already counts it as moved
- Assumed (Claude): the computer's card has no buttons, as it isn't yours to command; tapped away during its go, the orange ring comes back
- Tests: one new check; seen in a visible browser at phone size

## 392. The computer's card on its own side; its orange ring kept (v272)

- Steve: the computer's card should come up on their side, not in the corner yours uses; the orange ring is fine, it tells the two apart
- Done: the computer's own pick has its card in the bottom corner of its own side of the screen (`view.computerPick`, until the next token); yours stays in the other corner, and a piece of theirs you tap to look at too. Its pick keeps the orange ring and no longer gets the white one (`computersOwnPick` in board3d.js)
- Tests: one new check, two changed; seen in a visible browser at phone size

## 393. Every card on its own side; the Soviet helmets (v273)

- Steve: the card is bottom left for the player and bottom right for the computer, including when the player taps a computer piece to see it. The Soviets' helmets, in the Winter War and at Stalingrad, are weird hovering crescents in both Detailed and Fast graphics: fix them
- Done: a card is always in the bottom corner of the side of the screen whose piece or gun it is, whoever picked it (`cardSide` in main.js's frame); v268's other-corner rule and v272's `view.computerPick` are gone. The SSh-40 helmet shows both faces (`M.suHelmet.side = T.DoubleSide`), as the German ones always have: with one face, the dome was culled and only the inside of the far rim showed
- Tests: two new checks; card corners and helmets (both maps, both graphics settings) seen in a visible browser at phone size

## 394. Coins home over the bar; the bomber's arcs and its frozen plane; plain gun arcs (v274)

- Steve: when the tokens fly back to the bag, make them appear above the brown bar at the bottom, not behind it. The bomber, when picked, shows arcs from the mortars, and it should not. Zoomed away from the game in the middle of a bomber's flight and came back: the plane was frozen in the sky halfway across the board. Take the bright dots off the mortar and artillery arcs
- Found: the coins flew on the table, so the bar (below the table) hid the end of their flight. The bomber's aim passed `fireFrom: 'bomber'`, which drew a gun's arc to every piece under its line. Away from the page no frame was drawn, so the plane never got the frame that takes it off the far side once its show was over
- Done: the coins fly on the page itself, over the table and the bar, from each piece's spot on the screen into its place in the bar (`Hud.flyHome`, `UI.returnTokens`; the table only says where each starts: `Board.homeSpots`). No arcs while the bomber is aimed (`fireFrom` in main.js). A plane's show ending takes the plane with it (its `cleanup` in `startShots`), only if no newer flight has started. The arcs are a dashed line only (`fireArc`)
- Tests: four new checks, one replaced (the coins on the table); coins seen over the bar in a visible browser at phone size

## 395. The card folded on every pick, its buttons side by side; no line under its name (v275)

- Steve: always show a piece's info box folded; if it has several buttons, show them side by side, so the box is wider, not taller. The MG 34 team's card says both MG 34 and MG 42. Each card shows a title and a redundant subtitle: remove the subtitle; for units whose name isn't clear, like a Zug, add Rifles, or for the PPSh say SMG
- Done: each new pick (a piece, or a gun) starts with its card folded, facts hidden until tapped; tapped open, it stays open while that one stays picked (`foldCardOnNewPick` in main.js). The buttons sit in a row that wraps only if the screen is too narrow (`#card #actions` is a wrapping flex row); the words keep to the old narrow width, so only the buttons make the card wider (at most 62% of the screen). No line under a card's name now, a piece's or a gun's (it said what the piece was again, with its army, and named the American or German weapon whatever the team had: MG 42 under an MG 34). A platoon whose name doesn't say what it carries says so after it (`cardTitle` in ui.js): 1. Zug · Rifles, PPSh Section · SMG; a Rifle Platoon stays as it is. Elite troops' −1 to hit moved to the top of the facts
- Assumed (Claude): only platoons and sections get the word; every other piece's name already says what it is. The army isn't named anywhere on the card, as its corner of the screen says whose it is
- Tests: two new checks, one changed (the 2026-12-12 tall card); two old ones pointed at the new code; the cards seen in a visible browser at phone size (Hedge country, Stalingrad)

## 396. The card says it has moved only once (v276)

- Steve: in the info box we have the repeat of it has moved this round
- Done: the note under the buttons no longer says it has moved: the state beside the name (✓ Moved this round) already does (`pieceNotes` in ui.js). A shaken piece's note keeps only who can help it: The captain can rally it
- Tests: one new check

## 397. The computer's guns show every arc before they fire (v277)

- Steve: when the computer's artillery can see several targets, we only see the one arc to the target it chooses; before it fires we should see all the arcs
- Done: while the computer's mortars or artillery aim, every piece they could fire on gets its arc and its score, the one chosen brighter, as yours show when you pick your guns (`gunChoices` in main.js, `otherAims` drawn in board3d.js). Which pieces: the same rule as yours, one its men can see in a field with none of its own (`Sim.gunTargets`). With a choice, the camera stays on the whole board while it aims, so every arc is in sight; it closes in as the shells land, as before
- Assumed (Claude): the arcs go to every piece the guns could fire on by the rules, not only those the computer's own choosing would consider (its German mortars, say, only go for a piece next to German men)
- Tests: one new check, three camera checks pointed at the new `frameAim`; seen in a visible browser at phone size (the German mortars with two targets)

## 398. Closer on a picked piece, above its card; clear borders on the fields to go to (v278)

- Steve: zoom in about 30% more when a piece is selected, and put it about two thirds up the screen, as its info box fills the bottom left or right. On the beach above all, but everywhere, the squares a piece can move to aren't clear enough: a more obvious border. Then, seeing the first try: much better, but half as thick
- Found: the camera often gave up too early when it slid over to fit every move and shot in, so some pieces were hardly closed in on at all
- Done: the pick zoom is 1.75 (1.35 before), the piece two thirds up the screen, and its moves and shots kept out from behind its card. The sliding no longer gives up early, so most pieces get the full zoom. Each field to go to has a border of a bright band with a dark edge either side, about 5% of a field wide: white for a plain move (it was pink), red for Move & shoot, green for its own field
- Assumed (Claude): the older rule stays, that every move and shot is in the picture, so a piece that can go or shoot very far is still seen from further out. The computer's pieces and targets get the same zoom, as both sides are alike
- Tests: two new checks, two changed; seen in a visible browser at phone size (the beach, Hedge country, the Winter War, Stalingrad, the river)

## 399. Phone problems: the battle kept, shorter waits, bigger buttons, clear of the notch (v279)

- Steve: look for any more mobile usability issues: cameras, timing, size and so on. Shown what was found, he picked all of it to fix
- Found: a reload lost the battle; each computer go took 7 to 14 seconds; the phone could go to sleep in one; bar buttons 33 px and card buttons 36 px high; words down to 10.5 px, and the hint cut off on a small phone; the card and token under a notch; pieces sharing a field easy to miss; a hint that still said Skip was in a menu
- Done: the battle is kept before every token, and New game offers ▶ Carry on, with its name and round. The screen stays awake during a battle. The pauses are about a third shorter, and a tap on the table (not on a piece or gun) while waiting skips them; shots and moves still finish. Everything pressed is at least 44 px, words at least 12 px, How to play and New game say Help and New on a small phone. The edges stay clear of a notch. A finger picks a piece still to go over one beside it that has moved. The hint says Skip is on the card
- Assumed (Claude): a battle kept by an older version of the game is dropped, as its rules may differ; a reload part way through a go goes back to just before that token
- Tests: five new checks, two changed; seen in a visible browser at three phone sizes, one with a notch

## 400. Google Play and YouTube: Bocage Tactics (v280)

- Steve: do the same for mobile Hedgerow as for the robot game: a YouTube playlist of videos, and an internal testing app on Google Play with all its icons. Asked about the name, as plain Hedgerow is taken there: Bocage Tactics: WW2 1944
- Done: the Android app in `android/` (a full-screen page over this repo's own files; no permissions, never goes online). three.js and the typewriter lettering now come with the game, so it needs no internet. In the app the game is called Bocage Tactics and has no Prompts link; on the web it is still Hedgerow. On a small tablet (901 to 1180 px wide) the bar at the bottom ran off the right: it fits now
- Store pictures, icon, banner, trailer, short and a Kursk video, all from the game itself: `store/`, made by `tools/make-*.js` and `.py`, filmed with a pretend clock (`tools/film-kit.js`, `film-page.js`) so every take is the same
- Assumed (Claude): 13 and over, videos not made for kids, as it is a war game; the app keeps the screen on all the time
- Tests: three new checks, 352 pass; the release build tried on the emulator with the internet off: a battle started, the app shut, and Carry on offered it again

## 401. The shot's row across the top, a two-row card, the waves behind everything (v286, v287)

- Steve, for the phone version: the shooting summary (usually blue) in one row across the top, the side's token just below it; "Computer" lost its R off its button; an ✕ at the top right of the last game's summary; a piece's details full width, two rows at most; zoom in on the computer's player as on a human's; stop the waves cutting into words, bases and the landing boats' decks
- Done: all six. The computer's pick was already zoomed in on as near as yours, but its go began as the camera arrived: it now stays about half a second close up (1.4 s in all, a tap skips it)
- Assumed (Claude): the card no longer folds, as two rows show everything (a long row slides sideways); a bright edge says whose side it is; both sides' shots share the one row, the oldest dropping off when it is full; the landing boats wider (v287: nearly side by side), as a team's base stuck through the side
- Tests: `node tools/test.js --part 1/12` runs a twelfth of the checks, so twelve at once are quicker; 354 pass

## 402. Clearer cards and shots, steel buttons, a click on every button (v288)

- Steve, for the Google Play game: no "Our" or "American" before the guns; no "including your own"; no "The usual battle"; the arrow in every shot summary; Elite not repeating who they are; show when a card scrolls; a click on every button; Finnish cards in Finnish white, moved Finns' bases greyed; moved German tanks clearly greyed; each country's card in its token's colour; "Rally", not "Rally itself"; no "by itself" for ambush; the same marks on the buttons as on the table; buttons more like a game
- Picked by Steve: the table's blue circle for Rally and striped ring for Ambush on the buttons; steel plate buttons without rivets (over wargame counters, ammo crate and brass)
- Why the arrow went missing: a mortar, artillery or bomber mission only counted its pieces, and hand to hand never said who it was at. Why the Finns looked wrong: card pictures were kept by side, so they had the Germans' from the battle before
- Assumed (Claude): the "piece move noise" is the click a piece makes when picked; German and mortar names lose "German" too; "(Rangers)", "(Fallschirmjäger)" and "(Guards)" gone after every Elite, as some were wrong (the 101st, the Finns); Finland's card a paler blue than Britain's navy
- Tests: two new checks, 356 pass

## 403. Kursk the right way round, no words in the bar (v289)

- Steve, for the phone version: at Kursk the Germans and Soviets are on the wrong sides, with north at the top as in the other battles; take the clipped words in the middle of the bottom bar out altogether
- Done: Kursk is seen from the far side (`flip`, as Stalingrad is), so the Germans are on the left (west) and the Soviets on the right (east); its picture in New game made again. The hint is gone from the bar on every screen, with its code
- Assumed (Claude): on a table seen from the far side the bomber's compass now has N at the top too, and its card names the way to match (Kursk and Stalingrad)
- Not done: the store's Kursk pictures and videos still show the old sides
- Tests: two new checks, 358 pass

## 404. Sent to Google for review (1.3, v289)

- Link the other two videos in the trailer's YouTube description, then push the game for review
- Going public by itself when Google passes it (Steve picked)
- Assumed: all 178 countries, as for Harrier Carrier; release note "The first release."; the old Kursk pictures go in for now
- Then: make the YouTube videos Public now, before the game is out
- Then: make sure the store page has a good description and tags. Assumed: Strategy, Wargame, Tactics, Board, Dice; a new short description, a Your company part

## 405. New game while the coins fly home (v290, app 1.4)

- Steve: fix the coin bug in the phone version, then push it to Google Play and the repo
- New game pressed while a round's coins were flying home let the old coins land in the new game's bag. Each flight home now has a number (`homing` in ui.js), and a coin of an older one lands for nothing. Same mend as the web version (its v289)
- `tools/check-page.js` brought across from the web version: it shoots at the red cross-hair, uses the orders on the card, and runs one part by name
- Tests: a new check for the coins; every rules check and the page check

## Sessions

| # | Date | Length | What we did |
|---|------|--------|-------------|
| 1 | 2026-10-30 | about 10.5 hours | Prompts 1–84: rules, command points, reacting, tanks and hedge cutters, the look (pixel art to 3D tabletop), scales, river, villages, wire, six-move aim; one captain, piece menus, hedges stop moves, MG team model; bazooka teams, two-field charges; red targets; who has acted; company level; lining hedges, longer sight, the captain's guidon; one unit a field, no time limit; tracers and shells, greyed out, no activation tokens, Move & shoot hatching; tanks through hedges, charges for all; no plain move; teams and captain with a platoon, no attaching; one piece at a time; charging through friends; range, cover and moving +1 each; words off the target, tanks turn and recoil; rallying; MGs can't move and fire; easier targets; Move & shoot one action; tanks impervious to small arms; more gaps; no charging through houses; MGs fire five; hand to hand shown; sounds; select and move sounds; running and tank sounds; twisty wire, tank boom, a cleaner panel, better running; bigger dice with a tag; louder, more real sounds; distant battle; shells arcing in and explosions; Sherman and Firefly named; dice cleared on the next pick; fire support targets; real recordings; tank HE hits the whole field; 3+ to hit, pinned not stopped, 50/50 wounds; further moves, climbing hedges; click where in the field, cover shown, more orchards; routes shown, why a shot needs what it needs; flush roofs, lines of sight; pieces stay till hit, the captain shoots; mortars and artillery off the board; take cover; captain rallies twice, two pins kill; bazookas and tanks kill, longer reach, tanks as cover, no Break through, wire for tanks only, hopping hedges; who is aiming at whom; blue hatching on the village; moves shown on picking a piece; win by wiping out the Germans, artillery friendly fire; full-screen table, bottom bar; score in a word bubble; no shooting at 7+; longer ranges, a sniper; fire support by clicking the guns; German artillery; rules in two columns, not at the start; nine places in a field, guns lower; the blind bag; guns in the bag, Skip turn; pointed bubble arrows; the token as a coin, three times bigger |
| 2 | 2026-10-31 | about 7 hours | Prompts 85–124: small targets, houses +2, small houses round the square, stop at a wipe-out; shaken token on the base, shaken not pinned; captain's blue rally targets; no river; taking cover halves the dice; no pick-up sound; the timer token; brown German bases, Germans greyed out; no glare, rounds not hours; tokens fly back into the bag; one round per base, the rocket, tanks turn then fire in turn; tanks face the nearest enemy, side by side; no Pass button; hand to hand to the finish; take cover in a word bubble; rally offered after the captain moves; villages and orchards seen only at their edge; a clearer timer token, a matt coin; no crowding in a field, no token sound; German cards and pictures, shaken half moves, sounds back, timer in the middle, bubbles below at the top, bombers; the prompts page; German pick sounds, hops, the timer hovering, louder bombers; moved pieces green for yours, grey for theirs; the guns hop too; the elite token explained, each tank recoils on its own; hand to hand shown blow by blow, tinted only when the move is complete; the timer never first; German tanks back; pieces in a village see out; a German captain; Germans move by your rules, rallies shown; tanks drive men back, captains can die |
| 3 | 2026-11-03 | about 11 hours | Prompts 125–187: rallies always work and are the only cure for shaken; the end waits for the last shot; elite gold band, grey German tanks; a cleaner sand-glass; PaK crew of three that turns to fire; no more ammo; the table lower; the timer checked fair; a longer board with the villages at the back; targets back on reselecting; one tank a unit; tanks drive in curves, no spinning; shaken, never pinned; the villages three fields nearer; only used tokens fly back; no stall at the start; the Germans show their aim; the label top to bottom; taking cover on the tag; the last roll in the corner; the .50 cal; seeing the whole board; orchards; three men a base, camouflage, Fallschirmjäger; a brighter elite ring; the red dice in the corner; German move fields; one cover rule for houses and trees; wire snags tanks; Rangers, round bases; shots and sounds a base; bazooka dice; Elite in the panel; tank armour shown; no hedges round villages and orchards; nine areas a field; sight by areas and hedge thirds; big pieces hide in the middle; the captain's rallies; the Germans take cover; corner to corner sight; tanks block sight; hatching by area; one arrow a label; take cover +2; tank dice; the captain done; menu Skip and Rally; a row of dice per piece shelled; corners of villages and orchards; bubbles clear of other targets; cross-hairs apart; only used tokens fly home; villages seen into at any angle; same village means same field; a tidy-up; Hail Mary; frame rate |
| 4 | 2026-11-05 | about an hour | Prompts 198–199: burning wrecks: flames, smoke, a scorched hull, a wreck that blocks sight and leaves room for a platoon; big screens on small machines |
| 5 | 2026-11-06 | about 8.5 hours | Prompts 200–248: playing as the Germans: the game asks which side at the start and under New game, the American computer attacks, the Germans win by destroying every American piece on the table; the captain's menu kept off his rally targets; the PaK moves within its field, faces out of its square, and can lie in ambush on the same go; a captain in cover can't rally; close range, −1 for every shot, with crossed hatching; the captains' submachine guns, close range only; a 1 always misses; moved colours by army; human or robot for each side, all four variations; shots drawn in order; the PaK round the large village; tank shots sound like the bazooka; a tidy; German guns get their token; more maps and a stone bridge; Paris, barns, a duck pond, reeds and cobbles; tanks go further on the road; cafés and barns of different lengths; things just to look at; the train station; the beach landing with U-shaped bunkers, the campaign of eight battles with pictures, Sherman 75mm and 76mm, the Eiffel Tower to capture, pale hatching for a Hail Mary, the old tank noises gone, the goal held for a whole round to win, the bomber aimed anywhere on the board, guns only on pieces their side can see, a Hail Mary just pale, the captain can take the goal, half the bomber runs, half the mortar and artillery rounds at one more to hit and no taking cover from them, a diesel tank and throbbing bombers, every die of a mission on show, Next battle, fireworks over Paris |
| 6 | 2026-11-07 | about 1.5 hours | Prompts 249–294: the bunker arc checked, the dice beside the drawn token, the bomber compass over the middle of the board, fading once set, a tank's machine guns a coin toss, one section lost to one attack, the bunker arc measured from where it stands, a third MG bunker on the beach, no cover for bunkers, matt dice, bunker sides +1 and back +0, no goal on the beach, shaken counts in hand to hand, only a win goes on, winning hand to hand clears shaken, the PaK round two-field villages, no moving penalty inside a field, cover beside beach wrecks not tank traps, bowl craters, loose wire, a round pond, a tank caught in the wire, craters apart, a rocky sea wall, wire torn open by tanks, trampled hedges, a collapsed sea wall, armoured cars, Dunkirk shelved, a train on Open farmland, gun names, a truer howitzer, airdrops, Open farmland evened up, the train blocking and mixed, wire opening as the tank arrives, cars through wire, ambush after moving within a field, station trains |
| 7 | 2026-12-05 | about 30 minutes | Prompt 364: New game no longer covered by the card, the card's facts in columns, the state beside the name |
| 8 | 2026-12-10 | about 30 minutes | Prompt 365: How to play cut to short bullets (with Beachhead, Railhead and Night Raid) |
| 9 | 2026-12-12 | about an hour | Prompt 366: Hedgerow as a phone game (a view), then faster drawing: every plain colour of a piece in one go |
| 10 | 2026-12-12 | about 2 hours | Prompt 367: the phone version, layer 1 (new repo hedgerow-mobile) |
| 11 | 2026-12-12 | about an hour | Prompt 368: the phone version, layer 1 finished (camera follows long shots, closes in on a pick, short hints) |
| 12 | 2026-12-12 | about 2 hours | Prompt 369: the phone version: token and dice on the screen, close-ups, a list of battles, the card by the token |
| 13 | 2026-12-12 | about 20 minutes | Prompt 370: New game shows each player's token and country, a full-width Start, a click on picking a battle; a new token lets go; token top, card far bottom |
| 14 | 2026-12-12 | about an hour | Prompt 371: Basic training, a tutorial battle first in the campaign |
| 15 | 2026-12-12 | about 40 minutes | Prompts 372–374: a battle tapped glides to the middle of the list; a computer's Move & shoot moves before it aims; a tall, thin piece card |
| 16 | 2026-12-15 | about an hour | Prompts 379–385: a whistle for a rally, a war cry for a charge; shorter tutorial words; words for taking cover and skipping, boots heard, one camera for both sides, no flashing city walls |
| 17 | 2026-12-16 | about an hour | Prompts 386–389: the camera looks ahead of a piece and shows all its moves and shots; the bomber's line dragged and sent, the plane slowing over each piece; tokens home to the bar; the computer's MGs always in ambush after a move |
| 18 | 2026-12-17/18 | about an hour | Prompts 390–397: every game starts on the whole board; a moved Finn keeps its colours; the computer's pick shows its card, with its orange ring; every card on its own side; Soviet helmets fixed; coins home over the bar; no arcs for the bomber; no frozen plane; plain gun arcs; the card folded with its buttons side by side; no line under a card's name, Rifles or SMG after a platoon's |
| 19 | 2026-12-19 | about 2 hours | Prompts 398–399: closer on a picked piece, two thirds up the screen above its card; clear borders on the fields to go to. Prompt 399: the battle kept, shorter waits, bigger buttons, clear of the notch |
| 20 | 2026-12-26 | about an hour | Prompt 400: the Google Play app, Bocage Tactics, with its store pictures and videos |
| 21 | 2026-12-27 | about an hour | Prompt 401: each shot in one row across the top, the card two rows and full width, an ✕ on the last game's summary, longer close up on the computer's piece, the waves behind everything |
| 22 | 2026-12-28 | about an hour | Prompt 402: an arrow in every shot summary, steel buttons that click, cards in each country's colour with a scroll arrow, the table's marks on Rally and Ambush, moved German tanks and Finns' bases greyed |
| 23 | 2026-12-28 | about 20 minutes | Prompt 403: the Germans on the left and the Soviets on the right at Kursk, no words in the bottom bar |
| 24 | 2026-12-28 | about 30 minutes | Prompt 404: the store page shown, video links on the trailer, 1.3 sent to Google for review |
