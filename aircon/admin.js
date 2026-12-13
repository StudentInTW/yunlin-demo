/* 師傅接單表（admin.html）：摘要、今天的路線、預約清單、傳 LINE 確認、改狀態。 */
(function () {
  "use strict";
  var S = window.Shop, C = S.C, esc = S.esc, icon = S.icon;
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  var today = S.todayKey();
  var store = S.ensureSeed(S.load());
  var filter = "all";
  var storageOk = S.save(store);

  $$("[data-bind]").forEach(function (el) {
    var v = C[el.getAttribute("data-bind")];
    if (v != null && v !== "") el.textContent = v;
  });
  $("#todayLabel").textContent = S.mdw(today);
  S.hydrateIcons();

  function persist() {
    if (!S.save(store) && storageOk) {
      storageOk = false;
      S.toast("這個瀏覽器不能存資料（可能是無痕模式），重新整理後改動會不見。");
    }
  }
  function byId(id) {
    for (var i = 0; i < store.bookings.length; i++) if (store.bookings[i].id === id) return store.bookings[i];
    return null;
  }
  function sortBk(a, b) {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    return (S.slotIndex(a.slot) - S.slotIndex(b.slot)) || (a.createdAt - b.createdAt);
  }
  function statusLabel(id) { return S.STATUSES[S.statusIndex(id)].label; }
  function isVisit(b) { return b.status === "scheduled" || b.status === "done"; }
  // 「上午 9 點半左右」→ 顯示成「上午」＋「9 點半左右」；沒有約定時間就顯示時段範圍
  function timeParts(b) {
    var sl = S.slot(b.slot);
    var t = b.time || "";
    if (t && t.indexOf(sl.label) === 0) t = t.slice(sl.label.length).trim();
    return { label: sl.label, detail: t ? "約 " + t : sl.range };
  }
  function mapsHref(b) {
    var q = (b.town && b.town !== "其他地區" ? "雲林縣" + b.town : "") + (b.address || "");
    return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q || "雲林縣");
  }
  function dayTitle(k) {
    var rel = S.relDay(k);
    return (rel ? rel + " " : "") + S.mdw(k);
  }

  // ---------- 摘要 ----------
  function renderStats() {
    var weekEnd = S.addDays(today, 6);
    var bs = store.bookings;
    var nNew = bs.filter(function (b) { return b.status === "new"; }).length;
    var visits = bs.filter(function (b) { return b.date === today && isVisit(b); });
    var visitsDone = visits.filter(function (b) { return b.status === "done"; }).length;
    var week = bs.filter(function (b) { return b.date >= today && b.date <= weekEnd; });
    var weekDone = week.filter(function (b) { return b.status === "done"; }).length;
    var cards = [
      { cls: "stat-new", label: "新預約", value: nNew, unit: "筆", sub: nNew ? "等你聯絡" : "都聯絡過了", act: "new" },
      { cls: "stat-today", label: "今天要去", value: visits.length, unit: "家", sub: visitsDone ? "已完成 " + visitsDone + " 家" : "路線在下面", act: "" },
      { cls: "", label: "本週預約", value: week.length, unit: "筆", sub: "今天起 7 天", act: "all" },
      { cls: "", label: "本週完成", value: weekDone, unit: "筆", sub: "做完記得按完成", act: "done" }
    ];
    $("#stats").innerHTML = cards.map(function (c) {
      var tag = c.act ? "button" : "div";
      return "<" + tag + ' class="stat ' + c.cls + '"' + (c.act ? ' type="button" data-filter="' + c.act + '"' : "") + ">" +
        '<span class="stat-label">' + c.label + "</span>" +
        '<span class="stat-value">' + c.value + "<small>" + c.unit + "</small></span>" +
        '<span class="stat-sub">' + c.sub + "</span></" + tag + ">";
    }).join("");
  }

  // ---------- 今天的路線 ----------
  function routeItems() {
    return store.bookings.filter(function (b) { return b.date === today && isVisit(b); }).sort(sortBk);
  }
  function renderRoute() {
    var items = routeItems();
    $("#copyRoute").disabled = !items.length;
    if (!items.length) {
      $("#routeList").innerHTML = '<li class="route-empty">今天還沒有排定的行程。<br>把預約改成「已排定」，就會排進這裡。</li>';
      return;
    }
    $("#routeList").innerHTML = items.map(function (b, i) {
      var tp = timeParts(b), done = b.status === "done";
      return '<li class="stop' + (done ? " is-done" : "") + '">' +
        '<span class="stop-no">' + (done ? icon("check") : i + 1) + "</span>" +
        '<div class="stop-body">' +
        '<p class="stop-time"><strong>' + esc(tp.label) + "</strong>" + esc(tp.detail) + (done ? '<span class="stop-done">已完成</span>' : "") + "</p>" +
        '<p class="stop-main"><span class="stop-town">' + esc(b.town) + "</span>" + esc(b.name) + "・" + esc(S.serviceLabel(b)) + "</p>" +
        (b.address ? '<p class="stop-addr">' + esc(b.address) + "</p>" : "") +
        '<div class="stop-actions">' +
        '<a class="mini-btn" href="' + mapsHref(b) + '" target="_blank" rel="noopener">' + icon("nav") + "導航</a>" +
        '<a class="mini-btn" href="' + S.telHref(b.phone) + '">' + icon("phone") + "打電話</a>" +
        "</div></div></li>";
    }).join("");
  }
  function routeText() {
    var items = routeItems();
    var lines = [S.mdw(today) + " 今天行程，共 " + items.length + " 家"];
    items.forEach(function (b, i) {
      var tp = timeParts(b);
      lines.push((i + 1) + ". " + tp.label + " " + tp.detail + "｜" + b.town + "｜" + b.name + " " + b.phone +
        (b.status === "done" ? "（已完成）" : ""));
      lines.push("   " + S.serviceLabel(b) + (b.address ? "・" + b.address : "") + (b.note ? "・" + b.note : ""));
    });
    return lines.join("\n");
  }
  $("#copyRoute").addEventListener("click", function () {
    S.copyText(routeText()).then(function (ok) {
      S.toast(ok ? "已複製今天行程，可以貼到 LINE 記事本" : "複製失敗，請再試一次");
    });
  });

  // ---------- 網站新預約提醒 ----------
  function renderAlert() {
    var n = store.bookings.filter(function (b) { return b.source === "web" && b.status === "new"; }).length;
    var el = $("#webAlert");
    el.hidden = !n;
    if (n) {
      el.innerHTML = '<span class="web-alert-ico">' + icon("inbox") + "</span>" +
        "<div><strong>有 " + n + " 筆從網站送來的新預約</strong><span>打個電話或傳 LINE 跟客人確認時間。</span></div>" +
        '<button type="button" class="btn btn-sm btn-amber" data-filter="new">只看新預約</button>';
    }
  }

  // ---------- 篩選 ----------
  function renderFilters() {
    var opts = [{ id: "all", label: "全部" }].concat(S.STATUSES);
    $("#filters").innerHTML = opts.map(function (o) {
      var n = o.id === "all" ? store.bookings.length :
        store.bookings.filter(function (b) { return b.status === o.id; }).length;
      return '<button type="button" role="tab" class="filter' + (filter === o.id ? " is-on" : "") +
        '" aria-selected="' + (filter === o.id) + '" data-filter="' + o.id + '">' + o.label +
        '<span class="filter-n">' + n + "</span></button>";
    }).join("");
  }

  // ---------- 預約清單 ----------
  function card(b) {
    var idx = S.statusIndex(b.status);
    var next = S.STATUSES[idx + 1];
    var tp = timeParts(b);
    var s = S.service(b.serviceId);
    var created = new Date(b.createdAt);
    var createdKey = S.dateKey(created);
    var createdText = (S.relDay(createdKey) || S.md(createdKey)) + " " + S.timeHM(b.createdAt);
    var track = S.STATUSES.map(function (x, i) { return "<i" + (i <= idx ? ' class="on"' : "") + "></i>"; }).join("");
    return '<article class="bk bk-' + b.status + (b.source === "web" ? " is-web" : "") + '" data-id="' + esc(b.id) + '">' +
      '<div class="bk-top">' +
      '<span class="bk-slot">' + esc(tp.label) + "</span>" +
      '<span class="bk-time">' + esc(tp.detail) + "</span>" +
      '<span class="pill pill-' + b.status + '">' + statusLabel(b.status) + "</span></div>" +
      '<div class="bk-track" aria-hidden="true">' + track + "</div>" +
      '<h3 class="bk-title"><span class="bk-ico">' + icon(s.icon) + "</span>" + esc(s.name) +
      (s.askUnits && b.units ? '<span class="bk-units">' + b.units + " 台</span>" : "") + "</h3>" +
      '<ul class="bk-meta">' +
      "<li>" + icon("user") + "<span><strong>" + esc(b.name) + "</strong>　" + esc(b.phone) + "</span></li>" +
      "<li>" + icon("pin") + "<span>" + esc(b.town) + (b.address ? "・" + esc(b.address) : "") + "</span></li>" +
      "</ul>" +
      (b.note ? '<p class="bk-note">' + esc(b.note) + "</p>" : "") +
      '<p class="bk-from">' + (b.source === "web" ? '<span class="web-badge">網站新預約</span>' : "") +
      esc(b.via || "網站") + "預約・" + esc(createdText) + "・" + esc(b.code) + "</p>" +
      '<div class="bk-actions">' +
      '<a class="btn btn-ghost" href="' + S.telHref(b.phone) + '">' + icon("phone") + "打電話</a>" +
      '<button type="button" class="btn btn-line-soft" data-act="line">' + icon("chat") + "傳 LINE 確認</button>" +
      (next
        ? '<button type="button" class="btn btn-next" data-act="next">下一個狀態：' + next.label + icon("arrow") + "</button>"
        : '<button type="button" class="btn btn-next is-final" disabled>' + icon("check") + "已完成</button>") +
      "</div></article>";
  }
  function renderList() {
    var items = store.bookings.filter(function (b) { return filter === "all" || b.status === filter; }).sort(sortBk);
    if (!items.length) {
      $("#list").innerHTML = '<div class="list-empty">' + icon("inbox") + "<p>這個狀態目前沒有預約。</p></div>";
      return;
    }
    var upcoming = items.filter(function (b) { return b.date >= today; });
    var past = items.filter(function (b) { return b.date < today; }).reverse();
    var html = "";
    var groups = [];
    upcoming.forEach(function (b) {
      var g = groups[groups.length - 1];
      if (!g || g.date !== b.date) groups.push(g = { date: b.date, items: [] });
      g.items.push(b);
    });
    groups.forEach(function (g) {
      html += '<section class="day-group' + (g.date === today ? " is-today" : "") + '">' +
        '<h3 class="day-head"><span>' + dayTitle(g.date) + '</span><span class="day-n">' + g.items.length + " 筆</span></h3>" +
        g.items.map(card).join("") + "</section>";
    });
    if (past.length) {
      html += '<section class="day-group is-past"><h3 class="day-head"><span>之前的預約</span><span class="day-n">' +
        past.length + " 筆</span></h3>" +
        past.map(function (b) { return '<p class="past-date">' + S.mdw(b.date) + "</p>" + card(b); }).join("") + "</section>";
    }
    $("#list").innerHTML = html;
  }

  function render() {
    renderStats();
    renderRoute();
    renderAlert();
    renderFilters();
    renderList();
  }

  // ---------- 改狀態 ----------
  function advance(id) {
    var b = byId(id);
    if (!b) return;
    var i = S.statusIndex(b.status);
    if (i >= S.STATUSES.length - 1) return;
    var prev = b.status;
    b.status = S.STATUSES[i + 1].id;
    persist();
    render();
    S.toast(b.name + "：改成「" + statusLabel(b.status) + "」", "復原", function () {
      b.status = prev;
      persist();
      render();
    });
  }

  // ---------- 傳 LINE 確認 ----------
  var sheetB = null, lastFocus = null;
  var sheet = $("#sheet");
  function openSheet(id) {
    sheetB = byId(id);
    if (!sheetB) return;
    var b = sheetB, sl = S.slot(b.slot);
    lastFocus = document.activeElement;
    $("#sheetWho").textContent = b.name + "・" + S.serviceLabel(b) + "・" + b.town;
    var keys = [];
    for (var i = 0; i <= C.bookingDays; i++) keys.push(S.addDays(today, i));
    if (keys.indexOf(b.date) < 0) { keys.push(b.date); keys.sort(); }
    $("#cfDate").innerHTML = keys.map(function (k) {
      var rel = S.relDay(k);
      return '<option value="' + k + '"' + (k === b.date ? " selected" : "") + ">" + S.mdw(k) + (rel ? "・" + rel : "") + "</option>";
    }).join("");
    $("#cfTime").value = b.time || sl.defaultTime;
    $("#cfQuick").innerHTML = C.slots.map(function (s) {
      return '<button type="button" class="qt" data-time="' + esc(s.defaultTime) + '">' + esc(s.defaultTime) + "</button>";
    }).join("");
    var mark = $("#cfMark");
    mark.checked = b.status === "new" || b.status === "contacted";
    mark.closest("label").hidden = b.status === "done";
    regen();
    sheet.hidden = false;
    document.body.classList.add("no-scroll");
    $("#cfTime").focus({ preventScroll: true });
  }
  function closeSheet() {
    sheet.hidden = true;
    document.body.classList.remove("no-scroll");
    sheetB = null;
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  function regen() {
    if (!sheetB) return;
    var msg = S.fillTemplate(C.lineConfirmTemplate, {
      "師傅": C.masterName,
      "稱呼": sheetB.name,
      "服務": S.service(sheetB.serviceId).name,
      "日期": S.md($("#cfDate").value),
      "時間": $("#cfTime").value.trim()
    });
    $("#cfMsg").value = msg;
    updateSend();
  }
  function updateSend() { $("#cfSend").href = S.lineShare($("#cfMsg").value); }

  $("#cfDate").addEventListener("change", regen);
  $("#cfTime").addEventListener("input", regen);
  $("#cfMsg").addEventListener("input", updateSend);
  $("#cfQuick").addEventListener("click", function (e) {
    var q = e.target.closest(".qt");
    if (!q) return;
    $("#cfTime").value = q.getAttribute("data-time");
    regen();
  });
  $("#cfSend").addEventListener("click", function () {
    var b = sheetB;
    if (!b) return;
    // 不攔截連結：讓 LINE 照常打開，同時更新這筆預約
    if ($("#cfMark").checked && b.status !== "done") {
      b.status = "scheduled";
      b.date = $("#cfDate").value;
      b.time = $("#cfTime").value.trim();
      // 師傅改成別的時段（例如原本下午、改約晚上 7 點），路線順序跟著調整
      C.slots.forEach(function (s) { if (b.time.indexOf(s.label) === 0) b.slot = s.id; });
      persist();
      render();
      S.toast(b.name + "：已排進 " + S.mdw(b.date) + " 的行程");
    }
    setTimeout(closeSheet, 50);
  });
  $("#cfCopy").addEventListener("click", function () {
    S.copyText($("#cfMsg").value).then(function (ok) { S.toast(ok ? "已複製訊息" : "複製失敗，請手動選取"); });
  });
  $("#cfCancel").addEventListener("click", closeSheet);
  $("#sheetClose").addEventListener("click", closeSheet);
  sheet.addEventListener("click", function (e) { if (e.target === sheet) closeSheet(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !sheet.hidden) closeSheet(); });

  // ---------- 點擊 ----------
  document.addEventListener("click", function (e) {
    var f = e.target.closest("[data-filter]");
    if (f) {
      filter = f.getAttribute("data-filter");
      renderFilters();
      renderList();
      if (!f.classList.contains("filter")) $(".admin-list").scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    var a = e.target.closest("[data-act]");
    if (!a) return;
    var id = a.closest(".bk").getAttribute("data-id");
    if (a.getAttribute("data-act") === "next") advance(id);
    if (a.getAttribute("data-act") === "line") openSheet(id);
  });

  // ---------- 重設 ----------
  $("#resetBtn").addEventListener("click", function () {
    if (!window.confirm("要把示範資料重設回一開始的樣子嗎？\n你在店家網站送出的測試預約也會一起清掉。")) return;
    S.clearAll();
    store = S.ensureSeed(S.load());
    persist();
    filter = "all";
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
    S.toast("已重設示範資料");
  });

  // 同一支手機另一個分頁送出預約時，這裡自動更新
  window.addEventListener("storage", function (e) {
    if (e.key !== C.storageKey) return;
    store = S.ensureSeed(S.load());
    render();
  });

  render();
})();
