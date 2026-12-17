# Can I paste this into AI?

A page that tells you whether a text can go into an AI tool, why, and whether it needs a cleanup first. Everything runs in the browser. In English, Dutch and French.

**Try it:** https://weareallamazingpeople.github.io/can-i-paste-this-into-ai/

| File | What it is |
|---|---|
| `SPEC.md` | What the tool does, every rule behind the verdicts, known gaps |
| `docs/PROCESS.md` | How it was made: decisions, mistakes, what was and wasn't checked |
| `src/` | Source code |
| `dist/web/` | The online version, identical to the page on GitHub Pages |
| `dist/Can-I-paste-this-into-AI-offline.html` | The offline version, one file |
| `test/`, `results/` | Tests, and their saved output and screenshots |
| `research/` | Builds the name lists and measures name detection, with its own dependencies |
| `THIRD-PARTY.md`, `licenses/` | Credits and licence texts of the parts made by others |
| `scripts/` | Fetches the original Rampart model, which is not stored twice in this package |

> **Names are sometimes missed, and places sometimes taken for names.** Common first names are nearly always found; on Wikipedia text it misses 1 in 4 to 1 in 3 names. See [SPEC.md, section 11](SPEC.md#11-known-gaps).

## Use it

- **Offline:** open the offline HTML file. For Gemini Nano, use Chrome 148 or later on a computer.
- **Online version on your own machine:** `npm run serve`, then open http://localhost:8080. Opening `dist/web/index.html` directly won't load the model.

## Change it

You need Node 22 and, for the browser tests, Chrome.

```bash
npm ci
npm run build          # fetches and checks the Rampart model, writes dist/
npm test               # rules and detection
npm run test:browser   # both versions in Chrome; set CHROME_PATH if Chrome isn't found
cd research && npm install && npm run names && npm run measure   # optional; run the build first
```

To add a name: put it in `research/names-extra.mjs`, then run `npm run names` in `research/`.

Where to look: patterns and word lists are in `src/detect.js`, verdicts in `src/rules.js`, all texts in `src/lang/` (one file per language), layout in `src/page.html`.

## Publish

Every push to `main` builds the page, runs the rule tests and publishes `dist/web/` to GitHub Pages. This needs one setting: **Settings > Pages > Source: GitHub Actions**.

## Licences

© 2026 Amazing People.

- **Code:** [MIT](LICENSE).
- **Texts:** [CC BY 4.0](LICENSE-TEXTS). This covers this README, `SPEC.md`, `docs/` and the explanatory texts shown on the page.
- **Parts made by others** keep their own licences, such as Rampart (CC BY 4.0) and ONNX Runtime (MIT). See [THIRD-PARTY.md](THIRD-PARTY.md). If you reuse this project, keep that file, the `licenses/` folder and the credits on the page.

General information for awareness, not legal advice.

The Rampart weights are fetched from the npm package `@arcjet/sensitive-info-rampart`. Their checksums match the ones National Design Studio publishes.
