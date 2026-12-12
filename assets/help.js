/* Nest help guide — available before sign-in and from any screen. */
(function () {
  "use strict";

  function U() {
    return window.NestUI;
  }

  function step(title, text) {
    var u = U();
    return u.h("li", {}, u.h("strong", {}, title), " ", text);
  }

  function topic(title, body, open) {
    var u = U();
    var wrap = u.h("details", { class: "help-topic" }, u.h("summary", {}, title));
    if (open) wrap.setAttribute("open", "");
    wrap.appendChild(u.h("div", { class: "help-body" }, body));
    return wrap;
  }

  function list(items) {
    var u = U();
    return u.h("ul", { class: "help-list" }, items.map(function (item) { return u.h("li", {}, item); }));
  }

  function content() {
    var u = U();
    var intro = u.h("div", { class: "help-intro" },
      u.h("p", {}, "Nest is a private money app for savings goals, everyday spending and the people you share money with. Everything lives in this browser — there is no server and no cloud account."),
      u.h("ol", { class: "help-steps" },
        step("Create your account.", "Your name, email, password and a security question. It stays on this device."),
        step("Add a goal.", "Give it a name and target. A date is optional and turns on monthly pacing."),
        step("Record money.", "Use New entry for savings, spending, income and withdrawals."),
        step("Set a budget.", "In Settings, add a monthly budget and category limits."),
        step("Back up.", "Export a JSON or encrypted backup now and then. Clearing site data erases Nest.")
      ),
      u.h("div", { class: "help-quick" },
        u.h("button", { class: "btn sm", type: "button", onclick: function () { if (window.NestShare) window.NestShare.install(); } }, u.icon("download", 14), "Install app"),
        u.h("button", { class: "btn sm", type: "button", onclick: function () { if (window.NestShare) window.NestShare.open(); } }, u.icon("share", 14), "Share Nest")
      )
    );

    var topics = [
      topic("Signing in and the lock", list([
        "Your email and password unlock Nest on this device. The password is stored only as a salted hash.",
        "Choose a security question you will remember. It lets you set a new password if you forget the old one.",
        "Nest locks after 15 minutes idle, or after 10 minutes in the background. Use Lock now in Settings whenever you hand the device to someone.",
        "Forgot your password? Tap 'Forgot password?' on the lock screen and answer the security question.",
        "Each browser or device has its own account and data. Use Share to pass the app on, and a backup to move your figures."
      ]), true),
      topic("Adding savings, spending and income", list([
        "New entry opens the ledger form. Pick Saved, Spent, Received or Withdrew.",
        "Saved and Withdrew can be linked to a goal. Spending can be linked to a category and a person.",
        "The note field is for the merchant, bill or reason — it makes Activity searchable.",
        "Tap any row in Activity to edit or delete it. Deleted rows can be restored with the Undo toast.",
        "Income is money coming in; it does not add to your saved balance until you save it."
      ])),
      topic("Goals and deadlines", list([
        "A goal needs a name and a target amount. Add a date to see the monthly amount needed to finish on time.",
        "A goal card shows saved, remaining and pace. If the date has passed it is flagged as overdue.",
        "Archive a finished goal from its menu. Archived goals leave the totals but keep their history.",
        "The Overview projection estimates a finish date from your last three months of net saving."
      ])),
      topic("Budgets and Safe to spend", list([
        "Set a monthly spending budget in Settings. Category budgets are optional and are set on each category.",
        "Safe to spend subtracts what you have spent this month, plus bills still due, from your monthly budget.",
        "Safe to spend is a guide, not a bank balance. It only uses the entries and budgets you have added.",
        "When a category goes over its budget, the bar turns red and the entry form warns you before saving."
      ])),
      topic("Recurring bills and income", list([
        "Open Settings > Bills & income (or Upcoming on Overview) to add rent, subscriptions, salary or a monthly transfer.",
        "Choose a day of the month. Nest posts the entry automatically the first time you open the app on or after that day.",
        "Recurring rows are posted once per month. You can pause or delete a schedule at any time.",
        "Upcoming on Overview shows what is still due this month, and Safe to spend counts those bills."
      ])),
      topic("People and shared money", list([
        "People are labels for contributions, not logins. Add a person in the People tab.",
        "Assign an entry to a person when you add it. Household entries stay unassigned.",
        "People totals show who saved and spent what. Nothing is shared between devices automatically."
      ])),
      topic("Backups, encrypted backups and CSV", list([
        "Export a JSON backup for a readable copy. Keep it somewhere safe.",
        "Encrypted backup asks for a password and saves a locked .nest file that is safe to store in cloud drives. The password is never saved — without it the file cannot be opened.",
        "Restore from backup replaces the current data on this device. Import the encrypted file and enter its password.",
        "CSV is for spreadsheets: one row per entry, with goal, category and person names."
      ])),
      topic("Installing on a phone or computer", list([
        "Android / Chrome / Edge: use Install app, or the install icon in the address bar.",
        "iPhone / iPad: open Nest in Safari, tap Share, then Add to Home Screen. Safari is the browser that can install web apps on iOS.",
        "Installed Nest gets its own icon, a full-screen window and offline access.",
        "Install from the same link every time so updates reach the same app."
      ])),
      topic("Sharing Nest with someone", list([
        "Share shows a QR code and the link for the copy of Nest you are using.",
        "The other person gets their own empty Nest. Accounts and figures are never sent with the link.",
        "They can install it from the same screen, then create their own account."
      ])),
      topic("Updates, offline and your data", list([
        "Nest checks for a new version when it opens and every 30 minutes while visible. A banner appears when an update is ready; tap Refresh.",
        "Settings > Help & updates has Check for updates and the current version.",
        "The app shell is cached, so Nest opens offline. New entries are saved to this browser.",
        "Clearing site data, using private browsing, or deleting the browser removes Nest's data. Export a backup first.",
        "This account is a privacy screen, not encryption. Someone with developer tools on an unlocked device can read browser storage."
      ]))
    ];

    return u.h("div", { class: "help" },
      intro,
      u.h("div", { class: "help-topics" }, topics),
      u.h("p", { class: "help-foot" }, "Still stuck? The same guide is in Settings > Help & updates.")
    );
  }

  function open() {
    var u = U();
    if (!u) return;
    var m = u.modal({
      title: "How Nest works",
      subtitle: "A short guide to every part of the app",
      content: content(),
      footer: [u.h("button", { class: "btn primary", type: "button", onclick: function () { m.close(); } }, "Got it")],
    });
  }

  window.NestHelp = { open: open };
})();
