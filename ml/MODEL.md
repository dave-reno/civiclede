# CivicLede 1.6 beta · Article sentiment

CivicLede estimates the tone of a single report on the device. Tap the rating to see the input type, word count, sentence breakdown when available, and manual controls. The app evaluates stories as needed and caches the results in memory. This is an experimental estimate of language and events. It cannot establish intent, reputation, public opinion or who is responsible.

## Selecting and scoring text

The Android reader cleans publisher content fields, removes common boilerplate and repeated paragraphs, and separates summaries from article text. Article text must have at least 45 whitespace-delimited words and differ from the description. An apparent excerpt ending in an ellipsis needs at least 100 words to be labeled partial. Article input is capped at 32,000 characters, with truncation disclosed. Descriptions and shorter material are capped at 3,000 characters and treated as summaries. Duplicate headlines and snippets under five words are ignored. Feed entries can be incomplete even without an ellipsis. A supported article page can replace a summary. Failed retrieval leaves the best available feed material intact.

The app scores the best single text available. It does not add the headline to the body. The displayed word count includes numbers and treats hyphenated words as one. Sentence splitting, duplicate suppression and English or Spanish selection are approximate. Acronyms, quotations, abbreviations, boilerplate and mixed languages can change a result. With no usable text it scores the headline alone.

The document method uses [within-document aggregation](https://doi.org/10.1111/joes.12370). Each readable, distinct sentence gets one vote using the short-text classifier below. Positive and Negative contribute +1 and −1 respectively. Neutral contributes zero. Mixed counts half toward each polarity. If both polarities reach 20% of scored sentences the result is Mixed. Otherwise a signed mean of at least +0.15 or at most −0.15 gives Positive or Negative. Remaining scores are Neutral. These cutoffs are CivicLede beta choices. They have not been validated for articles. A few strongly worded statements can be outweighed by neutral background reporting. Consider the evidence before using a score.

## Short-text classifier and sources

CivicLede uses its own compact, class-balanced multinomial logistic regression model. It uses two measures of lexical valence and six groups of local news event cues. The same JavaScript extractor is used in training and on the phone. The app normalizes words and handles simple negation. Some administrative phrases are excluded from event cues. The highest scoring of three classes wins. The lack of strong evidence often yields Neutral. A separate rule assigns Mixed when clauses separated by a contrast marker or semicolon have opposing predictions. Undetermined is reserved for input with no readable alphabetic tokens in the supported languages.

* [Strapparava and Mihalcea, SemEval-2007 Task 14, Affective Text](https://aclanthology.org/S07-1013/) defines headline valence. The trainer uses 250 English trial headlines plus 144 original municipal examples in English and Spanish from headlines.tsv. It holds out the 1,000 test examples from fitting. Values at or below −50 are negative, values at or above 50 are positive and the remainder are neutral, following the task README. This is a supervised adaptation of the research task.
* [Hutto and Gilbert, VADER](https://github.com/cjhutto/vaderSentiment) provides English lexical valence. CivicLede extracts alphabetic terms of at least three characters. It does not implement the full VADER rule set.
* [Gravano and Dell’ Amerlina Ríos, Spanish DAL](https://github.com/abcsds/sdal) provides Spanish pleasantness scores. The separate table in sdal.js folds accents, drops part-of-speech suffixes, keeps ratings at least 0.55 from 2 and rescales by subtracting 2 and multiplying by 3. That adapted table is shared under CC BY-SA 3.0. See app/src/main/assets/NOTICE.txt, SDAL-LICENSE.txt and VADER-LICENSE.txt.
* Topic grouping retains the prior LSA vectors from [MAD-TSC](https://aclanthology.org/2023.acl-long.461/) training text and concepts.txt. This grouping model is independent of headline sentiment. Its notice is in MAD-TSC-LICENSE.txt.

## English headline evaluation only

No accuracy estimate is available for complete articles, excerpts, summaries, Spanish or the local news market. The bundled JS classifier matched 639 of 1,000 English reference labels, with macro F1 of 0.528. Always predicting Neutral would match 590. The matrix below shows predicted counts by reference class. No test record was assigned Mixed or Undetermined. The test set has no separate Mixed reference class.

| Reference | Negative | Neutral | Positive |
|---|---:|---:|---:|
| Negative | 107 | 147 | 1 |
| Neutral | 59 | 491 | 40 |
| Positive | 5 | 109 | 41 |

The model often misses strong sentiment and is particularly conservative on positive headlines. Test results were inspected during development. These numbers are a development benchmark, not independent validation in Kansas City. Spanish and Mixed have functional checks only. The supplemental training examples and functional tests reflect the intended scenarios, so passing those tests does not establish accuracy on other stories.

## Rebuild and check

The prebuilt Android assets require no extra installations or network calls for classification. To retrain, use Python 3.12 and Node.js 18 or later. From the project root run `python -m pip install -r ml/requirements.txt` and `python ml/train.py cache`. The trainer fetches the three public resources, verifies SHA-256 digests and regenerates classifier.js, sdal.js and evaluation.json. Run `python tests/model_check.py cache` to repeat the test split and 11 functional checks using JS. A second optional argument gives the APK path to verify against packaged assets. Keep the original assets when checking a previously signed APK. To rebuild the separate semantic grouping vectors, run `python ml/grouping.py cache`.

The app stores user corrections locally, separately from built-in weights. They apply only while both article ID and headline match. A changed headline receives a new estimate. Resetting a correction immediately restores the automatic rating. Older entity-specific reviews remain in archived notes and are excluded from all 1.6 sentiment totals.


## How to test an improvement

1.6 keeps the classifier and all 1.5 thresholds unchanged. On the 1,000-headline test the model missed 361 items. Of these, 147 negative and 109 positive headlines were rated Neutral. It recognized only 41 of 155 positive headlines and 107 of 255 negative ones. Improving those two classes while preserving correct neutral calls is the first priority.

1. Define one question for reviewers. For example, what overall impression does this report convey about the reported event? A factually written report of a crash may describe a negative event. Do not infer approval or blame toward a specific organization. See [Sentiment Analysis in the News](https://aclanthology.org/L10-1623/).
2. Start with a random pilot of about 200 KC stories across outlets, topics and languages. Have two people label the same text independently before seeing the model output. Agree on Mixed, Undetermined and language-specific examples. Resolve disagreements and check label consistency before scaling up. Use manual corrections to discover hard cases. Corrections alone overrepresent failures, and the app never retrains itself.
3. Separate training, development and final test stories by event, date and syndication group. Keep a later period untouched until the method is fixed. Include examples of both successful and unsuccessful projects, closures, service restorations, criticism and routine notices. Maintain separate results for English and Spanish, headlines, summaries and article bodies.
4. Compare the existing eight features with regularized logistic regression using word and two-word phrase counts weighted by TF-IDF. Test phrase features such as “service restored” and “still without” alongside current cues. Fit the vocabulary and weights on training rows only. Select regularization, class weights and document cutoffs using group-aware validation. See [Wang and Manning on bigrams](https://aclanthology.org/P12-2018/) and [grouped splitting](https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.StratifiedGroupKFold.html).
5. Report raw counts, accuracy, macro F1, per-class precision and recall, and the fraction of reports scored. Count abstentions explicitly. Keep the old method and an always-neutral baseline in the same comparison. An 80–90% goal needs a new independent test. Do not attribute a result on a filtered subset to all reports.
