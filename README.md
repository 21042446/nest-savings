# Nest — savings & spending

A calm, private money app for households, built as a single static site. Track savings
goals, everyday spending, budgets, bills, shared income and who saved what — all in a
liquid-glass interface that works offline.

No server, no build step, no cloud account. Your sign-in and all your figures live in your
browser.

## Open it

**Hosted (recommended for phones and updates):**

- Netlify — <https://nest-savings.netlify.app>
- GitHub Pages — <https://21042446.github.io/nest-savings/>

Both links run the same app, but each keeps **its own local data**. Installing from one link
and opening the other will look like an empty Nest. Pick one link per device and stay with
it, or move figures with a backup.

**Locally:** double-click `savings/index.html`. The app is plain HTML, CSS and classic
JavaScript, so it runs straight from `file://`. Installing, QR sharing and automatic updates
need a hosted link (`https://…` or `localhost`).

**Or serve it** on your own network:

```sh
cd savings
npx serve .
# or
python -m http.server 8080
```

Then open the printed address. From a phone on the same Wi-Fi, use
`http://<your-computer-ip>:8080`.

## Install it as an app

Nest is a PWA: it can run full-screen from a home-screen icon, keep working offline and
receive new versions.

- Use **Install** in the top bar, or **Install app** on the lock screen / in Settings.
- **Android (Chrome, Edge):** browser menu **⋮ → Install app** (or *Add to Home screen*).
- **iPhone / iPad:** open the site in **Safari**, tap **Share → Add to Home Screen**. Safari
  is the browser that can install web apps on iOS.
- **Desktop:** click the install icon in the address bar, or the browser menu → *Install Nest*.

The install prompt is used when the browser offers one; otherwise Nest shows the correct
manual steps for the device. Install from the same link every time so updates reach the same
copy.

## Share Nest with someone

**Share** in the top bar (or *Share app* on the lock screen) shows:

- a locally generated **QR code** for the current link,
- the link itself, with **Copy link** and the phone's native **Share** sheet.

Scanning the code opens Nest on the other phone. They get their own empty copy and create
their own local account — no figures, email addresses or passwords are sent with the link.
The QR is drawn on the device by the bundled MIT `qrcode-generator`; no QR service is called.

## What it does

- **Overview** — total saved, this month's savings and spending, money in, projected finish,
  **Safe to spend** (budget minus spending and bills still due), an **Upcoming** list,
  a 12-month balance chart, where the money is saved, top spending categories, recent
  activity and plain-language insights.
- **Goals** — savings goals with targets, dates, icons and colours. Progress, monthly pace
  needed and funding status are calculated. Archive goals instead of deleting them.
- **Spending** — monthly budget, month-by-month spending against that budget, a card per
  category with its own budget, and the month's expenses.
- **Activity** — every entry in one ledger: saved, withdrew, spent, received. Filter by type,
  person and month; search notes/goals/categories; delete with undo; export CSV.
- **New entry → Repeat a past entry** — search earlier entries and tap one to pre-fill type,
  amount, category or goal, person and note. Nothing is saved until you review and submit.
- **Bills & income** — recurring rent, subscriptions, salary or monthly savings transfers.
  Choose a day of the month; Nest posts the entry once when you open the app on or after that
  day. Pause, edit or delete a schedule at any time. Posted entries stay in Activity.
- **People** — split entries between household members and see who saved and spent what.
- **Help** — a full in-app guide from the top bar, the lock screen or **Settings → Help &
  updates**. It covers accounts, goals, budgets, bills, backups, installing, sharing and
  updates.
- **Settings** — currency, monthly savings target and spending budget, theme, local account,
  install/share QR, JSON backup and restore, CSV export, sample data, updates and delete-all.

Keyboard: press **N** anywhere outside a field to add an entry.

## Account and sign-in

The first time Nest opens on a device it asks you to create an account:

- your **name** and **email address**,
- a **password** (at least 8 characters),
- a **security question** (default: *What is your favourite book?*) and its answer.

Sign in with the email address and password. The account is stored on that device — there is
no server and no cloud sync, so Nest never sends your email or password anywhere.

Details:

- **Forgot password?** on the sign-in screen → confirm your email → answer the question →
  choose a new password.
- **Settings → Account & lock** has *Manage* (name, email, password and question), *Reset
  password* and *Lock now*.
- Reopening the app asks again when the browser session ends; it also locks after 15 minutes
  of inactivity and after 10 minutes in a background tab.
- Only salted **PBKDF2-SHA256** hashes are stored (`nest.lock.v1`) — never the password or the
  answer. The email is kept as plain text so the sign-in screen can prefill it.
- The account is a privacy screen for a shared phone or laptop, not encryption. Someone with
  developer tools on this device can still read browser storage, and clearing site data
  removes both the account and the data.
- Each device and each hosted link keeps its own account and its own copy of the numbers. To
  move figures, use **Settings → Export backup**, then **Restore from backup** on the other
  copy.

## Updates

Nest is versioned (`assets/version.js`) and uses a service worker to cache the app shell.

- When a new version is published, an in-app banner appears: **“Nest x.y.z is ready”** with
  **Later** and **Refresh**.
- **Refresh** activates the waiting service worker and reloads once. The app finishes saving
  before the old copy is replaced.
- **Settings → Help & updates → App version → Check** asks the browser for a new version now.
  It shows the current version and build date.
- The first visit installs the shell automatically. Opening `file://` still works, but
  automatic updates only apply to hosted copies.

## Your data

- Saved locally in browser `localStorage` under the key **`nest.savings.v1`**.
- Nothing is uploaded. There is no analytics, no CDN and no network request after load,
  apart from the service worker checking for a new app version.
- Data belongs to the browser and profile you use. Clearing site data, using private
  browsing, or switching browsers/devices means starting over.
- **Back up** from Settings → *Export a backup* (JSON). The file includes goals, entries,
  people, categories, recurring schedules and settings. Restore with *Restore from backup*.
  *Export CSV* gives you a spreadsheet-friendly copy of the ledger.
- Clearing site data or deleting the browser erases Nest. Export a backup first.

The app opens with a small sample household (four goals, six categories, nine months of
entries and a few recurring schedules) so the charts have something to show. Dismiss the
banner with **Keep exploring**, or choose **Start fresh** to clear it and begin with your own
numbers.

## Files

```
savings/
  index.html            shell, top bar, script order, PWA meta tags
  manifest.webmanifest  install metadata (name, icons, standalone display)
  sw.js                 service worker: offline shell + update handoff
  _headers              Netlify content-type fixes for manifest and worker
  icons/                app icons (192, 512, maskable, Apple touch) + logo.svg
  assets/
    styles.css          design tokens, liquid-glass system, controls
    pages.css           page layouts, cards, charts, help/QR/recurring styles
    version.js          release version and build date
    splash.js           loading screen controller
    install.js          install prompt capture + manual device instructions
    share.js            share sheet, QR modal, copy/share actions
    qrcode.js           vendored MIT qrcode-generator
    help.js             in-app help guide
    update.js           service worker registration + update banner
    lock.js             password gate, security question, auto-lock
    store.js            data model, seed data, recurring + derived figures
    ui.js               DOM helpers, icons, formatting, SVG charts, modals, toasts
    views.js            shared view helpers + overview
    views2.js           goals + spending
    views3.js           activity + people + settings
    app.js              state, routing, entry/destructive actions, import/export, boot
    app2.js             goal, category, person and recurring dialogs
```

All scripts use the IIFE + global namespace pattern (`NestStore`, `NestUI`, `NestViews`,
`NestApp`) and load in dependency order from `index.html`. There is no bundler and no
framework.

## Publishing

The helper scripts in the parent folder deploy the `savings` folder:

```sh
GITHUB_TOKEN=… node scripts/github-publish.mjs nest-savings savings
NETLIFY_TOKEN=… node scripts/netlify-deploy.mjs nest-savings savings
```

The GitHub Pages site is published from the repository root of `main`. After a push, Pages
can take a minute to rebuild. Use the Pages URL, not the repository page, when opening it on
a phone.
