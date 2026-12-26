# ETEL talk decks (PDF, 1920x1080, English + Amharic draft)

| Deck | Page | Audience |
|---|---|---|
| Drive and earn with ETEL | `deck.html` | drivers and agents |
| Sell with ETEL Delivery | `deck-shop.html` | shops and restaurants |
| Etel Delivery & Ride investor presentation | `deck-investor.html` | investors |

Make the PDFs, one PNG per slide and the talk notes (into `out/`, not committed):

    # in the repo root: python3 -m http.server 8765   (only needed for make_screens.js)
    cd docs/launch-hawassa/presentation
    NODE_PATH=$(npm root -g) node render.js            # all decks; or: node render.js investor | shop | main
    node make_investor_data.js                         # refresh the investor deck words from EtelGroup/investors/docs/presentation

- `render.js` also checks the layout (nothing leaves the slide, no text under a phone) and lists any Amharic text that is missing.
- The investor deck uses the SAME words, numbers and Amharic drafts as the PowerPoint deck in `EtelGroup/investors/docs/presentation/` (`am.js`, speaker notes). Change the words there, then run `make_investor_data.js`. The numbers are illustrations, not forecasts.
- Screens come from `../showcase/screens/` (made by `make_screens.js` and the poster scripts).
- Amharic is a DRAFT until a native speaker reads it.
