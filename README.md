# Pocket Playroom

**Big fun. Pocket edition.** Independent browser games by Sim Floyd, Jr.

Eight games, including the Night Play exclusive Signal Flow. No account required. Progress and preferences are saved in the visitor's browser.

## GitHub Pages

This repository contains the ready-to-serve website. Publish from the `main` branch and the `/ (root)` folder in Settings → Pages. The `.nojekyll` file disables Jekyll processing.

All styles, scripts, and game files are included. Routes use hash fragments and relative asset paths so the site works under a repository subpath. No package installation or build step is required here.

The About and Privacy sections are in HTML templates in `index.html`, opened by `app.js`. The privacy notice includes planned GitHub Pages hosting, browser storage, Google Fonts, and planned CJ affiliate activity. No affiliate tracking or analytics is connected.

## Updating

The authoring project is `Game-Development/Room-for-Play` in the local workspace. Run its `build.mjs`, then replace this repository's website files with the contents of its generated `dist/` directory. Keep this README. Development previews, screenshots, and workspace notes are excluded.

Before enabling affiliate tracking, update the privacy notice for the selected partners and configure any required consent controls.

## Ad-supported play

Game routes check for blocked ad elements and a small local ad probe before loading. Detected blocking shows a support message and retry button. No third-party advertising or tracking is connected by this check. Connectivity failures and missing probe files do not lock games. Direct game links return through the collection route. This browser-side gate is not server-enforced access control.


## Lineage: Kingdom Architect

Lineage joins ChronoDeck under Big Screen Games at `#big-screen/lineage`. Launch the complete game at `games/lineage/index.html`.

Complete five chapters of five decrees each. Clear a chapter crisis to earn royal favors, a title and balance ward, a landmark, and heir training. Year 25 awards a victory and balance rating; choose to finish or continue through an heir. A 75-year dynasty is optional. The first-play guide appears before setup, and progress and earned rewards save in this browser.

Beehiiv subscription options are removed for now. This release includes no newsletter signup, email collection, subscription verification endpoint, or membership unlock controls. No ad network was connected.

The current local authoring project is `Game-Development/Pocket-Playroom`; Lineage imports from the sibling `Lineage-Kingdom-Architect/index.html`. This release updates only the Lineage runtime/showcase and shared Big Screen navigation. Existing Pocket Games and ChronoDeck runtime files are preserved.

Verified: 116 decision responses, all eight collapse endings, reward choices, favors, deferred obligations, landmarks, inheritance, 25-year victory/continue/finish, previous-save migration, reload, and desktop/mobile layouts. Twenty deterministic complete-campaign smoke runs reached year 25 using a balance-seeking policy. See `games/lineage/README.md` for mechanics.

## Hex-Gambit: Rogue Checkers

Hex-Gambit joins Big Screen Games at `#big-screen/hex-gambit`, with full-page play at `games/hex-gambit/index.html`. Its cinematic gold/violet landing page includes illustrated spell cards, a gameplay preview, instructions, and launch/return navigation.

Command an enchanted checkers army through five sectors and the Boss Commander. Mandatory captures, Berserkers, Necromancers, Shield-Guards, spell drafting, and illustrated victory celebrations are included. This edition is solo against AI; multiplayer is deferred. Progress saves locally in this browser and does not transfer between origins.

The complete game and artwork are embedded in one HTML file. The optional local Archmage preview is not subscriber verification; no live Beehiiv verification endpoint or ad provider is configured. No email is collected by the default configuration.

Authoring sources are in `Game-Development/Pocket-Playroom` and the sibling `Hex-Gambit` project. This release adds Hex-Gambit, its showcase images, and shared navigation while preserving the other published game runtimes. Collection checks covered six viewport sizes, image loading, instructions, repository-subpath launch, saves/reload, return links, three-game navigation, and Pocket Games/Night Play preservation.

## Apps

The Apps section at `/apps/` contains Pocket Studio, Word to the Wise, VIN Check, and Unfold. Pocket Studio, Word to the Wise, and Unfold are in development. Actual app screenshots live in `assets/apps/`. The apps use the same origin and storage keys as their former testing locations, preserving browser saves. VIN Check dark mode remains a separate follow-up.

## Binario: Daily, Free Play, and Journey

Binario now has three modes in Classic and Neon Logic. Classic keeps the cobalt interface, cream number tiles, and ice-blue completed-line highlight. Neon retains cyan circles, magenta squares, and the existing completion glow.

Daily follows the existing shared weekday schedule and imports existing daily saves. Free Play provides unlimited 4×4 Easy puzzles and 6×6/8×8 Easy, Standard, and Advanced puzzles. Journey has 15 lessons in five chapters. Save/resume, persistent undo, keyboard controls, staged hints, optional timing and rule checking, collections, and personal bests are included. Hints in the new modes carry no time penalty.

The live entry is `games/binario/index.html`, with `full-game.js`, `full-engine.js`, and `full.css`. Original challenge links are routed to `games/binario/challenge.html`, preserving their player and scoring. Original wired player files and the legacy daily generator are preserved. New progress uses `binario:full:v1:` browser keys; completed Daily rounds also update existing site completion/streak indicators. Existing daily save boards are read without overwriting them. Classic/Night appearance controls synchronize with the collection shell.

Validation: 214 puzzles checked for unique solutions with an independent solution counter, full deduction paths, deterministic generation, and stated difficulty requirements. Browser validation covered all 15 Journey stages, all Free Play options, saved undo, mode resume, hint stages, legacy-save import, theme preferences, readable controls/lessons, mobile widths down to 320 px, collection embed appearance syncing in both directions, Daily-only streak credit, and original challenge links.

Free Play also offers Wires On/Off for new boards in both Classic and Neon. Wired puzzles are deduction-certified at the chosen size and difficulty; saved unwired boards are preserved. Independent uniqueness and deduction checks cover 70 additional wired puzzles.
