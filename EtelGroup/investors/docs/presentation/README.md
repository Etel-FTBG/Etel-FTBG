# Investor presentation (PowerPoint) - sources

- `ETEL_Investor_Presentation.pptx` (English) and `ETEL_Investor_Presentation_AM.pptx` (Amharic): 14 slides, native charts, speaker notes on every slide.
- `build.js` builds both decks with pptxgenjs. `DECK_LANG=am node build.js` builds the Amharic one (uses `am.js`, an English-string to Amharic dictionary; in Amharic mode any untranslated string is printed as MISSING TRANSLATIONS).
- `am_tr.py` regenerates `am.js` from `keys.json` (the list of English strings) plus the Amharic list inside it. Keep both in the same order when you change wording.
- Setup: `npm install pptxgenjs sharp react react-dom react-icons`, run with `NODE_PATH=$PWD/node_modules`. `build.js` also needs the pptx skill's `apply_theme.js` (it looks in `/root/.claude/skills/synced/*/pptx/scripts`).
- Amharic deck font: Noto Sans Ethiopic (free, OFL). Install it before opening the deck.
- All numbers on the slides are illustrations: fare ETB 120, Etel earns 5% = ETB 6 a trip, today's costs ETB 17,667 a month, full team ETB 150,000 a month (assumed).
- The Amharic wording of new slides is a draft and needs a native review.
- Premium look (4K): the deck uses `bg_cover.jpg`, `bg_content.jpg`, `bg_close.jpg` (3840x2160 navy backgrounds with blue, gold and green glows). `python3 bg.py` regenerates them and needs numpy and Pillow. `logo-etel_hd.png` and `logo-master_hd.png` are 3x upscales of the small logos; replace them with a real 2048px+ master when you have one.
- The Amharic deck puts Latin-only strings (numbers, ETB) in Calibri; mixed number plus Amharic text uses Noto Sans Ethiopic. In a LibreOffice preview the digits in mixed strings can look spaced out; check in PowerPoint.
