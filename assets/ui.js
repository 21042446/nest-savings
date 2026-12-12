/* Nest — DOM helpers, formatting, charts and overlays. */
(function () {
  "use strict";

  var cfg = { currency: "KES" };
  var chartSeq = 0;

  /* ---------------- DOM ---------------- */

  function append(el, child) {
    if (child == null || child === false) return;
    if (Array.isArray(child)) { child.forEach(function (c) { append(el, c); }); return; }
    if (child instanceof Node) el.appendChild(child);
    else el.appendChild(document.createTextNode(String(child)));
  }

  function applyProps(el, props) {
    Object.keys(props).forEach(function (k) {
      var v = props[k];
      if (v == null || v === false) return;
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = String(v);
      else if (k === "html") el.innerHTML = v;
      else if (k === "dataset") { Object.keys(v).forEach(function (d) { el.dataset[d] = v[d]; }); }
      else if (k.charAt(0) === "o" && k.charAt(1) === "n" && typeof v === "function") el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === "value") el.value = v;
      else if (k === "checked" || k === "disabled" || k === "selected") el[k] = !!v;
      else if (k === "style" && typeof v === "object") Object.keys(v).forEach(function (s) { el.style.setProperty(s, v[s]); });
      else el.setAttribute(k, v === true ? "" : String(v));
    });
  }

  function h(tag, props) {
    var el = document.createElement(tag);
    var start = 1;
    if (props && typeof props === "object" && !(props instanceof Node) && !Array.isArray(props)) {
      applyProps(el, props);
      start = 2;
    }
    for (var i = start; i < arguments.length; i++) append(el, arguments[i]);
    return el;
  }

  function clear(el) { while (el && el.firstChild) el.removeChild(el.firstChild); }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* ---------------- icons ---------------- */

  var ICONS = {
    circle: '<circle cx="12" cy="12" r="7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    check: '<path d="M4.5 12.5l4.5 4.5L19.5 6.5"/>',
    "arrow-down": '<path d="M12 4v15M6 13l6 6 6-6"/>',
    "arrow-up": '<path d="M12 20V5M6 11l6-6 6 6"/>',
    "chevron-left": '<path d="M14.5 6l-6 6 6 6"/>',
    "chevron-right": '<path d="M9.5 6l6 6-6 6"/>',
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
    shield: '<path d="M12 3l7 3v6c0 4.3-2.9 7.5-7 9-4.1-1.5-7-4.7-7-9V6l7-3z"/><path d="M9 12l2 2 4-4"/>',
    book: '<path d="M5 4.5A2.5 2.5 0 0 1 7.5 2H20v16H7.5A2.5 2.5 0 0 0 5 20.5z"/><path d="M5 20.5V4.5M9 6h7"/>',
    home: '<path d="M4 10.5L12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>',
    plane: '<path d="M3 11l18-7-7 18-2.6-7.4L3 11z"/>',
    gift: '<rect x="3.5" y="8" width="17" height="4" rx="1.2"/><path d="M5.5 12v8.5h13V12M12 8v12.5"/><path d="M12 8S9.8 3.5 7.8 4.6 8.8 8 12 8zM12 8s2.2-4.5 4.2-3.4S15.2 8 12 8z"/>',
    heart: '<path d="M12 20s-7.3-4.6-7.3-9.4A4.2 4.2 0 0 1 12 7.7a4.2 4.2 0 0 1 7.3 2.9C19.3 15.4 12 20 12 20z"/>',
    wrench: '<path d="M14.5 6.2a3.6 3.6 0 0 0 4.8 4.8L10.4 20a2.4 2.4 0 0 1-3.4-3.4z"/><path d="M15 3.5l5.5 5.5"/>',
    cart: '<circle cx="9.5" cy="19.5" r="1.4"/><circle cx="18" cy="19.5" r="1.4"/><path d="M3 4h2.2l2.4 10.8h11L21 7H6.2"/>',
    bus: '<rect x="4" y="4" width="16" height="13" rx="3"/><path d="M4 11h16M8 21v-2.5M16 21v-2.5"/><path d="M8 7.5h2M14 7.5h2"/>',
    phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="3"/><path d="M10.8 18.5h2.4"/>',
    users: '<path d="M15.5 20v-1.8a3.7 3.7 0 0 0-3.7-3.7H7.2a3.7 3.7 0 0 0-3.7 3.7V20"/><circle cx="9.5" cy="7.5" r="3.5"/><path d="M17 4.6a3.5 3.5 0 0 1 0 6.4M20.5 20v-1.6a3.7 3.7 0 0 0-2.8-3.6"/>',
    gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.9 1.9M16.6 16.6l1.9 1.9M18.5 5.5l-1.9 1.9M7.4 16.6l-1.9 1.9"/>',
    sliders: '<path d="M4 7h8M17 7h3M4 17h3M12 17h8"/><circle cx="14.5" cy="7" r="2.4"/><circle cx="9.5" cy="17" r="2.4"/>',
    trash: '<path d="M4 7h16M9.5 7V4.5h5V7M6.2 7l.9 12.5A1.5 1.5 0 0 0 8.6 21h6.8a1.5 1.5 0 0 0 1.5-1.5L17.8 7"/><path d="M10.2 11v6M13.8 11v6"/>',
    pencil: '<path d="M4 20l4.2-1L20 7.2a2 2 0 0 0-2.8-2.8L5.4 16.2 4 20z"/><path d="M14.5 6.5l3 3"/>',
    download: '<path d="M12 3.5v11.5M7.5 10.5L12 15l4.5-4.5M4 20h16"/>',
    share: '<circle cx="18" cy="5.5" r="2.4"/><circle cx="6" cy="12" r="2.4"/><circle cx="18" cy="18.5" r="2.4"/><path d="M8.2 10.9l7.6-4.1M8.2 13.1l7.6 4.1"/>',
    help: '<circle cx="12" cy="12" r="8.6"/><path d="M9.5 9.4a2.6 2.6 0 1 1 3.6 2.4c-.7.3-1.1.9-1.1 1.7v.3"/><path d="M12 17.3v.4"/>',
    refresh: '<path d="M20 11.5a8 8 0 1 1-2.3-5.7"/><path d="M20 4v5h-5"/>',
    pause: '<path d="M9 5v14M15 5v14"/>',
    play: '<path d="M8.5 5.2v13.6L19 12z"/>',
    copy: '<rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2.2"/><path d="M15.5 8.5V6.2a1.7 1.7 0 0 0-1.7-1.7H6.2a1.7 1.7 0 0 0-1.7 1.7v7.6a1.7 1.7 0 0 0 1.7 1.7h2.3"/>',
    qr: '<rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1.2"/><rect x="14" y="3.5" width="6.5" height="6.5" rx="1.2"/><rect x="3.5" y="14" width="6.5" height="6.5" rx="1.2"/><path d="M14 14h2.6v2.6H14zM17.4 18.4h3.1v2.1h-3.1zM18.6 14h1.9v1.9h-1.9zM14 19.2h1.9v1.3H14z"/>',
    upload: '<path d="M12 15V3.5M7.5 8L12 3.5 16.5 8M4 20h16"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.2 5.2l1.4 1.4M17.4 17.4l1.4 1.4M18.8 5.2l-1.4 1.4M6.6 17.4l-1.4 1.4"/>',
    moon: '<path d="M20 14.2A8.2 8.2 0 0 1 9.8 4 8.2 8.2 0 1 0 20 14.2z"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    trending: '<path d="M3.5 17l5.5-5.5 3.8 3.8L20 8"/><path d="M14.8 8H20v5.2"/>',
    sparkles: '<path d="M12 3l1.7 4.8L18.5 9.5l-4.8 1.7L12 16l-1.7-4.8L5.5 9.5l4.8-1.7z"/><path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
    wallet: '<rect x="3" y="6" width="18" height="13" rx="3.2"/><path d="M3 10.5h18M16.5 14.5h1.5"/>',
    alert: '<path d="M12 4l8.5 15h-17z"/><path d="M12 9.5v4.2M12 16.6v.4"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8v.4"/>',
    piggy: '<path d="M5 12.5a5.5 5.5 0 0 1 5.5-5.5h3a5.5 5.5 0 0 1 5.5 5.5v4a2 2 0 0 1-2 2h-1v1.5h-3V19H9v1.5H6V19H5a2 2 0 0 1-2-2v-2.5h1a1 1 0 0 0 1-1z"/><path d="M16 11.5h2"/>'
  };

  function icon(name, size) {
    var s = size || 18;
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", String(s));
    svg.setAttribute("height", String(s));
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.75");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML = ICONS[name] || ICONS.circle;
    return svg;
  }

  /* ---------------- formatting ---------------- */

  function configure(next) { if (next && next.currency) cfg.currency = next.currency; }

  function money(v) {
    var n = Number(v) || 0;
    var frac = Math.abs(n % 1) > 0.004 ? 2 : 0;
    try {
      return new Intl.NumberFormat(undefined, { style: "currency", currency: cfg.currency, minimumFractionDigits: 0, maximumFractionDigits: frac }).format(n);
    } catch (e) {
      return cfg.currency + " " + Math.round(n).toLocaleString();
    }
  }

  function compact(v) {
    var n = Number(v) || 0;
    var a = Math.abs(n);
    if (a >= 1e9) return (n / 1e9).toFixed(1).replace(/\.0$/, "") + "B";
    if (a >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M";
    if (a >= 1e3) return Math.round(n / 1e3) + "k";
    return String(Math.round(n));
  }

  function fmtDate(value, style) {
    var s = typeof value === "string" ? value : value.toISOString().slice(0, 10);
    var d = new Date(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)));
    if (isNaN(d)) return "";
    if (style === "short") return d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
    return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  }

  function fmtMonthYear(value) {
    var d = typeof value === "string" ? new Date(Number(value.slice(0, 4)), Number(value.slice(5, 7)) - 1, 1) : value;
    if (isNaN(d)) return "";
    return d.toLocaleDateString(undefined, { month: "short", year: "numeric" });
  }

  function relDate(dateISO) {
    var today = new Date();
    var d = new Date(Number(dateISO.slice(0, 4)), Number(dateISO.slice(5, 7)) - 1, Number(dateISO.slice(8, 10)));
    var t0 = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    var diff = Math.round((t0 - d) / 86400000);
    if (diff === 0) return "Today";
    if (diff === 1) return "Yesterday";
    if (diff > 1 && diff < 7) return diff + " days ago";
    return fmtDate(dateISO, "short");
  }

  /* ---------------- building blocks ---------------- */

  function bar(ratio, opts) {
    opts = opts || {};
    var pctVal = Math.max(0, Math.min(1, Number(ratio) || 0)) * 100;
    var fill = h("i");
    if (opts.tone) fill.className = opts.tone;
    var el = h("div", {
      class: "bar " + (opts.size || ""),
      role: "progressbar",
      "aria-valuemin": "0",
      "aria-valuemax": "100",
      "aria-valuenow": String(Math.round(pctVal))
    }, fill);
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { fill.style.width = pctVal + "%"; });
    });
    return el;
  }

  function ring(ratio, label, sub) {
    var r = 64;
    var c = 2 * Math.PI * r;
    var p = Math.max(0, Math.min(1, Number(ratio) || 0));
    var wrap = h("div", { class: "ring-wrap" });
    wrap.innerHTML =
      '<svg class="ring" viewBox="0 0 160 160" aria-hidden="true">' +
      '<circle class="ring-track" cx="80" cy="80" r="' + r + '"/>' +
      '<circle class="ring-fill" cx="80" cy="80" r="' + r + '" transform="rotate(-90 80 80)" stroke-dasharray="' + c.toFixed(2) + '" stroke-dashoffset="' + c.toFixed(2) + '"/>' +
      "</svg>";
    wrap.appendChild(h("div", { class: "ring-center" }, h("strong", { class: "num" }, label), h("span", {}, sub)));
    var fill = wrap.querySelector(".ring-fill");
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { fill.setAttribute("stroke-dashoffset", (c * (1 - p)).toFixed(2)); });
    });
    return wrap;
  }

  function empty(iconName, title, text, actionLabel, action) {
    return h("div", { class: "empty" },
      h("div", { class: "empty-icon" }, icon(iconName, 22)),
      h("h3", {}, title),
      h("p", {}, text),
      actionLabel ? h("button", { class: "btn", type: "button", onclick: action }, actionLabel) : null
    );
  }

  function field(labelText, control, hint) {
    var err = h("p", { class: "field-error", hidden: true });
    var wrap = h("div", { class: "field" },
      h("label", { for: control.id || null }, labelText),
      control,
      hint ? h("p", { class: "hint" }, hint) : null,
      err
    );
    if (!control.id && wrap.querySelector("label")) wrap.querySelector("label").removeAttribute("for");
    return { wrap: wrap, control: control, error: err };
  }

  function setError(f, msg) {
    if (msg) {
      f.error.textContent = msg;
      f.error.hidden = false;
      f.control.setAttribute("aria-invalid", "true");
    } else {
      f.error.hidden = true;
      f.control.removeAttribute("aria-invalid");
    }
  }

  /* ---------------- charts ---------------- */

  function niceCeil(v) {
    if (!(v > 0)) return 1000;
    var mag = Math.pow(10, Math.floor(Math.log10(v)));
    var n = v / mag;
    var step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
    return step * mag;
  }

  function lineChart(flows) {
    var W = 820, H = 252, L = 56, R = 16, T = 18, B = 30;
    var n = flows.length;
    if (!n) return "";
    var maxV = 0;
    flows.forEach(function (f) { if (f.cumulative > maxV) maxV = f.cumulative; });
    var top = niceCeil(maxV * 1.08) || 1000;
    var iw = W - L - R, ih = H - T - B;
    function X(i) { return n === 1 ? L + iw / 2 : L + (i * iw) / (n - 1); }
    function Y(v) { return T + ih - (Math.max(0, v) / top) * ih; }

    var pts = flows.map(function (f, i) { return [X(i), Y(f.cumulative)]; });
    var line = pts.map(function (p, i) { return (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1); }).join(" ");
    var area = line + " L" + X(n - 1).toFixed(1) + " " + (T + ih) + " L" + X(0).toFixed(1) + " " + (T + ih) + " Z";

    var svg = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Savings balance over the last ' + n + ' months">';
    var gid = "areaFill" + (++chartSeq);
    svg += "<defs><linearGradient id=\"" + gid + "\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\">" +
      '<stop offset="0%" class="stop-a"/><stop offset="100%" class="stop-b"/></linearGradient></defs>';

    for (var i = 0; i <= 4; i++) {
      var v = (top / 4) * i;
      var yy = Y(v);
      svg += '<line class="grid-line" x1="' + L + '" y1="' + yy.toFixed(1) + '" x2="' + (W - R) + '" y2="' + yy.toFixed(1) + '"/>';
      svg += '<text class="axis" x="' + (L - 10) + '" y="' + (yy + 4).toFixed(1) + '" text-anchor="end">' + compact(v) + "</text>";
    }

    svg += '<path class="area" d="' + area + '" fill="url(#' + gid + ')"/>';
    svg += '<path class="line" d="' + line + '"/>';

    var last = pts[n - 1];
    svg += '<circle class="dot" cx="' + last[0].toFixed(1) + '" cy="' + last[1].toFixed(1) + '" r="4.5"/>';

    var step = n > 8 ? 2 : 1;
    flows.forEach(function (f, i) {
      if ((n - 1 - i) % step !== 0) return;
      svg += '<text class="axis" x="' + X(i).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(f.label) + "</text>";
    });

    svg += "</svg>";
    return svg;
  }

  function trendBars(flows, opts) {
    opts = opts || {};
    var W = 820, H = 224, L = 54, R = 16, T = 16, B = 30;
    var n = flows.length;
    if (!n) return "";
    var maxV = 0;
    flows.forEach(function (f) { maxV = Math.max(maxV, f.spent, opts.budget || 0); });
    var top = niceCeil(maxV * 1.15) || 1000;
    var iw = W - L - R, ih = H - T - B;
    var slot = iw / n;
    var bw = Math.min(34, slot * 0.44);

    var svg = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Spending over the last ' + n + ' months">';
    for (var i = 0; i <= 3; i++) {
      var v = (top / 3) * i;
      var yy = T + ih - (v / top) * ih;
      svg += '<line class="grid-line" x1="' + L + '" y1="' + yy.toFixed(1) + '" x2="' + (W - R) + '" y2="' + yy.toFixed(1) + '"/>';
      svg += '<text class="axis" x="' + (L - 10) + '" y="' + (yy + 4).toFixed(1) + '" text-anchor="end">' + compact(v) + "</text>";
    }

    flows.forEach(function (f, i) {
      var x = L + slot * i + slot / 2 - bw / 2;
      var hgt = Math.max(2, (f.spent / top) * ih);
      var y = T + ih - hgt;
      svg += '<rect class="bar-fill" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + hgt.toFixed(1) + '" rx="6">' +
        "<title>" + esc(f.label) + ": " + esc(money(f.spent)) + "</title></rect>";
      svg += '<text class="axis" x="' + (x + bw / 2).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(f.label) + "</text>";
    });

    if (opts.budget > 0) {
      var by = T + ih - (opts.budget / top) * ih;
      svg += '<line class="budget-line" x1="' + L + '" y1="' + by.toFixed(1) + '" x2="' + (W - R) + '" y2="' + by.toFixed(1) + '"/>';
      svg += '<text class="axis" x="' + (W - R) + '" y="' + (by - 5).toFixed(1) + '" text-anchor="end">budget</text>';
    }

    svg += "</svg>";
    return svg;
  }

  function donut(segments, centerTop, centerSub) {
    var size = 176, r = 62, c = 2 * Math.PI * r, cx = size / 2, cy = size / 2;
    var total = segments.reduce(function (a, s) { return a + s.value; }, 0);
    var svg = '<svg class="donut-svg" viewBox="0 0 ' + size + " " + size + '" role="img" aria-label="Breakdown by category">';
    svg += '<circle class="donut-track" cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke-width="17"/>';
    var off = 0;
    segments.forEach(function (s) {
      var frac = total > 0 ? s.value / total : 0;
      var len = c * frac;
      var draw = Math.max(0, len - 2.5);
      svg += '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' + s.color + '" stroke-width="17"' +
        ' stroke-dasharray="' + draw.toFixed(2) + " " + (c - draw).toFixed(2) + '"' +
        ' stroke-dashoffset="' + (-off).toFixed(2) + '"' +
        ' transform="rotate(-90 ' + cx + " " + cy + ')" stroke-linecap="butt">' +
        "<title>" + esc(s.label) + ": " + esc(money(s.value)) + "</title></circle>";
      off += len;
    });
    svg += "</svg>";

    var wrap = h("div", { class: "donut-wrap" });
    wrap.innerHTML = svg;
    wrap.appendChild(h("div", { class: "donut-center" },
      h("strong", { class: "num" }, centerTop),
      h("span", {}, centerSub)
    ));
    return wrap;
  }

  function legend(segments, total) {
    var wrap = h("div", { class: "legend" });
    if (!segments.length) {
      wrap.appendChild(h("p", { class: "muted", style: { "font-size": "12px", "padding": "10px 0" } }, "Nothing to show yet."));
      return wrap;
    }
    segments.forEach(function (s) {
      wrap.appendChild(h("div", { class: "legend-row" },
        h("span", { class: "dot", style: { background: s.color } }),
        h("span", { class: "name" }, s.label),
        h("span", { class: "amt num" }, money(s.value)),
        h("span", { class: "pct" }, total > 0 ? Math.round((s.value / total) * 100) + "%" : "0%")
      ));
    });
    return wrap;
  }

  /* ---------------- overlays ---------------- */

  var lastFocus = null;

  function modal(opts) {
    opts = opts || {};
    var root = document.getElementById("modal-root");
    var overlay = h("div", { class: "overlay" });
    var panel = h("div", {
      class: "modal",
      role: "dialog",
      "aria-modal": "true",
      "aria-label": opts.title || "Dialog",
      tabindex: "-1"
    });

    function close() {
      if (!overlay.parentNode) return;
      overlay.remove();
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKey);
      if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) { /* ignore */ } }
      if (typeof opts.onClose === "function") opts.onClose();
    }

    var head = h("div", { class: "modal-head" },
      h("div", {}, h("h2", {}, opts.title || ""), opts.subtitle ? h("p", {}, opts.subtitle) : null),
      h("button", { class: "icon-btn", type: "button", "aria-label": "Close", onclick: close }, icon("x", 18))
    );
    var body = h("div", { class: "modal-body" }, opts.content || null);
    panel.appendChild(head);
    panel.appendChild(body);
    if (opts.footer) panel.appendChild(h("div", { class: "modal-foot" }, opts.footer));

    overlay.appendChild(panel);
    root.appendChild(overlay);
    lastFocus = document.activeElement;
    document.body.style.overflow = "hidden";

    function onKey(e) {
      if (e.key === "Escape") {
        var top = root.lastElementChild;
        if (top === overlay) { e.preventDefault(); close(); }
        return;
      }
      if (e.key !== "Tab") return;
      var nodes = panel.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
      var list = Array.prototype.filter.call(nodes, function (el) { return !el.disabled && el.offsetParent !== null; });
      if (!list.length) return;
      var first = list[0], last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }

    overlay.addEventListener("mousedown", function (e) { if (e.target === overlay) close(); });
    document.addEventListener("keydown", onKey);

    window.setTimeout(function () {
      var target = panel.querySelector("[data-autofocus]") || panel.querySelector("input, select, textarea, button.primary");
      if (target) target.focus();
      else panel.focus();
    }, 40);

    return { close: close, panel: panel, body: body };
  }

  function toast(message, opts) {
    opts = opts || {};
    var root = document.getElementById("toast-root");
    var el = h("div", { class: "toast" }, h("span", {}, message));
    function dismiss() {
      el.classList.add("out");
      window.setTimeout(function () { el.remove(); }, 240);
    }
    if (opts.action) {
      el.appendChild(h("button", { type: "button", onclick: function () { opts.action.fn(); dismiss(); } }, opts.action.label));
    }
    root.appendChild(el);
    window.setTimeout(dismiss, opts.duration || 4200);
  }

  window.NestUI = {
    h: h, clear: clear, esc: esc, icon: icon,
    configure: configure, money: money, compact: compact, fmtDate: fmtDate,
    fmtMonthYear: fmtMonthYear, relDate: relDate,
    bar: bar, ring: ring, empty: empty, field: field, setError: setError,
    lineChart: lineChart, trendBars: trendBars, donut: donut, legend: legend,
    modal: modal, toast: toast
  };
})();
