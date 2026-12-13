# Crystalfall Tactics

Original turn-based tactics game for the make.fun bounty
"Make the best turn-based tactics game".

## Play
Open `index.html` in a desktop browser. Single file, no external
resources, works offline.

## How to play
- 12x9 board, 4 heroes (Knight / Archer / Mage / Cleric). Each hero
  moves and acts once per round.
- Skills: Shield Bash (stun), Piercing Shot, Fireball (3x3 + burn), Heal.
- Terrain: forest (defense), high ground (range), walls (block line of
  sight), river, crystal (healing).
- Enemies: goblins, orcs, cultists (poison) and the Brute boss
  (area slam), with reinforcements on rounds 4 and 7.
- Win by killing the Brute within 12 rounds. Three difficulties,
  score, combat log, hover hit/damage preview.
- Keys: 1-4 select hero, Q skill, Tab next hero, Space end turn,
  Esc cancel, R restart.

## Files
- `index.html` — playable single-file build
- `main.ts` — TypeScript source of the game logic
- `LICENSE` — MIT

![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)
![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/kinder629/crystalfall-tactics/rank.svg)
![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/kinder629/crystalfall-tactics/reward.svg)

[Bounty](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

## v2 update
Full visual overhaul (glowing crystals, hero cards, range rings),
attack/hit/fireball/heal animations, synthesized WebAudio sound
effects, and the signature Crystal Resonance mechanic: hold the
crystals and score kills to charge a screen-wide Crystal Nova.
