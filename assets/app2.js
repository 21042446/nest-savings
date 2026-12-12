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

  /* ---------------- recurring bill / income ---------------- */

  function openRecurring(rec) {
    var target = null;
    if (rec) {
      target = A.state.recurring.filter(function (x) { return x.id === rec.id; })[0] || null;
    }
    var editing = !!target;

    var amountInput = U.h("input", {
      class: "input", inputmode: "decimal", placeholder: "0", "data-autofocus": "",
      value: target ? String(target.amount) : "", "aria-label": "Amount"
    });
    var amountErr = U.h("p", { class: "field-error", hidden: true });
    var amountWrap = U.h("div", { class: "field" },
      U.h("label", {}, "Amount"),
      U.h("div", { class: "input-group" }, U.h("span", { class: "prefix" }, A.state.currency), amountInput),
      amountErr
    );

    var typeSelect = U.h("select", { class: "input", "aria-label": "Kind of recurring money" },
      [
        { value: "expense", label: "Bill or spending" },
        { value: "income", label: "Income" },
        { value: "save", label: "Transfer to savings" }
      ].map(function (o) {
        return U.h("option", { value: o.value, selected: (target ? target.type : "expense") === o.value }, o.label);
      })
    );

    var daySelect = U.h("select", { class: "input", "aria-label": "Day of the month" },
      Array.from({ length: 28 }, function (_, i) {
        var d = i + 1;
        return U.h("option", { value: String(d), selected: (target ? target.day : 1) === d }, String(d));
      })
    );

    var catSelect = U.h("select", { class: "input", "aria-label": "Category" },
      [{ value: "", label: "No category" }].concat(A.state.categories.map(function (c) {
        return { value: c.id, label: c.name };
      })).map(function (o) {
        return U.h("option", { value: o.value, selected: target && target.categoryId === o.value }, o.label);
      })
    );

    var goalSelect = U.h("select", { class: "input", "aria-label": "Savings goal" },
      [{ value: "", label: "General savings" }].concat(A.state.goals.filter(function (g) { return !g.archived; }).map(function (g) {
        return { value: g.id, label: g.name };
      })).map(function (o) {
        return U.h("option", { value: o.value, selected: target && target.goalId === o.value }, o.label);
      })
    );

    var personSelect = U.h("select", { class: "input", "aria-label": "Person" },
      [{ value: "", label: "Household" }].concat(A.state.members.map(function (m) {
        return { value: m.id, label: m.name };
      })).map(function (o) {
        return U.h("option", { value: o.value, selected: target && target.memberId === o.value }, o.label);
      })
    );

    var noteInput = U.h("input", {
      class: "input", maxlength: "60", autocomplete: "off", placeholder: "e.g. Rent, internet, salary",
      value: target ? target.note || "" : ""
    });

    var catField = U.field("Category", catSelect).wrap;
    var goalField = U.field("Savings goal", goalSelect).wrap;

    function syncType() {
      catField.hidden = typeSelect.value !== "expense";
      goalField.hidden = typeSelect.value !== "save";
    }
    typeSelect.addEventListener("change", syncType);

    var pauseBtn = null;
    if (editing) {
      pauseBtn = U.h("button", {
        class: "btn sm ghost", type: "button",
        onclick: function () {
          target.active = !target.active;
          A.persist();
          m.close();
          A.render();
          U.toast(target.active ? "Schedule resumed" : "Schedule paused");
        }
      }, target.active ? "Pause schedule" : "Resume schedule");
    }

    var form = U.h("form", {
      class: "form", novalidate: true,
      onsubmit: function (e) { e.preventDefault(); submit(); }
    },
      amountWrap,
      U.field("Money", typeSelect).wrap,
      U.field("Day of month", daySelect, "Nest posts it once a month when you open the app on or after this day.").wrap,
      catField,
      goalField,
      U.field("Person", personSelect).wrap,
      U.field("Label (optional)", noteInput, "Shown in Activity and Upcoming.").wrap,
      pauseBtn ? U.h("div", { class: "rec-form-actions" }, pauseBtn) : null,
      U.h("button", { type: "submit", class: "sr-only", tabindex: "-1" }, "Save schedule")
    );

    var footer = [];
    if (editing) {
      footer.push(U.h("button", {
        class: "btn ghost sm left", type: "button",
        onclick: function () {
          m.close();
          A.confirmDialog({
            title: "Remove this schedule?",
            message: "Entries already posted stay in Activity. Future bills or income from this schedule will stop.",
            confirmLabel: "Remove schedule",
            danger: true,
            onConfirm: function () {
              A.state.recurring = A.state.recurring.filter(function (x) { return x.id !== target.id; });
              A.persist();
              A.render();
              U.toast("Schedule removed");
            }
          });
        }
      }, "Delete"));
    }
    footer.push(U.h("button", { class: "btn ghost", type: "button", onclick: function () { m.close(); } }, "Cancel"));
    footer.push(U.h("button", { class: "btn primary", type: "button", onclick: submit }, editing ? "Save changes" : "Add schedule"));

    var m = U.modal({
      title: editing ? "Edit schedule" : "New recurring money",
      subtitle: "Rent, subscriptions, salary or a monthly transfer. Nothing is sent anywhere.",
      content: form,
      footer: footer
    });

    function submit() {
      var amount = S.parseAmount(amountInput.value);
      if (!(amount > 0)) {
        amountErr.textContent = "Enter an amount greater than zero.";
        amountErr.hidden = false;
        amountInput.setAttribute("aria-invalid", "true");
        amountInput.focus();
        return;
      }
      amountErr.hidden = true;
      amountInput.removeAttribute("aria-invalid");

      var type = typeSelect.value;
      var day = Math.min(28, Math.max(1, Number(daySelect.value) || 1));
      var fallback = type === "income" ? "Recurring income"
        : type === "save" ? "Monthly transfer"
          : "Recurring bill";
      var payload = {
        type: type,
        amount: amount,
        day: day,
        categoryId: type === "expense" ? catSelect.value || null : null,
        goalId: type === "save" ? goalSelect.value || null : null,
        memberId: personSelect.value || null,
        note: noteInput.value.trim().slice(0, 60) || fallback,
        active: target ? target.active : true
      };

      if (editing) {
        Object.assign(target, payload);
      } else {
        A.state.recurring.push(Object.assign({
          id: S.uid(),
          lastRun: day <= new Date().getDate() ? S.keyOf(new Date()) : "",
          createdAt: S.todayISO()
        }, payload));
      }
      A.persist();
      m.close();
      A.render();
      U.toast(editing ? "Schedule updated" : "Schedule added");
    }

    syncType();
  }

  A.openGoal = openGoal;
  A.openCategory = openCategory;
  A.openMember = openMember;
  A.openRecurring = openRecurring;
})();
