/* Splash screen controller.
   The markup is inline in index.html so it paints immediately; this fades it
   out once the app (or the lock screen) is ready, with a minimum show time so
   the logo doesn't flash, and a hard timeout so it can never trap anyone. */
(function () {
  "use strict";

  var MIN_MS = 800;
  var MAX_MS = 5000;
  var started = Date.now();
  var node = document.getElementById("splash");
  var done = false;

  function hide() {
    if (done || !node) return;
    done = true;
    var wait = Math.max(0, MIN_MS - (Date.now() - started));
    setTimeout(function () {
      node.classList.add("is-hidden");
      setTimeout(function () {
        if (node && node.parentNode) node.parentNode.removeChild(node);
      }, 520);
    }, wait);
  }

  window.NestSplash = { hide: hide };
  setTimeout(hide, MAX_MS);
})();
