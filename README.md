# CivicLede 1.6 Beta

CivicLede is a free Android app for following Kansas City metro news, with a focus on public works and utilities. It brings local coverage together with a daily briefing, watchlists, publisher photos, and experimental on-device sentiment in English and Spanish. It requires no subscription or API key.

## Why I built it

I built CivicLede with ChatGPT as a personal project inspired by my work in public works communications. I wanted one place to keep up with metro coverage and catch stories that could matter to my team, whether it was a road closure, a utility disruption, or a project getting attention. I’m sharing the app and its source so others can try it and adapt it for their own communities.

## Beta and responsible use

**CivicLede is an experimental beta for finding and organizing coverage. A person must review the original reporting and verify important facts before making decisions or communicating publicly.**

Coverage depends on what publishers make available and what the app can retrieve and display. Stories, updates, images, and article text may be missing, delayed, incomplete, duplicated, or grouped incorrectly. Automated briefings, watchlist matches, alerts, and sentiment ratings can be wrong. A sentiment rating may use only the text available to the app, including a summary or headline. For emergencies and time-sensitive decisions, rely on official alerts and primary sources.

CivicLede is provided as is, without warranty, as described in the [MIT License](LICENSE). You are responsible for how you use the information it surfaces.

## Install or upgrade

Open the supplied APK on an Android 10 or newer phone with an updated Android System WebView. Confirm Update if Android recognizes the installed version. The 1.6 APK is build 16 and uses the package and signing certificate from the supplied 1.0, 1.3, 1.4 and 1.5 APKs. Keep your current installation if Android reports a signature conflict. Uninstalling removes local data. The optional Windows updater is for an already paired or authorized Pixel 11 Pro.

A first refresh uses public feeds and searches. Allow roughly a minute and a variable amount of data. The sample collected about 14 MB of XML. An empty cache needs internet. Subsequent openings can show previous results while checks run.

## Photos in 1.6

After updating, let the first refresh finish. Look for a wide photo on the lead story in Briefing, a square thumbnail in Feed and Saved, one thumbnail per watchlist group and a larger image above the headline in Story details. A photo belongs to the specific report shown. If its feed lacks a usable image the card stays text-only. An outlet may supply generic stock photography or a still from its video.

**Settings → Show publisher photos** is on by default. Disable it and save settings to avoid further photo requests. Supported image hosts receive ordinary network requests when you approach a card. The app requests no separate article pages for images. It takes candidate URLs from publisher feed fields or embedded story images. A matching direct result can add a photo to a Google News listing. Image availability depends on publishers, network and expiry.

The native loader accepts HTTPS on listed hosts only, rejects redirects, checks media type and dimensions, limits each download to 4 MiB and shrinks accepted images to at most 800 pixels along the long side. The interface allows up to three requests at a time and reuses up to 32 results within a 4.2-million-character memory budget. Bookmarks may retain the publisher image URL. Photos are excluded from CSV, HTML reports, training and the distributed app. Alert checks collect metadata only.

## Sentiment

The first refresh after upgrading requests new feed data. A saved rating or a headline estimate may appear while the check is running. Open a report and tap Sentiment to see what the model actually read. Labels distinguish feed article text, a supported publisher page, a partial article, a summary and the headline alone. Feed text can be shorter than the publisher’s website. The app does not combine the text of different publishers for a rating. Article accuracy has not been established.

Public publisher RSS and Atom feeds provide most article text. The only web-page fallback in 1.6 is for eligible direct links to The Beacon. For at most two candidate stories per refresh the app checks the site’s crawler rules and requests static paragraphs when time and access permit. It does not log in, execute publisher scripts or follow page redirects. Search results and videos do not supply trusted full text. Manually added links are headline-only unless the same link is also collected in a feed. Use Read original for the publisher’s copy.

## Try it

1. **Briefing** ranks KC stories using topical relevance, recency, watchlist matches and outlet count. It highlights a developing story and, when available, a second subject. When available, an attributed excerpt adds context. Tap a headline for the sources. The first view uses the past 24 hours. Marking the briefing read sets a common cutoff for all lists. A watchlist can also be marked read separately. New counts use the first time a link was found after that cutoff. Updated wording at the same URL usually will not count as a new link.
2. **Watchlists** has pinned topics and an optional KCK & Wyandotte list. Tap the pencil or the bell to edit phrases or schedule alerts. Use one phrase per line. At least one main phrase and every required phrase must occur. The rules run across the headline and available publisher text, including exclusions and place filters. If places are specified, one place must occur. A matched phrase in the campaign checks is a prompt to review context. Only you can mark it accurate. Phrases use case-insensitive word boundaries. Place names and language estimates can miss coverage. Set an end date or pause tracking to keep the stored list available for browsing.
3. **Coverage timelines** group likely related reports. The app uses route numbers, headline and article vocabulary overlap, publication times and semantic similarity. Small differences can split a story or combine similar events. Outlet counts include aggregators. Read the source before assuming an outlet independently reported an event. “What changed” reflects changes in coverage, not independently verified facts about an incident.
4. **Sentiment** appears next to each headline. Tap a headline to see the rating in Story details. Tap the label to inspect it. In **Change rating**, choose Positive, Neutral, Negative, Mixed or Undetermined. **Restore automatic rating** reverses an edit. No setup is required. Notes and campaign checks remain optional. Prior reviews of named entities are archived under Notes & campaign checks and excluded from these totals. Ratings stay on the phone and do not retrain the model. Bookmark a story to retain it beyond the rolling cache. See [the model card](ml/MODEL.md) for method, limitations and results.
5. **Feed** searches retained headlines, available story text and outlets. Watch phrase creates a story rule from search text. The selected feed filter and outlet search are not copied to the new rule. Add a missed HTTPS link here or share a link from Android. **Saved** holds bookmarks independently of cache expiry.
6. **Insights** compares equal halves of the selected publication period and shows outlet shares of retained links. These are coverage counts, not audience reach. Totals combine automatic estimates with any corrections you made. CSV includes the automatic estimate, current rating, text source and word count. Export CSV for link-level records or HTML for a readable report. Exports may include private notes, watchlist details and publisher headlines. Check the contents before sharing.

## Data and alerts

* Settings → Source checks lists 100 overlapping routes. Recent means a dated result within ten days of a check. Direct station RSS is queued before search routes. [Coverage checks](audit/NOTES.md) document gaps and the results of one replay.
* Background checks default to off. Enable a schedule and Android notifications to receive alerts. The first collection establishes a baseline. Next scheduled check alerts are for newly discovered matches published in the past two days. The morning digest runs on the first scheduled check from 7 AM until 2 PM local time. Android may delay jobs. The general morning notification is separate. These checks cannot substitute for emergency alerting.
* Standard routes use fixed queries, public RSS and YouTube feeds. Extra Google News searches are off by default. Enabling one sends the first six main phrases, normalized and limited to 52 characters each, with Kansas City. Other filters run locally. Translation can use the Android language service. Opening the optional external translator sends the headline to Google.
* The rolling cache holds at most 6,500 links for up to 30 days. The private text cache has a separate 7 MB budget, newest links first. Text older than ten days since collection is cleared during refresh. Bookmarks keep a snapshot of the rating, counts and a few signal words when available. Article bodies and summaries are excluded from bookmarks and exports. Saved stories, manually added links and notes are separate. Settings and the saved archive share a five-million-character limit. Do not use the beta as your only archive.
* Unusual volume compares the most recent 24-hour link count with seven previous daily counts. It needs five recent links and three earlier nonempty days, and triggers above the mean plus three times the square root of the mean (floored at one). It is a heuristic. Backfill and repeat coverage can trigger it.

## Build from source

Open the extracted folder containing `settings.gradle` in Android Studio. Use JDK 17, Android SDK 35, Build Tools 35 and the included Gradle 8.9 wrapper. Allow Gradle sync to finish. Run `gradlew.bat :app:assembleDebug` on Windows or `./gradlew :app:assembleDebug` on macOS or Linux. The debug APK is in `app/build/outputs/apk/debug/`. Model files are already bundled. No Python tooling is needed to run or compile the app.

Debug builds and releases signed with your own key cannot replace the supplied APK. For a side-by-side development install change `applicationId` in `app/build.gradle` to a unique value, keeping the Java namespace. Use Android Studio’s signed APK workflow and your own private keystore for your releases. The original private signing key is excluded.

The supplied APK was compiled directly with ECJ, the SDK 35 platform, aapt2, D8, zipalign and apksigner. See [test notes](audit/NOTES.md). No Android Studio build, emulator or physical handset was available for the release check.

## Files and reuse

* `app/src/main/assets` holds the interface, model weights, topic logic and source registry. `app/src/main/java/local/kc/signal` holds the Android host, parser, archive, watchlist matcher and scheduler.
* `ml` includes the training script, original municipal templates, evaluation summary and research notices. `tests` includes Java and browser checks. The adapted Spanish DAL table is provided separately under CC BY-SA 3.0. Refer to app/src/main/assets/NOTICE.txt for credits and terms. The app contains no curated story collection, publisher corpus, account credentials or analytics service.

## License

The original CivicLede application code is available under the [MIT License](LICENSE). You may use, modify, and share it, including for commercial use, provided you keep the copyright and license notices.

Third-party components retain their own terms. DM Sans uses the SIL Open Font License, the Gradle wrapper uses Apache 2.0, and the adapted Spanish DAL table uses CC BY-SA 3.0. See the [third-party notices](app/src/main/assets/NOTICE.txt) for details. Publisher headlines, articles, images, and external services remain subject to their owners’ terms.
