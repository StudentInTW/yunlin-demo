/*
 * 共用工具：日期、價錢、資料儲存、LINE 連結、示範資料
 * 兩個頁面（index.html、admin.html）都會載入這個檔案。
 * 正式版要把資料改存雲端時，主要改這裡的 getState / save。
 */
(function () {
  'use strict';
  var C = window.HSK_CONFIG;
  var WEEK = '日一二三四五六';

  /* ---------- 日期 ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parse(s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function today() { return iso(new Date()); }
  function addDays(s, n) { var d = parse(s); d.setDate(d.getDate() + n); return iso(d); }
  function diffDays(a, b) { return Math.round((parse(b) - parse(a)) / 86400000); }
  function md(s) { var d = parse(s); return (d.getMonth() + 1) + '/' + d.getDate(); }
  function weekday(s) { return WEEK.charAt(parse(s).getDay()); }
  function dateLabel(s) { return md(s) + '（' + weekday(s) + '）'; }
  function relLabel(s) {
    var n = diffDays(today(), s);
    if (n === 0) return '今天';
    if (n === 1) return '明天';
    if (n === 2) return '後天';
    return '週' + weekday(s);
  }

  /* ---------- 價錢與文字 ---------- */
  function price(area) {
    var a = Number(area) || 0;
    if (a <= 0) return 0;
    return Math.max(Math.round(a * C.pricePerFen), C.minCharge);
  }
  function isMin(area) { var a = Number(area) || 0; return a > 0 && a * C.pricePerFen < C.minCharge; }
  function money(n) { return 'NT$' + Math.round(n).toLocaleString('en-US'); }
  function fen(n) { return String(Math.round((Number(n) || 0) * 10) / 10); }
  function slotLabel(s) { return s === 'am' ? '上午' : '下午'; }
  function chemLabel(c) { return c === 'buy' ? '請你們代購' : '自己準備'; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  // 全形數字、全形小數點 → 半形（注音輸入法常打出全形）
  function toHalf(s) {
    return String(s || '').replace(/[０-９．]/g, function (ch) {
      return String.fromCharCode(ch.charCodeAt(0) - 0xFEE0);
    });
  }

  /* ---------- 飛手與容量 ---------- */
  function pilotById(id) {
    for (var i = 0; i < C.pilots.length; i++) if (C.pilots[i].id === id) return C.pilots[i];
    return null;
  }
  function pilotCap(p) { return (p && p.capacity) || C.dailyCapacityPerPilot; }
  function totalCap() { return C.pilots.reduce(function (s, p) { return s + pilotCap(p); }, 0); }
  function dayLoad(jobs, d) {
    return jobs.reduce(function (s, j) { return j.date === d ? s + (Number(j.area) || 0) : s; }, 0);
  }

  /* ---------- LINE 連結 ---------- */
  // 農民 → 店家：有官方帳號 ID 就直接開對話，沒有就用分享
  function lineToShop(text) {
    if (C.lineOaId) {
      return 'https://line.me/R/oaMessage/' + encodeURIComponent(C.lineOaId) + '/?' + encodeURIComponent(text);
    }
    return lineShare(text);
  }
  // 店家 → 農民：打開 LINE 分享，選農民的聊天室送出
  function lineShare(text) { return 'https://line.me/R/share?text=' + encodeURIComponent(text); }

  /* ---------- 預約編號：HS-MMDD-NN（MMDD＝預約日期，NN＝當天第幾筆） ---------- */
  function nextId(jobs, date) {
    var d = parse(date);
    var head = C.bookingIdPrefix + '-' + pad(d.getMonth() + 1) + pad(d.getDate()) + '-';
    var max = 0;
    jobs.forEach(function (j) {
      if (j.id && j.id.indexOf(head) === 0) {
        var n = parseInt(j.id.slice(head.length), 10);
        if (n > max) max = n;
      }
    });
    return head + pad(max + 1);
  }

  /* ---------- 示範資料（日期以「今天」往後算） ----------
     [第幾天, 稱呼, 聯絡, 作物, 分地, 鄉鎮, 位置, 上午/下午, 藥劑, 狀態, 飛手序號] */
  var SEED = [
    [0, '林先生', '05-000-0201', '水稻', 18, '虎尾鎮', '農會倉庫後面那片', 'am', 'self', 'done', 0],
    [0, '黃太太', 'LINE：huang-garlic', '蒜頭', 12, '元長鄉', '鄉道旁，第二個水門過去', 'pm', 'buy', 'confirmed', 1],
    [1, '陳大哥', '05-000-0202', '水稻', 45, '褒忠鄉', '抽水站對面，三塊相連', 'am', 'self', 'confirmed', 0],
    [1, '張伯', '05-000-0203', '花生', 22, '土庫鎮', '廟口往北，電線桿有綁紅布', 'am', 'self', 'pending', 1],
    [1, '吳小姐', 'LINE：wu-farm88', '蔬菜', 6, '西螺鎮', '大橋下河堤邊的菜園', 'pm', 'buy', 'pending', null],
    [2, '許班長', '05-000-0204', '水稻', 95, '二崙鄉', '國小後面，產銷班 6 戶一起噴', 'am', 'self', 'confirmed', null],
    [2, '蔡阿姨', '05-000-0205', '水稻', 60, '二崙鄉', '產業道路第三條，靠排水溝', 'pm', 'self', 'pending', null],
    [2, '李大哥', 'LINE：lee-corn', '玉米', 110, '虎尾鎮', '高鐵站南邊，代耕的田', 'am', 'buy', 'pending', null],
    [2, '王先生', '05-000-0206', '花生', 85, '元長鄉', '花生加工廠旁邊', 'am', 'self', 'pending', null],
    [2, '鄭先生', '05-000-0207', '蒜頭', 70, '土庫鎮', '舊鐵道旁，鐵皮倉庫後面', 'pm', 'self', 'pending', null],
    [2, '謝太太', '05-000-0208', '水稻', 55, '崙背鄉', '排水溝旁，有藍色水塔', 'pm', 'buy', 'pending', null],
    [3, '劉伯', '05-000-0209', '果樹', 8, '古坑鄉', '山邊柳丁園，路口有招牌', 'am', 'buy', 'pending', null],
    [4, '楊先生', 'LINE：yang-rice', '水稻', 30, '北港鎮', '往口湖的路上，加油站後面', 'am', 'self', 'pending', null],
    [5, '洪大姐', '05-000-0210', '蔬菜', 4, '斗南鎮', '火車站東邊的溫室旁', 'pm', 'buy', 'pending', null]
  ];

  function seedJobs(existing, base) {
    var all = existing.slice(), out = [], now = Date.now();
    SEED.forEach(function (s, i) {
      var date = addDays(base, s[0]);
      var p = s[10] == null ? null : C.pilots[s[10]];
      var j = {
        id: nextId(all, date), date: date, name: s[1], contact: s[2], crop: s[3], area: s[4],
        town: s[5], place: s[6], slot: s[7], chem: s[8], status: s[9], pilot: p ? p.id : null,
        demo: true, createdAt: now - (SEED.length - i) * 3600000
      };
      all.push(j);
      out.push(j);
    });
    return out;
  }

  /* ---------- 儲存（localStorage，讀不到就先放記憶體） ---------- */
  var memory = null;
  function read() {
    try {
      var raw = window.localStorage.getItem(C.storageKey);
      return raw ? JSON.parse(raw) : memory;
    } catch (e) { return memory; }
  }
  function save(st) {
    memory = st;
    try { window.localStorage.setItem(C.storageKey, JSON.stringify(st)); } catch (e) { /* 私密模式等情況 */ }
  }
  function fresh() {
    var t = today();
    return { v: 1, seededOn: t, jobs: C.isDemo ? seedJobs([], t) : [], profile: {} };
  }
  function getState() {
    var st = read();
    if (!st || st.v !== 1 || !Array.isArray(st.jobs)) { st = fresh(); save(st); return st; }
    // 示範資料每天自動換成「從今天起算」，讓 demo 隨時打開都有東西看；自己新增的預約保留
    var t = today();
    if (C.isDemo && st.seededOn !== t) {
      var keep = st.jobs.filter(function (j) { return !j.demo; });
      st.jobs = keep.concat(seedJobs(keep, t));
      st.seededOn = t;
      save(st);
    }
    return st;
  }
  function resetDemo() { var st = fresh(); save(st); return st; }

  /* ---------- 把設定套到頁面 ---------- */
  function applyConfig(root) {
    root = root || document;
    Array.prototype.forEach.call(root.querySelectorAll('[data-cfg]'), function (el) {
      var k = el.getAttribute('data-cfg');
      if (C[k] != null) el.textContent = C[k];
    });
    Array.prototype.forEach.call(root.querySelectorAll('[data-tel]'), function (el) {
      el.setAttribute('href', 'tel:' + String(C.phone).replace(/[^\d+]/g, ''));
    });
    if (!C.isDemo) document.body.classList.add('no-demo');
  }

  /* ---------- 小圖示 ---------- */
  var ICONS = {
    phone: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>',
    line: '<svg class="ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3C6.5 3 2 6.6 2 11c0 3.9 3.5 7.2 8.3 7.9.3.1.8.2.9.5.1.3.1.7 0 1l-.1.9c0 .3-.2 1 .9.5 1.1-.5 5.9-3.5 8-6 1.4-1.6 2-3.2 2-4.8 0-4.4-4.5-8-10-8z"/></svg>',
    pin: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
    rain: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 15a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 7.5a3.8 3.8 0 0 1-.5 7.5H7z"/><path d="M8 18.5l-1 2M12 18.5l-1 2M16 18.5l-1 2"/></svg>',
    check: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    magic: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20L15 9"/><path d="M14 4l1.2 2.8L18 8l-2.8 1.2L14 12l-1.2-2.8L10 8l2.8-1.2z"/><path d="M19 13l.7 1.3L21 15l-1.3.7L19 17l-.7-1.3L17 15l1.3-.7z"/></svg>',
    left: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    right: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
    clock: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    close: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'
  };

  window.HSK = {
    today: today, addDays: addDays, diffDays: diffDays, md: md, weekday: weekday,
    dateLabel: dateLabel, relLabel: relLabel,
    price: price, isMin: isMin, money: money, fen: fen, slotLabel: slotLabel, chemLabel: chemLabel,
    esc: esc, toHalf: toHalf,
    pilotById: pilotById, pilotCap: pilotCap, totalCap: totalCap, dayLoad: dayLoad,
    lineToShop: lineToShop, lineShare: lineShare, nextId: nextId,
    getState: getState, save: save, resetDemo: resetDemo, applyConfig: applyConfig,
    icon: function (name) { return ICONS[name] || ''; }
  };
})();
