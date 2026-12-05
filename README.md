# Job search tracker

A single-page app for tracking job applications, moving each one through your pipeline, and grading roles against your own career goals, with optional AI grading by Claude.

**Live demo:** open it on GitHub Pages. It loads with sample data so you can see everything working right away, and you can clear it and start your own.

## Features

- **Log applications**: company, role, status, date applied, location, work mode, salary range, posting link, contact, next step and notes.
- **Pipeline view**: counts for Saved, Applied, Screening, Interviewing, Offer, Rejected and Withdrawn. Click a stage to filter. Change status straight from the list; each change is recorded in the application's history.
- **Grade against your goals**: rate each role 1–5 on your criteria. The grade is a weighted average (A 85+, B 70–84, C 55–69, D 40–54, F under 40). Any ticked dealbreaker makes the role an F. The default criteria fit an early-career search for breadth: business skills, technical skills, pay, time and balance, a path to owning a business, mentorship and breadth of work.
- **Guided goal questions**: a short questionnaire (career stage, how much each theme matters, pay, work mode, long-term aim, dealbreakers) builds your grading criteria and weights. Rerun it anytime from the Goals & grading tab.
- **AI grading**: paste a job posting and Claude (`claude-opus-5-5`) rates it on each of your criteria with a one-line reason, flags dealbreakers, fills in company, role, location, work mode and salary, and writes a short summary with a question to ask in the interview. You can adjust any rating before saving.
- **Editable goals**: set your target titles, salary, work mode and locations, and add, remove or reweight criteria and dealbreakers. Roles paying below your target salary are flagged.
- Search, sorting (newest, best grade, recently updated, company), and a JSON export for backups.

## Running it

It's two static files (`index.html` and `app.js`) with no build step, no dependencies and no server. Open `index.html` in a browser, or publish it with GitHub Pages (Settings → Pages → deploy from the `main` branch, root folder).

Data is saved in your browser's local storage on that device. Use **Back up data** on the Goals tab to download a JSON backup, and **Restore backup** to load one (on this or another device).

## AI grading setup and cost

1. Create an API key in the [Claude Console](https://console.anthropic.com/settings/keys).
2. In the app, open **Goals & grading → AI grading**, paste the key and click **Use key**.

By default the key is kept in memory for that visit only and is gone when you close or reload the page. Tick **Remember the key on this device** to keep it in local storage, and use **Forget key** to remove it. The key is sent only to `api.anthropic.com`, straight from your browser (the app has no backend), and is never part of this repository. Anyone using the public demo brings their own key and pays for their own usage. Setting a monthly spend limit in the Claude Console is a good safeguard.

Each grading is one request to Claude Opus 5.5 ($4 per million input tokens, $20 per million output tokens). A typical posting plus your goals is a few thousand tokens, so one grading costs roughly 2–5 cents. Grading 100 postings costs a few dollars.

Without a key, everything else works and you rate roles yourself.

## Security

- **No third-party code.** No libraries, CDNs, analytics or web fonts. Everything the page runs is in `app.js`.
- **Strict Content Security Policy** (in `index.html`): scripts may only come from the site itself (no inline scripts), the only network destination allowed is `api.anthropic.com`, and forms, plugins, frames and `<base>` tags are blocked. If someone managed to inject markup, the browser still wouldn't run it or send data elsewhere. Inline styles are allowed, which can't run code.
- **Untrusted text is escaped.** Job details, notes, imported backups and AI output are treated as untrusted. They are escaped before they go into the page, so text like `<script>` shows up as text.
- **Data is validated** when it's loaded from storage, imported from a backup, or returned by the AI: unknown fields are dropped, lengths are capped, ratings must be 1–5, statuses and work modes must be known values, links must be `https://`, and dealbreakers must be ones you defined.
- **Prompt injection is contained.** A job posting could contain text that tries to steer the AI. Claude's answer is forced into a fixed JSON shape and then validated, so the worst a hostile posting can do is skew that one role's ratings, which you review before saving.
- **No referrer** is sent when you follow a link out of the app.
- **Your data stays with you.** Applications and goals live in your browser's local storage. Nothing is sent anywhere except a posting and your goals when you choose **Grade with AI**.

## Cautions

Please read these before using the app with your own data or API key.

- **Shared devices.** Anyone who uses the same device and browser can open the app and see your saved jobs, and a remembered API key. Keep the default of not remembering the key, and only tick "Remember the key on this device" on a computer only you use.
- **Set a spend limit.** In the [Claude Console](https://console.anthropic.com/), set a monthly spend limit on your account so a leaked or misused key can't run up a large bill.
- **Your key is for personal use.** The key goes from your browser straight to Anthropic, so whoever has it can use your account. Don't share it, don't paste it into someone else's copy of the app, and don't put it in a public site for other people to use.
- **Browser storage isn't encrypted.** Jobs, notes and a remembered key are stored as plain text in your browser. Don't store anything more sensitive than job notes, such as passwords, ID numbers or bank details.
- **Clearing browser data deletes your jobs.** Clearing site data or browsing history, using a private window, or switching browsers or devices means your data is gone or out of reach. Use **Back up data** regularly and keep the file somewhere safe.
- **Never commit an API key.** Don't put your key in `index.html`, `app.js` or any other file in this repository, not even temporarily. Git history keeps it even after you delete it. If a key is ever exposed, delete it in the Claude Console right away and create a new one.
