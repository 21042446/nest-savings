/* Nest — data store, derived figures and sample data. */
(function () {
  "use strict";

  var KEY = "nest.savings.v1";
  var VERSION = 2;

  var GOAL_ICONS = ["target", "shield", "book", "home", "plane", "gift", "heart", "wrench"];
  var CATEGORY_ICONS = ["cart", "bus", "home", "phone", "heart", "gift", "book", "target"];
  var COLORS = ["#0a8f63", "#2563eb", "#7c3aed", "#d97706", "#db2777", "#0891b2", "#65a30d", "#64748b"];

  var TYPES = ["save", "withdraw", "expense", "income"];

  /* ---------------- small helpers ---------------- */

  function uid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "id-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
  }

  function pad(n) { return String(n).padStart(2, "0"); }
  function iso(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function todayISO() { return iso(new Date()); }
  function parseISO(s) {
    var p = String(s || "").split("-");
    if (p.length < 3) return new Date(NaN);
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }
  function isISODate(s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s)) && !isNaN(parseISO(s)); }
  function keyOf(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1); }
  function addMonths(d, n) { return new Date(d.getFullYear(), d.getMonth() + n, 1); }
  function daysInMonth(d) { return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); }
  function monthLabel(key) {
    return parseISO(key + "-01").toLocaleDateString(undefined, { month: "long", year: "numeric" });
  }
  function shortMonth(key) {
    return parseISO(key + "-01").toLocaleDateString(undefined, { month: "short" });
  }
  function parseAmount(v) {
    if (typeof v === "number") return isFinite(v) ? Math.abs(v) : NaN;
    var s = String(v == null ? "" : v).replace(/[^0-9.]/g, "");
    if (!s || s === ".") return NaN;
    var n = parseFloat(s);
    return isFinite(n) ? Math.abs(n) : NaN;
  }
  function isColor(v) { return /^#[0-9a-f]{6}$/i.test(String(v)); }
  function num(v, fb) { var n = Number(v); return isFinite(n) ? n : fb; }

  /* ---------------- normalisation ---------------- */

  function normalize(input) {
    var d = input && typeof input === "object" ? input : {};
    var st = d.settings && typeof d.settings === "object" ? d.settings : {};

    var out = {
      version: VERSION,
      currency: /^[A-Z]{3}$/.test(String(d.currency)) ? d.currency : "KES",
      settings: {
        monthlyTarget: Math.max(0, num(st.monthlyTarget, 0)),
        monthlyBudget: Math.max(0, num(st.monthlyBudget, 0)),
        theme: ["auto", "light", "dark"].indexOf(st.theme) >= 0 ? st.theme : "auto"
      },
      sample: !!d.sample,
      sampleDismissed: !!d.sampleDismissed,
      createdAt: isISODate(d.createdAt) ? d.createdAt : todayISO(),
      members: [],
      goals: [],
      categories: [],
      transactions: [],
      recurring: []
    };

    var seen = {};
    (Array.isArray(d.members) ? d.members : []).forEach(function (m) {
      if (!m || typeof m !== "object") return;
      var name = String(m.name || "").trim().slice(0, 40);
      if (!name) return;
      var id = typeof m.id === "string" && m.id ? m.id : uid();
      if (seen[id]) id = uid();
      seen[id] = 1;
      out.members.push({ id: id, name: name, color: isColor(m.color) ? m.color : COLORS[out.members.length % COLORS.length] });
    });
    if (!out.members.length) out.members.push({ id: uid(), name: "You", color: COLORS[0] });

    (Array.isArray(d.goals) ? d.goals : []).forEach(function (g) {
      if (!g || typeof g !== "object") return;
      var name = String(g.name || "").trim().slice(0, 60);
      var target = Math.abs(num(g.target, 0));
      if (!name || !(target > 0)) return;
      out.goals.push({
        id: typeof g.id === "string" && g.id ? g.id : uid(),
        name: name,
        target: target,
        targetDate: isISODate(g.targetDate) ? g.targetDate : "",
        icon: GOAL_ICONS.indexOf(g.icon) >= 0 ? g.icon : "target",
        color: isColor(g.color) ? g.color : COLORS[out.goals.length % COLORS.length],
        archived: !!g.archived,
        createdAt: isISODate(g.createdAt) ? g.createdAt : todayISO()
      });
    });

    (Array.isArray(d.categories) ? d.categories : []).forEach(function (c) {
      if (!c || typeof c !== "object") return;
      var name = String(c.name || "").trim().slice(0, 40);
      if (!name) return;
      out.categories.push({
        id: typeof c.id === "string" && c.id ? c.id : uid(),
        name: name,
        icon: CATEGORY_ICONS.indexOf(c.icon) >= 0 ? c.icon : "cart",
        color: isColor(c.color) ? c.color : COLORS[out.categories.length % COLORS.length],
        budget: Math.max(0, num(c.budget, 0))
      });
    });

    var goalIds = {}, catIds = {}, memIds = {};
    out.goals.forEach(function (g) { goalIds[g.id] = 1; });
    out.categories.forEach(function (c) { catIds[c.id] = 1; });
    out.members.forEach(function (m) { memIds[m.id] = 1; });

    (Array.isArray(d.transactions) ? d.transactions : []).forEach(function (t) {
      if (!t || typeof t !== "object") return;
      var type = t.type === "deposit" ? "save" : t.type === "withdrawal" ? "withdraw" : t.type;
      if (TYPES.indexOf(type) < 0) return;
      var amount = parseAmount(t.amount);
      if (!(amount > 0)) return;
      out.transactions.push({
        id: typeof t.id === "string" && t.id ? t.id : uid(),
        type: type,
        amount: amount,
        date: isISODate(t.date) ? t.date : todayISO(),
        goalId: goalIds[t.goalId] ? t.goalId : null,
        categoryId: catIds[t.categoryId] ? t.categoryId : null,
        memberId: memIds[t.memberId] ? t.memberId : null,
        recurringId: typeof t.recurringId === "string" ? t.recurringId : null,
        note: String(t.note || "").slice(0, 140)
      });
    });

    (Array.isArray(d.recurring) ? d.recurring : []).forEach(function (r) {
      if (!r || typeof r !== "object") return;
      var type = r.type === "bill" ? "expense" : r.type;
      if (["expense", "income", "save"].indexOf(type) < 0) return;
      var amount = parseAmount(r.amount);
      if (!(amount > 0)) return;
      var day = Math.min(28, Math.max(1, Math.round(num(r.day, 1))));
      out.recurring.push({
        id: typeof r.id === "string" && r.id ? r.id : uid(),
        type: type,
        amount: amount,
        day: day,
        goalId: goalIds[r.goalId] ? r.goalId : null,
        categoryId: catIds[r.categoryId] ? r.categoryId : null,
        memberId: memIds[r.memberId] ? r.memberId : null,
        note: String(r.note || "").slice(0, 140),
        active: r.active !== false,
        lastRun: /^\d{4}-\d{2}$/.test(String(r.lastRun || "")) ? r.lastRun : "",
        createdAt: isISODate(r.createdAt) ? r.createdAt : todayISO()
      });
    });

    return out;
  }

  /* ---------------- blank / sample ---------------- */

  function blank(currency) {
    return normalize({
      version: VERSION,
      currency: currency || "KES",
      settings: { monthlyTarget: 0, monthlyBudget: 0, theme: "auto" },
      sample: false,
      members: [{ id: uid(), name: "You", color: COLORS[0] }],
      goals: [],
      categories: [
        { id: uid(), name: "Food & groceries", icon: "cart", color: "#0a8f63", budget: 0 },
        { id: uid(), name: "Transport", icon: "bus", color: "#2563eb", budget: 0 },
        { id: uid(), name: "Rent & utilities", icon: "home", color: "#7c3aed", budget: 0 },
        { id: uid(), name: "Airtime & internet", icon: "phone", color: "#0891b2", budget: 0 },
        { id: uid(), name: "Health", icon: "heart", color: "#db2777", budget: 0 },
        { id: uid(), name: "Fun & gifts", icon: "gift", color: "#d97706", budget: 0 }
      ],
      transactions: [],
      recurring: []
    });
  }

  function seed() {
    function rng(seedNum) {
      return function () {
        seedNum |= 0; seedNum = seedNum + 0x6d2b79f5 | 0;
        var t = Math.imul(seedNum ^ seedNum >>> 15, 1 | seedNum);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
      };
    }
    var r = rng(20261209);
    var now = new Date();
    var today = now.getDate();

    var members = [
      { id: "mem-you", name: "You", color: "#0a8f63" },
      { id: "mem-partner", name: "Partner", color: "#6d5bd0" }
    ];

    var goals = [
      { id: "goal-emergency", name: "Emergency fund", target: 150000, targetDate: iso(new Date(now.getFullYear(), now.getMonth() + 6, 15)), icon: "shield", color: "#0a8f63", archived: false, createdAt: iso(addMonths(now, -9)) },
      { id: "goal-school", name: "School fees", target: 90000, targetDate: iso(new Date(now.getFullYear(), now.getMonth() + 4, 5)), icon: "book", color: "#2563eb", archived: false, createdAt: iso(addMonths(now, -8)) },
      { id: "goal-shop", name: "Shop upgrade", target: 250000, targetDate: iso(new Date(now.getFullYear(), now.getMonth() + 14, 1)), icon: "wrench", color: "#d97706", archived: false, createdAt: iso(addMonths(now, -8)) },
      { id: "goal-trip", name: "Family trip", target: 60000, targetDate: iso(new Date(now.getFullYear(), now.getMonth() + 9, 20)), icon: "plane", color: "#7c3aed", archived: false, createdAt: iso(addMonths(now, -5)) }
    ];

    var categories = [
      { id: "cat-food", name: "Food & groceries", icon: "cart", color: "#0a8f63", budget: 18000 },
      { id: "cat-transport", name: "Transport", icon: "bus", color: "#2563eb", budget: 9000 },
      { id: "cat-home", name: "Rent & utilities", icon: "home", color: "#7c3aed", budget: 24000 },
      { id: "cat-phone", name: "Airtime & internet", icon: "phone", color: "#0891b2", budget: 3000 },
      { id: "cat-health", name: "Health", icon: "heart", color: "#db2777", budget: 5000 },
      { id: "cat-fun", name: "Fun & gifts", icon: "gift", color: "#d97706", budget: 6000 }
    ];

    var merchants = {
      "cat-food": ["Naivas", "Local market", "Kiwanja shop"],
      "cat-transport": ["Matatu fare", "Fuel top-up", "Boda rides"],
      "cat-home": ["Rent", "KPLC tokens", "Water bill"],
      "cat-phone": ["Safaricom bundle", "Home internet"],
      "cat-health": ["Pharmacy", "Clinic visit"],
      "cat-fun": ["Cinema", "Birthday gift", "Sunday lunch"]
    };

    var tx = [];
    function push(type, amount, date, extra) {
      var t = { id: uid(), type: type, amount: Math.round(amount), date: iso(date), goalId: null, categoryId: null, memberId: null, note: "" };
      if (extra) for (var k in extra) t[k] = extra[k];
      if (t.amount > 0) tx.push(t);
    }

    for (var i = 8; i >= 0; i--) {
      var b = addMonths(now, -i);
      var y = b.getFullYear(), mo = b.getMonth();
      var current = i === 0;
      function day(n) { return new Date(y, mo, current ? Math.min(n, today) : n); }

      push("save", 12000 + (i % 3) * 500, day(4), { goalId: "goal-emergency", memberId: "mem-you", note: "Monthly transfer" });
      push("save", 6000, day(5), { goalId: "goal-school", memberId: "mem-partner", note: "School fees pot" });
      push("save", 8000, day(18), { goalId: "goal-shop", memberId: "mem-you", note: "Shop upgrade" });
      if (i <= 4) push("save", 3000, day(20), { goalId: "goal-trip", memberId: "mem-partner", note: "Trip fund" });

      push("income", 88000, current ? day(1) : day(27), { memberId: "mem-you", note: "Salary" });
      if (i === 5) push("income", 7500, day(12), { memberId: "mem-partner", note: "Freelance design" });

      categories.forEach(function (c, ci) {
        var scale = current ? Math.max(0.3, today / 30) * (0.85 + r() * 0.3) : 0.72 + r() * 0.36;
        var amt = c.budget * scale;
        if (c.id === "cat-food") {
          push("expense", amt * 0.62, day(3 + ci), { categoryId: c.id, memberId: "mem-partner", note: merchants[c.id][0] });
          push("expense", amt * 0.38, day(11 + ci), { categoryId: c.id, memberId: "mem-you", note: merchants[c.id][1] });
        } else {
          push("expense", amt, day(6 + ci * 3), { categoryId: c.id, memberId: ci % 2 ? "mem-you" : "mem-partner", note: merchants[c.id][Math.floor(r() * merchants[c.id].length)] });
        }
      });

      if (i === 6) push("withdraw", 4000, day(14), { goalId: "goal-emergency", memberId: "mem-you", note: "Tyres + service" });
      if (i === 3) push("withdraw", 5000, day(9), { goalId: "goal-school", memberId: "mem-partner", note: "Books and uniform" });
      if (i === 2) push("withdraw", 3000, day(17), { goalId: "goal-shop", memberId: "mem-you", note: "Wiring repair" });
    }

    var state = {
      version: VERSION,
      currency: "KES",
      settings: { monthlyTarget: 26000, monthlyBudget: 65000, theme: "auto" },
      sample: true,
      sampleDismissed: false,
      createdAt: iso(addMonths(now, -9)),
      members: members,
      goals: goals,
      categories: categories,
      transactions: tx,
      recurring: [
        { id: "rec-rent", type: "expense", amount: 24000, day: 5, categoryId: "cat-home", memberId: "mem-you", note: "Rent", active: true, lastRun: keyOf(now) },
        { id: "rec-internet", type: "expense", amount: 3000, day: 12, categoryId: "cat-phone", memberId: "mem-you", note: "Home internet", active: true, lastRun: keyOf(now) },
        { id: "rec-salary", type: "income", amount: 88000, day: 27, categoryId: null, memberId: "mem-you", note: "Salary", active: true, lastRun: keyOf(now) },
        { id: "rec-transfer", type: "save", amount: 12000, day: 4, categoryId: null, goalId: "goal-emergency", memberId: "mem-you", note: "Monthly transfer", active: true, lastRun: keyOf(now) }
      ]
    };
    return normalize(state);
  }

  /* ---------------- persistence ---------------- */

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return seed();
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return seed();
      return normalize(parsed);
    } catch (e) {
      return seed();
    }
  }

  function save(state) {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      return false;
    }
  }

  /* ---------------- derived figures ---------------- */

  function net(t) {
    if (t.type === "save") return Math.abs(t.amount);
    if (t.type === "withdraw") return -Math.abs(t.amount);
    return 0;
  }

  function activeGoals(state) {
    return state.goals.filter(function (g) { return !g.archived; });
  }

  function goalBalance(state, goalId) {
    var bal = 0;
    state.transactions.forEach(function (t) { if (t.goalId === goalId) bal += net(t); });
    return bal;
  }

  function totals(state) {
    var saved = 0, income = 0, spent = 0, deposits = 0, withdrawals = 0;
    state.transactions.forEach(function (t) {
      if (t.type === "save") { saved += t.amount; deposits += t.amount; }
      else if (t.type === "withdraw") { saved -= t.amount; withdrawals += t.amount; }
      else if (t.type === "income") income += t.amount;
      else if (t.type === "expense") spent += t.amount;
    });
    return { saved: saved, income: income, spent: spent, deposits: deposits, withdrawals: withdrawals };
  }

  function flowForMonth(state, key) {
    var f = { key: key, label: shortMonth(key), income: 0, spent: 0, saved: 0, savedNet: 0 };
    state.transactions.forEach(function (t) {
      if (t.date.slice(0, 7) !== key) return;
      if (t.type === "income") f.income += t.amount;
      else if (t.type === "expense") f.spent += t.amount;
      else f.saved += net(t);
    });
    f.savedNet = f.saved;
    return f;
  }

  function monthKeys(state) {
    var seen = {}, keys = [];
    state.transactions.forEach(function (t) {
      var k = t.date.slice(0, 7);
      if (!seen[k]) { seen[k] = 1; keys.push(k); }
    });
    keys.sort(function (a, b) { return a < b ? 1 : a > b ? -1 : 0; });
    return keys;
  }

  function monthlyFlows(state, count) {
    var out = [], start = addMonths(new Date(), -(count - 1));
    var firstKey = keyOf(start);
    var base = 0;
    state.transactions.forEach(function (t) {
      if (t.date.slice(0, 7) < firstKey) base += net(t);
    });
    var running = base;
    for (var i = 0; i < count; i++) {
      var d = addMonths(start, i);
      var key = keyOf(d);
      var f = flowForMonth(state, key);
      running += f.savedNet;
      f.cumulative = running;
      out.push(f);
    }
    return out;
  }

  function spendFlows(state, count) {
    var out = [];
    for (var i = count - 1; i >= 0; i--) {
      var key = keyOf(addMonths(new Date(), -i));
      var f = flowForMonth(state, key);
      out.push({ key: key, label: shortMonth(key), spent: f.spent, income: f.income });
    }
    return out;
  }

  function averageMonthly(state, n) {
    var sum = 0;
    for (var i = 1; i <= n; i++) {
      var key = keyOf(addMonths(new Date(), -i));
      sum += flowForMonth(state, key).savedNet;
    }
    return sum / n;
  }

  function projection(state) {
    var t = totals(state);
    var target = activeGoals(state).reduce(function (a, g) { return a + g.target; }, 0);
    var remaining = Math.max(0, target - t.saved);
    if (!remaining) return { done: true, months: 0, date: "" };
    var avg = averageMonthly(state, 3);
    if (!(avg > 0)) return null;
    var months = Math.ceil(remaining / avg);
    return { months: months, avg: avg, date: iso(addMonths(new Date(), months)) };
  }

  function goalStats(state, g) {
    var saved = goalBalance(state, g.id);
    var target = Number(g.target) || 0;
    var remaining = Math.max(0, target - saved);
    var pct = target > 0 ? saved / target : 0;
    var monthsLeft = 0, overdue = false, daysLeft = null;
    if (g.targetDate) {
      var days = Math.ceil((parseISO(g.targetDate) - new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate())) / 86400000);
      daysLeft = days;
      overdue = days < 0;
      monthsLeft = Math.max(0, Math.ceil(days / 30.4375));
    }
    var required = monthsLeft > 0 ? Math.ceil(remaining / monthsLeft) : Math.ceil(remaining);
    return { saved: saved, target: target, remaining: remaining, pct: pct, monthsLeft: monthsLeft, daysLeft: daysLeft, overdue: overdue, required: required };
  }

  function spendingByCategory(state, key) {
    var map = {};
    state.categories.forEach(function (c) { map[c.id] = 0; });
    state.transactions.forEach(function (t) {
      if (t.type !== "expense" || t.date.slice(0, 7) !== key) return;
      if (!map[t.categoryId]) map[t.categoryId] = 0;
      map[t.categoryId] += t.amount;
    });
    return state.categories.map(function (c) {
      return { id: c.id, name: c.name, icon: c.icon, color: c.color, budget: c.budget, spent: map[c.id] || 0 };
    }).sort(function (a, b) { return b.spent - a.spent; });
  }

  function monthExpenses(state, key) {
    return state.transactions.filter(function (t) {
      return t.type === "expense" && t.date.slice(0, 7) === key;
    }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
  }

  function memberTotals(state) {
    return state.members.map(function (m) {
      var saved = 0, spent = 0, count = 0;
      state.transactions.forEach(function (t) {
        if (t.memberId !== m.id) return;
        count++;
        if (t.type === "save") saved += t.amount;
        else if (t.type === "withdraw") saved -= t.amount;
        else if (t.type === "expense") spent += t.amount;
      });
      return { id: m.id, name: m.name, color: m.color, saved: saved, spent: spent, count: count };
    }).sort(function (a, b) { return b.saved - a.saved; });
  }

  function allocation(state) {
    var segs = [];
    activeGoals(state).forEach(function (g) {
      var bal = goalBalance(state, g.id);
      if (bal > 0) segs.push({ label: g.name, value: bal, color: g.color });
    });
    var assigned = segs.reduce(function (a, s) { return a + s.value; }, 0);
    var t = totals(state);
    var loose = t.saved - assigned;
    if (loose > 0) segs.push({ label: "Unassigned", value: loose, color: "#94a3b8" });
    segs.sort(function (a, b) { return b.value - a.value; });
    return segs;
  }

  function spendingAllocation(state, key) {
    return spendingByCategory(state, key).filter(function (c) { return c.spent > 0; }).map(function (c) {
      return { label: c.name, value: c.spent, color: c.color };
    });
  }

  function categoryTotals(state, key) {
    var spent = 0, budget = 0;
    spendingByCategory(state, key).forEach(function (c) { spent += c.spent; budget += c.budget; });
    return { spent: spent, budget: budget };
  }

  /* ---------------- recurring schedules ---------------- */

  function nextDue(r, from) {
    var base = from ? new Date(from.getFullYear(), from.getMonth(), from.getDate()) : new Date();
    for (var i = 0; i < 4; i += 1) {
      var month = new Date(base.getFullYear(), base.getMonth() + i, 1);
      var d = new Date(month.getFullYear(), month.getMonth(), Math.min(r.day, daysInMonth(month)));
      if (d < base) continue;
      if (r.lastRun === keyOf(d)) continue;
      return d;
    }
    return null;
  }

  function recurringLabel(r) {
    if (r.type === "income") return "Income";
    if (r.type === "save") return "Transfer";
    return "Bill";
  }

  function upcomingRecurring(state, daysAhead) {
    var today = new Date();
    today.setHours(0, 0, 0, 0);
    var end = new Date(today);
    end.setDate(end.getDate() + (daysAhead || 45));
    var out = [];
    (state.recurring || []).forEach(function (r) {
      if (!r.active) return;
      for (var i = 0; i < 3; i += 1) {
        var month = new Date(today.getFullYear(), today.getMonth() + i, 1);
        var due = new Date(month.getFullYear(), month.getMonth(), Math.min(r.day, daysInMonth(month)));
        if (due < today || due > end) continue;
        if (r.lastRun === keyOf(due)) continue;
        out.push({
          rec: r,
          date: iso(due),
          days: Math.round((due - today) / 86400000),
          label: recurringLabel(r)
        });
      }
    });
    out.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    return out;
  }

  function postDueRecurring(state) {
    var today = new Date();
    var key = keyOf(today);
    var day = today.getDate();
    var posted = [];
    (state.recurring || []).forEach(function (r) {
      if (!r.active) return;
      if (r.lastRun === key) return;
      if (r.day > day) return;
      var due = new Date(today.getFullYear(), today.getMonth(), Math.min(r.day, daysInMonth(today)));
      var tx = {
        id: uid(),
        type: r.type,
        amount: r.amount,
        date: iso(due),
        goalId: r.goalId || null,
        categoryId: r.categoryId || null,
        memberId: r.memberId || null,
        recurringId: r.id,
        note: r.note || recurringLabel(r)
      };
      state.transactions.push(tx);
      r.lastRun = key;
      posted.push(tx);
    });
    return posted;
  }

  function safeToSpend(state) {
    var today = new Date();
    var key = keyOf(today);
    var day = today.getDate();
    var budget = Math.max(0, Number(state.settings.monthlyBudget) || 0);
    var spent = flowForMonth(state, key).spent;
    var upcoming = 0;
    (state.recurring || []).forEach(function (r) {
      if (!r.active || r.type !== "expense") return;
      if (r.lastRun === key) return;
      if (r.day > day) upcoming += r.amount;
    });
    var daysLeft = Math.max(1, daysInMonth(today) - day + 1);
    var left = budget - spent - upcoming;
    return {
      budget: budget,
      spent: spent,
      upcoming: upcoming,
      left: left,
      daysLeft: daysLeft,
      perDay: left > 0 ? left / daysLeft : 0,
      pct: budget > 0 ? spent / budget : 0
    };
  }

  window.NestStore = {
    KEY: KEY, VERSION: VERSION, COLORS: COLORS, GOAL_ICONS: GOAL_ICONS, CATEGORY_ICONS: CATEGORY_ICONS,
    uid: uid, iso: iso, todayISO: todayISO, parseISO: parseISO, isISODate: isISODate, keyOf: keyOf,
    addMonths: addMonths, daysInMonth: daysInMonth, monthLabel: monthLabel, shortMonth: shortMonth, parseAmount: parseAmount,
    load: load, save: save, blank: blank, seed: seed, normalize: normalize,
    activeGoals: activeGoals, goalBalance: goalBalance, goalStats: goalStats, totals: totals,
    flowForMonth: flowForMonth, monthKeys: monthKeys, monthlyFlows: monthlyFlows, spendFlows: spendFlows,
    averageMonthly: averageMonthly, projection: projection, spendingByCategory: spendingByCategory,
    monthExpenses: monthExpenses, memberTotals: memberTotals, allocation: allocation,
    spendingAllocation: spendingAllocation, categoryTotals: categoryTotals,
    nextDue: nextDue, recurringLabel: recurringLabel, upcomingRecurring: upcomingRecurring,
    postDueRecurring: postDueRecurring, safeToSpend: safeToSpend
  };
})();
