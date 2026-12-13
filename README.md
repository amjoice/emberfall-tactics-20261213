# Emberfall Tactics

![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)
![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/amjoice/emberfall-tactics-20261213/rank.svg)
![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/amjoice/emberfall-tactics-20261213/reward.svg)

A complete, original turn-based tactics game built for the
[make.fun bounty](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600):
five heroes, two battlefields, and an initiative queue where the fastest
unit acts first.

![Emberfall Tactics — Wren draws her bow on the causeway](screenshots/1-cover.jpg)

## The game

Raiders hold the Sunken Causeway, the only dry crossing of the river.
Lead Bram the knight, Sella the lancer, Wren the archer, Ivo the
pyromancer and Mira the cleric across it — then break Warlord Cinder's
guard in the ashes of Emberfall village.

- **Initiative turn order** — SPD decides who acts, heroes win ties, and
  the queue is always on screen.
- **Grid movement with terrain** — pinewood and forts soak damage and
  spoil shots, hills steady aim, rivers block, villages and forts heal
  whoever holds them.
- **Real weapon ranges** — bows strike at 2–3 tiles and cannot counter
  adjacent foes; tomes splash embers onto neighbours; mounted units
  charge for bonus damage after moving 3+ tiles; clerics mend allies.
- **Combat forecasts** — damage, hit, crit and counterattack are shown
  before you commit, and a move can be undone until you act.
- **Enemy AI** that hunts the wounded, silences your healer, uses cover
  and keeps its archers out of reach.
- Two chapters with carried wounds, veteran bonuses, score, synthesized
  music and sound effects, and a victory/defeat ending.

## Controls

- **Mouse** — click a blue tile to move, a red foe to strike, a green
  ally to mend. Hover any enemy to preview its weapon reach.
- **Keyboard** — arrows/WASD move the cursor, Enter confirms, Space
  waits, Esc undoes a move, H help, M sound, R restart chapter.

## Run it

Static files, no build step, no network:

```sh
node serve.ts        # then open http://localhost:8080
```

or serve `game/` with any static HTTP server and open `game/index.html`.

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to `/output` and writes `dossier.json` with the vendored
make.fun library in `vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` — the page; `game/src/` holds the game, one job per
  file: `config.js` (terrain, classes, chapters), `state.js` (rules,
  movement ranges, combat), `ai.js` (enemy decisions), `render.js`
  (all drawing), `audio.js` (synthesized sound), `main.js` (loop,
  input, turn flow).
- `screenshots/` — four real renders of the game (cover, movement,
  action, victory), staged with `?shot=cover|move|action|victory`.
- `main.ts`, `serve.ts`, `vendor/makefun-game.ts` — hand-in and local
  serving.

MIT licensed. All names, art, music and maps are original to this game.
