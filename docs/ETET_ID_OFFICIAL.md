# id.etel.et as the official EtelId address (switch, OFF by default) - 1 Dec 2026

A switch in **Etel-ID > Settings > "Official address: id.etel.et"**. Nothing changes until you tick it.

## What it does when ON
- A visit to a PAGE of Etel-ID on another name goes to id.etel.et (302, GET only): apply, login, sign up, portal, profile. Names: ethelmarket.com, www, etel.et, www, and ride / delivery / pay / gas .etel.et.
- NEW NFC card links and NEW QR codes are made with `https://id.etel.et/...` (even if the admin works on another name).
## What it never touches
NFC taps (`/m/...`), the verify and print pages, the service API (`wp-json`, used by Delivery / Pay / Taxi / Madeya), `wp-admin`, `admin-ajax`, the console, any POST. Cards and QR codes already printed keep working: both names answer.

## The NFC card test (do it BEFORE you tick the switch)
All of it on a phone with NFC. Tell me what happens at each line.
1. Tap an EXISTING card (its link is ethelmarket.com): the service-selector / verify page opens. (This must keep working forever.)
2. Sign in as admin at `https://id.etel.et/` and use "Write NFC Card" for a TEST member (or a spare card). The link written is `https://id.etel.et/m/...`.
3. Tap the new card: the page opens on id.etel.et; if the card is a signed NTAG 424 card, the tap must also verify (no "invalid signature").
4. Courier test: with the test card, a courier pickup / delivery confirmation in the Delivery app must still confirm (it calls the service API on ethelmarket.com, which is not moved).
5. Open the printed QR of a member: the verify page opens.
If steps 1 to 5 pass, tick the switch. Test with one member first.

## After you tick it
- `https://ethelmarket.com/EtelId/login/` goes to `https://id.etel.et/login/`; `https://ethelmarket.com/EtelId/m/...` stays.
- Everybody signs in again on id.etel.et (a browser keeps sign-ins per name); face / fingerprint must be registered again (a passkey belongs to one name).
- Roll-back: untick the switch.

## Not done here (later, on purpose)
Permanent (301) redirects, the ETEL app address, the Telegram webhook address, the saved WordPress address and the service key URL (`ETELID_SERVICE_URL`) stay on ethelmarket.com until the app has a new build.
