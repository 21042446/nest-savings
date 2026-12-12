/* Nest update helper.
   Registers the service worker and offers a clear "new version" prompt instead
   of silently swapping files under an open app. Also exposes a manual check
   for Settings > Help & updates. */
(function () {
  "use strict";

  var build = window.NEST_BUILD || { version: "dev", date: "" };
  var registration = null;
  var waiting = null;
  var refreshing = false;
  var lastCheck = 0;
  var CHECK_EVERY = 30 * 60 * 1000;
  var listeners = [];

  function supported() {
    return "serviceWorker" in navigator && /^https?:$/.test(window.location.protocol);
  }

  function notify() {
    listeners.forEach(function (fn) {
      try { fn(!!waiting); } catch (e) { /* ignore listener errors */ }
    });
  }

  function bar() {
    var old = document.getElementById("nest-update");
    if (old) return old;
    var node = document.createElement("div");
    node.id = "nest-update";
    node.className = "update-bar";
    node.setAttribute("role", "status");
    node.innerHTML =
      '<span class="update-dot" aria-hidden="true"></span>' +
      '<span class="update-text"><strong>A new version of Nest is ready.</strong> ' +
      "Refresh to pick up the new version.</span>" +
      '<span class="update-actions">' +
      '<button type="button" class="btn sm ghost" data-update="later">Later</button>' +
      '<button type="button" class="btn sm primary" data-update="apply">Refresh</button>' +
      "</span>";
    document.body.appendChild(node);
    node.addEventListener("click", function (event) {
      var action = event.target && event.target.getAttribute("data-update");
      if (action === "apply") apply();
      if (action === "later") node.remove();
    });
    return node;
  }

  function show() {
    bar();
  }

  function hide() {
    var node = document.getElementById("nest-update");
    if (node) node.remove();
  }

  function apply() {
    if (!waiting) {
      window.location.reload();
      return;
    }
    refreshing = true;
    waiting.postMessage({ type: "SKIP_WAITING" });
    // controllerchange reloads; this timer is a safety net for old browsers.
    window.setTimeout(function () { window.location.reload(); }, 2500);
  }

  function inspect(reg) {
    registration = reg;
    if (reg.waiting && navigator.serviceWorker.controller) {
      waiting = reg.waiting;
      show();
      notify();
    }
    reg.addEventListener("updatefound", function () {
      var worker = reg.installing;
      if (!worker) return;
      worker.addEventListener("statechange", function () {
        if (worker.state === "installed" && navigator.serviceWorker.controller) {
          waiting = worker;
          show();
          notify();
        }
      });
    });
  }

  function check() {
    lastCheck = Date.now();
    if (!registration) return Promise.resolve(false);
    function timeout(promise) {
      return new Promise(function (resolve) {
        var timer = window.setTimeout(function () { resolve(false); }, 8000);
        Promise.resolve(promise).then(
          function (value) { window.clearTimeout(timer); resolve(value); },
          function () { window.clearTimeout(timer); resolve(false); }
        );
      });
    }
    return timeout(
      registration
        .update()
        .then(function () {
          if (registration.waiting && navigator.serviceWorker.controller) {
            waiting = registration.waiting;
            show();
            notify();
            return true;
          }
          return false;
        })
        .catch(function () { return false; })
    );
  }

  function register() {
    if (!supported()) return;
    navigator.serviceWorker
      .register("sw.js")
      .then(inspect)
      .catch(function () { /* offline or blocked; the app still works */ });

    navigator.serviceWorker.addEventListener("controllerchange", function () {
      if (refreshing) window.location.reload();
    });

    window.setTimeout(check, 8000);
    window.setInterval(function () {
      if (document.visibilityState === "visible") check();
    }, CHECK_EVERY);

    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible" && Date.now() - lastCheck > CHECK_EVERY) check();
    });
  }

  window.NestUpdate = {
    version: build.version,
    date: build.date,
    check: check,
    apply: apply,
    hasUpdate: function () { return !!waiting; },
    supported: supported,
    onChange: function (fn) { listeners.push(fn); },
    register: register,
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", register);
  else register();
})();
