# Voluta

An installable Mexican Spanish phrasebook that works with no signal: pick a situation, see phrases with easy phonetics, hear them, say them and get a pass or "not yet".

- `src/phrases.txt`, `src/words.txt`: all the Spanish. Edit these to change content.
- `src/talks.txt`: practice conversations. `src/dishes.txt`: the offline dish guide. `src/lib/prices.js`: price ear training.
- `src/lib/phonetics.js`: writes "KWAHN-toh KWEHS-tah". Styles and exceptions are at the top.
- `src/lib/score.js`: how forgiving the speaking check is.
- `src/lib/ocr.js`, `src/lib/ocr.worker.js`: read the text in a menu photo on the phone. `src/lib/menu.js`: turns that text into dishes, prices and ingredients. `src/menu-words.txt`: food words for dishes that aren't on the list. `src/lib/photos.js`, example photos of dishes. `src/photo-picks.json`: the exact Wikimedia Commons file chosen for a dish. `src/photo-search.txt`: search words for the rest.
- `tools/art.mjs`: draws the block prints. `PALETTE` recolours them.
- `src/static/app.css`: the look.
- `docs/`: the finished app, served by GitHub Pages.

After an edit, run `node tools/build.mjs`. New Spanish lines also need recordings:

    node tools/content.mjs list > es.json
    python tools/voices.py es.json <piper voice folder> wav/<voice folder name>     # for both voices
    # convert each .wav to .mp3 next to it (mono, 22.05 kHz, 40 kbps), then
    node tools/build.mjs wav

New recordings land in the smaller `extra-*` packs, so phones don't download everything again.

Everything runs on the phone. Lists, progress, recordings and menu photos are never sent anywhere. Dish names go to Wikimedia Commons to find example pictures, and to Google when "Search Google" is tapped.

## Credits

Speech recognition: [Vosk](https://github.com/alphacep/vosk-api) small Spanish model and [vosk-browser](https://github.com/lichess-org/vosk-browser) (Apache 2.0). Voices: [Piper](https://github.com/OHF-Voice/piper1-gpl) `es_MX-claude-high` and `es_MX-ald-medium`. Menu reader: [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR) PP-OCRv6 tiny (Apache 2.0) on [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) (MIT). Dish photos: Wikimedia Commons, credited in the app. Icons: [Phosphor](https://phosphoricons.com) (MIT). Type: Gabarito and Figtree (SIL Open Font License).

## Flashcards
`src/lib/cards.js` decides which cards come up and when they return. `src/card-art.txt` says which picture goes on each card; `src/lib/print.js` prints it in the linocut style. Shapes: `src/card-shapes.json`, from [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) (MIT, © Microsoft), plus a few drawn in `tools/cards.mjs`.
