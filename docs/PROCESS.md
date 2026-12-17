# How this was made

Made on 16 December 2026 in one conversation between the owner of the idea and Claude, an AI model by Anthropic. Claude did the research, code, tests and texts. No lawyer or second developer has reviewed it.

## The brief

The owner asked, in this order:

1. How feasible is a "Can I paste this into AI" check? No AI, or local AI only. Preferably in the browser. A detailed answer, not just yes or no.
2. Build it. Rampart and Gemini Nano are welcome. Awareness matters more than legal perfection. An extensive report with GDPR and AI Act references.
3. It is not a cleanup tool. It tells you whether your content needs a cleanup. Copying a cleaned-up version would be a nice extra.
4. Package the source and results, document the process, write a spec.
5. Can't it combine Rampart, Rampart Edge and the rules? After seeing the numbers: yes, build it.
6. Would WASM add anything? It was already in use, and more of it wouldn't help now.
7. Add the list of first names and package version 0.3.
8. Put it on GitHub: MIT for the code, CC BY 4.0 for the texts, credit to Amazing People, licences of others covered, ready for GitHub Pages.
9. Add the question "Is anyone in it under 18?".
10. Make the page available in English and Dutch, with language detection and a switch.
11. Add French, because Gemini Nano supports it too.

Point 3 arrived during the build and made "Clean it up first" one of the four verdicts.

## Steps

1. **Feasibility.** Searched for local models, existing tools, Chrome's built-in AI and the state of the AI Act. Conclusion: feasible, but text alone can't support a legal answer. The tool also has to ask about purpose, tool and people.
2. **Research for the build.** Read Rampart's code and model card, Chrome's documentation and the changes to the AI Act.
3. **Model choice.** Compared two Rampart models on 15 sentences and chose the smaller one. This turned out to be a mistake, see below.
4. **Detection, then rules, then page.** Each was run on sample texts before the next one.
5. **Checks.** Both versions in Chrome, light and dark, phone and desktop sizes. The online files were also opened in a local copy of the viewer that hosts the page.
6. **Packaging v0.1.** Pinned all dependencies, turned loose checks into tests, and probed weak spots for the spec. That is how the weak name detection came to light.
7. **Version 0.2.** Added the original Rampart, tuned the grouping of its output on sentences already used, then tested once on fresh ones. Moved the models to a background worker.
8. **Version 0.3.** Built the name list from open data, and tested on text that others had labelled. That showed how often Rampart takes places and companies for people, so a second list now filters those.
9. **Version 0.3.1.** Checked the licence of every part at its source, added the missing texts, and prepared the page for GitHub Pages.
10. **Version 0.4.** Tested first what the tool did with texts about children. It only noticed words such as "leerling", not ages. Added the question, and patterns that suggest the answer.
11. **Version 0.5.** Moved every text out of the code into one file per language. Then compared the old and new English output over 59,904 combinations, to be sure nothing had changed. The Dutch was written as Dutch, with the terms of the official law texts.
12. **Version 0.6.** Added French. The French examples showed that the rules missed words such as "diabète" and addresses such as "Rue de Bruxelles 14". Added those, then compared old and new on 120,000 Wikipedia sentences to find false alarms. That led to two terms being narrowed.

## Decisions

| Decision | Reason |
|---|---|
| Fixed rules decide, models only add findings | Predictable, and every reason can be traced |
| Questions next to the text | The AI Act looks at purpose, which isn't in the text |
| A separate question about minors, not an extra answer under "who" | A text can be about adults and children at once |
| The text may suggest "Yes", the user decides | Asking everything costs attention, and patterns make mistakes |
| Four verdicts | Separates "a cleanup solves this" from "a cleanup won't help" |
| Show the same text in four tools | The choice of tool often changes the answer, and that is the lesson |
| Both Rampart models | The owner's choice. The original does most of the work, Edge answers while it loads |
| Names sorted by counting, not by feeling | "Mark", "Rose" and "Florence" are also words or places. Labelled text shows how often |
| Test on fresh sentences | Scores on sentences used for tuning are flattering |
| Gemini Nano optional, never for Dutch | It doesn't support Dutch, and needs a capable computer |
| One set of rules, with texts per language | Two sets would drift apart, and then the language would change the verdict |
| Dutch links to Dutch law texts | People should be able to check the source in their own language |
| A separate offline version | Gemini Nano doesn't run in the hosted page, and one file can block all connections |
| Leave found values out of the copied report | A privacy report shouldn't leak |

## Mistakes and corrections

**The wrong name model.** Version 0.1 used only Rampart Edge, because it is newer, ten times smaller and did well on 15 sentences. Many of those held more than a name, which makes the model's job easier. While writing the spec, plain sentences such as "Sarah Mertens called yesterday" turned out to give nothing. On fresh sentences, version 0.1 finds 41% of full names and version 0.2 finds 88%. The model card of Edge already warned about lone names.

**Numbers that were too rosy.** Three figures were given to the owner and later corrected:

| Said | Problem | Fresh test |
|---|---|---|
| Edge "caught the full names in my handful of Dutch tests" | Too few sentences | 41% |
| The original finds 99% | Half-found names counted too | 88% |
| All three find 96%, and Edge completes names | Measured on the sentences used for tuning | 88%; Edge adds nothing |

**"No false alarms".** Version 0.2 was reported with 0 false alarms in 65 ordinary sentences. Claude had written those, and they held few tricky names. On Wikipedia text, version 0.2 saw a person in 11 to 21% of sentences without a labelled one. Version 0.3 brings that to 9 to 14%.

**A list that wasn't connected.** The name list scored well in every measurement, but the page itself didn't use it yet. A browser test caught that before publishing.

**Incomplete credits.** Up to version 0.3.0 the overview of licences only linked to some texts that must be included in full, such as those of ONNX Runtime and the fonts. It also left out the Microsoft models that both Rampart models are built on.

**Freezing.** The first build of version 0.2 froze the page for up to 10 seconds on a long text. A test called "without freezing" passed, because it didn't measure freezing. The models now run in the background, and the test measures it.

**Smaller ones, fixed before publishing**

- Rampart Edge cut Dutch street names in half. A fixed rule for addresses now covers them.
- A company number was taken for a phone number, and "weg 12" for an address.
- A phone number at the end of a sentence was missed.
- The model marked parts of a name as an address. Addresses without a digit are now ignored.
- Section links overlapped on phones.
- The host refused the model's file type, so the model now travels inside a script.

## What was checked, and what wasn't

**Looked up online during the project**

- AI Act Articles 4, 5, 25(1)(c), 50 and 113, including Regulation (EU) 2026/1744.
- The Commission's view that reading emotions from written text falls outside the ban on emotion recognition.
- The Belgian rules on the national number.
- Gemini Nano's languages and hardware needs.
- The Belgian age limit of 13, and that minors count as vulnerable people, from summaries by law firms.
- What Recital 71 says about children, and that making and sharing AI-made intimate images is a criminal offence in Belgium.
- The GDPR part of the Digital Omnibus, which was still under negotiation.

Most of this came from summaries of web pages and law firm articles, not from a full reading of the official texts.

**Written from Claude's own knowledge, not looked up**

- The GDPR articles.
- AI Act Articles 2, 6, 26 and 27 and the content of Annex III.
- The directives on trade secrets and copyright, and the Medical Devices Regulation.
- That the links to legal texts open the right page. They were not clicked.

**Data that was not used**

- The CoNLL-2002 set, labelled text from the Flemish newspaper De Morgen, would have fitted best. Its licence allows only use for that research contest. It was downloaded, its terms were read, and it was deleted without being used.
- Statbel's full name statistics sit behind a check for human visitors. That check was not bypassed. Only names mentioned in search results and news reports were used, for testing.

**Not tested**

- A real Gemini Nano. Only a simulated one.
- Firefox, Safari and real phones.
- Screen readers.
- Real texts from real users.

## Next steps

1. Test on a few dozen real, harmless texts from work.
2. Have a DPO or lawyer read the files in `src/lang/`, which hold all legal text.
3. Have a Dutch speaker and a French speaker read their page once for tone.
4. Try Gemini Nano once on a suitable computer.
5. Collect wrong hits and misses from a few colleagues, and add them to `test/unit.test.mjs`.

## Sources

- [Regulation (EU) 2026/1744](https://eur-lex.europa.eu/eli/reg/2026/1744/oj), and an [overview of its changes](https://artificialintelligenceact.eu/ai-act-explorer/digital-omnibus/)
- AI Act [Article 25](https://artificialintelligenceact.eu/article/25/) and [Article 50](https://artificialintelligenceact.eu/article/50/)
- [Commission guidelines on banned AI uses, summary by CMS](https://cms.law/en/gbr/legal-updates/eu-commission-issues-guidelines-on-prohibited-ai-practices-part-ii)
- [National number rules in Belgium, Claeys & Engels](https://www.claeysengels.be/en-gb/node/140)
- [Council position on the GDPR changes, Cuatrecasas](https://www.cuatrecasas.com/en/global/intellectual-property/art/digital-omnibus-eu-council-establishes-position)
- [Chrome Prompt API](https://developer.chrome.com/docs/ai/prompt-api)
- [Faker](https://github.com/faker-js/faker), first names; [WikiNER](https://doi.org/10.1016/j.artint.2012.03.006), labelled text; [belgica](https://www.npmjs.com/package/belgica), municipalities
- [Rampart](https://github.com/nationaldesignstudio/rampart) and [Rampart Edge](https://github.com/nationaldesignstudio/rampart-edge)
