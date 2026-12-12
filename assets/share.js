/* Nest share sheet: a QR code, the app link, and the install walkthrough.
   The QR code is generated on the device with the vendored MIT qrcode-generator,
   so sharing works offline and never calls a third-party service. */
(function () {
  "use strict";

  function ui() {
    return window.NestUI;
  }

  function appUrl() {
    try {
      var url = new URL(window.location.href);
      url.hash = "";
      url.search = "";
      if (url.protocol === "file:") return url.href;
      url.pathname = url.pathname.replace(/\/index\.html?$/i, "/");
      return url.origin + url.pathname;
    } catch (e) {
      return String(window.location.href || "").split("#")[0];
    }
  }

  function shareable() {
    return /^https?:$/.test(window.location.protocol);
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* A compact SVG: one path holds a horizontal run for each row of modules. */
  function markup(value, size) {
    if (typeof window.qrcode !== "function") return "";
    var qr = window.qrcode(0, "M");
    qr.addData(String(value || ""));
    qr.make();
    var count = qr.getModuleCount();
    var quiet = 4;
    var total = count + quiet * 2;
    var runs = [];
    for (var row = 0; row < count; row += 1) {
      var col = 0;
      while (col < count) {
        if (!qr.isDark(row, col)) { col += 1; continue; }
        var start = col;
        while (col < count && qr.isDark(row, col)) col += 1;
        runs.push(
          "M" + (start + quiet) + " " + (row + quiet) +
          "h" + (col - start) + "v1H" + (start + quiet) + "z"
        );
      }
    }
    var px = size || 180;
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + total + " " + total +
      '" width="' + px + '" height="' + px + '" shape-rendering="crispEdges" role="img" ' +
      'aria-label="QR code that opens Nest">' +
      '<rect width="' + total + '" height="' + total + '" fill="#ffffff"/>' +
      '<path d="' + runs.join("") + '" fill="#0b1220"/>' +
      "</svg>"
    );
  }

  function renderQr(host, size) {
    if (!host) return;
    var value = appUrl();
    var svg = markup(value, size || 180);
    if (svg) {
      host.innerHTML = svg;
      host.setAttribute("data-link", value);
      return true;
    }
    host.textContent = "QR code unavailable";
    return false;
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(
        function () { return true; },
        function () { return fallbackCopy(text); }
      );
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    var area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "readonly");
    area.style.position = "fixed";
    area.style.opacity = "0";
    area.style.pointerEvents = "none";
    document.body.appendChild(area);
    area.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    document.body.removeChild(area);
    return ok;
  }

  function toast(message) {
    if (window.NestUI && window.NestUI.toast) window.NestUI.toast(message);
  }

  function copy() {
    return copyText(appUrl()).then(function (ok) {
      toast(ok ? "Link copied — send it to anyone" : "Couldn't copy. Select the link and copy it.");
      return ok;
    });
  }

  function share() {
    var url = appUrl();
    var data = {
      title: "Nest — savings & spending",
      text: "Nest is a private savings app that stays on your device.",
      url: url,
    };
    if (navigator.share) {
      return navigator.share(data).catch(function (err) {
        if (err && err.name === "AbortError") return false;
        return copy();
      });
    }
    return copy();
  }

  function button(label, iconName, onClick, variant) {
    var U = ui();
    return U.h(
      "button",
      { class: "btn " + (variant || ""), type: "button", onclick: onClick },
      iconName ? U.icon(iconName, 15) : null,
      label
    );
  }

  function installBody() {
    var U = ui();
    var api = window.NestInstall;
    var wrap = U.h("div", { class: "install-sheet" });

    if (api && api.installed()) {
      wrap.appendChild(U.h("p", { class: "modal-copy" },
        "Nest is already installed on this device. Open it from your home screen or app list — it works offline."));
      return wrap;
    }

    if (api && api.available()) {
      wrap.appendChild(U.h("p", { class: "modal-copy" },
        "Install Nest for its own icon, a full-screen window and offline access. Your figures stay in this browser."));
      wrap.appendChild(button("Install Nest", "download", function () {
        api.prompt().then(function (outcome) {
          if (outcome === "accepted") toast("Nest is installing on this device");
        });
      }, "primary block"));
      return wrap;
    }

    var info = api ? api.instructions() : {
      title: "Install Nest",
      steps: [
        "On Android, open the browser menu and choose Install app or Add to Home screen.",
        "On a computer, use the install icon in the address bar, or the browser menu.",
      ],
      note: "Installing gives Nest its own icon and offline access.",
    };

    if (info.title && info.title !== "Install Nest") {
      wrap.appendChild(U.h("h3", { class: "install-title" }, info.title));
    }
    wrap.appendChild(U.h("ol", { class: "install-steps" }, info.steps.map(function (step) {
      return U.h("li", {}, step);
    })));
    wrap.appendChild(U.h("p", { class: "install-note" }, info.note));
    return wrap;
  }

  function install() {
    var U = ui();
    if (!U) return;
    var m = U.modal({
      title: "Install Nest",
      subtitle: "Keep the app on this device",
      content: installBody(),
      footer: [button("Done", null, function () { m.close(); }, "primary")],
    });
  }

  function body() {
    var U = ui();
    var url = appUrl();
    var frame = U.h("div", { class: "qr-frame qr-sheet" });
    renderQr(frame, 216);

    var link = U.h("code", { class: "share-url", text: url });
    var note = shareable()
      ? U.h("p", { class: "share-note" },
        "Scan this with another phone's camera, or send the link. Each device keeps its own account and figures.")
      : U.h("p", { class: "share-note" },
        "You opened Nest from a file. Put it on a web address or Netlify/GitHub Pages to share it — the app works from a local file too.");

    return U.h("div", { class: "share-sheet" },
      U.h("div", { class: "share-qr" }, frame,
        U.h("span", { class: "share-qr-word" }, "Scan to open Nest")),
      U.h("div", { class: "share-copy" },
        U.h("h3", { class: "share-title" }, "Send Nest to someone"),
        note,
        link,
        U.h("div", { class: "share-actions" },
          button("Copy link", "download", function () { copy(); }),
          U.h("button", { class: "btn primary", type: "button", onclick: function () { share(); } },
            U.icon("share", 15), "Share")
        ),
        U.h("button", { class: "link-btn share-install-link", type: "button", onclick: install },
          "Or install Nest on this device")
      )
    );
  }

  function open() {
    var U = ui();
    if (!U) return;
    var m = U.modal({
      title: "Share Nest",
      subtitle: "A QR code and a link",
      content: body(),
      footer: [button("Done", null, function () { m.close(); }, "primary")],
    });
  }

  window.NestShare = {
    url: appUrl,
    markup: markup,
    renderQr: renderQr,
    copy: copy,
    share: share,
    install: install,
    open: open,
  };
})();
