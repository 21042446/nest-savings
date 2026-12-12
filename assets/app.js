/* Nest — app shell, routing and entry flow */
(function () {
  "use strict";

  var U = window.NestUI;
  var S = window.NestStore;
  var App = window.NestApp = {};

  App.state = S.load();
  S.save(App.state);

  var current = "overview";
  var mq = window.matchMedia("(prefers-color-scheme: dark)");

  var views = {
    overview: function (root) { window.NestViews.overview(root, App.state); },
    goals: function (root) { window.NestViews.goals(root, App.state); },
    spending: function (root) { window.NestViews.spending(root, App.state); },
    activity: function (root) { window.NestViews.activity(root, App.state); },
    people: function (root) { window.NestViews.people(root, App.state); },
    settings: function (root) { window.NestViews.settings(root, App.state); }
  };

  /* ---------------- theme ---------------- */

  function resolvedTheme() {
    var pref = App.state.settings.theme || "auto";
    if (pref === "auto") return mq.matches ? "dark" : "light";
    return pref === "dark" ? "dark" : "light";
  }

  function applyTheme() {
    var theme = resolvedTheme();
    document.documentElement.setAttribute("data-theme", theme);
    var btn = document.getElementById("theme-toggle");
    if (btn) {
      U.clear(btn);
      btn.appendChild(U.icon(theme === "dark" ? "sun" : "moon", 18));
      btn.setAttribute("aria-label", theme === "dark" ? "Switch to light theme" : "Switch to dark theme");
    }
  }

  function toggleTheme() {
    App.state.settings.theme = resolvedTheme() === "dark" ? "light" : "dark";
    persist();
    applyTheme();
    if (current === "settings") render();
  }

  /* ---------------- routing ---------------- */

  function readHash() {
    var value = (location.hash || "").replace(/^#/, "");
    return views[value] ? value : "overview";
  }

  function go(view) {
    if (!views[view]) view = "overview";
    current = view;
    if (location.hash.replace(/^#/, "") !== view) history.pushState({}, "", "#" + view);
    render();
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }

  function render() {
    U.configure({ currency: App.state.currency });
    var root = document.getElementById("view");
    if (!root) return;
    U.clear(root);
    var tabs = document.querySelectorAll(".tab");
    for (var i = 0; i < tabs.length; i++) {
      if (tabs[i].getAttribute("data-view") === current) tabs[i].setAttribute("aria-current", "page");
      else tabs[i].removeAttribute("aria-current");
    }
    views[current](root);
  }

  function persist() {
    if (!S.save(App.state)) U.toast("Couldn't save — browser storage may be full.");
  }

  function confirmDialog(opts) {
    var m = U.modal({
      title: opts.title,
      content: U.h("p", { class: "muted", style: { "font-size": "13px", "line-height": "1.55" } }, opts.message),
      footer: [
        U.h("button", { class: "btn ghost", type: "button", onclick: function () { m.close(); } }, "Cancel"),
        U.h("button", {
          class: "btn " + (opts.danger ? "danger" : "primary"), type: "button",
          onclick: function () { m.close(); opts.onConfirm(); }
        }, opts.confirmLabel || "Confirm")
      ]
    });
    return m;
  }

  /* ---------------- entry flow ---------------- */

  var NOTE_HINTS = {
    save: "e.g. Monthly transfer",
    expense: "What was it for?",
    income: "e.g. Salary",
    withdraw: "e.g. Emergency repair"
  };

  function selectEl(options, value, label) {
    return U.h("span", { class: "select-wrap" },
      U.h("select", { class: "input", "aria-label": label },
        options.map(function (o) {
          return U.h("option", { value: o.value, selected: o.value === value }, o.label);
        })
      )
    );
  }

  function openEntry(opts) {
    opts = opts || {};
    var state = App.state;
    var type = opts.type && opts.type !== "all" ? opts.type : "save";

    var amountInput = U.h("input", {
      class: "input", inputmode: "decimal", placeholder: "0", "data-autofocus": "",
      value: opts.amount != null ? String(opts.amount) : "", "aria-label": "Amount"
    });
    var amountErr = U.h("p", { class: "field-error", hidden: true });
    var amountField = U.h("div", { class: "field" },
      U.h("label", { for: "tx-amount" }, "Amount"),
      U.h("div", { class: "input-group" }, U.h("span", { class: "prefix" }, state.currency), amountInput),
      amountErr
    );
    amountInput.id = "tx-amount";

    var searchInput = U.h("input", {
      class: "input", type: "search", id: "entry-search",
      placeholder: "Rent, fuel, salary, a note…", "aria-label": "Search past entries to repeat",
      autocomplete: "off"
    });
    var searchResults = U.h("div", { class: "entry-matches", hidden: true });
    var searchField = U.h("div", { class: "field entry-search" },
      U.h("label", { for: "entry-search" }, "Repeat a past entry"),
      searchInput,
      searchResults,
      U.h("p", { class: "hint" }, "Search your saved entries to pre-fill this one. You can still change everything before saving.")
    );

    function elName(list, id) {
      for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i].name;
      return "";
    }

    function matchTitle(t) {
      if (t.type === "save" || t.type === "withdraw") return elName(state.goals, t.goalId) || "General savings";
      if (t.type === "expense") return elName(state.categories, t.categoryId) || "Uncategorised spending";
      return "Money received";
    }

    function applyMatch(t) {
      setType(t.type);
      amountInput.value = String(t.amount);
      noteInput.value = t.note || "";
      dateInput.value = S.todayISO();
      var memberSel = memberWrap.querySelector("select");
      if (memberSel) memberSel.value = t.memberId || "";
      if (goalSelect) goalSelect.value = t.goalId || "";
      if (catSelect) {
        catSelect.value = t.categoryId || "";
        catSelect.dispatchEvent(new Event("change", { bubbles: true }));
      }
      searchInput.value = "";
      U.clear(searchResults);
      searchResults.hidden = true;
      setAmountError("");
      amountInput.focus();
    }

    function renderMatches(query) {
      U.clear(searchResults);
      var q = String(query || "").trim().toLowerCase();
      if (q.length < 2) { searchResults.hidden = true; return; }
      var seen = {};
      var found = [];
      state.transactions.slice().sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; }).forEach(function (t) {
        if (found.length >= 6) return;
        var cat = elName(state.categories, t.categoryId);
        var goal = elName(state.goals, t.goalId);
        var person = elName(state.members, t.memberId);
        var hay = [t.note, cat, goal, person, matchTitle(t), String(t.amount)].join(" ").toLowerCase();
        if (hay.indexOf(q) < 0) return;
        var sig = [t.type, t.amount, t.note, t.categoryId, t.goalId, t.memberId].join("|");
        if (seen[sig]) return;
        seen[sig] = 1;
        found.push(t);
      });
      if (!found.length) {
        searchResults.appendChild(U.h("p", { class: "hint entry-no-match" }, "No saved entry matches that. You can still add it below."));
        searchResults.hidden = false;
        return;
      }
      found.forEach(function (t) {
        searchResults.appendChild(U.h("button", {
          class: "entry-match", type: "button", onclick: function () { applyMatch(t); }
        },
          U.h("span", { class: "entry-match-icon" }, U.icon(matchIcon(t), 15)),
          U.h("span", { class: "entry-match-body" },
            U.h("b", {}, t.note || matchTitle(t)),
            U.h("span", {}, matchTitle(t) + " · " + U.fmtDate(t.date) + (t.memberId ? " · " + elName(state.members, t.memberId) : ""))
          ),
          U.h("span", { class: "entry-match-amt" }, U.money(t.amount))
        ));
      });
      searchResults.hidden = false;
    }

    function matchIcon(t) {
      if (t.type === "expense") {
        var cat = null;
        state.categories.forEach(function (c) { if (c.id === t.categoryId) cat = c; });
        return cat ? cat.icon : "cart";
      }
      if (t.type === "income") return "arrow-down";
      if (t.type === "withdraw") return "arrow-up";
      var goal = null;
      state.goals.forEach(function (g) { if (g.id === t.goalId) goal = g; });
      return goal ? goal.icon : "piggy";
    }

    searchInput.addEventListener("input", function () { renderMatches(searchInput.value); });

    var dateInput = U.h("input", { class: "input", type: "date", value: S.todayISO() });
    var memberWrap = selectEl(
      [{ value: "", label: "Household" }].concat(state.members.map(function (m) { return { value: m.id, label: m.name }; })),
      opts.memberId || "", "Person"
    );
    var noteInput = U.h("input", { class: "input", placeholder: NOTE_HINTS[type] });

    var ctx = U.h("div", { class: "field" });
    var goalSelect = null, catSelect = null, catHint = null;

    function buildContext() {
      U.clear(ctx);
      goalSelect = null; catSelect = null; catHint = null;

      if (type === "save" || type === "withdraw") {
        var goalWrap = selectEl(
          [{ value: "", label: "Unassigned (general savings)" }].concat(
            S.activeGoals(state).map(function (g) { return { value: g.id, label: g.name }; })
          ),
          opts.goalId || "", "Goal"
        );
        goalSelect = goalWrap.querySelector("select");
        ctx.appendChild(U.h("label", {}, "Goal"));
        ctx.appendChild(goalWrap);
        ctx.appendChild(U.h("p", { class: "hint" }, type === "save"
          ? "Pick a goal so Nest can track progress. Leave blank for general savings."
          : "Withdrawals reduce the goal balance."));
      } else if (type === "expense") {
        var catWrap = selectEl(
          [{ value: "", label: "Uncategorised" }].concat(
            state.categories.map(function (c) { return { value: c.id, label: c.name }; })
          ),
          opts.categoryId || "", "Category"
        );
        catSelect = catWrap.querySelector("select");
        catHint = U.h("p", { class: "hint" });
        ctx.appendChild(U.h("label", {}, "Category"));
        ctx.appendChild(catWrap);
        ctx.appendChild(catHint);
        function updateHint() {
          var id = catSelect.value;
          var key = S.keyOf(new Date());
          var cat = null;
          S.spendingByCategory(state, key).forEach(function (c) { if (c.id === id) cat = c; });
          if (!cat) { catHint.textContent = "Choose a category to see its budget."; return; }
          if (cat.budget > 0) {
            var left = cat.budget - cat.spent;
            catHint.textContent = left >= 0
              ? U.money(left) + " left in " + cat.name + " this month."
              : U.money(-left) + " over the " + cat.name + " budget this month.";
          } else {
            catHint.textContent = "No budget set for " + cat.name + " yet.";
          }
        }
        catSelect.addEventListener("change", updateHint);
        updateHint();
      } else {
        ctx.appendChild(U.h("label", {}, "Source"));
        ctx.appendChild(U.h("p", { class: "hint" }, "Money received adds to money in. Note where it came from below."));
      }
    }

    var typeButtons = {};
    var seg = U.h("div", { class: "seg", role: "group", "aria-label": "Entry type" });
    [["save", "Saved"], ["expense", "Spent"], ["income", "Received"], ["withdraw", "Withdrew"]].forEach(function (pair) {
      var b = U.h("button", {
        type: "button", class: "t-" + pair[0], "aria-pressed": type === pair[0] ? "true" : "false",
        onclick: function () { setType(pair[0]); }
      }, pair[1]);
      typeButtons[pair[0]] = b;
      seg.appendChild(b);
    });

    function setType(next) {
      type = next;
      Object.keys(typeButtons).forEach(function (k) {
        typeButtons[k].setAttribute("aria-pressed", k === type ? "true" : "false");
      });
      buildContext();
      noteInput.placeholder = NOTE_HINTS[type];
    }

    buildContext();

    var form = U.h("form", {
      class: "form", novalidate: true,
      onsubmit: function (e) { e.preventDefault(); submit(); }
    },
      searchField,
      amountField,
      U.h("div", { class: "field" }, U.h("span", { class: "field-label" }, "Type"), seg),
      ctx,
      U.h("div", { style: { display: "grid", "grid-template-columns": "1fr 1fr", gap: "12px" } },
        U.field("Date", dateInput).wrap,
        U.field("Person", memberWrap).wrap
      ),
      U.field("Note (optional)", noteInput).wrap,
      U.h("button", { type: "submit", class: "sr-only", tabindex: "-1" }, "Save")
    );

    var m = U.modal({
      title: "New entry",
      subtitle: "Money in, money out — keep the ledger honest.",
      content: form,
      footer: [
        U.h("button", { class: "btn ghost", type: "button", onclick: function () { m.close(); } }, "Cancel"),
        U.h("button", { class: "btn primary", type: "button", onclick: submit }, "Save entry")
      ]
    });

    function setAmountError(msg) {
      amountErr.textContent = msg;
      amountErr.hidden = !msg;
      if (msg) amountInput.setAttribute("aria-invalid", "true");
      else amountInput.removeAttribute("aria-invalid");
    }

    function submit() {
      var amount = S.parseAmount(amountInput.value);
      if (!(amount > 0)) {
        setAmountError("Enter an amount greater than zero.");
        amountInput.focus();
        return;
      }
      setAmountError("");
      var date = dateInput.value;
      if (!S.isISODate(date)) date = S.todayISO();

      var tx = {
        id: S.uid(),
        type: type,
        amount: amount,
        date: date,
        goalId: goalSelect ? goalSelect.value || null : null,
        categoryId: catSelect ? catSelect.value || null : null,
        memberId: memberWrap.querySelector("select").value || null,
        note: noteInput.value.trim().slice(0, 140)
      };

      state.transactions.push(tx);
      persist();
      m.close();
      render();

      U.toast(
        type === "expense" ? "Expense added" : type === "income" ? "Money in recorded" : type === "withdraw" ? "Withdrawal recorded" : "Savings added",
        {
          action: {
            label: "Undo", fn: function () {
              App.state.transactions = App.state.transactions.filter(function (x) { return x.id !== tx.id; });
              persist(); render();
            }
          }
        }
      );
    }
  }

  /* ---------------- destructive actions ---------------- */

  function deleteEntry(tx) {
    var idx = App.state.transactions.indexOf(tx);
    if (idx < 0) return;
    App.state.transactions.splice(idx, 1);
    persist(); render();
    U.toast("Entry deleted", {
      action: {
        label: "Undo", fn: function () {
          App.state.transactions.splice(idx, 0, tx);
          persist(); render();
        }
      }
    });
  }

  function deleteGoal(g) {
    var count = App.state.transactions.filter(function (t) { return t.goalId === g.id; }).length;
    confirmDialog({
      title: "Delete “" + g.name + "”?",
      message: count
        ? "This also removes the " + count + " " + (count === 1 ? "entry" : "entries") + " linked to this goal. It can't be undone."
        : "This goal has no entries yet. It can't be undone.",
      confirmLabel: "Delete goal",
      danger: true,
      onConfirm: function () {
        App.state.goals = App.state.goals.filter(function (x) { return x.id !== g.id; });
        App.state.transactions = App.state.transactions.filter(function (t) { return t.goalId !== g.id; });
        persist(); render();
        U.toast("Goal deleted");
      }
    });
  }

  function restoreGoal(g) {
    g.archived = false;
    persist(); render();
    U.toast("Goal restored");
  }

  function deleteMember(member) {
    if (App.state.members.length <= 1) {
      U.toast("Keep at least one person.");
      return;
    }
    var count = App.state.transactions.filter(function (t) { return t.memberId === member.id; }).length;
    confirmDialog({
      title: "Remove " + member.name + "?",
      message: count
        ? "Their " + count + " " + (count === 1 ? "entry" : "entries") + " will stay, but become household entries."
        : "This person has no entries yet.",
      confirmLabel: "Remove person",
      danger: true,
      onConfirm: function () {
        App.state.members = App.state.members.filter(function (x) { return x.id !== member.id; });
        App.state.transactions.forEach(function (t) { if (t.memberId === member.id) t.memberId = null; });
        persist(); render();
        U.toast("Person removed");
      }
    });
  }

  function dismissSample() {
    App.state.sampleDismissed = true;
    persist(); render();
  }

  function freshState() {
    var theme = App.state.settings.theme;
    var currency = App.state.currency;
    App.state = S.blank(currency);
    App.state.settings.theme = theme;
    persist();
    applyTheme();
    go("overview");
    U.toast("Fresh start — add your first goal");
  }

  function startFresh() {
    var hasData = !App.state.sample && (App.state.transactions.length > 0 || App.state.goals.length > 0);
    if (!hasData) { freshState(); return; }
    confirmDialog({
      title: "Start fresh?",
      message: "This clears every goal, entry and budget on this device. Export a backup first if you might need it.",
      confirmLabel: "Clear everything",
      danger: true,
      onConfirm: freshState
    });
  }

  function loadSample() {
    function load() {
      var theme = App.state.settings.theme;
      var currency = App.state.currency;
      App.state = S.seed();
      App.state.settings.theme = theme;
      App.state.currency = currency;
      persist();
      applyTheme();
      go("overview");
      U.toast("Sample household loaded");
    }
    var hasData = App.state.transactions.length > 0 || App.state.goals.length > 0;
    if (!hasData) { load(); return; }
    confirmDialog({
      title: "Load sample data?",
      message: "This replaces what's on this device with a demo household. Export a backup first if you need your current data.",
      confirmLabel: "Load sample",
      danger: true,
      onConfirm: load
    });
  }

  function deleteAll() {
    confirmDialog({
      title: "Delete everything?",
      message: "Every goal, category, person and entry will be removed from this browser. This cannot be undone.",
      confirmLabel: "Delete all data",
      danger: true,
      onConfirm: function () {
        var theme = App.state.settings.theme;
        var currency = App.state.currency;
        App.state = S.blank(currency);
        App.state.settings.theme = theme;
        persist();
        render();
        U.toast("All data deleted");
      }
    });
  }

  /* ---------------- export / import ---------------- */

  function download(filename, text, mime) {
    var blob = new Blob([text], { type: mime || "text/plain;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  function csvCell(v) {
    var s = String(v == null ? "" : v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function exportCSV() {
    var state = App.state;
    var rows = [["Date", "Type", "Amount", "Currency", "Goal", "Category", "Person", "Note"]];
    state.transactions.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; }).forEach(function (t) {
      var goal = state.goals.filter(function (g) { return g.id === t.goalId; })[0];
      var cat = state.categories.filter(function (c) { return c.id === t.categoryId; })[0];
      var member = state.members.filter(function (m) { return m.id === t.memberId; })[0];
      rows.push([t.date, t.type, t.amount, state.currency, goal ? goal.name : "", cat ? cat.name : "", member ? member.name : "", t.note]);
    });
    var text = "\ufeff" + rows.map(function (r) { return r.map(csvCell).join(","); }).join("\r\n");
    download("nest-transactions-" + S.todayISO() + ".csv", text, "text/csv;charset=utf-8");
    U.toast("CSV exported");
  }

  function exportJSON() {
    download("nest-backup-" + S.todayISO() + ".json", JSON.stringify(App.state, null, 2), "application/json");
    U.toast("Backup exported");
  }

  function importFile(file) {
    var reader = new FileReader();
    reader.onload = function () {
      var parsed;
      try { parsed = JSON.parse(String(reader.result)); }
      catch (e) { U.toast("That file isn't valid JSON."); return; }

      var next = S.normalize(parsed);
      if (!next.goals.length && !next.transactions.length) {
        U.toast("No Nest data found in that file.");
        return;
      }
      confirmDialog({
        title: "Restore this backup?",
        message: "It will replace the goals, entries and settings currently on this device.",
        confirmLabel: "Restore backup",
        onConfirm: function () {
          next.settings.theme = App.state.settings.theme;
          App.state = next;
          persist();
          applyTheme();
          go("overview");
          U.toast("Backup restored");
        }
      });
    };
    reader.onerror = function () { U.toast("Couldn't read that file."); };
    reader.readAsText(file);
  }

  /* ---------------- boot ---------------- */

  function onNavClick(e) {
    var target = e.target;
    if (!target || !target.closest) return;
    var el = target.closest("[data-view]");
    if (!el) return;
    e.preventDefault();
    go(el.getAttribute("data-view"));
  }

  function boot() {
    applyTheme();
    current = readHash();

    var add = document.getElementById("add-entry");
    if (add) add.addEventListener("click", function () { openEntry(); });

    var themeBtn = document.getElementById("theme-toggle");
    if (themeBtn) themeBtn.addEventListener("click", toggleTheme);

    var settingsBtn = document.getElementById("open-settings");
    if (settingsBtn && !settingsBtn.firstChild) settingsBtn.appendChild(U.icon("sliders", 18));

    postRecurring();

    var helpBtn = document.getElementById("help-app");
    if (helpBtn) {
      if (!helpBtn.firstChild) helpBtn.appendChild(U.icon("help", 18));
      helpBtn.addEventListener("click", function () {
        if (window.NestHelp) window.NestHelp.open();
      });
    }

    var installBtn = document.getElementById("install-app");
    if (installBtn) {
      if (!installBtn.firstChild) installBtn.appendChild(U.icon("download", 18));
      installBtn.addEventListener("click", function () {
        if (window.NestShare) window.NestShare.install();
      });
      var refreshInstall = function () {
        var done = !!(window.NestInstall && window.NestInstall.installed());
        installBtn.hidden = done;
      };
      refreshInstall();
      window.addEventListener("nest:install", refreshInstall);
    }

    var shareBtn = document.getElementById("share-app");
    if (shareBtn) {
      if (!shareBtn.firstChild) shareBtn.appendChild(U.icon("share", 18));
      shareBtn.addEventListener("click", function () {
        if (window.NestShare) window.NestShare.open();
      });
    }

    document.addEventListener("click", onNavClick);
    window.addEventListener("popstate", function () {
      var v = readHash();
      if (v !== current) { current = v; render(); }
    });

    if (mq.addEventListener) {
      mq.addEventListener("change", function () {
        if ((App.state.settings.theme || "auto") === "auto") applyTheme();
      });
    }

    document.addEventListener("keydown", function (e) {
      if (e.key !== "n" || e.metaKey || e.ctrlKey || e.altKey) return;
      var tag = (document.activeElement && document.activeElement.tagName) || "";
      if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
      if (document.querySelector("#modal-root .overlay")) return;
      e.preventDefault();
      openEntry();
    });

    render();
    if (window.NestSplash) window.NestSplash.hide();

    window.addEventListener("nest:account", function () {
      if (current === "settings") render();
    });

    window.setInterval(function () {
      if (!document.body.classList.contains("nest-locked")) postRecurring();
    }, 60 * 60 * 1000);
  }

  function postRecurring() {
    var posted = S.postDueRecurring(App.state);
    if (!posted.length) return;
    persist();
    var ids = posted.map(function (t) { return t.id; });
    var recIds = posted.map(function (t) { return t.recurringId; });
    U.toast(posted.length + (posted.length === 1 ? " recurring entry added" : " recurring entries added"), {
      action: {
        label: "Undo",
        fn: function () {
          App.state.transactions = App.state.transactions.filter(function (t) { return ids.indexOf(t.id) < 0; });
          App.state.recurring.forEach(function (r) {
            if (recIds.indexOf(r.id) >= 0) r.lastRun = "";
          });
          persist();
          render();
        }
      }
    });
  }

  App.go = go;
  App.render = render;
  App.persist = persist;
  App.applyTheme = applyTheme;
  App.openEntry = openEntry;
  App.deleteEntry = deleteEntry;
  App.deleteGoal = deleteGoal;
  App.restoreGoal = restoreGoal;
  App.deleteMember = deleteMember;
  App.dismissSample = dismissSample;
  App.startFresh = startFresh;
  App.loadSample = loadSample;
  App.deleteAll = deleteAll;
  App.exportCSV = exportCSV;
  App.exportJSON = exportJSON;
  App.importFile = importFile;
  App.confirmDialog = confirmDialog;

  function start() {
    // The password gate runs the app only once the savings are unlocked.
    if (window.NestLock) window.NestLock.guard(boot);
    else boot();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
