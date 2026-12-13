/* 店家網站（index.html）：把 config.js 的內容畫到頁面上，處理預約表單。 */
(function () {
  "use strict";
  var S = window.Shop, C = S.C, esc = S.esc, icon = S.icon;
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  // ---------- 1. 文字、電話、示範標籤 ----------
  $$("[data-bind]").forEach(function (el) {
    var v = C[el.getAttribute("data-bind")];
    if (v != null && v !== "") el.textContent = v;
  });
  $$("[data-tel]").forEach(function (a) { a.href = S.telHref(C.phone); });
  if (!C.isDemo) $$("[data-demo]").forEach(function (el) { el.remove(); });

  // ---------- 2. 服務區域 ----------
  $("#heroAreas").innerHTML = C.areas.map(function (a) { return "<li>" + esc(a) + "</li>"; }).join("");
  $("#areasText").textContent = "雲林縣 " + C.areas.join("、");

  // ---------- 3. 你遇到哪個問題 ----------
  $("#problemGrid").innerHTML = C.problems.map(function (p) {
    return '<button type="button" class="problem" data-pick="' + esc(p.service) + '">' +
      '<span class="problem-ico">' + icon(p.icon) + "</span>" +
      '<span class="problem-label">' + esc(p.label) + "</span>" +
      icon("arrow", "problem-go") + "</button>";
  }).join("");

  // ---------- 4. 服務項目卡片 ----------
  var groupIcon = { aircon: "snow", plumbing: "drop" };
  $("#serviceGroups").innerHTML = Object.keys(C.groups).map(function (g) {
    var items = C.services.filter(function (s) { return s.group === g; });
    if (!items.length) return "";
    return '<div class="svc-group svc-' + esc(g) + '">' +
      '<h3 class="svc-group-title">' + icon(groupIcon[g] || "tool") + esc(C.groups[g]) + "</h3>" +
      '<div class="svc-grid">' + items.map(function (s) {
        return '<article class="svc-card">' +
          '<div class="svc-head"><span class="svc-ico">' + icon(s.icon) + "</span>" +
          "<h4>" + esc(s.name) + "</h4></div>" +
          '<p class="svc-desc">' + esc(s.desc) + "</p>" +
          '<div class="svc-foot"><div class="svc-price"><p><strong>' + esc(s.price) + "</strong>" +
          (s.unit ? "<span>" + esc(s.unit) + "</span>" : "") + "</p>" +
          '<p class="svc-note">' + esc(s.note || C.priceNote) + "</p></div>" +
          '<button type="button" class="svc-book" data-pick="' + esc(s.id) + '">預約' + icon("arrow") + "</button></div>" +
          "</article>";
      }).join("") + "</div></div>";
  }).join("");

  // ---------- 5. 為什麼找我們 ----------
  $("#promiseGrid").innerHTML = C.promises.map(function (p) {
    return '<div class="promise"><span class="promise-ico">' + icon(p.icon) + "</span>" +
      "<div><h3>" + esc(p.title) + "</h3><p>" + esc(p.text) + "</p></div></div>";
  }).join("");

  // ---------- 6. 評價佔位 ----------
  var fiveStars = [0, 1, 2, 3, 4].map(function () { return icon("star"); }).join("");
  $("#ratingStars").innerHTML = fiveStars;
  $("#reviewGrid").innerHTML = [62, 48, 70].map(function (w) {
    return '<article class="review-ph" aria-label="評價佔位">' +
      '<div class="ph-head"><span class="ph-avatar">' + icon("user") + "</span>" +
      '<span class="ph-lines"><i style="width:' + (w - 20) + '%"></i><i style="width:30%"></i></span></div>' +
      '<div class="ph-stars">' + fiveStars + "</div>" +
      '<div class="ph-body"><i></i><i></i><i style="width:' + w + '%"></i></div>' +
      '<p class="ph-caption">這裡放 Google 地圖真實評價</p>' +
      "</article>";
  }).join("");

  // ---------- 7. 常見問題 ----------
  $("#faqList").innerHTML = C.faqs.map(function (f, i) {
    return '<details class="faq-item" name="faq"' + (i === 0 ? " open" : "") + ">" +
      "<summary><span>" + esc(f.q) + "</span>" + icon("chev", "faq-chev") + "</summary>" +
      '<div class="faq-a"><p>' + esc(f.a) + "</p></div></details>";
  }).join("");

  // ---------- 8. 頁尾：營業時間、LINE ----------
  $("#hoursList").innerHTML = C.hours.map(function (h) {
    return "<li><span>" + esc(h.days) + "</span><strong>" + esc(h.time) + "</strong></li>";
  }).join("");
  var lineFriend = $("#lineFriend");
  if (S.oaId()) {
    lineFriend.href = S.lineAddFriend();
    $("#lineFriendText").textContent = "加 LINE 好友";
  } else {
    lineFriend.href = S.lineShare(C.shopName + "｜" + C.tagline + "\n電話 " + C.phone + "\n" + location.href.split("#")[0]);
    $("#lineFriendText").textContent = "用 LINE 分享這間店";
  }

  // ---------- 9. 預約表單 ----------
  var form = $("#bookForm");
  var units = 1;

  // 服務類型
  var formServices = C.services.concat([S.OTHER]);
  $("#serviceTiles").innerHTML = formServices.map(function (s) {
    return '<label class="tile"><input type="radio" name="service" value="' + esc(s.id) + '">' +
      '<span class="tile-in">' + icon(s.icon) + "<span>" + esc(s.name) + "</span></span></label>";
  }).join("");

  // 鄉鎮
  $("#townSelect").insertAdjacentHTML("beforeend",
    C.areas.map(function (a) { return '<option value="' + esc(a) + '">' + esc(a) + "</option>"; }).join("") +
    '<option value="其他地區">其他地區（請在地址註明）</option>');

  // 日期：明天起 bookingDays 天
  var today = S.todayKey();
  var dateHtml = "";
  for (var i = 1; i <= C.bookingDays; i++) {
    var k = S.addDays(today, i);
    var closed = (C.closedWeekdays || []).indexOf(S.parseKey(k).getDay()) >= 0;
    var rel = S.relDay(k);
    dateHtml += '<label class="date-chip' + (closed ? " is-closed" : "") + '">' +
      '<input type="radio" name="date" value="' + k + '"' + (closed ? " disabled" : "") + ">" +
      '<span class="date-in"><span class="d-wd">週' + S.weekday(k) + "</span>" +
      '<span class="d-md">' + S.md(k) + "</span>" +
      '<span class="d-sub">' + (closed ? "公休" : rel) + "</span></span></label>";
  }
  $("#dateChips").innerHTML = dateHtml;

  // 時段
  $("#slotTiles").innerHTML = C.slots.map(function (s) {
    return '<label class="tile tile-slot"><input type="radio" name="slot" value="' + esc(s.id) + '">' +
      '<span class="tile-in"><strong>' + esc(s.label) + "</strong><span>" + esc(s.range) + "</span></span></label>";
  }).join("");

  function currentService() {
    var r = form.querySelector('input[name="service"]:checked');
    return r ? S.service(r.value) : null;
  }
  function syncUnits() {
    var s = currentService();
    $("#unitsRow").hidden = !(s && s.askUnits);
    $("#unitsOut").textContent = units;
  }
  form.addEventListener("change", function (e) {
    if (e.target.name === "service") syncUnits();
    if (e.target.name) setErr(e.target.name, "");
  });
  form.addEventListener("input", function (e) {
    if (e.target.name === "name" || e.target.name === "phone") setErr(e.target.name, "");
  });
  $$(".step-btn").forEach(function (b) {
    b.addEventListener("click", function () {
      units = Math.max(1, Math.min(20, units + Number(b.getAttribute("data-step"))));
      syncUnits();
    });
  });

  // 從問題按鈕、服務卡片、網址 ?service= 帶入服務
  function pickService(id, scroll) {
    var r = null;
    $$('input[name="service"]', form).forEach(function (x) { if (x.value === id) r = x; });
    if (!r) return;
    showForm();
    r.checked = true;
    syncUnits();
    setErr("service", "");
    if (scroll) {
      $("#booking").scrollIntoView({ behavior: "smooth", block: "start" });
      S.toast("已幫你選好：" + S.service(id).name);
    }
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-pick]");
    if (b) pickService(b.getAttribute("data-pick"), true);
  });
  var qs = new URLSearchParams(location.search).get("service");
  if (qs) pickService(qs, false);

  // 驗證
  function setErr(name, msg) {
    var p = form.querySelector('[data-err="' + name + '"]');
    if (p) p.textContent = msg;
    var f = form.querySelector('[name="' + name + '"]');
    if (f && f.type !== "radio") f.setAttribute("aria-invalid", msg ? "true" : "false");
  }
  function normPhone(p) { return String(p).replace(/[\s\-()（）]/g, ""); }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var fd = new FormData(form);
    var data = {
      serviceId: fd.get("service") || "",
      town: fd.get("town") || "",
      address: String(fd.get("address") || "").trim(),
      date: fd.get("date") || "",
      slot: fd.get("slot") || "",
      note: String(fd.get("note") || "").trim(),
      name: String(fd.get("name") || "").trim(),
      phone: String(fd.get("phone") || "").trim()
    };
    var errs = {};
    if (!data.serviceId) errs.service = "請選一個服務項目。";
    if (!data.town) errs.town = "請選鄉鎮，師傅才知道要排哪一天過去。";
    if (!data.date) errs.date = "請選希望的日期。";
    if (!data.slot) errs.slot = "請選上午、下午或晚上。";
    if (!data.name) errs.name = "請留一個稱呼，例如「王先生」。";
    if (!data.phone) errs.phone = "請留電話，師傅才聯絡得到你。";
    else if (!/^0\d{8,9}$/.test(normPhone(data.phone))) errs.phone = "電話好像不太對，手機是 09 開頭共 10 碼。";

    ["service", "town", "date", "slot", "name", "phone"].forEach(function (k) { setErr(k, errs[k] || ""); });
    var firstErr = Object.keys(errs)[0];
    if (firstErr) {
      var el = form.querySelector('[data-err="' + firstErr + '"]');
      var target = el.closest("fieldset") || el;
      target.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (S.service(data.serviceId).askUnits) data.units = units;

    var res = S.addBooking(data);
    showDone(res.booking, res.saved);
  });

  // 確認畫面
  function showDone(b, saved) {
    var msg = S.bookingMessage(b);
    var sl = S.slot(b.slot);
    $("#doneLine").href = S.lineToShop(msg);
    var rows = [
      ["服務", S.serviceLabel(b)],
      ["地區", b.town + (b.address ? "　" + b.address : "")],
      ["時間", S.mdw(b.date) + " " + sl.label + "（" + sl.range + "）"],
      ["稱呼", b.name],
      ["電話", b.phone],
      ["編號", b.code]
    ];
    if (b.note) rows.splice(3, 0, ["狀況", b.note]);
    $("#doneSummary").innerHTML = rows.map(function (r) {
      return "<div><dt>" + esc(r[0]) + "</dt><dd>" + esc(r[1]) + "</dd></div>";
    }).join("");
    $("#doneCopy").onclick = function () {
      S.copyText(msg).then(function (ok) { S.toast(ok ? "已複製，可以貼到 LINE 或簡訊" : "複製失敗，請手動選取文字"); });
    };
    form.hidden = true;
    var done = $("#bookDone");
    done.hidden = false;
    done.scrollIntoView({ behavior: "smooth", block: "start" });
    done.focus({ preventScroll: true });
    if (!saved) S.toast("這個瀏覽器不能存資料（可能是無痕模式），後台會看不到這筆。");
  }
  function showForm() {
    if (!form.hidden) return;
    form.hidden = false;
    $("#bookDone").hidden = true;
  }
  $("#doneAgain").addEventListener("click", function () {
    form.reset();
    units = 1;
    syncUnits();
    showForm();
    $("#booking").scrollIntoView({ behavior: "smooth", block: "start" });
  });

  // ---------- 10. 圖示、維護提醒 ----------
  S.hydrateIcons();

  // 開發用：提醒 index.html 的 JSON-LD 跟 config.js 不一致（只在 console 顯示）
  try {
    var ld = JSON.parse($('script[type="application/ld+json"]').textContent);
    var digits = function (p) { return String(p).replace(/\D/g, "").replace(/^886/, "0"); };
    if (ld.name !== C.shopName) console.warn("[SEO] JSON-LD 的店名和 config.js 不一樣：", ld.name, "≠", C.shopName);
    if (digits(ld.telephone) !== digits(C.phone)) console.warn("[SEO] JSON-LD 的電話和 config.js 不一樣：", ld.telephone, "≠", C.phone);
  } catch (err) { console.warn("[SEO] JSON-LD 讀不到或格式錯誤", err); }
})();
