/* Nest — goals and spending views */
(function () {
  "use strict";

  var U = window.NestUI;
  var S = window.NestStore;
  var A = window.NestApp;
  var V = window.NestViews;
  var H = V.helpers;

  /* ---------------- goals ---------------- */

  function goalCard(g, state) {
    var st = S.goalStats(state, g);
    var due = g.targetDate ? "Due " + U.fmtDate(g.targetDate) : "No target date";
    if (g.targetDate) due += " · " + (st.overdue ? "date passed" : st.monthsLeft + (st.monthsLeft === 1 ? " mo left" : " mos left"));

    var chipText;
    if (st.remaining <= 0) chipText = "Goal reached";
    else if (st.overdue) chipText = U.money(st.remaining) + " still needed";
    else if (g.targetDate) chipText = U.money(st.required) + " / mo to finish";
    else chipText = U.money(st.remaining) + " to go";

    return U.h("article", { class: "goal glass glass-hover" },
      U.h("div", { class: "goal-head" },
        H.goalIcon(g),
        U.h("div", { class: "goal-title" }, U.h("h3", {}, g.name), U.h("p", {}, due)),
        U.h("div", { class: "goal-tools" },
          U.h("button", { class: "icon-btn", type: "button", "aria-label": "Edit " + g.name, onclick: function () { A.openGoal(g); } }, U.icon("pencil", 15)),
          U.h("button", { class: "icon-btn danger", type: "button", "aria-label": "Delete " + g.name, onclick: function () { A.deleteGoal(g); } }, U.icon("trash", 15))
        )
      ),
      U.h("div", { class: "goal-amount" }, U.h("strong", { class: "num" }, U.money(st.saved)), U.h("span", {}, "of " + U.money(g.target))),
      U.bar(st.pct),
      U.h("div", { class: "goal-meta" },
        U.h("span", {}, Math.round(st.pct * 100) + "% funded"),
        U.h("span", {}, st.remaining > 0 ? U.money(st.remaining) + " to go" : "Complete")
      ),
      U.h("div", { class: "goal-foot" },
        U.h("span", { class: "chip" }, chipText),
        U.h("button", { class: "btn sm", type: "button", onclick: function () { A.openEntry({ type: "save", goalId: g.id }); } }, U.icon("plus", 14), "Add")
      )
    );
  }

  V.goals = function (root, state) {
    var active = S.activeGoals(state);
    var archived = state.goals.filter(function (g) { return g.archived; });
    var total = S.totals(state);

    root.appendChild(H.pageHead("Savings goals", active.length + (active.length === 1 ? " active goal · " : " active goals · ") + U.money(total.saved) + " saved",
      U.h("button", { class: "btn primary", type: "button", onclick: function () { A.openGoal(null); } }, U.icon("plus", 16), "New goal")
    ));

    if (!active.length) {
      root.appendChild(U.h("section", { class: "glass" }, U.empty("target", "No goals yet",
        "Give your savings a name and a target — a rainy-day fund, school fees, or a trip.",
        "Create your first goal", function () { A.openGoal(null); })));
    } else {
      root.appendChild(U.h("div", { class: "goal-grid" }, active.map(function (g) { return goalCard(g, state); })));
    }

    if (archived.length) {
      root.appendChild(U.h("section", { class: "glass" },
        H.cardHead("Archived", archived.length + " goal" + (archived.length === 1 ? "" : "s")),
        U.h("div", {}, archived.map(function (g) {
          return U.h("div", { class: "mini-goal" },
            H.goalIcon(g, 32),
            U.h("span", { class: "g-body" }, U.h("span", { class: "g-top" }, U.h("b", {}, g.name), U.h("span", {}, U.money(S.goalBalance(state, g.id))))),
            U.h("button", { class: "btn sm ghost", type: "button", onclick: function () { A.restoreGoal(g); } }, "Restore"),
            U.h("button", { class: "icon-btn danger", type: "button", "aria-label": "Delete " + g.name, onclick: function () { A.deleteGoal(g); } }, U.icon("trash", 15))
          );
        }))
      ));
    }
  };

  /* ---------------- spending ---------------- */

  var spendKey = null;

  function activeKey() { return spendKey || S.keyOf(new Date()); }

  V.setSpendMonth = function (key) { spendKey = key; };

  function categoryCard(c, state) {
    var pct = c.budget > 0 ? c.spent / c.budget : 0;
    var tone = c.budget > 0 && c.spent > c.budget ? "over" : c.budget > 0 && pct > 0.85 ? "warn" : "";
    var meta;
    if (c.budget > 0) {
      meta = c.spent > c.budget
        ? U.h("span", { class: "over" }, U.money(c.spent - c.budget) + " over")
        : U.h("span", {}, U.money(c.budget - c.spent) + " left");
    } else {
      meta = U.h("span", {}, "No budget set");
    }

    return U.h("article", { class: "cat glass glass-hover" },
      U.h("div", { class: "cat-head" },
        H.catIcon(c),
        U.h("span", { class: "cat-name" }, c.name),
        U.h("span", { class: "cat-amt num" }, U.money(c.spent)),
        U.h("button", { class: "icon-btn cat-edit", type: "button", "aria-label": "Edit " + c.name, onclick: function () { A.openCategory(c); } }, U.icon("pencil", 14))
      ),
      U.bar(c.budget > 0 ? pct : 0, { size: "sm", tone: tone }),
      U.h("div", { class: "cat-meta" },
        meta,
        U.h("span", {}, c.budget > 0 ? Math.round(pct * 100) + "% of " + U.money(c.budget) : "Budget not set")
      )
    );
  }

  V.spending = function (root, state) {
    var key = activeKey();
    var currentKey = S.keyOf(new Date());
    var monthDate = S.parseISO(key + "-01");
    var prevKey = S.keyOf(S.addMonths(monthDate, -1));
    var nextKey = S.keyOf(S.addMonths(monthDate, 1));
    var isCurrent = key === currentKey;
    var budget = Number(state.settings.monthlyBudget) || 0;
    var cats = S.spendingByCategory(state, key);
    var spent = cats.reduce(function (a, c) { return a + c.spent; }, 0);
    var expenses = S.monthExpenses(state, key);
    var daysInMonth = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0).getDate();
    var now = new Date();
    var elapsed = isCurrent ? now.getDate() : daysInMonth;

    var monthSwitch = U.h("div", { class: "month-switch" },
      U.h("button", { class: "icon-btn", type: "button", "aria-label": "Previous month", onclick: function () { V.setSpendMonth(prevKey); A.render(); } }, U.icon("chevron-left", 16)),
      U.h("b", {}, S.monthLabel(key)),
      U.h("button", {
        class: "icon-btn", type: "button", "aria-label": "Next month",
        disabled: nextKey > currentKey,
        style: nextKey > currentKey ? { opacity: "0.35", pointerEvents: "none" } : null,
        onclick: function () { V.setSpendMonth(nextKey); A.render(); }
      }, U.icon("chevron-right", 16))
    );

    root.appendChild(U.h("div", { class: "page-head" },
      U.h("div", { class: "page-title-block" },
        U.h("h1", {}, "Spending"),
        U.h("p", { class: "sub" }, "Know where it goes. Keep the rest for what matters.")
      ),
      U.h("div", { class: "row" }, monthSwitch,
        U.h("button", { class: "btn primary", type: "button", onclick: function () { A.openEntry({ type: "expense" }); } }, U.icon("plus", 16), "Add expense"))
    ));

    var heroLeft = U.h("div", {},
      U.h("p", { class: "eyebrow" }, "Spent in " + S.monthLabel(key).split(" ")[0]),
      U.h("p", { class: "spend-amount" }, U.money(spent)),
      U.h("p", { class: "hero-sub" }, budget > 0
        ? [U.h("strong", {}, Math.round(Math.min(100, (spent / budget) * 100)) + "%"), " of " + U.money(budget) + " monthly budget"]
        : "No monthly budget yet — set one in Settings."),
      budget > 0 ? U.bar(spent / budget, { size: "lg", tone: spent > budget ? "over" : spent / budget > 0.85 ? "warn" : "" }) : null
    );

    var avg = Math.round(spent / Math.max(1, elapsed));
    var projected = Math.round(avg * daysInMonth);
    var side = U.h("div", { class: "spend-side" },
      U.h("div", { class: "row-line" }, U.h("span", {}, "Monthly budget"), U.h("b", { class: "num" }, budget > 0 ? U.money(budget) : "—")),
      U.h("div", { class: "row-line" }, U.h("span", {}, spent > budget ? "Over by" : "Left to spend"), U.h("b", { class: "num", style: { color: spent > budget && budget > 0 ? "var(--danger)" : "var(--brand)" } }, budget > 0 ? U.money(Math.abs(budget - spent)) : "—")),
      U.h("div", { class: "row-line" }, U.h("span", {}, "Daily average"), U.h("b", { class: "num" }, U.money(avg))),
      U.h("div", { class: "row-line" }, U.h("span", {}, "Projected month-end"), U.h("b", { class: "num" }, U.money(projected)))
    );

    root.appendChild(U.h("section", { class: "spend-hero glass" }, heroLeft, side));

    var trend = S.spendFlows(state, 6);
    root.appendChild(U.h("section", { class: "glass" },
      H.cardHead("Spending trend", "Last 6 months" + (budget > 0 ? ", against your budget" : ""),
        U.h("span", { class: "chip" }, "avg " + U.money(Math.round(trend.reduce(function (a, f) { return a + f.spent; }, 0) / Math.max(1, trend.length))))),
      U.h("div", { class: "chart", html: U.trendBars(trend, { budget: budget }) })
    ));

    if (!state.categories.length) {
      root.appendChild(U.h("section", { class: "glass" }, U.empty("cart", "No categories", "Add a category to start tracking spending.", "Add category", function () { A.openCategory(null); })));
      return;
    }

    root.appendChild(U.h("div", { class: "page-head" },
      U.h("div", { class: "page-title-block" }, U.h("h2", { style: { "font-size": "17px" } }, "By category"),
        U.h("p", { class: "sub" }, "Tap the pencil to give a category a monthly budget.")),
      U.h("button", { class: "btn sm", type: "button", onclick: function () { A.openCategory(null); } }, U.icon("plus", 14), "New category")
    ));

    root.appendChild(U.h("div", { class: "cat-grid" }, cats.map(function (c) { return categoryCard(c, state); })));

    root.appendChild(U.h("section", { class: "glass" },
      H.cardHead("Expenses", expenses.length + (expenses.length === 1 ? " entry" : " entries") + " in " + S.monthLabel(key),
        U.h("span", { class: "chip" }, U.money(spent))),
      expenses.length
        ? U.h("div", { class: "tx-list" }, expenses.map(function (t) { return H.txRow(t, state); }))
        : U.empty("wallet", "Nothing spent here", "No expenses recorded for this month yet.", "Add expense", function () { A.openEntry({ type: "expense" }); })
    ));
  };
})();
