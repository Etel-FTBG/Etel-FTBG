# Bank payment-integration proposals and request letters - sources

For CBE, Bank of Abyssinia and Dashen Bank. Each bank gets a 10-slide business proposal deck (English and Amharic) and a one-page request letter on Etel letterhead (English and Amharic).

- `build_cbe.js`, `build_boa.js`, `build_dashen.js` build the decks with pptxgenjs. `DECK_LANG=am node build_cbe.js` builds the Amharic deck. Output: `ETEL_<Bank>_Business_Proposal[_AM].pptx`. Amharic text comes from `am_bank.js` (`keys_bank.json` lists the English keys; `{B}` and `{BF}` become the bank short and full name).
- Setup is the same as `../presentation/README.md`: `npm install pptxgenjs sharp react react-dom react-icons`, run with `NODE_PATH=$PWD/node_modules`. Fonts: Noto Sans Ethiopic for Amharic decks.
- `letters.py` builds the six `Etel_<Bank>_Request_Letter_<EN|AM>_Premium.docx` files (needs python-docx). `lh.py` makes the letterhead images `lh_header.jpg` and `lh_footer.jpg` (needs Pillow). The Amharic letters use Nyala.
- The backgrounds and HD logos are copies from `../presentation/`. Bank logos: `cbe_logo_t.png` (transparent), `boa_logo_dark.png` (text recoloured white), `dashen_logo_dark.png` (hidden "Super App" text cropped out); all sit on a dark glass panel in the decks.
- The built PPTX files are not stored here (about 5 MB each); rebuild them with the scripts.

Before sending to a bank:
- Fill the placeholders in the letters: date, signatory name, phone, email.
- Confirm which channels each bank really offers (the text in `letters.py` and the decks is marked "[Confirm ...]"). Only the CBE checklist has been received; Abyssinia and Dashen use the same layout until their checklists arrive.
- The INSA certificate is valid for 6 months and only for etelride.com. EtelPay may need a National Bank of Ethiopia licence: check before promising it.
- The Amharic wording is a draft and needs a native review.

## Meeting presentation (Abyssinia and Dashen)
- `build_meeting.js` builds the 15-slide meeting deck: Part A (business: who we are, the problem, solution, workflow, benefits for the bank, the community and the government, next steps) and Part B (technology: architecture, bank connection design, security, reliability, what the technical team will see).
- `BANK=boa node build_meeting.js` or `BANK=dashen node build_meeting.js`; add `DECK_LANG=am` for Amharic (text in `am_meeting.js`). Output: `ETEL_<Bank>_Meeting_Presentation[_AM].pptx`.
- Architecture facts come from `docs/SDD_*.docx` and the INSA findings. "Planned with the bank" items on the reliability slide are proposals, not things already built.
- The bank connection slide is our proposed design; adjust it to each bank's real API once they share their documents.

## Meeting Q&A sheets (Abyssinia and Dashen)
- `qa.py` builds `Etel_<Bank>_Meeting_QA_<EN|AM>.docx`: 24 likely questions with short, honest answers (business, money flow, architecture, security, community and government, next steps). Needs python-docx and the letterhead images from `lh.py`.
- Answers come from `docs/SDD_*.docx` and `docs/INSA_FINDINGS*.md`. Anything in [square brackets] must be filled or confirmed before the meeting (user numbers, server location, backup schedule, NBE licence, fees, contact names).
- The Amharic text is a draft and needs a native review.

## Meeting talking scripts (Abyssinia and Dashen)
- `talk.py` builds `Etel_<Bank>_Meeting_Script_<EN|AM>.docx`: ground rules plus a short script for each of the 15 slides of the meeting deck, with timings (about 35 minutes before questions) and a demo order for slide 14. Needs python-docx and the letterhead images from `lh.py`.
- Fill the [square brackets] (presenter name, total time). Do not demo anything that was not tested the same day.
- The Amharic text is a draft and needs a native review.

## CBE meeting kit
- `BANK=cbe node build_meeting.js` (and `DECK_LANG=am`) builds the CBE meeting deck. `qa.py` and `talk.py` now also build `Etel_CBE_Meeting_QA_*` and `Etel_CBE_Meeting_Script_*`. Same content as the Abyssinia and Dashen kit, with the CBE logo and name.
- CBE's own checklist (INSA, TIN, licence, registration, ID, MoA, proposal, request letter) is covered by the proposal deck and request letter, not by this meeting kit.

## NBE licence wording (all three banks)
- Q&A question "Do you need a National Bank of Ethiopia licence for the wallet?" now answers honestly: Etel is checking which activities need a licence, starts with a merchant account for its own rides and orders, knows the NBE Regulatory Sandbox (Directive FS/01/2026) and plans to apply. Slide 9 of the meeting deck now asks the bank for guidance on NBE rules.
- Source: NBE website pages read in Dec 2026. The licensing directive (ONPS/01/2020) and the proclamations were not read. This is not legal advice: confirm with NBE or a lawyer, then edit the [square-bracket] note.

## NBE Regulatory Sandbox application outline
- `sandbox.py` builds `Etel_NBE_Sandbox_Application_Outline_<EN|AM>.docx` (2 pages each): how the sandbox works, the stage 1 and later-stage packages, proposed test scope with risks and safeguards, where the banks fit, and a checklist for Dagi. Needs python-docx and the letterhead images from `lh.py`.
- It follows NBE web pages and a summary of Directive FS/01/2026. The full directive, the licensing directive (ONPS/01/2020) and the proclamations were not read. Fill every [square bracket] and check against the official form.

## Meeting cheat sheet (for Dagi)
- `cheatsheet.py` builds `Etel_Meeting_Cheat_Sheet_<EN|AM>.docx` (2 pages each): seven things to prepare (system, code, architecture, integration, the deal, live demo, workflow), ten likely technical questions with short answers, and three golden rules. Internal use only; do not give to the bank. Needs python-docx and the letterhead images from `lh.py`.
- Answers repeat the meeting Q&A sheets. Fill the [square brackets] there and here.
