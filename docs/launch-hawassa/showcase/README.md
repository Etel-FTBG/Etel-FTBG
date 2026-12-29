# ETEL showcase posters (Hawassa launch)

Direction A "Navy night", slogan "Hawassa moves with ETEL." 8 posters x 2 languages x 4 sizes = 64 files.

- Posters: `ride`, `delivery`, `driver`, `agent`, `shop`, `courier`, `customer`, `staff` (staff = recruitment, roles still to be confirmed). A service giver is a shop, so `shop` is also for service givers. Languages: `en`, `am` (Amharic is a DRAFT for a native speaker).
- Sizes: 1080x1920, 1080x1350, 1200x630 (PNG) and A3 print with 3 mm bleed (PDF, 303 x 426 mm, TrimBox set).
- Page: `poster.html?p=<poster>&l=<en|am>&s=<p|f|l|a>`. Text and screens are listed at the top of its script.
- Screens: `screens/*.webp`, rendered from `docs/phase2-mockups` (Ride in gold, star ratings removed).

Make the files (Chromium and Playwright are installed in the container; serve nothing, it reads files):

    cd docs/launch-hawassa/showcase
    NODE_PATH=$(npm root -g) node render.js        # all 40, into out/ (not committed)
    python3 fix_pdf.py                             # exact A3+bleed page boxes
    NODE_PATH=$(npm root -g) node check.js         # text inside the picture, no overlaps

Blank on purpose: the bottom strip is free for the app link / QR and the support phone (not given yet).
Not done: CMYK (the PDF is RGB), crop marks.
