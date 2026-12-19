# Islands testing preview

Hosted at `/testing/islands/`, linked from `/testing/`. This preview is deliberately absent from the main game collection and includes noindex/nofollow/noarchive metadata.

Three.js r169 is vendored with its MIT license. `app.mjs` loads the real terrain renderer, `engine.mjs` supplies the investigated count/connection rules, and `worker.mjs` generates puzzles off the UI thread. Land has raised geometry and contour textures; water uses moving wavelets and reflections. Tile feedback uses a subtle material wash and 3D bevel rim. Surrounding UI stays flat.

Daily, unlimited 4×4/6×6/8×8 Free Play, nine Journey stages, staged hints, saved undo, progress, and completed-example viewing are included. Progress is stored in this site's browser storage under `islands:3d:v1:`; downloaded local-preview saves belong to a separate browser origin.

Completion requires matching land counts, one connected island, and water reaching an edge. Full boards that merely match their counts identify disconnected land or trapped water. Valid wins open a completion dialog and leave a persistent board banner.

Validation: 33 generated puzzles independently checked for unique solutions; browser tests covered all Journey stages and major gameplay. The hosted package was additionally checked for module/Worker loading, WebGL rendering, save/undo, completed example, real victory, Classic appearance, mobile layout, and return-to-testing navigation.
