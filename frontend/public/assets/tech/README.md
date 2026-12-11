# Shared engineering-glass artwork

Selected direction: the user's 1560 × 1008 SaitCampusFix screenshot, supplied on 2026-10-23.

Active local assets, generated with ImageGen from that selected direction:

- `workspace-backdrop.png`: text-free engineering grid, glass handrail and cyan perimeter. Used by every request detail, Activity and Demo controls.
- `sidebar-circuit.png`: text-free cyan circuit artwork reconstructed with ImageGen from the user's selected sidebar reference (2026-10-23). Rendered at proportional height, left anchored, with the unused right area cropped rather than squeezed.
- `sidebar-active.png`: transparent selected-navigation glass panel reconstructed from that same reference; labels and icons remain live HTML.
- `sait-catalyst-white.svg`: unmodified official SAIT Catalyst symbol, from https://www.sait.ca/assets/app/sait/images/svgs/logo/sait-catalyst-white.svg .
- `sait-favicon.png`: unmodified official SAIT favicon, from https://www.sait.ca/assets/app/sait/images/favicon/favicon-32x32.png . Brand source: https://www.sait.ca/brand/visual-identity/logos .
- `glass-panel.png`: text-free smoky glass material used for cards, selections and dialogs.

The background artwork is independent of request IDs and titles. UI text and controls are real HTML, not embedded in these assets. Narrow layouts preserve the workspace artwork's aspect ratio. Existing Lucide icons and locally bundled Inter fonts provide UI symbols and typography.

Earlier exploration assets `sidebar-backdrop.png`, `repair-header.png` and `carbon-fibre.png` are superseded. The earlier carbon texture came from Atle Mo / Transparent Textures: https://www.transparenttextures.com/carbon-fibre.html . The online HUD exploration reference was Diego Dorna: https://www.behance.net/gallery/163356309/HUD-Dashboard-Interface . Neither source is loaded remotely by the app.

The generated materials reproduce the selected visual direction; individual texture pixels and illustration strokes are not an exact extraction of the reference screenshot.
