/* Nest — activity, people and settings views */
(function () {
  "use strict";

  var U = window.NestUI;
  var S = window.NestStore;
  var A = window.NestApp;
  var V = window.NestViews;
  var H = V.helpers;

  /* ---------------- activity ---------------- */

  var filters = { q: "", type: "all", member: "all", month: "all" };

  function typeLabel(type) {
    return type === "save" ? "Saved" : type === "withdraw" ? "Withdrew" : type === "expense" ? "Spent" : "Received";
  }

  V.activity = function (root, state) {
    root.appendChild(H.pageHead("Activity", "Every deposit, withdrawal, expense and payment in one ledger.",
      U.h("button", { class: "btn", type: "button", onclick: function () { A.exportCSV(); } }, U.icon("download", 15), "Export CSV")
    ));

    var months = S.monthKeys(state);
    var thisKey = S.keyOf(new Date());
    if (months.indexOf(thisKey) < 0) months.unshift(thisKey);

    var search = U.h("input", {
      class: "input", type: "search", placeholder: "Search notes or categories…", value: filters.q,
      "aria-label": "Search activity",
      oninput: function (e) { filters.q = e.target.value; refresh(); }
    });

    function sel(options, value, onChange, label) {
      return U.h("span", { class: "select-wrap" },
        U.h("select", { class: "input", "aria-label": label, onchange: function (e) { onChange(e.target.value); refresh(); } },
          options.map(function (o) { return U.h("option", { value: o.value, selected: o.value === value }, o.label); })
        )
      );
    }

    var toolbar = U.h("div", { class: "toolbar glass" },
      U.h("div", { class: "search" }, U.icon("search", 16), search),
      sel([{ value: "all", label: "All types" }, { value: "save", label: "Saved" }, { value: "expense", label: "Spent" },
        { value: "income", label: "Received" }, { value: "withdraw", label: "Withdrew" }],
        filters.type, function (v) { filters.type = v; }, "Filter by type"),
      sel([{ value: "all", label: "Everyone" }].concat(state.members.map(function (m) { return { value: m.id, label: m.name }; })),
        filters.member, function (v) { filters.member = v; }, "Filter by person"),
      sel([{ value: "all", label: "All months" }].concat(months.map(function (k) { return { value: k, label: S.monthLabel(k) }; })),
        filters.month, function (v) { filters.month = v; }, "Filter by month")
    );

    var listBox = U.h("div");
    var listCard = U.h("section", { class: "glass" }, listBox);

    function filtered() {
      var q = filters.q.trim().toLowerCase();
      return H.sortedTx(state).filter(function (t) {
        if (filters.type !== "all" && t.type !== filters.type) return false;
        if (filters.member !== "all" && t.memberId !== filters.member) return false;
        if (filters.month !== "all" && t.date.slice(0, 7) !== filters.month) return false;
        if (q) {
          var hay = (t.note + " " + H.txTitle(t, state) + " " + typeLabel(t.type)).toLowerCase();
          if (hay.indexOf(q) < 0) return false;
        }
        return true;
      });
    }

    function refresh() {
      U.clear(listBox);
      var rows = filtered();
      var inSum = 0, outSum = 0;
      rows.forEach(function (t) {
        if (t.type === "save" || t.type === "income") inSum += t.amount;
        else outSum += t.amount;
      });

      if (!rows.length) {
        listBox.appendChild(U.empty("search", "Nothing matches", "Try a different search term or filter.", "Clear filters", function () {
          filters = { q: "", type: "all", member: "all", month: "all" };
          A.render();
        }));
        return;
      }

      listBox.appendChild(U.h("div", { class: "list-summary" },
        U.h("span", {}, U.h("b", {}, String(rows.length)), " entries"),
        U.h("span", {}, "In ", U.h("b", {}, U.money(inSum))),
        U.h("span", {}, "Out ", U.h("b", {}, U.money(outSum)))
      ));

      var shown = rows.slice(0, 250);
      listBox.appendChild(U.h("div", { class: "tx-list" }, shown.map(function (t) { return H.txRow(t, state); })));
      if (rows.length > shown.length) {
        listBox.appendChild(U.h("p", { class: "muted", style: { padding: "12px 22px", "font-size": "12px" } },
          "Showing the most recent " + shown.length + " of " + rows.length + ". Narrow the filters to see more."));
      }
    }

    refresh();
    root.appendChild(toolbar);
    root.appendChild(listCard);
  };

  /* ---------------- people ---------------- */

  function initials(name) {
    var parts = String(name || "?").trim().split(/\s+/);
    return (parts[0].charAt(0) + (parts[1] ? parts[1].charAt(0) : "")).toUpperCase();
  }

  V.people = function (root, state) {
    var totals = S.memberTotals(state);
    var max = totals.reduce(function (a, m) { return Math.max(a, Math.max(0, m.saved)); }, 1);

    root.appendChild(H.pageHead("People", "See who is putting what aside.",
      U.h("button", { class: "btn primary", type: "button", onclick: function () { A.openMember(null); } }, U.icon("plus", 16), "Add person")
    ));

    var grid = U.h("div", { class: "people" });
    totals.forEach(function (m) {
      grid.appendChild(U.h("article", { class: "person glass glass-hover" },
        U.h("div", { class: "person-head" },
          U.h("span", { class: "avatar", style: { background: m.color } }, initials(m.name)),
          U.h("span", { class: "person-name" }, m.name),
          U.h("button", { class: "icon-btn", type: "button", "aria-label": "Edit " + m.name, onclick: function () { A.openMember(m); } }, U.icon("pencil", 14)),
          U.h("button", { class: "icon-btn danger", type: "button", "aria-label": "Remove " + m.name, onclick: function () { A.deleteMember(m); } }, U.icon("trash", 14))
        ),
        U.h("div", { class: "person-amt num" }, U.money(m.saved)),
        U.h("div", { class: "person-meta" }, "saved · " + U.money(m.spent) + " spent · " + m.count + (m.count === 1 ? " entry" : " entries")),
        U.bar(max > 0 ? Math.max(0, m.saved) / max : 0, { size: "sm" })
      ));
    });
    root.appendChild(grid);

    root.appendChild(U.h("section", { class: "glass" },
      H.cardHead("How this works", "Contributions, not ownership"),
      U.h("p", { class: "muted", style: { padding: "0 22px 20px", "font-size": "12.5px", "max-width": "640px" } },
        "Savings and expenses are counted per person when an entry is assigned to them. Money without a person is treated as household money. Nothing here is a legal record of ownership.")
    ));
  };

  /* ---------------- settings ---------------- */

  function settingRow(title, text, control) {
    return U.h("div", { class: "setting" },
      U.h("div", {}, U.h("h3", {}, title), U.h("p", {}, text)),
      U.h("div", { class: "control auto" }, control)
    );
  }

  V.settings = function (root, state) {
    root.appendChild(H.pageHead("Settings", "Preferences, backups and the small print."));

    var currencies = ["KES", "USD", "EUR", "GBP", "ZAR", "NGN", "UGX", "TZS", "INR", "AED", "CAD", "AUD"];

    var currency = U.h("span", { class: "select-wrap", style: { width: "110px" } },
      U.h("select", {
        class: "input", "aria-label": "Currency",
        onchange: function (e) {
          state.currency = e.target.value;
          A.persist();
          A.render();
          U.toast("Currency set to " + e.target.value);
        }
      }, currencies.map(function (c) { return U.h("option", { value: c, selected: state.currency === c }, c); }))
    );

    var saveTarget = U.h("input", {
      class: "input", type: "number", min: "0", step: "500", inputmode: "numeric",
      value: state.settings.monthlyTarget || "", placeholder: "0", "aria-label": "Monthly savings target",
      onchange: function (e) {
        state.settings.monthlyTarget = Math.max(0, Number(e.target.value) || 0);
        A.persist();
        A.render();
        U.toast("Savings target saved");
      }
    });

    var spendBudget = U.h("input", {
      class: "input", type: "number", min: "0", step: "500", inputmode: "numeric",
      value: state.settings.monthlyBudget || "", placeholder: "0", "aria-label": "Monthly spending budget",
      onchange: function (e) {
        state.settings.monthlyBudget = Math.max(0, Number(e.target.value) || 0);
        A.persist();
        A.render();
        U.toast("Spending budget saved");
      }
    });

    var themes = [["auto", "Auto"], ["light", "Light"], ["dark", "Dark"]];
    var themeSeg = U.h("div", { class: "seg", role: "group", "aria-label": "Theme" },
      themes.map(function (t) {
        return U.h("button", {
          type: "button", "aria-pressed": state.settings.theme === t[0] ? "true" : "false",
          onclick: function () {
            state.settings.theme = t[0];
            A.persist();
            A.applyTheme();
            A.render();
          }
        }, t[1]);
      })
    );

    var prefs = U.h("section", { class: "glass" },
      H.cardHead("Preferences", "How Nest looks and what it measures"),
      settingRow("Currency", "Used for every amount in the app.", currency),
      settingRow("Monthly savings target", "What you aim to put aside each month.", saveTarget),
      settingRow("Monthly spending budget", "The ceiling for everyday spending.", spendBudget),
      settingRow("Theme", "Match your system, or choose a favourite.", themeSeg)
    );

    var recRows = state.recurring.slice().sort(function (a, b) {
      if (a.active !== b.active) return a.active ? -1 : 1;
      return a.day - b.day;
    });
    var recSection = U.h("section", { class: "glass" },
      H.cardHead("Bills & income", "Recurring money in, out and into savings",
        U.h("button", { class: "btn sm", type: "button", onclick: function () { A.openRecurring(null); } }, U.icon("plus", 14), "Add")),
      U.h("div", { class: "rec-list" },
        recRows.length
          ? recRows.map(function (r) {
            var next = r.active ? S.nextDue(r, new Date()) : null;
            var meta = !r.active ? "Paused"
              : S.recurringLabel(r) + " · day " + r.day + (next ? " · next " + U.fmtDate(S.iso(next), "short") : "");
            var positive = r.type === "income";
            return U.h("div", { class: "rec-row" + (r.active ? "" : " is-paused") },
              U.h("span", { class: "rec-icon " + (positive ? "in" : r.type === "save" ? "save" : "") }, U.icon(H.recIcon(r, state), 16)),
              U.h("span", { class: "rec-main" },
                U.h("b", {}, H.recName(r, state)),
                U.h("span", {}, meta)
              ),
              U.h("span", { class: "rec-amt num" + (positive ? " in" : "") }, (positive ? "+ " : "− ") + U.money(r.amount)),
              U.h("span", { class: "rec-actions" },
                U.h("button", {
                  class: "icon-btn", type: "button", "aria-label": "Edit " + H.recName(r, state),
                  onclick: function () { A.openRecurring(r); }
                }, U.icon("pencil", 14)),
                U.h("button", {
                  class: "icon-btn", type: "button",
                  "aria-label": (r.active ? "Pause " : "Resume ") + H.recName(r, state),
                  onclick: function () {
                    r.active = !r.active;
                    A.persist();
                    A.render();
                    U.toast(r.active ? "Schedule resumed" : "Schedule paused");
                  }
                }, U.icon(r.active ? "pause" : "play", 14))
              )
            );
          })
          : U.h("p", { class: "rec-empty" }, "No recurring money yet. Add rent, subscriptions, salary or a monthly transfer and Nest will post it for you.")
      )
    );

    var fileInput = U.h("input", {
      type: "file", accept: ".json,application/json", style: { display: "none" },
      onchange: function (e) {
        var file = e.target.files && e.target.files[0];
        if (file) A.importFile(file);
        e.target.value = "";
      }
    });

    var lockOn = !!(window.NestLock && window.NestLock.exists());
    var account = lockOn ? window.NestLock.account() : { name: "", email: "" };
    var security = U.h("section", { class: "glass" },
      H.cardHead("Account & lock", "Your local sign-in, email and security question"),
      settingRow("Account", lockOn
        ? (account.email || "No email yet — add one to sign in with it.")
        : "Create your account with a name, email, password and security question.",
        lockOn
          ? (account.email
            ? U.h("button", { class: "btn sm", type: "button", onclick: function () { window.NestLock.changePassword(); } }, U.icon("shield", 14), "Manage")
            : U.h("button", { class: "btn sm", type: "button", onclick: function () { window.NestLock.addEmail(); } }, U.icon("shield", 14), "Add email"))
          : U.h("button", { class: "btn sm", type: "button", onclick: function () { window.NestLock.setup(); } }, U.icon("shield", 14), "Create")),
      settingRow("Recovery question", lockOn
        ? window.NestLock.question()
        : "Choose one when you create your account.",
        U.h("button", {
          class: "btn sm", type: "button", text: lockOn ? "Reset password" : "Create",
          onclick: function () { if (lockOn) window.NestLock.reset(); else window.NestLock.setup(); },
        })),
      settingRow("Lock now", "Hide your savings until the password is entered again.",
        U.h("button", { class: "btn sm", type: "button", onclick: function () { window.NestLock.lock(); } }, U.icon("shield", 14), "Lock"))
    );

    var shareSection = null;
    if (window.NestShare) {
      var qrHost = U.h("div", { class: "qr-frame" });
      window.NestShare.renderQr(qrHost, 138);
      shareSection = U.h("section", { class: "glass" },
        H.cardHead("Install & share", "Put Nest on a phone, or pass it on"),
        U.h("div", { class: "share-settings" },
          U.h("div", { class: "share-qr" },
            qrHost,
            U.h("span", { class: "share-qr-word" }, "Scan to open")
          ),
          U.h("div", { class: "share-copy" },
            U.h("p", { class: "share-note" },
              "Scan the code with another phone's camera, or send the link. Every device gets its own private Nest — no figures are shared between them."),
            U.h("code", { class: "share-url", text: window.NestShare.url() }),
            U.h("div", { class: "share-actions" },
              U.h("button", { class: "btn sm", type: "button", onclick: function () { window.NestShare.copy(); } }, U.icon("copy", 14), "Copy link"),
              U.h("button", { class: "btn sm", type: "button", onclick: function () { window.NestShare.share(); } }, U.icon("share", 14), "Share"),
              U.h("button", { class: "btn sm", type: "button", onclick: function () { window.NestShare.install(); } }, U.icon("download", 14), "Install app")
            )
          )
        )
      );
    }

    var build = window.NEST_BUILD || { version: "2.1.0", date: "" };
    var updateBtn = U.h("button", { class: "btn sm", type: "button" }, U.icon("refresh", 14), "Check");
    updateBtn.addEventListener("click", function () {
      updateBtn.disabled = true;
      updateBtn.textContent = "Checking…";
      function done(hasUpdate) {
        updateBtn.disabled = false;
        updateBtn.textContent = "Check";
        if (hasUpdate) U.toast("Update ready — tap Refresh on the banner.");
        else if (window.NestUpdate && window.NestUpdate.supported()) U.toast("You're on the latest version.");
        else U.toast("Updates work when Nest is opened from its web link.");
      }
      if (window.NestUpdate) window.NestUpdate.check().then(done);
      else done(false);
    });

    var helpSection = U.h("section", { class: "glass" },
      H.cardHead("Help & updates", "A guide, install notes and the build you're on"),
      settingRow("How Nest works", "A step-by-step guide to accounts, goals, budgeting, backups and installing.",
        U.h("button", { class: "btn sm", type: "button", onclick: function () { if (window.NestHelp) window.NestHelp.open(); } }, U.icon("help", 14), "Open guide")),
      settingRow("Install on this device", "Get an icon, a full-screen window and offline access.",
        U.h("button", { class: "btn sm", type: "button", onclick: function () { if (window.NestShare) window.NestShare.install(); } }, U.icon("download", 14), "Install")),
      settingRow("App version", "Nest " + build.version + (build.date ? " · built " + build.date : "") + ". Updates arrive when a new version is published.",
        U.h("span", { class: "control-row" }, U.h("span", { class: "chip" }, "v" + build.version), updateBtn))
    );

    var data = U.h("section", { class: "glass" },
      H.cardHead("Data", "Everything lives in this browser — keep a backup"),
      settingRow("Export a backup", "A single JSON file with goals, entries and settings.",
        U.h("button", { class: "btn sm", type: "button", onclick: function () { A.exportJSON(); } }, U.icon("download", 14), "Export")),
      settingRow("Restore from backup", "Import a Nest backup file, replacing what is here.",
        U.h("span", {}, fileInput, U.h("button", { class: "btn sm", type: "button", onclick: function () { fileInput.click(); } }, U.icon("upload", 14), "Import"))),
      settingRow("Transactions as CSV", "Open your ledger in Excel or Google Sheets.",
        U.h("button", { class: "btn sm", type: "button", onclick: function () { A.exportCSV(); } }, U.icon("download", 14), "Export CSV")),
      settingRow(state.sample ? "Clear sample data" : "Load the sample data", state.sample
        ? "Remove the demo goals and entries, and start with a blank slate."
        : "Add a demo household so you can explore every screen.",
        state.sample
          ? U.h("button", { class: "btn sm", type: "button", onclick: function () { A.startFresh(); } }, "Start fresh")
          : U.h("button", { class: "btn sm", type: "button", onclick: function () { A.loadSample(); } }, "Load sample")),
      settingRow("Delete everything", "Remove all goals, categories and entries from this device.",
        U.h("button", { class: "btn sm danger", type: "button", onclick: function () { A.deleteAll(); } }, "Delete"))
    );

    var about = U.h("section", { class: "glass" },
      H.cardHead("About Nest", "Version 2 · local-first"),
      U.h("p", { class: "muted", style: { padding: "0 22px 20px", "font-size": "12.5px", "max-width": "660px", "line-height": "1.6" } },
        "Nest keeps your numbers and your sign-in on this device using browser storage. There is no server and no tracking, and your password is stored only as a salted hash. Clearing site data will erase everything, so export a backup now and then.")
    );

    var stack = U.h("div", { class: "settings-stack" }, prefs, recSection, security, shareSection, data, helpSection, about);
    root.appendChild(stack);
  };
})();
