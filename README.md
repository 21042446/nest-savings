# Nest — savings & spending

A calm, private money app for households, built as a single static site. Track savings
goals, everyday spending, budgets, shared income and who saved what — all in a liquid-glass
interface that works offline.

No server, no build step. Your account and all your figures live in your browser.

## Install it as an app

Nest is a PWA, so it can run full-screen from a home-screen icon and keep working offline.

- **iPhone / iPad** — open the site in Safari, tap **Share → Add to Home Screen**.
- **Android** — open it in Chrome, tap the **⋮** menu → **Install app** (or *Add to Home screen*).
- **Desktop** — click the install icon in the address bar.

Installing needs a web address (`https://…` or `localhost`), not the `file://` path.

## Open it

**Simplest:** double-click `savings/index.html`. The app is plain HTML, CSS and classic
JavaScript, so it runs straight from `file://`.

**Or serve it** (nice for phones on the same Wi-Fi):

```sh
cd savings
npx serve .
# or
python -m http.server 8080
```

Then open the printed address. To use it from a phone, visit `http://<your-computer-ip>:8080`.

## What it does

- **Overview** — total saved, this month's savings and spending, money in, projected finish,
  a 12-month balance chart, where the money is saved, top spending categories, recent
  activity and plain-language insights.
- **Goals** — savings goals with target amounts, target dates, icons and colours. Progress,
  required monthly pace and funding status are calculated for you. Archive goals instead of
  deleting them.
- **Spending** — monthly budget, month-by-month spending trend against that budget, a card
  per category with its own monthly budget, and the month's expenses. Tap the pencil to set
  a budget.
- **Activity** — every entry in one ledger: saved, withdrew, spent, received. Filter by type,
  search notes/goals/categories/people, delete with undo, export CSV.
- **People** — split entries between household members and see who saved and spent what.
- **Settings** — currency (KES, USD, EUR, GBP, ZAR, NGN, UGX, TZS, INR, AED, CAD, AUD),
  monthly savings target, monthly spending budget, theme (auto / light / dark), JSON backup
  and restore, CSV export, load sample data, start fresh, delete everything.

Keyboard: press **N** anywhere (outside a field) to add an entry.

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
- **Settings → Account** has *Manage* (name, email, password and question), *Reset password*
  and *Lock now*.
- Reopening the app asks again when the browser session ends; it also locks after 15 minutes
  of inactivity and after 10 minutes in a background tab.
- Only salted **PBKDF2-SHA256** hashes are stored (`nest.lock.v1`) — never the password or the
  answer. The email is kept as plain text so the sign-in screen can show it.
- The account is a privacy screen for a shared phone or laptop, not encryption. Someone with
  developer tools on this device can still read the browser's storage, and clearing site data
  removes both the account and the data.
- Each device keeps its own account and its own copy of the numbers. To move your figures to
  another device, use **Settings → Export backup**, then **Restore from backup** there.

## Your data

- Saved locally in browser `localStorage` under the key **`nest.savings.v1`**.
- Nothing is uploaded. There is no analytics, no CDN, no network request after load.
- Data belongs to the browser and profile you use. Clearing site data, using private
  browsing, or switching browsers/devices means starting over.
- **Back up** from Settings → *Export backup* (JSON). Restore with *Restore backup*.
  *Export CSV* gives you a spreadsheet-friendly copy of the ledger.

The app opens with a small sample household (four goals, six categories, nine months of
entries) so the charts have something to show. Dismiss the banner with **Keep exploring**,
or choose **Start fresh** to clear it and begin with your own numbers.

## Files

```
savings/
  index.html          shell, top bar, script order, PWA meta tags
  manifest.webmanifest  install metadata (name, icons, standalone display)
  sw.js               service worker: offline app shell
  _headers            Netlify content-type fixes for manifest and worker
  icons/              app icons (192, 512, maskable, Apple touch) + logo.svg
  assets/
    styles.css        design tokens, liquid-glass system, controls
    pages.css         page layouts, cards, charts, responsive + safe-area rules
    splash.js         loading screen controller
    lock.js           password gate, security question, auto-lock
    store.js          data model, seed data, derived figures
    ui.js             DOM helpers, icons, formatting, SVG charts, modals, toasts
    views.js          shared view helpers + overview
    views2.js         goals + spending
    views3.js         activity + people + settings
    app.js            state, routing, entry/destructive actions, import/export, boot
    app2.js           goal, category and person dialogs
```

All scripts use the IIFE + global namespace pattern (`NestStore`, `NestUI`, `NestViews`,
`NestApp`) and load in dependency order from `index.html`. There is no bundler and no
framework.
