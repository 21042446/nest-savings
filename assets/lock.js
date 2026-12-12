/* Nest account.
   A local account in front of the savings data: name, email, password and a
   security question for resets — the same shape as Cal Glad's sign-in, but the
   account is stored on this device instead of a server.

   Passwords are never stored: only a PBKDF2-SHA256 hash (150k rounds, random
   salt) is kept in localStorage under `nest.lock.v1`. Answers are hashed the
   same way. The email is stored as plain text so the sign-in screen can show
   it. This is a privacy screen for a shared phone or laptop, not encryption:
   someone with developer tools on this device can still read the browser's
   storage. */
(function () {
  "use strict";

  var KEY = "nest.lock.v1";
  var SESSION = "nest.lock.unlocked";
  var VERSION = 2;
  var MIN_PASSWORD = 8;
  var ITERATIONS = 150000;
  var SESSION_HOURS = 12;
  var IDLE_MINUTES = 15;
  var HIDDEN_MINUTES = 10;

  var QUESTIONS = [
    "What is your favourite book?",
    "What was the name of your first pet?",
    "What is your favourite meal?",
    "What town were you born in?",
    "What is your favourite song?"
  ];

  var pending = null; // boot callback waiting for an unlock
  var overlay = null;
  var idleTimer = null;
  var hiddenAt = 0;
  var listenersBound = false;

  /* ---------- storage ---------- */

  function readRecord() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return null;
      var rec = JSON.parse(raw);
      return rec && rec.hash ? rec : null;
    } catch (e) {
      return null;
    }
  }

  function writeRecord(rec) {
    try {
      localStorage.setItem(KEY, JSON.stringify(rec));
    } catch (e) {
      /* storage full or blocked; the screen still works for this session */
    }
  }

  function readSession() {
    try {
      var raw = sessionStorage.getItem(SESSION);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || typeof data.at !== "number") return null;
      if (Date.now() - data.at > SESSION_HOURS * 60 * 60 * 1000) return null;
      return data;
    } catch (e) {
      return null;
    }
  }

  function setSession(rec) {
    try {
      sessionStorage.setItem(SESSION, JSON.stringify({ h: rec.hash, at: Date.now() }));
    } catch (e) {}
  }

  function clearSession() {
    try {
      sessionStorage.removeItem(SESSION);
    } catch (e) {}
  }

  /* ---------- hashing ---------- */

  function toBase64(bytes) {
    var s = "";
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s);
  }

  function fromBase64(value) {
    var s = atob(value);
    var out = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }

  function randomSalt() {
    var bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return toBase64(bytes);
  }

  function derive(secret, saltB64, iterations) {
    var enc = new TextEncoder();
    return crypto.subtle
      .importKey("raw", enc.encode(secret), "PBKDF2", false, ["deriveBits"])
      .then(function (key) {
        return crypto.subtle.deriveBits(
          { name: "PBKDF2", salt: fromBase64(saltB64), iterations: iterations, hash: "SHA-256" },
          key,
          256
        );
      })
      .then(function (bits) {
        return toBase64(new Uint8Array(bits));
      });
  }

  function normaliseAnswer(value) {
    return String(value || "").trim().replace(/\s+/g, " ").toLowerCase();
  }

  function normaliseEmail(value) {
    return String(value || "").trim().toLowerCase();
  }

  function validEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(value || "").trim());
  }

  function cryptoReady() {
    return !!(window.crypto && window.crypto.subtle && window.crypto.getRandomValues && window.TextEncoder);
  }

  /* ---------- small helpers ---------- */

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (name) {
        var value = attrs[name];
        if (value === null || value === undefined || value === false) return;
        if (name === "class") node.className = value;
        else if (name === "text") node.textContent = value;
        else if (name.indexOf("on") === 0) node.addEventListener(name.slice(2), value);
        else node.setAttribute(name, value === true ? "" : value);
      });
    }
    (children || []).forEach(function (child) {
      if (child) node.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
    });
    return node;
  }

  function mark() {
    var wrap = el("span", { class: "lock-mark", "aria-hidden": "true" });
    wrap.appendChild(
      el("img", { src: "icons/logo.svg", alt: "", width: "40", height: "40" })
    );
    return wrap;
  }

  function field(label, input) {
    return el("label", { class: "lock-field" }, [el("span", { text: label }), input]);
  }

  function passwordInput(autocomplete, placeholder) {
    return el("input", {
      class: "input",
      type: "password",
      autocomplete: autocomplete,
      placeholder: placeholder || "",
      spellcheck: "false",
      autocapitalize: "off",
      required: "required",
    });
  }

  function emailInput(value) {
    var input = el("input", {
      class: "input",
      type: "email",
      autocomplete: "username",
      placeholder: "you@example.com",
      spellcheck: "false",
      autocapitalize: "off",
      inputmode: "email",
      required: "required",
    });
    if (value) input.value = value;
    return input;
  }

  function busy(button, isBusy, label) {
    button.disabled = isBusy;
    if (isBusy) {
      button.dataset.label = button.textContent;
      button.textContent = label || "Checking…";
    } else if (button.dataset.label) {
      button.textContent = button.dataset.label;
      delete button.dataset.label;
    }
  }

  /* ---------- overlay ---------- */

  function mount() {
    if (overlay) return overlay;
    overlay = el("div", { class: "lock-screen", id: "nest-lock", role: "dialog", "aria-modal": "true", "aria-labelledby": "nest-lock-title" });
    document.body.appendChild(overlay);
    document.body.classList.add("nest-locked");
    document.documentElement.classList.add("nest-locked");
    return overlay;
  }

  function unmount() {
    if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    overlay = null;
    document.body.classList.remove("nest-locked");
    document.documentElement.classList.remove("nest-locked");
  }

  function utilityRow() {
    return el("div", { class: "lock-utility" }, [
      el("button", {
        class: "link-btn",
        type: "button",
        text: "Help",
        onclick: function () {
          if (window.NestHelp) window.NestHelp.open();
        },
      }),
      el("span", { class: "lock-utility-dot", "aria-hidden": "true", text: "·" }),
      el("button", {
        class: "link-btn",
        type: "button",
        text: "Install app",
        onclick: function () {
          if (window.NestShare) window.NestShare.install();
        },
      }),
      el("span", { class: "lock-utility-dot", "aria-hidden": "true", text: "·" }),
      el("button", {
        class: "link-btn",
        type: "button",
        text: "Share app",
        onclick: function () {
          if (window.NestShare) window.NestShare.open();
        },
      }),
    ]);
  }

  function screen(options) {
    var root = mount();
    root.innerHTML = "";
    var error = el("p", { class: "lock-error", role: "alert" });
    var card = el("form", { class: "lock-card glass", novalidate: "novalidate" }, [
      el("div", { class: "lock-brand" }, [mark(), el("div", {}, [el("strong", { text: "Nest" }), el("span", { text: "savings & spending" })])]),
      el("h1", { class: "lock-title", id: "nest-lock-title", text: options.title }),
      options.intro ? el("p", { class: "lock-intro", text: options.intro }) : null,
      options.body,
      error,
      el("button", { class: "btn primary lock-submit", type: "submit", text: options.submit || "Unlock" }),
      options.footer ? el("div", { class: "lock-links" }, options.footer) : null,
      utilityRow(),
      el("p", { class: "lock-note", text: "Stored on this device only. Nest never sends your password anywhere." }),
    ]);
    card.addEventListener("submit", function (event) {
      event.preventDefault();
      error.textContent = "";
      options.onSubmit(error, card);
    });
    var wrap = el("div", { class: "lock-wrap" }, [card]);
    root.appendChild(wrap);
    if (window.NestSplash) window.NestSplash.hide();
    var first = card.querySelector("input");
    if (first) first.focus();
    return { card: card, error: error, submit: card.querySelector(".lock-submit") };
  }

  /* ---------- boot guard ---------- */

  function guard(callback) {
    var record = readRecord();
    if (!record) {
      showSetup(callback);
      return;
    }
    var session = readSession();
    if (session && session.h === record.hash) {
      callback();
      startWatching();
      return;
    }
    showUnlock(callback);
  }

  /* ---------- screens ---------- */

  function showSetup(callback) {
    pending = callback || pending;

    if (!cryptoReady()) {
      screen({
        title: "This browser can't lock Nest",
        intro: "Nest needs the browser's built-in cryptography to protect your password. Try Chrome, Edge, Safari or Firefox.",
        body: el("p", { class: "lock-note" }),
        submit: "Continue without a password",
        onSubmit: function (error, card) {
          card.querySelector(".lock-submit").disabled = true;
          pending = null;
          callback && callback();
        },
      });
      return;
    }

    var name = el("input", {
      class: "input",
      type: "text",
      autocomplete: "name",
      placeholder: "e.g. Felix Kibet",
      spellcheck: "false",
    });
    var email = emailInput("");
    var password = passwordInput("new-password", "At least 8 characters");
    var confirm = passwordInput("new-password", "Type it again");
    var question = el(
      "select",
      { class: "input", "aria-label": "Security question" },
      QUESTIONS.map(function (q) { return el("option", { value: q, text: q }); })
    );
    var answer = el("input", { class: "input", type: "text", autocomplete: "off", placeholder: "Your answer", required: "required" });

    var form = screen({
      title: "Create your account",
      intro: "Enter your details to set up Nest on this device.",
      body: el("div", { class: "lock-fields" }, [
        field("Your name", name),
        field("Email address", email),
        field("Password", password),
        field("Confirm password", confirm),
        el("div", { class: "lock-divider", text: "Password reset" }),
        el("p", { class: "lock-intro", text: "Pick a question you'll remember the answer to. It lets you set a new password if you forget this one." }),
        field("Security question", question),
        field("Answer", answer),
      ]),
      submit: "Create account",
      onSubmit: async function (error, card) {
        var submit = card.querySelector(".lock-submit");
        if (!validEmail(email.value)) {
          error.textContent = "Enter a valid email address, like you@example.com.";
          email.focus();
          return;
        }
        if (password.value.length < MIN_PASSWORD) {
          error.textContent = "Use a password with at least " + MIN_PASSWORD + " characters.";
          password.focus();
          return;
        }
        if (password.value !== confirm.value) {
          error.textContent = "The two passwords do not match.";
          confirm.focus();
          return;
        }
        if (normaliseAnswer(answer.value).length < 2) {
          error.textContent = "Add an answer to the security question.";
          answer.focus();
          return;
        }
        busy(submit, true, "Creating account…");
        try {
          var salt = randomSalt();
          var answerSalt = randomSalt();
          var record = {
            v: VERSION,
            name: name.value.trim(),
            email: email.value.trim(),
            emailKey: normaliseEmail(email.value),
            iterations: ITERATIONS,
            salt: salt,
            hash: await derive(password.value, salt, ITERATIONS),
            question: question.value,
            answerSalt: answerSalt,
            answerHash: await derive(normaliseAnswer(answer.value), answerSalt, ITERATIONS),
            updated: Date.now(),
          };
          writeRecord(record);
          setSession(record);
          var cb = pending;
          pending = null;
          unmount();
          startWatching();
          if (window.NestUI && window.NestUI.toast) window.NestUI.toast("Account created");
          if (cb) cb();
        } catch (e) {
          busy(submit, false);
          error.textContent = "Could not create the account on this device.";
        }
      },
    });
    return form;
  }

  function showUnlock(callback) {
    if (callback) pending = callback;
    var record = readRecord();
    if (!record) {
      showSetup(callback);
      return;
    }
    var hasEmail = !!record.emailKey;
    var email = hasEmail ? emailInput(record.email || "") : null;
    var password = passwordInput("current-password", "Your password");
    screen({
      title: "Welcome back",
      intro: record.name
        ? "Sign in as " + record.name + " to see your savings."
        : hasEmail
          ? "Sign in with your email and password to see your savings."
          : "Enter your password to see your savings.",
      body: el("div", { class: "lock-fields" }, [
        email ? field("Email address", email) : null,
        field("Password", password),
      ]),
      submit: "Sign in",
      footer: [
        el("button", {
          class: "link-btn", type: "button", text: "Forgot password?",
          onclick: function () { showForgot(); },
        }),
      ],
      onSubmit: async function (error, card) {
        var submit = card.querySelector(".lock-submit");
        if (email && normaliseEmail(email.value) !== record.emailKey) {
          error.textContent = "That email does not match this account.";
          email.focus();
          email.select();
          return;
        }
        if (!password.value) {
          error.textContent = "Enter your password.";
          password.focus();
          return;
        }
        busy(submit, true, "Signing in…");
        try {
          var hash = await derive(password.value, record.salt, record.iterations);
          if (hash !== record.hash) {
            busy(submit, false);
            error.textContent = "That password is not right. Try again.";
            password.select();
            return;
          }
          setSession(record);
          var cb = pending;
          pending = null;
          unmount();
          startWatching();
          if (cb) cb();
        } catch (e) {
          busy(submit, false);
          error.textContent = "Could not check the password in this browser.";
        }
      },
    });
  }

  function showForgot() {
    var record = readRecord();
    if (!record) {
      showSetup();
      return;
    }
    var hasEmail = !!record.emailKey;
    var email = hasEmail ? emailInput(record.email || "") : null;
    var answer = el("input", { class: "input", type: "text", autocomplete: "off", placeholder: "Your answer", required: "required" });
    var password = passwordInput("new-password", "New password");
    var confirm = passwordInput("new-password", "Repeat new password");

    screen({
      title: "Reset your password",
      intro: hasEmail
        ? "Confirm your email, answer your security question, then choose a new password."
        : "Answer your security question, then choose a new password.",
      body: el("div", { class: "lock-fields" }, [
        email ? field("Email address", email) : null,
        el("p", { class: "lock-question", text: record.question }),
        field("Answer", answer),
        field("New password", password),
        field("Confirm new password", confirm),
      ]),
      submit: "Reset password",
      footer: [
        el("button", { class: "link-btn", type: "button", text: "Back to sign in", onclick: function () { showUnlock(); } }),
      ],
      onSubmit: async function (error, card) {
        var submit = card.querySelector(".lock-submit");
        if (email && normaliseEmail(email.value) !== record.emailKey) {
          error.textContent = "That email does not match this account.";
          email.focus();
          email.select();
          return;
        }
        if (normaliseAnswer(answer.value).length < 2) {
          error.textContent = "Enter the answer to your security question.";
          answer.focus();
          return;
        }
        if (password.value.length < MIN_PASSWORD) {
          error.textContent = "Use a new password with at least " + MIN_PASSWORD + " characters.";
          password.focus();
          return;
        }
        if (password.value !== confirm.value) {
          error.textContent = "The two new passwords do not match.";
          confirm.focus();
          return;
        }
        busy(submit, true, "Checking…");
        try {
          var answerHash = await derive(normaliseAnswer(answer.value), record.answerSalt, record.iterations);
          if (answerHash !== record.answerHash) {
            busy(submit, false);
            error.textContent = "That answer does not match. Try the exact word you saved.";
            answer.select();
            return;
          }
          var salt = randomSalt();
          var next = {
            v: VERSION,
            name: record.name || "",
            email: record.email || "",
            emailKey: record.emailKey || "",
            iterations: ITERATIONS,
            salt: salt,
            hash: await derive(password.value, salt, ITERATIONS),
            question: record.question,
            answerSalt: record.answerSalt,
            answerHash: record.answerHash,
            updated: Date.now(),
          };
          writeRecord(next);
          setSession(next);
          var cb = pending;
          pending = null;
          unmount();
          startWatching();
          if (window.NestUI && window.NestUI.toast) window.NestUI.toast("Password reset");
          if (cb) cb();
        } catch (e) {
          busy(submit, false);
          error.textContent = "Could not reset the password in this browser.";
        }
      },
    });
  }

  function showChange() {
    var record = readRecord();
    if (!record) {
      showSetup();
      return;
    }
    var current = passwordInput("current-password", "Current password");
    var name = el("input", {
      class: "input", type: "text", autocomplete: "name", placeholder: "Your name", spellcheck: "false",
    });
    name.value = record.name || "";
    var email = emailInput(record.email || "");
    var password = passwordInput("new-password", "New password");
    var confirm = passwordInput("new-password", "Repeat new password");
    var question = el(
      "select",
      { class: "input", "aria-label": "Security question" },
      QUESTIONS.map(function (q) { return el("option", { value: q, text: q, selected: record.question === q ? "selected" : null }); })
    );
    var answer = el("input", { class: "input", type: "text", autocomplete: "off", placeholder: "New answer", required: "required" });

    screen({
      title: "Account details",
      intro: "Confirm the current password, then update your details and security answer.",
      body: el("div", { class: "lock-fields" }, [
        field("Current password", current),
        field("Your name", name),
        field("Email address", email),
        field("New password", password),
        field("Confirm new password", confirm),
        field("Security question", question),
        field("Answer", answer),
      ]),
      submit: "Save changes",
      footer: [el("button", { class: "link-btn", type: "button", text: "Cancel", onclick: function () { unmount(); } })],
      onSubmit: async function (error, card) {
        var submit = card.querySelector(".lock-submit");
        if (current.value.length === 0) {
          error.textContent = "Enter your current password to save changes.";
          current.focus();
          return;
        }
        if (!validEmail(email.value)) {
          error.textContent = "Enter a valid email address, like you@example.com.";
          email.focus();
          return;
        }
        if (password.value.length < MIN_PASSWORD) {
          error.textContent = "Use a new password with at least " + MIN_PASSWORD + " characters.";
          password.focus();
          return;
        }
        if (password.value !== confirm.value) {
          error.textContent = "The two new passwords do not match.";
          confirm.focus();
          return;
        }
        if (normaliseAnswer(answer.value).length < 2) {
          error.textContent = "Add an answer to the security question.";
          answer.focus();
          return;
        }
        busy(submit, true, "Saving…");
        try {
          var currentHash = await derive(current.value, record.salt, record.iterations);
          if (currentHash !== record.hash) {
            busy(submit, false);
            error.textContent = "The current password is not right.";
            current.select();
            return;
          }
          var salt = randomSalt();
          var answerSalt = randomSalt();
          var next = {
            v: VERSION,
            name: name.value.trim(),
            email: email.value.trim(),
            emailKey: normaliseEmail(email.value),
            iterations: ITERATIONS,
            salt: salt,
            hash: await derive(password.value, salt, ITERATIONS),
            question: question.value,
            answerSalt: answerSalt,
            answerHash: await derive(normaliseAnswer(answer.value), answerSalt, ITERATIONS),
            updated: Date.now(),
          };
          writeRecord(next);
          setSession(next);
          unmount();
          if (window.NestUI && window.NestUI.toast) window.NestUI.toast("Account updated");
          window.dispatchEvent(new CustomEvent("nest:account"));
        } catch (e) {
          busy(submit, false);
          error.textContent = "Could not save the new details.";
        }
      },
    });
  }

  function showEmail() {
    var record = readRecord();
    if (!record) {
      showSetup();
      return;
    }
    var email = emailInput(record.email || "");
    var current = passwordInput("current-password", "Current password");

    screen({
      title: "Add your email",
      intro: "Give this account an email address. It is how you sign in, and it stays on this device.",
      body: el("div", { class: "lock-fields" }, [
        field("Email address", email),
        field("Current password", current),
      ]),
      submit: "Save email",
      footer: [el("button", { class: "link-btn", type: "button", text: "Cancel", onclick: function () { unmount(); } })],
      onSubmit: async function (error, card) {
        var submit = card.querySelector(".lock-submit");
        if (!validEmail(email.value)) {
          error.textContent = "Enter a valid email address, like you@example.com.";
          email.focus();
          return;
        }
        busy(submit, true, "Saving…");
        try {
          var currentHash = await derive(current.value, record.salt, record.iterations);
          if (currentHash !== record.hash) {
            busy(submit, false);
            error.textContent = "The current password is not right.";
            current.select();
            return;
          }
          var next = {};
          Object.keys(record).forEach(function (key) { next[key] = record[key]; });
          next.v = VERSION;
          next.email = email.value.trim();
          next.emailKey = normaliseEmail(email.value);
          next.updated = Date.now();
          writeRecord(next);
          unmount();
          if (window.NestUI && window.NestUI.toast) window.NestUI.toast("Email added");
          window.dispatchEvent(new CustomEvent("nest:account"));
        } catch (e) {
          busy(submit, false);
          error.textContent = "Could not save the email.";
        }
      },
    });
  }

  /* ---------- locking ---------- */

  function lock() {
    var record = readRecord();
    if (!record) return;
    clearSession();
    stopWatching();

    // Any sheet that was open belongs to the unlocked app. Close it so the
    // lock screen is the only thing on screen.
    var modalRoot = document.getElementById("modal-root");
    if (modalRoot) {
      while (modalRoot.firstChild) modalRoot.removeChild(modalRoot.firstChild);
    }
    document.body.style.overflow = "";

    showUnlock(null);
  }

  function startWatching() {
    if (listenersBound) {
      scheduleIdle();
      return;
    }
    listenersBound = true;
    ["pointerdown", "keydown", "touchstart", "wheel"].forEach(function (name) {
      window.addEventListener(name, scheduleIdle, { passive: true });
    });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        hiddenAt = Date.now();
      } else if (hiddenAt && Date.now() - hiddenAt > HIDDEN_MINUTES * 60 * 1000) {
        lock();
      }
    });
    scheduleIdle();
  }

  function scheduleIdle() {
    if (idleTimer) clearTimeout(idleTimer);
    if (document.body.classList.contains("nest-locked")) return;
    idleTimer = setTimeout(function () {
      if (!document.hidden) lock();
      else hiddenAt = Date.now();
    }, IDLE_MINUTES * 60 * 1000);
  }

  function stopWatching() {
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = null;
  }

  /* ---------- public api ---------- */

  window.NestLock = {
    guard: guard,
    lock: lock,
    exists: function () {
      return !!readRecord();
    },
    question: function () {
      var record = readRecord();
      return record ? record.question : "";
    },
    account: function () {
      var record = readRecord();
      return record ? { name: record.name || "", email: record.email || "" } : { name: "", email: "" };
    },
    setup: function () {
      showSetup(null);
    },
    unlockScreen: function () {
      showUnlock(null);
    },
    changePassword: function () {
      showChange();
    },
    addEmail: function () {
      showEmail();
    },
    reset: function () {
      showForgot();
    },
  };
})();
