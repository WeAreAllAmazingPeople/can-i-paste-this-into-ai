# Parts made by others

These parts keep their own licences. The MIT and CC BY 4.0 licences of this project don't apply to them. The full licence texts are in [`licenses/`](licenses), and travel along with both versions of the page (bottom of the page, "All licences in full").

**If you reuse this project:** keep this file, the `licenses/` folder and the credits on the page. That covers what these licences ask for.

## Inside the page

| Part | Made by | Licence | What was changed |
|---|---|---|---|
| [Rampart](https://github.com/nationaldesignstudio/rampart), model weights and vocabulary | Copyright 2026 National Design Studio | [CC BY 4.0](licenses/rampart-CC-BY-4.0.txt) | Nothing. Stored as base64 text. Its output is grouped and filtered by this project |
| [Rampart Edge](https://github.com/nationaldesignstudio/rampart-edge) 2.0.5, weights, vocabulary, code and runtime build | National Design Studio | [CC0 1.0](licenses/rampart-edge-CC0-1.0.txt) | Nothing. Stored as base64 text |
| Base models under both: [MiniLM](https://huggingface.co/nreimers/MiniLM-L6-H384-uncased) and [XtremeDistil](https://huggingface.co/microsoft/xtremedistil-l6-h256-uncased) | Microsoft | [MIT](licenses/microsoft-base-models-MIT.txt) | Retrained by National Design Studio |
| Word pieces in both vocabularies, from [BERT](https://github.com/google-research/bert) | Google | [Apache 2.0](licenses/bert-vocabulary-Apache-2.0.txt) | Shortened by National Design Studio |
| [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) 1.30.0 | Microsoft | [MIT](licenses/onnxruntime-MIT.txt), with [notices](licenses/onnxruntime-ThirdPartyNotices.txt) for the parts inside it | How it loads its own WebAssembly file |
| [Emscripten](https://github.com/emscripten-core/emscripten) support code inside that runtime | Emscripten authors | [MIT or NCSA](licenses/emscripten-MIT-NCSA.txt) | One Node-only import removed |
| First names from [Faker](https://github.com/faker-js/faker) 10.6.0 | Faker contributors | [MIT](licenses/faker-MIT.txt) | Filtered, extended and regrouped |
| Names of municipalities from [belgica](https://www.npmjs.com/package/belgica) 0.12.0 | Pieter-Jan Scheir, data from Statbel | [CC BY 4.0](licenses/belgica-data-CC-BY-4.0.txt) | Names only, merged into a longer word list |
| Word counts from WikiNER, as shared in [FOX](https://github.com/dice-group/FOX) | Nothman, Ringland, Radford, Murphy and Curran, [2012](https://doi.org/10.1016/j.artint.2012.03.006) | [CC BY 3.0 US](https://creativecommons.org/licenses/by/3.0/us/) | Only used to sort words. Some single words come from it, no sentences |
| [Red Hat Display and Red Hat Text](https://github.com/RedHatOfficial/RedHatFont) | The Red Hat Project Authors | [SIL OFL 1.1](licenses/red-hat-display-OFL-1.1.txt) | Nothing. Latin letters only, as packaged by Fontsource |

The Rampart files come from the npm package `@arcjet/sensitive-info-rampart`, which passes them on unchanged. Their checksums match the ones National Design Studio publishes. No code from that package is used.

## Behind the models

National Design Studio trained Rampart on two sets of its own and on [`ai4privacy/pii-masking-openpii-1.5m`](https://huggingface.co/datasets/ai4privacy/pii-masking-openpii-1.5m), which its model card lists as CC BY 4.0. That data is not in this project.

## Only used to build and test

esbuild, Playwright and ONNX Runtime for Node are installed from npm when you need them. They are not part of the page.

## No endorsement

None of these authors is connected to this project or has approved it.
