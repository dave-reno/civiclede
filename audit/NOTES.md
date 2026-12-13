# Coverage and release checks

## December 12, 2026, Kansas City

The 1.6 replay uses the same 100 routes and captured responses as the 1.3 coverage check. It fetched public XML outside the phone and ran the app’s Java feed parser and merge logic against those responses. It used the captured date to evaluate time-sensitive searches. Dynamic archive searches follow the Kansas City calendar. The browser test replayed the merged results through the same HTML, CSS and JavaScript bundled in the APK. No external news corpus or test data is bundled with the installed app.

| Check | Result |
|---|---|
| Configured feeds and search routes | 100, with intentional overlap |
| Routes with usable links | 98 |
| Routes with a publication date within 10 days | 97 |
| Raw entries | 6,038 |
| Links after Java date filtering and deduplication | 3,340 |
| Additional search comparison | 125 of 160 matched, up from 115 |
| KCTV5 in that comparison | 13 of 14 matched, up from 9 before adding direct feeds |
| The Beacon | 12 of 12 matched |
| Telemundo KC | 11 of 13 matched |

These are overlapping search routes, not 89 independent publishers. The web interface applies additional duplicate and archive filters. Counts are neither audience estimates nor counts of distinct events. The UI displayed 3,307 links. The sample does not establish a percentage of the whole market.

## Limits and evidence

feed-check.csv lists parsed results per route. Univision KC returned HTTP 503, its backup query returned zero items and KC Hispanic News returned an old item. Check their publisher links manually. A station may also have aired a segment without posting it. Search windows can be truncated or delayed. KCTV5 gets supplemental searches by publication path to mitigate the 100-item search cap. The added direct station RSS routes include six KCTV5 pages plus KMBC, KSHB and FOX4 coverage. Historical window queries are cached between refreshes. Some feeds were collected earlier in the day than others. Results from different sources can reflect different times.

search-comparison.csv contains the independent web-search reference URLs. The spot check used date-constrained public search results from 17 domains, filtered for recent relative dates, plausible article paths and duplicate results. These are general headlines, not a representative sample of public works stories. The search sample was used during development and was not a held-out validation set. The check compared the same publisher’s URL path or headline using a token-set Jaccard score of at least 0.68 after removing common words. Exact paths were assigned 1. Redirected URLs, changed headlines and inconsistent publisher names can cause false misses. Similar titles can cause false matches. Results do not establish market-wide recall, precision or detection latency.

## Repeating tests

In a separate Java development environment, compile the app’s Feed.java, FeedPhoto.java, ArticleText.java, WatchRules.java, tests/PhotoTest.java, tests/ArticleTest.java and tests/Audit.java using JDK 17 with org.json 20240303 on the classpath. Create a trial directory. Run local.kc.signal.Audit with the path to feeds.json, trial folder, current ISO UTC timestamp and a fourth argument 'live' to fetch the current public feeds once. With only the first three arguments, the harness expects local 0.xml through 99.xml snapshots in the trial directory. It writes test.json there for UI testing. Additional tests require Python 3, Playwright and Chromium. Run python tests/qa.py from the project root with CHROMIUM set to the Chromium executable and trial/test.json from a recent audit.

The manual search comparison is a development snapshot. The CSV preserves reference URLs and match decisions. Original search results are not bundled. To repeat the background logic tests, compile WatchRules.java with tests/RulesTest.java under the same conditions and run local.kc.signal.RulesTest. The browser checks can also run without a snapshot using synthetic test records.

## Version 1.6 release checks

The replay found an eligible image URL for 977 of the 3,307 UI reports, including 597 KCTV5 reports. These counts reflect metadata, not guaranteed downloads. Nine spot checks returned image bytes from six outlets, KCTV5, KMBC 9, FOX4 KC, KSHB 41, Telemundo KC and The Beacon. A selection of the samples was used for visual checks in Chromium. Images and original feed snapshots are excluded from the distribution.

Run local.kc.signal.PhotoTest after the Java compilation described above. Tests cover media fields, enclosures, encoded markup, duplicate merging, rejected URL types and changed titles. The Playwright checks use a simulated photo bridge and test scrolling, cache reuse, grouped items, failed loads, settings persistence, bookmarks and responsive layouts at widths of 320 and 412 CSS pixels. The Android decoder and device behavior still need handset testing.

The signed APK is build 16 with the same package and certificate as build 15. Android signature and alignment checks passed. The Windows updater passed 14 simulated device cases. The original classifier produced the same confusion matrix when tested against the packaged assets.

## Previous 1.5 release checks

Build 15 retains the package ID and signing certificate of the supplied builds 10, 13 and 14. The APK passed signature and alignment checks. The Windows updater passed 14 simulated ADB cases including normal, wireless, wrong phone, damaged download, downgrade, signature conflict and failed verification.

The Java replay parsed 6,038 entries from the retained December 12 snapshots across 100 routes. The UI kept 3,307 links. Of those, 885 used feed article text, two used partial articles, 156 used summaries and 2,264 used only headlines. The 1,043 reports with extra text measure availability in this particular replay. The counts do not measure accuracy or market share. The feed replay made no page requests. In a separate check the Beacon page parser extracted 2,384 whitespace-delimited words from a stored page. Publisher layouts and access policies may change.

Run local.kc.signal.ArticleTest with the compiled Java classes for text extraction, duplicate handling, watchlist, expiry and restriction checks. It optionally accepts the path to a local Beacon story HTML file. The browser test adds article precedence over a conflicting headline, Spanish summaries, Mixed partial text, body-only watchlist matches, rating restoration, archive privacy and the exported input type. The panel screenshot was captured in Chromium with a simulated Android bridge using the replayed KCTV5 greenway cleanup report. See ml/MODEL.md for limits of the development benchmark.

## Previous 1.4 release checks

Build 14 uses the same package ID and signing certificate as 1.3. Verification includes APK alignment, signature and comparison of packaged assets to the source files. The Windows PowerShell updater was tested with 14 simulated ADB cases. No installation was performed.

The UI checks cover both older and 1.3 settings, archived reviews, saved links, automatic labels, manual changes and reset, notes and campaign inclusion, watchlist filters, sharing and export payloads. Simulated screenshots used Chromium with the Android bridge stubbed. The same saved news snapshot displayed 3,307 stories, with 3,304 assigned a polarity or Mixed and three Undetermined. That is coverage of the classifier, not a count of correct ratings. See ml/MODEL.md and ml/evaluation.json for benchmark results and limitations.

## Phone checks still needed

The UI was tested in Chromium with a simulated bridge. No Android emulator or physical phone was available. Check first launch, publisher links, sharing into the app, notifications, on-device translation, CSV and HTML file saves, and offline reopening on a handset. Android may delay background work. Always cross-check critical coverage directly with publishers.
