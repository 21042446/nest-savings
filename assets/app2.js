/* Nest — goal, category and person dialogs */
(function () {
  "use strict";

  var U = window.NestUI;
  var S = window.NestStore;
  var A = window.NestApp;

  function amountField(label, input) {
    input.id = input.id || "amt-" + Math.random().toString(36).slice(2, 7);
    var err = U.h("p", { class: "field-error", hidden: true });
    var wrap = U.h("div", { class: "field" },
      U.h("label", { for: input.id }, label),
      U.h("div", { class: "input-group" }, U.h("span", { class: "prefix" }, A.state.currency), input),
      err
    );
    return {
      wrap: wrap, input: input, err: err,
      fail: function (msg) {
        err.textContent = msg;
        err.hidden = !msg;
        if (msg) input.setAttribute("aria-invalid", "true");
        else input.removeAttribute("aria-invalid");
      }
    };
  }

  function iconPicker(list, current, onChange) {
    var wrap = U.h("div", { class: "icon-grid", role: "group", "aria-label": "Icon" });
    list.forEach(function (name) {
      var btn = U.h("button", {
        class: "icon-option", type: "button", "aria-label": name,
        "aria-pressed": current === name ? "true" : "false",
        onclick: function () {
          current = name;
          Array.prototype.forEach.call(wrap.children, function (child) {
            child.setAttribute("aria-pressed", child === btn ? "true" : "false");
          });
          onChange(name);
        }
      }, U.icon(name, 18));
      wrap.appendChild(btn);
    });
    return wrap;
  }

  function colorPicker(current, onChange) {
    var wrap = U.h("div", { class: "swatches", role: "group", "aria-label": "Colour" });
    S.COLORS.forEach(function (color) {
      var btn = U.h("button", {
        class: "swatch", type: "button", "aria-label": color,
        style: { background: color },
        "aria-pressed": current === color ? "true" : "false",
        onclick: function () {
          current = color;
          Array.prototype.forEach.call(wrap.children, function (child) {
            child.setAttribute("aria-pressed", child === btn ? "true" : "false");
          });
          onChange(color);
        }
      });
      wrap.appendChild(btn);
    });
    return wrap;
  }

  /* ---------------- goal ---------------- */

  function openGoal(goal) {
    var editing = !!goal;
    var draft = {
      icon: goal ? goal.icon : "target",
      color: goal ? goal.color : S.COLORS[0]
    };

    var nameInput = U.h("input", { class: "input", id: "goal-name", maxlength: "60", autocomplete: "off", placeholder: "e.g. Emergency fund", value: goal ? goal.name : "" });
    var targetInput = U.h("input", { class: "input", inputmode: "decimal", placeholder: "150000", value: goal ? String(goal.target) : "" });
    var dateInput = U.h("input", { class: "input", type: "date", value: goal && goal.targetDate ? goal.targetDate : "" });

    var nameField = U.field("Goal name", nameInput);
    var targetField = amountField("Target amount", targetInput);

    var form = U.h("form", {
      class: "form", novalidate: true,
      onsubmit: function (e) { e.preventDefault(); submit(); }
    },
      nameField.wrap,
      targetField.wrap,
      U.field("Target date (optional)", dateInput, "Used to work out the monthly pace needed.").wrap,
      U.h("div", { class: "field" },
        U.h("span", { class: "field-label" }, "Icon"),
        iconPicker(S.GOAL_ICONS, draft.icon, function (v) { draft.icon = v; })
      ),
      U.h("div", { class: "field" },
        U.h("span", { class: "field-label" }, "Colour"),
        colorPicker(draft.color, function (v) { draft.color = v; })
      ),
      U.h("button", { type: "submit", class: "sr-only", tabindex: "-1" }, "Save goal")
    );

    var footer = [];
    if (editing) {
      footer.push(U.h("button", {
        class: "btn ghost sm left", type: "button",
        onclick: function () {
          goal.archived = !goal.archived;
          A.persist();
          m.close();
          A.render();
          U.toast(goal.archived ? "Goal archived" : "Goal restored");
        }
      }, goal.archived ? "Restore" : "Archive"));
    }
    footer.push(U.h("button", { class: "btn ghost", type: "button", onclick: function () { m.close(); } }, "Cancel"));
    footer.push(U.h("button", { class: "btn primary", type: "button", onclick: submit }, editing ? "Save changes" : "Create goal"));

    var m = U.modal({
      title: editing ? "Edit goal" : "New goal",
      subtitle: editing ? "Adjust the target, date or look." : "Name it, price it, and give it a deadline if you like.",
      content: form,
      footer: footer
    });

    function submit() {
      var name = nameInput.value.trim();
      var target = S.parseAmount(targetInput.value);
      if (!name) {
        U.setError(nameField, "Give this goal a name.");
        nameInput.focus();
        return;
      }
      U.setError(nameField, "");
      if (!(target > 0)) {
        targetField.fail("Enter a target greater than zero.");
        targetInput.focus();
        return;
      }
      targetField.fail("");

      var date = dateInput.value;
      if (date && !S.isISODate(date)) date = "";

      var payload = { name: name, target: target, targetDate: date, icon: draft.icon, color: draft.color };
      if (editing) {
        Object.assign(goal, payload);
      } else {
        A.state.goals.push(Object.assign({ id: S.uid(), archived: false, createdAt: S.todayISO() }, payload));
      }
      A.persist();
      m.close();
      A.render();
      U.toast(editing ? "Goal updated" : "Goal created");
    }
  }

  /* ---------------- category ---------------- */

  function openCategory(cat) {
    var editing = !!cat;
    var draft = {
      icon: cat ? cat.icon : "cart",
      color: cat ? cat.color : S.COLORS[1]
    };

    var nameInput = U.h("input", { class: "input", id: "cat-name", maxlength: "40", autocomplete: "off", placeholder: "e.g. Food & groceries", value: cat ? cat.name : "" });
    var budgetInput = U.h("input", { class: "input", inputmode: "decimal", placeholder: "0", value: cat && cat.budget ? String(cat.budget) : "" });

    var nameField = U.field("Category name", nameInput);
    var budgetField = amountField("Monthly budget", budgetInput);

    var form = U.h("form", {
      class: "form", novalidate: true,
      onsubmit: function (e) { e.preventDefault(); submit(); }
    },
      nameField.wrap,
      budgetField.wrap,
      U.h("div", { class: "field" },
        U.h("span", { class: "field-label" }, "Icon"),
        iconPicker(S.CATEGORY_ICONS, draft.icon, function (v) { draft.icon = v; })
      ),
      U.h("div", { class: "field" },
        U.h("span", { class: "field-label" }, "Colour"),
        colorPicker(draft.color, function (v) { draft.color = v; })
      ),
      U.h("button", { type: "submit", class: "sr-only", tabindex: "-1" }, "Save category")
    );

    var footer = [];
    if (editing) {
      footer.push(U.h("button", {
        class: "btn ghost sm left", type: "button",
        onclick: function () {
          var count = A.state.transactions.filter(function (t) { return t.categoryId === cat.id; }).length;
          A.confirmDialog({
            title: "Delete “" + cat.name + "”?",
            message: count
              ? "The " + count + " " + (count === 1 ? "expense" : "expenses") + " stay in your activity, but become uncategorised."
              : "This category has no expenses yet.",
            confirmLabel: "Delete category",
            danger: true,
            onConfirm: function () {
              A.state.categories = A.state.categories.filter(function (c) { return c.id !== cat.id; });
              A.state.transactions.forEach(function (t) { if (t.categoryId === cat.id) t.categoryId = null; });
              A.persist();
              m.close();
              A.render();
              U.toast("Category deleted");
            }
          });
        }
      }, "Delete"));
    }
    footer.push(U.h("button", { class: "btn ghost", type: "button", onclick: function () { m.close(); } }, "Cancel"));
    footer.push(U.h("button", { class: "btn primary", type: "button", onclick: submit }, editing ? "Save changes" : "Add category"));

    var m = U.modal({
      title: editing ? "Edit category" : "New category",
      subtitle: "Budgets are per month. Leave it at zero if you'd rather not set one.",
      content: form,
      footer: footer
    });

    function submit() {
      var name = nameInput.value.trim();
      if (!name) {
        U.setError(nameField, "Give this category a name.");
        nameInput.focus();
        return;
      }
      U.setError(nameField, "");

      var budget = S.parseAmount(budgetInput.value);
      if (isNaN(budget)) budget = 0;
      budgetField.fail("");

      var payload = { name: name, budget: budget, icon: draft.icon, color: draft.color };
      if (editing) {
        Object.assign(cat, payload);
      } else {
        A.state.categories.push(Object.assign({ id: S.uid() }, payload));
      }
      A.persist();
      m.close();
      A.render();
      U.toast(editing ? "Category updated" : "Category added");
    }
  }

  /* ---------------- person ---------------- */

  function openMember(member) {
    var target = null;
    if (member) {
      target = A.state.members.filter(function (x) { return x.id === member.id; })[0] || null;
    }
    var editing = !!target;
    var draft = {
      color: target ? target.color : S.COLORS[A.state.members.length % S.COLORS.length]
    };

    var nameInput = U.h("input", { class: "input", id: "person-name", maxlength: "40", autocomplete: "off", placeholder: "e.g. Amina", value: target ? target.name : "" });
    var nameField = U.field("Name", nameInput);

    var form = U.h("form", {
      class: "form", novalidate: true,
      onsubmit: function (e) { e.preventDefault(); submit(); }
    },
      nameField.wrap,
      U.h("div", { class: "field" },
        U.h("span", { class: "field-label" }, "Colour"),
        colorPicker(draft.color, function (v) { draft.color = v; })
      ),
      U.h("button", { type: "submit", class: "sr-only", tabindex: "-1" }, "Save person")
    );

    var m = U.modal({
      title: editing ? "Edit person" : "Add person",
      subtitle: "Assign entries to each person to see who saves what.",
      content: form,
      footer: [
        U.h("button", { class: "btn ghost", type: "button", onclick: function () { m.close(); } }, "Cancel"),
        U.h("button", { class: "btn primary", type: "button", onclick: submit }, editing ? "Save changes" : "Add person")
      ]
    });

    function submit() {
      var name = nameInput.value.trim();
      if (!name) {
        U.setError(nameField, "Give this person a name.");
        nameInput.focus();
        return;
      }
      var duplicate = A.state.members.some(function (x) {
        return x.name.toLowerCase() === name.toLowerCase() && (!target || x.id !== target.id);
      });
      if (duplicate) {
        U.setError(nameField, "Someone with that name already exists.");
        nameInput.focus();
        return;
      }
      U.setError(nameField, "");

      if (editing) {
        target.name = name;
        target.color = draft.color;
      } else {
        A.state.members.push({ id: S.uid(), name: name, color: draft.color });
      }
      A.persist();
      m.close();
      A.render();
      U.toast(editing ? "Person updated" : "Person added");
    }
  }

  A.openGoal = openGoal;
  A.openCategory = openCategory;
  A.openMember = openMember;
})();
