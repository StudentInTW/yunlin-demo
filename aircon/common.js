/*
 * 共用工具：日期、資料存取（localStorage）、LINE 連結、訊息格式、示範資料、圖示。
 * index.html 和 admin.html 都會載入。一般換客戶不用改這個檔案。
 */
(function () {
  "use strict";
  var C = window.SHOP_CONFIG;
  var WD = ["日", "一", "二", "三", "四", "五", "六"];
  var DAY = 86400000;

  // ---------- 日期（一律用本地時間的 YYYY-MM-DD 字串） ----------
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function dateKey(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function parseKey(k) { var p = k.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function todayKey() { return dateKey(new Date()); }
  function addDays(k, n) { var d = parseKey(k); d.setDate(d.getDate() + n); return dateKey(d); }
  function diffDays(a, b) {
    var x = parseKey(a), y = parseKey(b);
    return Math.round((Date.UTC(y.getFullYear(), y.getMonth(), y.getDate()) -
      Date.UTC(x.getFullYear(), x.getMonth(), x.getDate())) / DAY);
  }
  function weekday(k) { return WD[parseKey(k).getDay()]; }
  function md(k) { var d = parseKey(k); return (d.getMonth() + 1) + "/" + d.getDate(); }
  function mdw(k) { return md(k) + "（" + weekday(k) + "）"; }
  function relDay(k) {
    var n = diffDays(todayKey(), k);
    return { "-1": "昨天", "0": "今天", "1": "明天", "2": "後天" }[n] || "";
  }
  function timeHM(ts) { var d = new Date(ts); return pad(d.getHours()) + ":" + pad(d.getMinutes()); }

  // ---------- 設定查詢 ----------
  var OTHER = { id: "other", name: "其他／不確定", icon: "tool", askUnits: false, group: "" };
  function service(id) {
    for (var i = 0; i < C.services.length; i++) if (C.services[i].id === id) return C.services[i];
    return OTHER;
  }
  function slot(id) {
    for (var i = 0; i < C.slots.length; i++) if (C.slots[i].id === id) return C.slots[i];
    return { id: id, label: id, range: "", defaultTime: "" };
  }
  function slotIndex(id) {
    for (var i = 0; i < C.slots.length; i++) if (C.slots[i].id === id) return i;
    return 99;
  }
  function serviceLabel(b) {
    var s = service(b.serviceId);
    return s.name + (s.askUnits && b.units ? "（" + b.units + " 台）" : "");
  }

  var STATUSES = [
    { id: "new", label: "新預約" },
    { id: "contacted", label: "已聯絡" },
    { id: "scheduled", label: "已排定" },
    { id: "done", label: "完成" }
  ];
  function statusIndex(id) {
    for (var i = 0; i < STATUSES.length; i++) if (STATUSES[i].id === id) return i;
    return 0;
  }

  // ---------- 資料存取 ----------
  // 結構：{ v: 1, seededOn: "YYYY-MM-DD" | null, bookings: [ ... ] }
  function emptyStore() { return { v: 1, seededOn: null, bookings: [] }; }
  function load() {
    try {
      var raw = localStorage.getItem(C.storageKey);
      if (raw) {
        var s = JSON.parse(raw);
        if (s && Array.isArray(s.bookings)) return s;
      }
    } catch (e) { /* 無痕模式或資料壞掉：當作空的 */ }
    return emptyStore();
  }
  function save(store) {
    try { localStorage.setItem(C.storageKey, JSON.stringify(store)); return true; }
    catch (e) { return false; }
  }
  function clearAll() {
    try { localStorage.removeItem(C.storageKey); } catch (e) { /* ignore */ }
  }
  function newId() { return "b" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function makeCode(store, date) {
    var n = 1;
    store.bookings.forEach(function (b) { if (b.date === date) n++; });
    return "A" + date.slice(5).replace("-", "") + "-" + n;
  }
  function addBooking(data) {
    var store = load();
    var b = {
      id: newId(),
      code: makeCode(store, data.date),
      createdAt: Date.now(),
      source: "web",
      via: "網站",
      status: "new",
      serviceId: data.serviceId,
      units: data.units || 0,
      town: data.town,
      address: data.address || "",
      date: data.date,
      slot: data.slot,
      note: data.note || "",
      name: data.name,
      phone: data.phone,
      time: ""
    };
    store.bookings.push(b);
    var ok = save(store);
    return { booking: b, saved: ok };
  }

  // ---------- 示範資料（師傅後台第一次打開時放進去） ----------
  // 日期以「今天」為基準。之後隔天再打開，示範資料會自動往後挪，畫面永遠是「今天起 7 天」。
  // 電話都用 05-000-01xx 這種不存在的號碼，不會打到真人。
  function makeSeeds() {
    var t = todayKey(), now = Date.now(), H = 3600000;
    function sid(id, i) { return service(id) !== OTHER ? id : (C.services[i % C.services.length] || OTHER).id; }
    function town(name, i) { return C.areas.indexOf(name) >= 0 ? name : C.areas[i % C.areas.length]; }
    var rows = [
      [0, "am", "scheduled", "clean-split", 2, "斗六", "大學路三段 xx 號", "王先生", "客廳和主臥兩台，吹起來有霉味。", "電話", 30, "上午 9 點半左右"],
      [0, "pm", "scheduled", "ac-repair", 1, "虎尾", "林森路一段 xx 號", "林小姐", "房間冷氣吹出來是熱風，外機有在轉。", "網站", 20, "下午 2 點左右"],
      [0, "eve", "scheduled", "heater", 0, "斗南", "", "陳太太", "瓦斯熱水器點不著，洗到一半就沒熱水。", "LINE", 26, "晚上 6 點半左右"],
      [1, "am", "new", "leak", 0, "林內", "", "張媽媽", "浴室天花板一直滴水，樓上也是自己家。", "網站", 1.5, ""],
      [1, "pm", "contacted", "electric", 0, "莿桐", "中正路 xx 號", "黃先生", "冷氣跟微波爐一起開就跳電。", "電話", 18, ""],
      [2, "am", "new", "install", 1, "古坑", "", "李先生", "從斗六搬到古坑，一台分離式要移機。", "網站", 5, ""],
      [4, "pm", "new", "clean-window", 3, "大埤", "", "吳小姐", "老家三台窗型，很久沒洗了。", "網站", 9, ""],
      [6, "am", "scheduled", "clean-split", 4, "土庫", "建國路 xx 號", "蔡先生", "透天三樓共 4 台，希望中午前結束。", "LINE", 40, "上午 8 點半左右"]
    ];
    return rows.map(function (r, i) {
      var date = addDays(t, r[0]);
      return {
        id: "seed" + (i + 1),
        code: "A" + date.slice(5).replace("-", "") + "-" + (i + 1),
        createdAt: now - r[10] * H,
        source: "seed",
        via: r[9],
        status: r[2],
        serviceId: sid(r[3], i),
        units: r[4],
        town: town(r[5], i),
        address: r[6],
        date: date,
        slot: C.slots[Math.min(slotIndex(r[1]), C.slots.length - 1)].id,
        note: r[8],
        name: r[7],
        phone: "05-000-01" + pad(i + 1),
        time: r[11]
      };
    });
  }
  function ensureSeed(store) {
    var t = todayKey();
    if (!store.seededOn) {
      store.bookings = store.bookings.concat(makeSeeds());
      store.seededOn = t;
    } else if (store.seededOn !== t) {
      var n = diffDays(store.seededOn, t);
      store.bookings.forEach(function (b) {
        if (b.source === "seed") { b.date = addDays(b.date, n); b.createdAt += n * DAY; }
      });
      store.seededOn = t;
    }
    return store;
  }

  // ---------- 電話與 LINE ----------
  function telHref(p) { return "tel:" + String(p || "").replace(/[^\d+]/g, ""); }
  function oaId() {
    var id = String(C.lineOaId || "").trim();
    if (!id) return "";
    return id.charAt(0) === "@" ? id : "@" + id;
  }
  function lineShare(text) { return "https://line.me/R/share?text=" + encodeURIComponent(text); }
  // 客人 → 店家：有官方帳號就直接開聊天室並帶入文字；沒有就用分享網址
  function lineToShop(text) {
    var id = oaId();
    return id ? "https://line.me/R/oaMessage/" + encodeURIComponent(id) + "/?" + encodeURIComponent(text) : lineShare(text);
  }
  // 加好友：有官方帳號開加好友頁；沒有就分享店家資訊
  function lineAddFriend(fallbackText) {
    var id = oaId();
    return id ? "https://line.me/R/ti/p/" + encodeURIComponent(id) : lineShare(fallbackText);
  }

  // 客人送出的預約整理成一段文字（LINE、複製都用這段）
  function bookingMessage(b) {
    var s = slot(b.slot);
    var lines = [
      "您好，我想預約「" + C.shopName + "」：",
      "【服務】" + serviceLabel(b),
      "【地區】" + b.town + (b.address ? "　" + b.address : ""),
      "【希望時間】" + mdw(b.date) + " " + s.label + (s.range ? "（" + s.range + "）" : "")
    ];
    if (b.note) lines.push("【狀況】" + b.note);
    lines.push("【稱呼】" + b.name);
    lines.push("【電話】" + b.phone);
    lines.push("（預約編號 " + b.code + "，從網站送出）");
    return lines.join("\n");
  }
  function fillTemplate(tpl, map) {
    return String(tpl).replace(/\{([^{}]+)\}/g, function (m, k) { return k in map ? map[k] : m; });
  }

  // ---------- 小工具 ----------
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;";
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }
  var toastTimer;
  function toast(msg, actionLabel, onAction) {
    var el = document.getElementById("toast");
    if (!el) return;
    el.innerHTML = "<span>" + esc(msg) + "</span>" +
      (actionLabel ? '<button type="button" class="toast-act">' + esc(actionLabel) + "</button>" : "");
    if (actionLabel) {
      el.querySelector(".toast-act").addEventListener("click", function () {
        el.classList.remove("show");
        onAction();
      });
    }
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, actionLabel ? 6000 : 2800);
  }

  // ---------- 圖示（內嵌 SVG，線條風格；部分造型參考 Feather Icons, MIT） ----------
  var ICONS = {
    phone: '<path d="M5.1 3.6h3.1l1.6 4.1-2.1 1.4a11.6 11.6 0 0 0 7.2 7.2l1.4-2.1 4.1 1.6v3.1c0 1.1-.9 2-2 2C10.2 20.9 3.1 13.8 3.1 5.6c0-1.1.9-2 2-2z"/>',
    chat: '<path fill="currentColor" stroke="none" d="M12 3.5c-5 0-9 3.2-9 7.2 0 3.6 3.2 6.6 7.5 7.1.6.1.8.4.7 1l-.2 1.3c-.1.5.3.9.8.6 2.9-1.7 7.1-4.6 8.6-7.2.4-.9.6-1.8.6-2.8 0-4-4-7.2-9-7.2z"/>',
    snow: '<path d="M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2 3.8 16.8M9.4 4.3 12 6.4l2.6-2.1M9.4 19.7l2.6-2.1 2.6 2.1M4.6 10.4l3.1 1-.6-3.3M19.4 13.6l-3.1-1 .6 3.3M19.4 10.4l-3.1 1 .6-3.3M4.6 13.6l3.1-1-.6 3.3"/>',
    split: '<rect x="2.5" y="4.5" width="19" height="8.5" rx="2.5"/><path d="M5.5 10h13M7.6 15.8c-.7.9.7 1.7 0 2.6M12 15.8c-.7.9.7 1.7 0 2.6M16.4 15.8c-.7.9.7 1.7 0 2.6"/>',
    window: '<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="M7 8h10M7 11.5h10M7 15h5.5"/><circle cx="16.3" cy="15.6" r="1.1"/>',
    tool: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9l-3.8 3.8z"/>',
    thermo: '<path d="M14 14.4V5a2 2 0 1 0-4 0v9.4a4 4 0 1 0 4 0z"/><path d="M12 9.5v6.5"/>',
    drop: '<path d="M12 3.2s6.2 6.4 6.2 11.1a6.2 6.2 0 0 1-12.4 0C5.8 9.6 12 3.2 12 3.2z"/><path d="M9.3 14.7a2.9 2.9 0 0 0 2.4 2.6"/>',
    bolt: '<path d="M13.2 2.5 4.8 13.6h6.4l-.9 7.9 8.9-11.6h-6.6l.6-7.4z"/>',
    flame: '<path d="M12 21.5c3.9 0 6.8-2.6 6.8-6.4 0-3.2-2-5.4-3.6-7.4-.5 1.8-1.4 2.9-2.6 3 .5-3.2-.9-6.1-3.3-8.2.3 3.4-4.1 6.2-4.1 12.6 0 3.8 2.9 6.4 6.8 6.4z"/><path d="M12 21.5c-1.6 0-2.8-1.1-2.8-2.7 0-1.8 1.5-2.8 2.4-4.4 1.1 1.2 3.2 2.6 3.2 4.4 0 1.6-1.2 2.7-2.8 2.7z"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    chev: '<path d="m6 9 6 6 6-6"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    pin: '<path d="M12 21.5s-7-6.1-7-11.8a7 7 0 0 1 14 0c0 5.7-7 11.8-7 11.8z"/><circle cx="12" cy="9.7" r="2.6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.2l3.4 2"/>',
    cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    shield: '<path d="M12 2.8 4.5 5.6v6c0 4.8 3.2 8.2 7.5 9.6 4.3-1.4 7.5-4.8 7.5-9.6v-6L12 2.8z"/><path d="m8.8 12 2.3 2.3 4.3-4.5"/>',
    tag: '<path d="M3.5 12.6V4.5a1 1 0 0 1 1-1h8.1l8 8a1.5 1.5 0 0 1 0 2.1l-7 7a1.5 1.5 0 0 1-2.1 0l-8-8z"/><circle cx="8" cy="8" r="1.6"/>',
    clipboard: '<rect x="5" y="4" width="14" height="17" rx="2.5"/><path d="M9 4V3h6v1.5M8.5 10h7M8.5 13.5h7M8.5 17h4"/>',
    badge: '<circle cx="12" cy="9" r="5.8"/><path d="m8.6 13.7-1.5 7.3 4.9-2.6 4.9 2.6-1.5-7.3M9.8 9l1.5 1.5 3-3"/>',
    star: '<path d="m12 3.2 2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6-4.5-4.2 6.1-.8L12 3.2z"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c1.2-3.6 4.2-5.5 7.5-5.5s6.3 1.9 7.5 5.5"/>',
    copy: '<rect x="8.5" y="8.5" width="12" height="12" rx="2.5"/><path d="M15.5 8.5v-3a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3"/>',
    nav: '<path d="M20.5 3.5 3.5 10.6l7.1 2.8 2.8 7.1 7.1-17z"/>',
    refresh: '<path d="M20 11.5A8 8 0 0 0 5.6 7M4 3.8v3.7h3.7M4 12.5A8 8 0 0 0 18.4 17M20 20.2v-3.7h-3.7"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.1"/>',
    route: '<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18H16a3.5 3.5 0 0 0 0-7H8a3.5 3.5 0 0 1 0-7h7.5"/>',
    inbox: '<path d="M3.5 13.5 6 5.5h12l2.5 8v5a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5v-5z"/><path d="M3.5 13.5h5l1 2.5h5l1-2.5h5"/>',
    send: '<path d="M21 3 10 14M21 3l-7 18-4-7-7-4 18-7z"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>'
  };
  function icon(name, cls) {
    return '<svg class="ico' + (cls ? " " + cls : "") + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
      (ICONS[name] || ICONS.tool) + "</svg>";
  }
  // HTML 裡寫 <i data-icon="phone"></i>，載入時換成 SVG
  function hydrateIcons(root) {
    (root || document).querySelectorAll("[data-icon]").forEach(function (el) {
      el.outerHTML = icon(el.getAttribute("data-icon"), el.className);
    });
  }

  window.Shop = {
    C: C, WD: WD, STATUSES: STATUSES, OTHER: OTHER,
    dateKey: dateKey, parseKey: parseKey, todayKey: todayKey, addDays: addDays, diffDays: diffDays,
    weekday: weekday, md: md, mdw: mdw, relDay: relDay, timeHM: timeHM,
    service: service, slot: slot, slotIndex: slotIndex, serviceLabel: serviceLabel, statusIndex: statusIndex,
    load: load, save: save, clearAll: clearAll, addBooking: addBooking, ensureSeed: ensureSeed,
    telHref: telHref, oaId: oaId, lineShare: lineShare, lineToShop: lineToShop, lineAddFriend: lineAddFriend,
    bookingMessage: bookingMessage, fillTemplate: fillTemplate,
    esc: esc, copyText: copyText, toast: toast, icon: icon, hydrateIcons: hydrateIcons
  };
})();
