# Vinåret

Ditt vinår som en bläddringsbar berättelse: vad du köpte, drack och har kvar i källaren, baserat på din data i CellarTracker.

Vinåret är ett fristående projekt utan koppling till CellarTracker.

## Så fungerar det

Appen består bara av statiska filer. Webbläsaren hämtar tabellerna `Bottles`, `Purchase` och `Notes` direkt från CellarTrackers export och räknar ut allt lokalt. Handle och lösenord skickas bara till CellarTracker och sparas inte.

Repot innehåller ingen riktig användardata. Exemplet i appen skapas av `public/js/demo.js` med påhittade viner. Lägg aldrig in egna exporter här; vanliga exportformat är undantagna i `.gitignore`.

## Kom igång

Kräver Node.js.

```sh
npm install
npm run dev
npm test
```

Appen öppnas på http://localhost:8787. Om servern på Windows stannar med `SQLITE_CANTOPEN` är sökvägen troligen för lång. Kör då `npm run dev -- --persist-to C:/tmp/vinaret`.

## Publicera

```sh
npx wrangler login
npm run deploy
```

Filerna i `public/` läggs upp på Cloudflare enligt `wrangler.jsonc`.

## Filer

| Fil | Innehåll |
|---|---|
| `public/js/cellartracker.js` | Inloggning och hämtning |
| `public/js/csv.js` | Tolkning av CSV, tal och datum |
| `public/js/stats.js` | Alla beräkningar |
| `public/js/cards.js` | Korten och diagrammen |
| `public/js/text.js` | Översättningar och vinpersonligheter |
| `public/js/share.js` | Delningsbilden |
| `public/js/demo.js` | Påhittad exempeldata |

Typsnitten Lora och Figtree har egna licenser i `public/fonts/`.
