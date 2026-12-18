# Binario full-game preview

A separate preview; the published game is untouched.

## Play
Open the standalone `binario-full-preview.html` deliverable in a browser. It needs no server or installation. Downloaded-preview saves are separate from the live website.

For the source version, serve the repository root and open `/testing/binario-full/`. It imports the existing Binario legacy engine, base CSS, and daily clock from the repository. Hosted on the same site as the existing game, it imports an existing daily save and Night Play preference into separate preview storage. Original game saves remain untouched.

## Included
- Daily: existing deterministic weekday puzzle schedule, saved legacy daily boards, and daily streaks.
- Free Play: unlimited seeded puzzles; 4×4 Easy, plus 6×6 and 8×8 in Easy, Standard, and Advanced. Wires can be on or off for new puzzles in either appearance; existing unwired saves remain unchanged.
- Difficulty is certified by deduction. Standard must require pattern reasoning beyond local triples/counts; Advanced must require uniqueness reasoning beyond Standard.
- Journey: 15 persistent lessons in five chapters: pairs, gaps, balance, patterns, and uniqueness. Chapters unlock sequentially. The first three chapters guarantee an opening move that demonstrates their technique.
- Staged hints: highlight a useful line, explain a rule without naming the answer, optionally reveal a move. Wrong entries are cleared only on request. Hinted tiles remain counted after undo/restart; no time penalties.
- Autosave/resume and persistent undo for each mode; keyboard navigation and direct 0/1 entry; explicit confirmation before replacing an unfinished Free Play board.
- Optional timer and rule-mistake highlighting, unassisted personal bests, collection counts, relaxed theme-accent unlocks at 5 and 15 completions.
- Classic retains cream tiles and the approved ice-blue completion outline. Night Play retains original cyan-circle/magenta-square tiles and original completion glow.

## Storage
Uses `binario:full:v1:` keys. One active Free Play pointer, daily saves by date, Journey saves by stage. Boards and undo histories save after each move; elapsed active time saves every five seconds and when leaving. Daily rollover preserves the prior day's save and loads the new day; Free Play and Journey are independent of midnight.

Timer visibility does not affect active-time measurement. Time pauses when the page is hidden or a rules/confirmation dialog is open. Personal bests are grouped by mode, size, and difficulty and exclude hinted solves. Returning to an already completed board does not award another completion.

## Validation
Run `npm test` in this directory (Node 22+). No package install required.

284 generated puzzles, including 70 wired puzzles, were independently counted to verify one solution, checked for deterministic regeneration and complete logical solve paths, and checked for the claimed difficulty. Browser checks covered all 15 Journey completions/unlocks, persistent undo and mode resume, all size/difficulty choices, staged hints, Classic/Night switching, settings, standalone-file play, malformed-save recovery, legacy daily import without modifying the original save, and mobile horizontal overflow.

## Scope
This preview is ready for review, not published. It does not alter existing challenge/share links or the collection's live Binario route. Journey currently contains 15 lessons. Larger Journey collections and additional board themes can be added without changing the existing rules.
