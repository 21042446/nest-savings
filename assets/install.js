/* Nest install helper.
   Captures the browser's "install this app" prompt so Nest can offer it from a
   button, the same way Cal Glad does. On iPhone/iPad Safari there is no prompt
   API, so we explain the Share -> Add to Home Screen route instead. */
(function () {
  "use strict";

  var deferred = null;
  var installed =
    (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
    navigator.standalone === true;

  function ua() {
    return navigator.userAgent || "";
  }

  function isIOS() {
    if (/iPad|iPhone|iPod/.test(ua())) return true;
    // iPadOS reports itself as a Mac; touch points give it away.
    return navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  }

  function canOffer() {
    return !installed && (!!deferred || isIOS());
  }

  function notify() {
    window.dispatchEvent(new CustomEvent("nest:install"));
  }

  window.addEventListener("beforeinstallprompt", function (event) {
    event.preventDefault();
    deferred = event;
    notify();
  });

  window.addEventListener("appinstalled", function () {
    deferred = null;
    installed = true;
    notify();
  });

  function prompt() {
    if (!deferred) return Promise.resolve("unavailable");
    var event = deferred;
    return Promise.resolve(event.prompt())
      .then(function () {
        return event.userChoice;
      })
      .then(function (choice) {
        deferred = null;
        notify();
        return choice && choice.outcome ? choice.outcome : "dismissed";
      })
      .catch(function () {
        deferred = null;
        notify();
        return "dismissed";
      });
  }

  function instructions() {
    if (installed) {
      return {
        title: "Nest is installed",
        steps: ["Open Nest from your home screen or app list."],
        note: "Everything stays on this device, and the app works offline.",
      };
    }
    if (isIOS()) {
      return {
        title: "Add Nest to your home screen",
        steps: [
          "Open this page in Safari.",
          "Tap the Share button — the square with an arrow pointing up.",
          "Scroll down and tap Add to Home Screen.",
          "Tap Add, then open Nest from the icon.",
        ],
        note: "On iPhone and iPad, Safari is the browser that can install web apps.",
      };
    }
    return {
      title: "Install Nest",
      steps: [
        "On Android, open the browser menu (⋮) and choose Install app or Add to Home screen.",
        "On a computer, click the install icon in the address bar, or the menu -> Install Nest.",
      ],
      note: "Installing gives Nest its own icon, a full-screen window and offline access.",
    };
  }

  window.NestInstall = {
    available: function () {
      return !!deferred;
    },
    canOffer: canOffer,
    installed: function () {
      return installed;
    },
    isIOS: isIOS,
    prompt: prompt,
    instructions: instructions,
  };
})();
