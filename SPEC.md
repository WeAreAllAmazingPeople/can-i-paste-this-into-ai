# SPEC: Can I paste this into AI?

Version 0.6.2, 17 December 2026. Describes the code in this package as it is. Section 11 lists where it falls short.

## 1. Purpose

Someone is about to paste a text into an AI tool. The page answers: can I, why, and what should I do first?

**Goals**

- Raise awareness. The answer explains itself and points to the law.
- Say whether the content needs a cleanup.
- Keep the text on the device.

**Not goals**

- Legal certainty or legal advice.
- A cleanup tool. Copying a cleaned-up version is an extra.
- Blocking or monitoring people.
- Checking files or images.

## 2. Principles

| # | Requirement |
|---|---|
| P1 | The pasted text is never sent, saved or logged. |
| P2 | The verdict comes from fixed rules. AI models only add findings. They never set or lower a verdict. |
| P3 | The page never says "safe". The mildest verdict is "Nothing found to stop you". |
| P4 | Every reason comes with an action and at least one legal reference. |
| P5 | The user can overrule any finding and undo that. |
| P6 | Without any model, the page still works. |
| P7 | While names may still be missing, the verdict says so. |
| P8 | The language never changes the verdict. All languages use the same rules. |

## 3. How it works

```
text ──> fixed rules ───────┐
     ──> Rampart Edge ──────┤
     ──> Rampart ───────────┼─> findings ──┐
     ──> Gemini Nano (opt.) ┘              ├─> rules ──> verdict + report
your answers ──────────────────────────────┘
```

| File | Job |
|---|---|
| `src/detect.js` | Patterns, checksums, word lists, merging, cleanup, language guess |
| `src/names.js` | Generated lists: first names, and words that are almost never a person |
| `src/rules.js` | Decides the verdict and which texts apply |
| `src/lang/en.js`, `nl.js`, `fr.js` | Every text in English, Dutch and French, including the legal text and the links to the law |
| `src/lang/index.js` | Picks the language |
| `src/rampart.js` | Background worker that runs both Rampart models |
| `src/rampart-original.js` | Runs the original Rampart on the same runtime and tokenizer as Edge |
| `src/nano.js` | Talks to Gemini Nano |
| `src/ui.js`, `src/page.html` | Page and interaction |
| `scripts/get-model.mjs` | Fetches the original Rampart and checks it |
| `build.mjs` | Builds both versions |
| `.github/workflows/pages.yml` | Builds, tests and publishes the online version |

A **finding** has a start, end, value, type, category, label, source (`rules`, `names`, `edge`, `rampart`, `nano`) and, for identifiers, a placeholder name.

## 4. The questions

| Question | Answers |
|---|---|
| What kind of AI account are you using? | Free or personal account; account approved by my organisation; no account: AI on my own device; not sure |
| Work or private? | Work or study; private life |
| What do you want the AI to do? | 13 purposes: 5 everyday uses, 5 kinds of decision about people, 3 sensitive uses |
| Who is the text about? | No real people; only me; other people; not sure |
| Is anyone in it under 18? | No; yes; not sure. Only shown with "other people", "not sure" or the purpose "intimate images" |
| Is it confidential? | No; yes; not sure |

"Open tool" below means "Free or personal account" or "Not sure" at question 1. "Not sure" about who counts as "other people" once an identifier is found.

After "Clear", or when pasting over an example, purpose returns to everyday writing, and "who", "under 18" and "confidential" go to "not sure".

**Under 18.** Until the user answers this question, the text decides. If it mentions a child, the answer becomes "Yes", and the page shows which passage caused that. The user's own answer always wins. With "not sure" about who the text is about, only an answer the user gave counts, so a lesson plan "for pupils" doesn't turn into personal data.

## 5. What is detected

### Fixed rules

| Category | Types | Check |
|---|---|---|
| Secret | Private keys, API keys, login tokens, connection strings, passwords | Known formats; passwords need a cue word |
| Identity number | Belgian national number, French social security number, Dutch BSN, identity documents | Checksum, except documents (cue word). BSN needs both |
| Financial | IBAN, payment cards | Checksum |
| Personal | Email, phone, address, date of birth, IP address, number plate, profile link, GPS position, reference number, name next to a relation or title ("mijn baas Koen") | Patterns; some need a cue word |
| Company | Company number, general mailbox (`info@`) | Checksum for the number |
| Sensitive topic | Health, religion, politics, union membership, ethnic origin, sexual orientation, genetic or biometric data, offences | Word lists |
| Child | Words such as "leerling", "mijn kind" or "teenager"; ages under 18 ("(9)", "van 12", "age 7"); school class ("uit 3B"); date of birth or Belgian national number of someone under 18 | Word lists and patterns. Not: "12 jaar ervaring", "Kind regards", "Bijlage (3)" |
| Confidential | Confidentiality markings; words that suggest business plans | Word lists |
| Other | Pay and debts, copyright notices | Word lists |

Most word lists cover Dutch, French, English and German.

### First-name list

A fixed rule, no AI. It holds about 3,400 first names common in Belgium, in three groups. The groups come from counting how each word is used in labelled Wikipedia text.

| Group | Names | Counts as a person when |
|---|---|---|
| Clear names | 3,109 | It has a capital: "Koen", "Nathalie" |
| Also an ordinary word | 112 | It stands mid-sentence, follows a cue word ("met", "avec", "to") or has a known surname: "Roos", "Mark" |
| Also a place or very common word | 132 | It follows a cue word or has a known surname: "Florence", "An" |

More rules:

- The surname is included: "Wim De Smet", "Pieter-Jan Van den Broeck".
- In lower case, 1,253 distinctive names count on their own. Other clear names count only with a common Belgian surname: "wim claes".
- Not a person: streets, stadiums and saints ("Jan Breydelstadion", "Sint-Jan"), a few brands ("Albert Heijn"), and "Claude" without a surname, because here that is usually the AI.
- Once a full name is found, its first name and surname on their own count too.

### Words that are almost never a person

About 16,500 places, organisations, adjectives and ordinary words, including the Belgian municipalities. They filter the two Rampart models, which often take such words for names: "Edegem", "Philips", "CNN". The filter keeps the part that can be a person, and never removes a listed first name.

The page also guesses the purpose from the text (recruitment, grading, credit or benefits, code). A mismatch with the user's answer adds a reason, except for code.

### Rampart and Rampart Edge

Both are small models by National Design Studio that label words in free text.

| | Rampart | Rampart Edge 2.0.5 |
|---|---|---|
| Role | Finds most names and addresses | Small extra, and covers the loading time |
| Model size | 14.7 MB | 1.45 MB |
| Languages it was trained on | Dutch, French, English, German, Spanish, Italian, Portuguese | The same, outside English and Spanish mostly on synthetic text |

**Loading**

1. The page opens and the fixed rules answer at once.
2. Runtime and Edge load (about 10 MB) and read the text.
3. Rampart loads (about 20 MB) and reads the text again.

Until step 3 is done, the verdict carries a warning that names may be missing. If a model fails to load, the warning stays. The online version offers a retry. With data saver on, the online version waits for a click.

**Running**

- In a background worker, so the page stays responsive. A newer text cancels the reading of an older one.
- Both model files and vocabularies are checked against fixed SHA-256 values before use.
- Only the first 60,000 characters are read.

**From model output to findings**

| Rule | Why |
|---|---|
| Edge: drop below 50%, names without a capital, addresses and numbers without digits | Removes fragments |
| Rampart: ignore labels below 40% | The threshold its makers use |
| Rampart: a word gets the most certain label of its parts | The model labels pieces of words |
| Rampart: first name, particles ("van den") and surname become one name | One finding per person |
| Rampart: a first name directly followed by capitalised words includes them | It often misses the surname |
| Rampart: a name in lower case counts only with two parts and 70% certainty | Avoids ordinary words |
| Rampart: an address needs a street and a digit; a city alone doesn't count | A city isn't personal data by itself |
| Rampart: numbers count as a reference number, never as an identity number | There is no checksum to prove it |

**Merging:** a finding from any source counts, after the filter above. Where they overlap, fixed rules come first; for the same kind of finding the widest one is kept.

### Gemini Nano (optional)

- Chrome's built-in model. Runs only after a click.
- Reads paragraphs in English, French, German or Spanish. Dutch paragraphs are never sent to it.
- Looks for people recognisable without a name, sensitive passages and business secrets.
- A quote that isn't literally in the text is discarded.
- Adds at most an "on conditions" reason. Its findings are not replaced in the cleaned-up copy.
- Works in both versions, when the page is opened on its own. Chrome doesn't offer it when the page is shown inside another page.

## 6. Verdicts

| Level | Verdict | Colour |
|---|---|---|
| 0 | Nothing found to stop you | Teal |
| 1 | Yes, on conditions | Yellow |
| 2 | Not yet. Clean it up first | Orange |
| 3 | No. Cleaning it up won't fix this | Red |

Every matching rule adds a reason with its own level. The highest level is the verdict.

| Rule | Level |
|---|---|
| Password, key or token | 2; on-device AI: 1 |
| Purpose: intimate images of a real person | 3 |
| Purpose: scoring behaviour or predicting crime | 3 |
| Purpose: reading emotions of staff or students | 2; private: 1 |
| Marked confidential, or user says so | Open tool: 3; otherwise 1 |
| Confidentiality unsure, or text suggests business plans | 1 |
| Identity or financial number, unless "no real people" | 2; on-device AI: 1 |
| Sensitive topic about other people | Open tool with an identifier: 2; otherwise 1 |
| Sensitive topic about the user | 1 |
| Someone else in it is under 18 | Open tool with an identifier: 2; otherwise 1 |
| Not sure whether someone is under 18 | 1 |
| The text mentions a child, the user says nobody is under 18 | 0, shown as "Good to know" |
| Personal data of others, work | Open tool with an identifier: 2; otherwise 1 |
| Personal data of others, private | Open tool with a sensitive topic: 2; otherwise 1 |
| The user's own details | 1 |
| Details found, but "no real people" | 0, shown as "Good to know" |
| Purpose: staff, education, credit or benefits, justice | Open tool: 3; otherwise 1 |
| Purpose: diagnosing or treating a patient | Open tool: 3; otherwise 1 |
| Purpose: analysing other people, work | 1 |
| Purpose: publishing, or feeding a chatbot | 1 |
| Text suggests another, high-risk purpose | 1 |
| Copyright notice | 1 |
| Gemini Nano suggestion | 1 |

**These levels are product choices.** The law doesn't define them. The strictest example: assessing job applicants in an open tool gives level 3, although the AI Act duties for that use start on 2 December 2027.

## 7. The report

1. Verdict, main reason, up to three actions.
2. Same text in all four tools, original and cleaned up.
3. All reasons, with action and legal references.
4. The text with findings marked, and "Ignore" for each.
5. GDPR: 13 questions, each "Applies", "Check this" or "Not here".
6. AI Act: 7 questions, the same way, with dates.
7. What to do if it was already pasted.
8. What the check can't see.

**Copy report** gives plain text without the pasted text or the values found.

**Copy cleaned-up version** replaces identifiers with placeholders such as `[NAME_1]`; the same value gets the same placeholder. A child's age and class are replaced too. It is hidden when nothing can be replaced and at level 3. The page says how the verdict changes after cleanup.

### Languages

The page exists in English, Dutch and French. It picks the first of these that gives a language it has:

1. `?lang=nl`, `?lang=fr` or `?lang=en` in the link
2. The language the user picked earlier in this browser
3. The languages set in the browser, in order
4. English

The switch is at the top of the page. It keeps the text, the answers and the findings marked as "Ignore". An example is replaced by the same example in the other language. The choice is saved in the browser, and is the only thing the page stores.

The Dutch and French pages link to the law texts in their own language. The copied report and the placeholders follow the language of the page, for example `[NAAM_1]` or `[NOM_1]`. The language of the page has nothing to do with the language of the pasted text: every page reads Dutch, French, English and German.

## 8. Legal references

| Topic | Reference |
|---|---|
| Scope, private use | GDPR Art. 2(2)(c); AI Act Art. 2(10) |
| Personal data, sensitive data, offences | GDPR Art. 4(1), 9, 10, 87 |
| Children | GDPR Recitals 38 and 71, Art. 8 |
| Principles, legal basis, information | GDPR Art. 5, 6, 13 |
| Processor agreement, transfers, security | GDPR Art. 28, 32, 44 |
| Automated decisions, impact assessment, breaches | GDPR Art. 22, 33, 35 |
| AI literacy, banned uses | AI Act Art. 4, 5 |
| High-risk use | AI Act Art. 6, 25, 26, Annex III |
| Transparency | AI Act Art. 50 |
| Other | Trade Secrets Directive Art. 2(1); Medical Devices Regulation; Copyright Directive Art. 2; Belgian Act of 8 August 1983 Art. 8 |

AI Act dates, including Regulation (EU) 2026/1744:

| Date | What |
|---|---|
| 2 February 2025 | Banned uses, AI literacy |
| 2 August 2026 | Transparency (Art. 50) |
| 27 July 2026 | Reworded AI literacy duty |
| 2 December 2026 | New bans on intimate images and child abuse material |
| 2 December 2027 | High-risk uses in Annex III |
| 2 August 2028 | High-risk AI in regulated products |

Only the status lines for Art. 2 and Art. 50 change with the date. All other dates are fixed text and must be updated by hand.

## 9. Two versions

| | Online | Offline |
|---|---|---|
| Form | Page plus model files | One HTML file, 33 MB |
| First load | About 30 MB | Nothing |
| Hosting | GitHub Pages | None, it is a file |
| Gemini Nano | In desktop Chrome 148 or later | In desktop Chrome 148 or later |
| Sending data blocked by | A policy in the page: it can only reach its own site, to fetch the models and licences | A policy in the file that blocks all connections |
| Who sees the visitor's IP address | GitHub, as the host | Nobody |

Both use the same source, embed their fonts and load nothing from other sites. Not every host serves model files as such, so the weights travel as base64 text.

## 10. Acceptance

The version is accepted when all of this holds. Output is in `results/`.

| Check | Where |
|---|---|
| Word pieces are grouped into the right names and addresses | `npm test` |
| All 11,232 tested combinations of text and answers give a complete report | `npm test` |
| The same 11,232 combinations give the same verdict in Dutch and French, without English words | `npm test` |
| All languages have exactly the same texts, and every finding has a Dutch and a French name | `npm test` |
| Language detection, the switch, and what it keeps | `npm test`, `npm run test:browser` |
| Cleanup never makes a verdict stricter in the tested text | `npm test` |
| Texts about children are recognised, look-alikes are not | `npm test` |
| The question about minors appears, fills itself in and follows the user's answer | `npm run test:browser` |
| The seven examples give the expected verdict in both versions and all three languages | `npm run test:browser` |
| A lone first name is found by the list, before the models are needed | `npm run test:browser` |
| Streets, brands, places and the AI called Claude are left alone | `npm test` |
| A name the first version missed is now found | `npm run test:browser` |
| The warning shows while loading and after a failure; the retry works | `npm run test:browser` |
| A 60,000-character text never freezes the page for over 0.5 s | `npm run test:browser` |
| Neither version can send anything to another site | `npm run test:browser` |
| The copied report contains none of the values checked | `npm run test:browser` |
| No sideways scrolling at 390 px, light and dark, and in Dutch and French also at 320 px | `npm run test:browser` |
| Gemini Nano rules, with a **simulated** model | `npm run test:browser` |

Not covered: a real Gemini Nano, other browsers, real phones, screen readers, and legal review.

## 11. Known gaps

### Some names are missed, and some words are taken for names

**Independent text.** Wikipedia sentences with labelled names (WikiNER), from a part that was not used to build the lists. Per language: 700 sentences with a person and 700 without. Output: `results/names-wikipedia-test.txt`.

| | Names found, v0.2 | Names found, v0.3 | False alarms, v0.2 | False alarms, v0.3 |
|---|---|---|---|---|
| Dutch | 65% | 68% | 20.7% | 10.0% |
| French | 63% | 67% | 10.6% | 9.4% |
| English | 73% | 77% | 17.3% | 14.3% |

"False alarms" is the share of sentences without a labelled person that still get a name. Part of these are real people that the automatic labels missed. Wikipedia is also harder than a work email: many foreign, historical and fictional names.

**Work-style sentences.** Written by Claude before the first run, with the first names Statbel reports as most common. Output: `results/names-sentences-fresh.txt`.

| | Sentences | v0.2 | v0.3 |
|---|---|---|---|
| Full names | 378 | 95% | 99% |
| First names on their own | 378 | 88% | 100% |
| Full names in lower case | 126 | 85% | 85% |
| Trap sentences wrongly flagged | 70 | 11 | 4 |

These scores flatter: common names are on the list by design. On the first run v0.3 flagged 8 traps. Four of those took the AI called Claude for a person. That rule was planned but missing for the models; after adding it, 4 remain. The tests were then run again, so this table and the Wikipedia table show the final version.

**What still goes wrong**

- Rare names, nicknames and surnames on their own.
- Companies not on the list, such as "Siemens".
- Public and historical figures count as persons. "Ignore" removes them.

### Other gaps

| Gap | Example |
|---|---|
| A long text takes time | 60,000 characters took about 34 seconds on the test machine, 2,000 took 2 seconds |
| A missed name stays in the cleaned-up copy | So read it before pasting |
| "No real people" switches off number warnings | A valid IBAN then gives level 0 |
| Pay and debts are marked but have no rule | "Haar salaris is 4200 euro" |
| Word lists ignore context | A cat with diabetes counts as health data |
| Names in capitals only are missed by the list | "JAN PEETERS" |
| Names in non-Latin scripts are missed | |
| Unlabelled secrets are missed | Only the user knows |
| A child is missed when no word, age or date shows it | "Noah maakt zijn huiswerk niet". That is why the page asks |
| Words like "leerling" also cover adults | The user can answer "No" |
| The page is not in German | German texts are checked, but the report is not in German |
| Some parts stay in English | The licence texts, and the explanation of the law on the Belgian national number |
| Gemini Nano explains in English on the Dutch page | The model can't write Dutch. On the French page it is asked for French, which was tested only with a simulated model |
| The Dutch and French legal texts were not read by a lawyer either | They follow the terms of the official versions |
| The French was not read by a native speaker | |

## 12. Open decisions

1. Test on real texts from colleagues? It is the only way to know how it does in practice.
2. Should a valid identity or bank number always give at least "on conditions"?
3. Who reviews the legal text, and how often?
4. Add the organisation's own policy as rules, such as a list of approved tools?
5. A German version of the page? It takes one more file in `src/lang/`, a line in `src/lang/index.js` and a button in `src/page.html`.
6. Accept changes from others on GitHub, and who reviews them?
7. Keep Edge? It costs about 2 MB and adds little. The name list now also gives an instant first answer.

## 13. Licences

Code: MIT. Texts: CC BY 4.0. Both © 2026 Amazing People. Parts made by others keep their own licences, see [THIRD-PARTY.md](THIRD-PARTY.md). All licence texts are part of both versions, under "All licences in full".

## 14. Changes

| Version | What changed |
|---|---|
| 0.6.2 | "Not sure" is now the last answer to the first question too |
| 0.6.1 | Shorter subtitle; the first question now asks for the kind of AI account; clearer answers and buttons ("Clear example", "Ignore", "Original") |
| 0.6.0 | Page in French; French health words, addresses, ages, classes and business terms added to the rules; Gemini Nano explains in French on the French page |
| 0.5.1 | Corrected the Dutch sentence about the makers of the parts used |
| 0.5.0 | Page in English and Dutch, with language detection and a switch; all texts moved to `src/lang/` |
| 0.4.0 | Question "Is anyone in it under 18?"; recognises ages, classes and children's dates of birth; a known first name on its own now counts too |
| 0.3.1 | Licences chosen and completed; online version ready for GitHub Pages, with its own security policy; Gemini Nano online |
| 0.3.0 | List of first names; filter for places, companies and ordinary words; surnames on their own; tested on independent text |
| 0.2.0 | Original Rampart added; models moved to a background worker; warning while names may be missing; limits section updated |
| 0.1.0 | First version: fixed rules, Rampart Edge, optional Gemini Nano |
