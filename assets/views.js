/* Nest — shared view pieces + overview */
(function () {
  "use strict";

  var U = window.NestUI;
  var S = window.NestStore;
  var A = window.NestApp;
  var V = window.NestViews = window.NestViews || {};
  var H = V.helpers = {};

  var TYPE_META = {
    save: { label: "Saved", sign: "+", cls: "save", icon: "piggy" },
    withdraw: { label: "Withdrew", sign: "−", cls: "withdraw", icon: "arrow-down" },
    expense: { label: "Spent", sign: "−", cls: "expense", icon: "cart" },
    income: { label: "Received", sign: "+", cls: "income", icon: "arrow-up" }
  };

  H.pageHead = function (title, sub, actions) {
    return U.h("div", { class: "page-head" },
      U.h("div", { class: "page-title-block" }, U.h("h1", {}, title), sub ? U.h("p", { class: "sub" }, sub) : null),
      actions || null
    );
  };

  H.cardHead = function (title, sub, action) {
    return U.h("div", { class: "card-head" },
      U.h("div", {}, U.h("h2", {}, title), sub ? U.h("p", {}, sub) : null),
      action || null
    );
  };

  H.link = function (label, onclick) {
    return U.h("button", { class: "btn ghost sm", type: "button", onclick: onclick }, label, U.icon("chevron-right", 14));
  };

  H.stat = function (label, value, meta, iconName, extra) {
    return U.h("div", { class: "stat glass glass-hover" },
      U.h("span", { class: "label" }, iconName ? U.icon(iconName, 13) : null, label),
      U.h("span", { class: "value num" }, value),
      U.h("span", { class: "meta" }, meta),
      extra || null
    );
  };

  H.insight = function (iconName, node) {
    return U.h("div", { class: "insight glass" },
      U.h("span", { class: "ico" }, U.icon(iconName, 16)),
      U.h("span", {}, node)
    );
  };

  H.goalIcon = function (g, size) {
    var s = size || 42;
    return U.h("span", {
      class: "goal-icon",
      style: { "--c": g.color, width: s + "px", height: s + "px", borderRadius: Math.round(s * 0.31) + "px" }
    }, U.icon(g.icon, Math.round(s * 0.45)));
  };

  H.catIcon = function (c, size) {
    var s = size || 34;
    return U.h("span", {
      class: "cat-icon",
      style: { "--c": c.color, width: s + "px", height: s + "px" }
    }, U.icon(c.icon, Math.round(s * 0.52)));
  };

  H.txTitle = function (t, state) {
    var goal = null, cat = null, i;
    for (i = 0; i < state.goals.length; i++) if (state.goals[i].id === t.goalId) goal = state.goals[i];
    for (i = 0; i < state.categories.length; i++) if (state.categories[i].id === t.categoryId) cat = state.categories[i];
    if (t.type === "save" || t.type === "withdraw") return goal ? goal.name : "Unassigned savings";
    if (t.type === "expense") return cat ? cat.name : "Uncategorised";
    return t.note || "Money in";
  };

  function findById(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  H.ordinal = function (n) {
    var v = n % 100;
    var suffix = ["th", "st", "nd", "rd"];
    return n + (suffix[(v - 20) % 10] || suffix[v] || suffix[0]);
  };

  H.recName = function (r, state) {
    if (r.note) return r.note;
    if (r.type === "expense") {
      var cat = findById(state.categories, r.categoryId);
      return cat ? cat.name : "Recurring bill";
    }
    if (r.type === "save") {
      var goal = findById(state.goals, r.goalId);
      return goal ? goal.name : "Savings transfer";
    }
    return "Recurring income";
  };

  H.recIcon = function (r, state) {
    if (r.type === "expense") {
      var cat = findById(state.categories, r.categoryId);
      return cat ? cat.icon : "calendar";
    }
    if (r.type === "save") {
      var goal = findById(state.goals, r.goalId);
      return goal ? goal.icon : "piggy";
    }
    return "arrow-up";
  };

  H.txRow = function (t, state, opts) {
    opts = opts || {};
    var meta = TYPE_META[t.type];
    var goal = null, cat = null, member = null, i;
    for (i = 0; i < state.goals.length; i++) if (state.goals[i].id === t.goalId) goal = state.goals[i];
    for (i = 0; i < state.categories.length; i++) if (state.categories[i].id === t.categoryId) cat = state.categories[i];
    for (i = 0; i < state.members.length; i++) if (state.members[i].id === t.memberId) member = state.members[i];

    var iconName = meta.icon;
    if (t.type === "expense" && cat) iconName = cat.icon;
    if (t.type === "save" && goal) iconName = goal.icon;
    if (t.type === "withdraw" && goal) iconName = "arrow-down";

    var title = H.txTitle(t, state);
    var parts = [];
    if (t.note && t.note !== title) parts.push(t.note);
    if (member) parts.push(member.name);

    var amount = U.money(t.amount);
    var positive = t.type === "save" || t.type === "income";

    return U.h("div", { class: "tx-row" },
      U.h("span", { class: "tx-icon " + meta.cls }, U.icon(iconName, 17)),
      U.h("span", { class: "tx-main" },
        U.h("span", { class: "tx-title" }, title),
        U.h("span", { class: "tx-meta" }, (parts.join(" · ") || meta.label) + " · " + U.relDate(t.date))
      ),
      U.h("span", { class: "tx-val" },
        U.h("b", { class: positive ? "in num" : "num" }, (positive ? "+" : "−") + " " + amount),
        U.h("span", {}, U.fmtDate(t.date, "short"))
      ),
      opts.actions === false ? null : U.h("button", {
        class: "icon-btn danger tx-del",
        type: "button",
        "aria-label": "Delete entry",
        onclick: function () { A.deleteEntry(t); }
      }, U.icon("trash", 15))
    );
  };

  H.sortedTx = function (state) {
    return state.transactions.slice().sort(function (a, b) {
      if (a.date === b.date) return 0;
      return a.date < b.date ? 1 : -1;
    });
  };

  function sampleBanner(state) {
    return U.h("div", { class: "banner" },
      U.h("div", { class: "b-main" },
        U.h("span", { style: { color: "var(--brand)", display: "grid" } }, U.icon("sparkles", 18)),
        U.h("span", {}, U.h("strong", {}, "You're exploring sample data."), " Four goals and a few months of spending, so you can see how Nest works.")
      ),
      U.h("div", { class: "row" },
        U.h("button", { class: "btn sm", type: "button", onclick: function () { A.dismissSample(); } }, "Keep exploring"),
        U.h("button", { class: "btn primary sm", type: "button", onclick: function () { A.startFresh(); } }, "Start fresh")
      )
    );
  }

  function hero(state) {
    var goals = S.activeGoals(state);
    var totals = S.totals(state);
    var target = goals.reduce(function (a, g) { return a + g.target; }, 0);
    var ratio = target > 0 ? totals.saved / target : 0;

    return U.h("section", { class: "hero glass" },
      U.h("div", { class: "hero-copy" },
        U.h("p", { class: "eyebrow" }, "Total saved"),
        U.h("p", { class: "hero-amount" }, U.money(totals.saved)),
        U.h("p", { class: "hero-sub" }, target > 0
          ? [U.h("strong", {}, Math.round(ratio * 100) + "%"), " of " + U.money(target) + " across " + goals.length + (goals.length === 1 ? " goal" : " goals")]
          : "No goals yet — give your savings a direction."),
        U.bar(ratio, { size: "lg" }),
        U.h("div", { class: "hero-actions" },
          U.h("button", { class: "btn primary", type: "button", onclick: function () { A.openEntry({ type: "save" }); } }, U.icon("plus", 16), "Add savings"),
          U.h("button", { class: "btn", type: "button", onclick: function () { A.go("goals"); } }, "View goals")
        )
      ),
      U.h("div", { class: "hero-side" },
        U.ring(ratio, Math.round(ratio * 100) + "%", "of goal")
      )
    );
  }

  function statsRow(state) {
    var now = new Date();
    var thisKey = S.keyOf(now);
    var prevKey = S.keyOf(S.addMonths(now, -1));
    var f = S.flowForMonth(state, thisKey);
    var prev = S.flowForMonth(state, prevKey);
    var budget = Number(state.settings.monthlyBudget) || 0;
    var saveTarget = Number(state.settings.monthlyTarget) || 0;
    var proj = S.projection(state);
    var row = U.h("section", { class: "stats" });

    var savedMeta;
    if (prev.savedNet !== 0) {
      var delta = (f.savedNet - prev.savedNet) / Math.abs(prev.savedNet);
      savedMeta = U.h("span", {}, U.h("span", { class: "delta " + (delta >= 0 ? "up" : "down") },
        (delta >= 0 ? "↑ " : "↓ ") + Math.abs(Math.round(delta * 100)) + "%"), " vs last month");
    } else {
      savedMeta = "First month of tracking";
    }
    row.appendChild(H.stat("Saved this month", U.money(f.savedNet), savedMeta, "piggy",
      saveTarget > 0 ? U.bar(f.savedNet / saveTarget, { size: "sm", tone: f.savedNet >= saveTarget ? "" : "warn" }) : null));

    var spendTone = budget > 0 && f.spent > budget ? "over" : budget > 0 && f.spent / budget > 0.85 ? "warn" : "";
    row.appendChild(H.stat("Spent this month", U.money(f.spent),
      budget > 0 ? (budget - f.spent >= 0 ? U.money(budget - f.spent) + " left of budget" : U.money(f.spent - budget) + " over budget") : "Set a monthly budget",
      "cart", budget > 0 ? U.bar(f.spent / budget, { size: "sm", tone: spendTone }) : null));

    var rate = f.income > 0 ? Math.max(0, f.savedNet) / f.income : null;
    row.appendChild(H.stat("Money in", U.money(f.income),
      rate === null ? "Log income to see your savings rate" : Math.round(rate * 100) + "% saved of money in",
      "arrow-up"));

    var finish = "—";
    var finishMeta = "Add some savings to forecast";
    if (proj && proj.done) { finish = "Funded"; finishMeta = "Every goal is fully funded"; }
    else if (proj && proj.date) { finish = U.fmtMonthYear(proj.date); finishMeta = "≈ " + proj.months + (proj.months === 1 ? " month" : " months") + " at this pace"; }
    row.appendChild(H.stat("Projected finish", finish, finishMeta, "trending"));
    return row;
  }

  function chartsRow(state) {
    var flows = S.monthlyFlows(state, 12);
    var segs = S.allocation(state);
    var total = segs.reduce(function (a, s) { return a + s.value; }, 0);

    var line = U.h("section", { class: "glass" },
      H.cardHead("Balance over time", "Last 12 months of net savings",
        U.h("span", { class: "chip" }, U.icon("trending", 12), U.money(total))),
      U.h("div", { class: "chart", html: U.lineChart(flows) })
    );

    var donut = U.h("section", { class: "glass" },
      H.cardHead("Where it's saved", "Split across goals"),
      U.donut(segs, U.money(total), "saved"),
      U.legend(segs, total)
    );

    return U.h("div", { class: "charts" }, line, donut);
  }

  function moneyRow(state) {
    var safe = S.safeToSpend(state);
    var budget = Math.max(0, Number(state.settings.monthlyBudget) || 0);
    var due = S.upcomingRecurring(state, 45);
    var shown = due.slice(0, 4);

    var safePanel = U.h("section", { class: "glass safe-card" });
    safePanel.appendChild(H.cardHead("Safe to spend", "Your budget, minus spending and bills still due"));
    if (budget <= 0) {
      safePanel.appendChild(U.empty("wallet", "Set a spending budget",
        "Add a monthly spending budget in Settings, and Nest will show what is safe to spend after bills.",
        "Open settings", function () { A.go("settings"); }));
    } else {
      var over = safe.left < 0;
      safePanel.appendChild(U.h("div", { class: "safe-body" },
        U.h("p", { class: "safe-label" }, over ? "Over the safe amount" : "Left for the rest of the month"),
        U.h("p", { class: "safe-amount num" + (over ? " over" : "") }, (over ? "−" : "") + U.money(Math.abs(safe.left))),
        U.h("p", { class: "safe-sub" }, over
          ? "Spending is ahead of the budget with " + safe.daysLeft + (safe.daysLeft === 1 ? " day" : " days") + " left."
          : "About " + U.money(Math.round(safe.perDay)) + " a day for " + safe.daysLeft + (safe.daysLeft === 1 ? " day" : " days") + "."),
        U.bar(Math.min(1, safe.pct), { size: "md", tone: over ? "over" : safe.pct > 0.85 ? "warn" : "" }),
        U.h("div", { class: "safe-split" },
          U.h("span", {}, "Spent ", U.h("b", {}, U.money(safe.spent))),
          U.h("span", {}, "Bills due ", U.h("b", {}, U.money(safe.upcoming))),
          U.h("span", {}, "Budget ", U.h("b", {}, U.money(budget)))
        )
      ));
    }

    var addBtn = U.h("button", {
      class: "btn sm", type: "button",
      onclick: function () { A.openRecurring(null); }
    }, U.icon("plus", 14), "Add");

    var upcomingPanel = U.h("section", { class: "glass" },
      H.cardHead("Upcoming", due.length ? "Next 6 weeks of scheduled money" : "Bills, income and transfers", addBtn),
      U.h("div", { class: "panel-body due-list" },
        shown.length
          ? shown.map(function (item) {
            var r = item.rec;
            var positive = r.type === "income";
            return U.h("button", {
              class: "due-row", type: "button",
              onclick: function () { A.openRecurring(r); }
            },
              U.h("span", { class: "due-icon " + (positive ? "in" : r.type === "save" ? "save" : "") }, U.icon(H.recIcon(r, state), 16)),
              U.h("span", { class: "due-main" },
                U.h("b", {}, H.recName(r, state)),
                U.h("span", {}, (item.days === 0 ? "Due today" : item.days === 1 ? "Due tomorrow" : "Due in " + item.days + " days") + " · " + U.fmtDate(item.date))
              ),
              U.h("span", { class: "due-amt num" + (positive ? " in" : "") }, (positive ? "+ " : "− ") + U.money(r.amount))
            );
          })
          : U.empty("calendar", "No scheduled money yet",
            "Add rent, subscriptions, salary or a monthly transfer. Nest posts it once a month.",
            "Add schedule", function () { A.openRecurring(null); })
      )
    );

    return U.h("div", { class: "money-row" }, safePanel, upcomingPanel);
  }

  function panelsRow(state) {
    var key = S.keyOf(new Date());
    var cats = S.spendingByCategory(state, key).filter(function (c) { return c.spent > 0; }).slice(0, 4);
    var spent = cats.reduce(function (a, c) { return a + c.spent; }, 0);
    var budget = Number(state.settings.monthlyBudget) || 0;

    var spendPanel = U.h("section", { class: "glass" },
      H.cardHead("Spending this month", budget > 0 ? U.money(spent) + " of " + U.money(budget) : U.money(spent) + " so far",
        H.link("Details", function () { A.go("spending"); })),
      U.h("div", { class: "panel-body" },
        cats.length
          ? cats.map(function (c) {
            return U.h("div", { class: "mini-goal" },
              H.catIcon(c, 34),
              U.h("span", { class: "g-body" },
                U.h("span", { class: "g-top" }, U.h("b", {}, c.name), U.h("span", {}, U.money(c.spent))),
                U.bar(c.budget > 0 ? c.spent / c.budget : 0, { size: "sm", tone: c.budget > 0 && c.spent > c.budget ? "over" : "" })
              )
            );
          })
          : U.empty("cart", "No spending yet", "Expenses you add will show up here.", "Add expense", function () { A.openEntry({ type: "expense" }); })
      )
    );

    var recent = H.sortedTx(state).slice(0, 5);
    var activityPanel = U.h("section", { class: "glass" },
      H.cardHead("Recent activity", "Every saving and expense",
        H.link("View all", function () { A.go("activity"); })),
      U.h("div", { class: "panel-body" },
        recent.length
          ? U.h("div", { class: "tx-list" }, recent.map(function (t) { return H.txRow(t, state); }))
          : U.empty("wallet", "Nothing here yet", "Add your first saving or expense to get started.", "New entry", function () { A.openEntry(); })
      )
    );

    return U.h("div", { class: "panels" }, spendPanel, activityPanel);
  }

  function insights(state) {
    var items = [];
    var now = new Date();
    var key = S.keyOf(now);
    var f = S.flowForMonth(state, key);
    var budget = Number(state.settings.monthlyBudget) || 0;
    var saveTarget = Number(state.settings.monthlyTarget) || 0;
    var goals = S.activeGoals(state);

    if (budget > 0) {
      var left = budget - f.spent;
      if (left < 0) {
        items.push(H.insight("alert", [U.h("strong", {}, "You're " + U.money(-left) + " over budget. "), "A quieter week could bring it back in line."]));
      } else {
        var days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
        var perDay = Math.max(0, left) / Math.max(1, days - now.getDate() + 1);
        items.push(H.insight("wallet", [U.h("strong", {}, U.money(left) + " left to spend "), "this month — about " + U.money(Math.round(perDay)) + " a day."]));
      }
    }

    var best = null;
    goals.forEach(function (g) {
      var st = S.goalStats(state, g);
      if (st.remaining > 0 && (!best || st.pct > best.pct)) best = { g: g, st: st };
    });
    if (best) {
      items.push(H.insight("target", [U.h("strong", {}, best.g.name), " is " + Math.round(best.st.pct * 100) + "% funded — " + U.money(best.st.remaining) + " to go."]));
    }

    if (saveTarget > 0) {
      if (f.savedNet >= saveTarget) {
        items.push(H.insight("check", [U.h("strong", {}, "Savings target met. "), "You've put aside " + U.money(f.savedNet) + " this month."]));
      } else {
        items.push(H.insight("sparkles", [U.h("strong", {}, U.money(saveTarget - Math.max(0, f.savedNet)) + " to go "), "to hit this month's savings target."]));
      }
    } else if (goals.length) {
      items.push(H.insight("info", "Set a monthly savings target in Settings to build a steady habit."));
    }

    if (!items.length) return null;
    return U.h("section", { class: "insights" }, items);
  }

  V.overview = function (root, state) {
    if (state.sample && !state.sampleDismissed) root.appendChild(sampleBanner(state));
    root.appendChild(hero(state));
    root.appendChild(statsRow(state));
    root.appendChild(moneyRow(state));
    root.appendChild(chartsRow(state));
    root.appendChild(panelsRow(state));
    var ins = insights(state);
    if (ins) root.appendChild(ins);
  };
})();
