/* 業者派工台 */
(function () {
  'use strict';
  var C = window.HSK_CONFIG, H = window.HSK;
  var $ = function (s) { return document.querySelector(s); };
  var T = H.today();
  var MAX_WEEK_START = 14;        // 最多往後看到第 3 週（農民可以約 14 天內，加上雨延）
  var COLORS = ['#1d6b43', '#2b67a8', '#a8671a', '#7d4ea3', '#b8423a'];
  var STATUS = {
    pending: ['待確認', 's-pending'], confirmed: ['已確認', 's-ok'],
    done: ['完成', 's-done'], rain: ['雨延', 's-rain']
  };

  var st = H.getState();
  var weekStart = 0;   // 從今天往後第幾天開始顯示
  var sel = T;         // 選到的日期
  var notice = null;   // 自動排程排不下的提示 { date, ids }
  var sheet = null;    // 延期後的通知視窗 { reason, from, ids, prev }
  var focusId = null;  // 從農民頁跳過來時要閃一下的那筆

  /* ---------- 初始化 ---------- */
  H.applyConfig(document);
  document.title = C.shopName + '｜派工台' + (C.isDemo ? '（示範版）' : '');
  $('#pilotCount').textContent = C.pilots.length;
  $('#prevWeek').innerHTML = H.icon('left');
  $('#nextWeek').innerHTML = H.icon('right');
  $('#autoBtn').innerHTML = H.icon('magic') + '自動排程';
  $('#rainBtn').innerHTML = H.icon('rain') + '這天下雨，全部延期';

  (function readParams() {
    var q = new URLSearchParams(window.location.search);
    var d = q.get('date');
    focusId = q.get('focus');
    if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
      var off = H.diffDays(T, d);
      if (off >= 0 && off < MAX_WEEK_START + 7) { sel = d; weekStart = Math.floor(off / 7) * 7; }
    }
  })();

  /* ---------- 計算 ---------- */
  function area(j) { return Number(j.area) || 0; }
  function sumArea(list) { return list.reduce(function (s, j) { return s + area(j); }, 0); }
  function byTime(a, b) {
    if (a.slot !== b.slot) return a.slot === 'am' ? -1 : 1;
    return area(b) - area(a);
  }
  function jobsOn(d) { return st.jobs.filter(function (j) { return j.date === d; }).sort(byTime); }
  function find(id) { for (var i = 0; i < st.jobs.length; i++) if (st.jobs[i].id === id) return st.jobs[i]; return null; }
  function pilot(id) { return H.pilotById(id); }
  function pilotName(id) { var p = pilot(id); return p ? p.name : ''; }
  function cap(id) { return H.pilotCap(pilot(id)); }
  function pilotLoad(id, d, exceptId) {
    return sumArea(st.jobs.filter(function (j) { return j.date === d && j.pilot === id && j.id !== exceptId; }));
  }
  function dayLoad(d) { return H.dayLoad(st.jobs, d); }
  function level(load, capacity) {
    if (load > capacity + 1e-9) return 'over';
    if (load >= capacity * 0.85) return 'busy';
    return 'ok';
  }
  function weekDates() { var a = []; for (var i = 0; i < 7; i++) a.push(H.addDays(T, weekStart + i)); return a; }
  function snapshot() { return JSON.stringify(st.jobs); }
  function isTel(s) { return /^[\d\s()+-]{8,}$/.test(String(s || '')); }

  /* ---------- LINE 訊息 ---------- */
  function msgConfirm(j) {
    var p = pilotName(j.pilot);
    return j.name + '您好，這裡是' + C.shopName + '。\n' +
      '您的噴藥預約確認好了：\n' +
      '・日期：' + H.dateLabel(j.date) + H.slotLabel(j.slot) + '\n' +
      '・地點：' + j.town + '，' + j.place + '\n' +
      '・作物：' + j.crop + ' ' + H.fen(j.area) + ' 分地\n' +
      (p ? '・飛手：' + p + '\n' : '') +
      '・估價：' + H.money(H.price(j.area)) + (j.chem === 'buy' ? '（藥錢另計）' : '（農藥自備）') + '\n' +
      '出發前會再打電話給您，有問題直接回這則訊息就好。\n' +
      '預約編號 ' + j.id;
  }
  function msgRain(j) {
    return j.name + '您好，這裡是' + C.shopName + '。\n' +
      H.dateLabel(j.movedFrom) + '因為下雨不能噴藥，您的預約（' + j.town + ' ' + j.crop + ' ' + H.fen(j.area) + ' 分地）改到：\n' +
      '【' + H.dateLabel(j.date) + H.slotLabel(j.slot) + '】\n' +
      '這天不方便的話，直接回這則訊息跟我們說。\n' +
      '預約編號 ' + j.id;
  }
  function msgFull(j) {
    return j.name + '您好，這裡是' + C.shopName + '。\n' +
      H.dateLabel(j.movedFrom) + '預約太多排不下，想把您的噴藥（' + j.town + ' ' + j.crop + ' ' + H.fen(j.area) + ' 分地）改到：\n' +
      '【' + H.dateLabel(j.date) + H.slotLabel(j.slot) + '】\n' +
      '可以的話回「好」，不方便也跟我們說，我們再調整。\n' +
      '預約編號 ' + j.id;
  }
  function msgFor(j) {
    if (j.movedFrom && !j.notified) return j.moveReason === 'rain' ? msgRain(j) : msgFull(j);
    return msgConfirm(j);
  }
  function msgMoved(j) { return j.moveReason === 'rain' ? msgRain(j) : msgFull(j); }

  /* ---------- 畫面 ---------- */
  function render() { renderStats(); renderChips(); renderDay(); }

  function moneyShort(n) {
    if (n >= 10000) return '<small>NT$</small>' + (Math.round(n / 1000) / 10) + '<small>萬</small>';
    return '<small>NT$</small>' + Math.round(n).toLocaleString('en-US');
  }

  function renderStats() {
    var ds = weekDates(), set = {};
    ds.forEach(function (d) { set[d] = 1; });
    var list = st.jobs.filter(function (j) { return set[j.date]; });
    var m = list.reduce(function (s, j) { return s + H.price(area(j)); }, 0);
    $('#statsTitle').textContent = weekStart === 0 ? '這 7 天' : H.md(ds[0]) + '–' + H.md(ds[6]);
    $('#stCount').innerHTML = list.length + '<small>筆</small>';
    $('#stArea').innerHTML = H.fen(sumArea(list)) + '<small>分地</small>';
    $('#stMoney').innerHTML = moneyShort(m);
    $('#stMoney').title = H.money(m);
  }

  function renderChips() {
    var ds = weekDates(), capT = H.totalCap();
    $('#weekLabel').textContent = H.md(ds[0]) + '–' + H.md(ds[6]);
    $('#prevWeek').disabled = weekStart <= 0;
    $('#nextWeek').disabled = weekStart >= MAX_WEEK_START;
    $('#dayChips').innerHTML = ds.map(function (d) {
      var list = jobsOn(d), load = sumArea(list);
      var lv = list.length ? level(load, capT) : 'none';
      var pct = Math.min(100, load / capT * 100);
      var label = H.dateLabel(d) + '，' + list.length + ' 筆' + (lv === 'over' ? '，超量' : lv === 'busy' ? '，快滿' : '');
      return '<button type="button" class="day-chip lv-' + lv + '" data-date="' + d + '" aria-pressed="' + (d === sel) + '" aria-label="' + label + '">' +
        (lv === 'over' ? '<span class="over-tag" aria-hidden="true">超量</span>' : '') +
        '<span class="dc-rel">' + H.relLabel(d) + '</span>' +
        '<span class="dc-date">' + H.md(d) + '</span>' +
        '<span class="dc-count">' + (list.length ? list.length + ' 筆' : '沒有') + '</span>' +
        '<span class="dc-meter"><i style="width:' + pct.toFixed(1) + '%"></i></span></button>';
    }).join('');
  }

  function centerChip() {
    var box = $('#dayChips'), c = box.querySelector('[aria-pressed="true"]');
    if (!c || box.scrollWidth <= box.clientWidth) return;
    box.scrollLeft = Math.max(0, c.offsetLeft - (box.clientWidth - c.offsetWidth) / 2);
  }

  function renderDay() {
    var list = jobsOn(sel), load = sumArea(list), capT = H.totalCap(), lv = level(load, capT);
    var rel = H.diffDays(T, sel) <= 2 ? '・' + H.relLabel(sel) : '';
    $('#dayTitle').textContent = H.dateLabel(sel) + rel;
    $('#dayLoad').innerHTML = list.length
      ? list.length + ' 筆・已排 <b>' + H.fen(load) + '</b>／' + capT + ' 分地（' + C.pilots.length + ' 位飛手）'
      : '這天還沒有預約';
    var left = capT - load;
    $('#dayPill').innerHTML = !list.length ? '' :
      lv === 'over' ? '<span class="pill pill-red">超量 ' + H.fen(-left) + ' 分地</span>' :
      lv === 'busy' ? '<span class="pill pill-warn">快滿・剩 ' + H.fen(left) + ' 分地</span>' :
      '<span class="pill pill-ok">還能接 ' + H.fen(left) + ' 分地</span>';
    var bar = $('#dayBar');
    bar.className = 'bar ' + (list.length ? lv : '');
    bar.firstChild.style.width = Math.min(100, load / capT * 100).toFixed(1) + '%';
    renderNotice();
    renderBoard(list);
  }

  function renderNotice() {
    var box = $('#notice');
    if (!notice || notice.date !== sel) { box.innerHTML = ''; return; }
    var left = notice.ids.map(find).filter(function (j) { return j && j.date === sel && !j.pilot && j.status !== 'done'; });
    if (!left.length) { notice = null; box.innerHTML = ''; return; }
    box.innerHTML = '<div class="notice">' +
      '<div class="notice-title">已分派 ' + notice.assigned + ' 筆，還有 ' + left.length + ' 筆排不下（共 ' + H.fen(sumArea(left)) + ' 分地）</div>' +
      '<ul>' + left.map(function (j) { return '<li>' + H.esc(j.name) + '：' + H.esc(j.town) + ' ' + H.fen(j.area) + ' 分地</li>'; }).join('') + '</ul>' +
      '<span class="notice-tip">' + C.pilots.length + ' 位飛手這天都排滿了。可以改到別天，或用下拉選單硬排（會超量）。</span>' +
      '<button type="button" class="btn btn-primary btn-sm" id="moveOverflow">把排不下的改到下一個有空的日子</button>' +
      '</div>';
  }

  function renderBoard(list) {
    var un = list.filter(function (j) { return !j.pilot; });
    var html = '<section class="lane lane-un' + (un.length ? '' : ' empty') + '" aria-label="未分派">' +
      '<div class="lane-head"><span class="avatar avatar-un" aria-hidden="true">？</span>' +
      '<div><div class="lane-name">未分派</div><div class="lane-meta">' + (un.length ? un.length + ' 筆・' + H.fen(sumArea(un)) + ' 分地' : '都分派好了') + '</div></div></div>' +
      (un.length ? '<div class="jobs">' + un.map(card).join('') + '</div>'
        : '<div class="lane-empty">' + (list.length ? '這天的工作都有人負責了' : '這天沒有工作') + '</div>') +
      '</section>';
    C.pilots.forEach(function (p, i) {
      var mine = list.filter(function (j) { return j.pilot === p.id; });
      var load = sumArea(mine), c = H.pilotCap(p), lv = level(load, c);
      html += '<section class="lane" aria-label="' + H.esc(p.name) + '">' +
        '<div class="lane-head"><span class="avatar" style="--c:' + COLORS[i % COLORS.length] + '" aria-hidden="true">' + H.esc(p.name.slice(-1)) + '</span>' +
        '<div><div class="lane-name">' + H.esc(p.name) + '</div><div class="lane-meta">' + (mine.length ? mine.length + ' 筆' : '還沒有工作') + '</div></div>' +
        '<div class="lane-load' + (lv === 'over' ? ' over' : '') + '"><b>' + H.fen(load) + '</b>／' + c + ' 分地</div></div>' +
        '<div class="bar ' + (load ? lv : '') + '"><i style="width:' + Math.min(100, load / c * 100).toFixed(1) + '%"></i></div>' +
        (mine.length ? '<div class="jobs">' + mine.map(card).join('') + '</div>' : '<div class="lane-empty">可以接 ' + c + ' 分地</div>') +
        '</section>';
    });
    $('#board').innerHTML = html;
  }

  function card(j) {
    var s = STATUS[j.status] || STATUS.pending;
    var isNew = !j.demo && j.status === 'pending';
    var id = H.esc(j.id);
    var h = '<article class="job st-' + j.status + (j.id === focusId ? ' flash' : '') + '" id="job-' + id + '">' +
      '<div class="job-top"><span class="job-name">' + H.esc(j.name) + '</span>' +
      (isNew ? '<span class="tag-new">新</span>' : '') +
      '<span class="status ' + s[1] + '">' + s[0] + '</span></div>' +
      '<div class="job-main">' + H.esc(j.town) + '・' + H.esc(j.crop) + '・' + H.fen(j.area) + ' 分地</div>' +
      '<div class="job-sub">' + H.slotLabel(j.slot) + '・' + H.money(H.price(j.area)) + '・農藥' + (j.chem === 'buy' ? '代購' : '自備') + '</div>' +
      (j.place ? '<div class="job-place">' + H.icon('pin') + '<span>' + H.esc(j.place) + '</span></div>' : '') +
      '<div class="job-id">' + id + '・' + H.esc(j.contact) + '</div>';
    if (j.movedFrom) {
      h += '<div class="job-moved">' + (j.moveReason === 'rain' ? H.icon('rain') + '雨延' : '改期') +
        '：原本 ' + H.dateLabel(j.movedFrom) + (j.notified ? '・已通知' : '・還沒通知') + '</div>';
    }
    if (j.status === 'done') {
      h += '<div class="job-donerow"><span>' + H.icon('check') + (j.pilot ? pilotName(j.pilot) + ' 噴完了' : '噴完了') + '</span>' +
        '<button type="button" class="btn-text" data-act="undone" data-id="' + id + '">改回未完成</button></div>';
      return h + '</article>';
    }
    var opts = '<option value="">' + (j.pilot ? '改回未分派' : '選飛手') + '</option>' + C.pilots.map(function (p) {
      var left = H.pilotCap(p) - pilotLoad(p.id, j.date, j.id);
      var tip = left >= area(j) ? '剩 ' + H.fen(left) : left > 0 ? '只剩 ' + H.fen(left) : '已滿';
      return '<option value="' + H.esc(p.id) + '"' + (j.pilot === p.id ? ' selected' : '') + '>' + H.esc(p.name) + '（' + tip + '）</option>';
    }).join('');
    var confirmed = j.status === 'confirmed';
    h += '<div class="job-actions">' +
      '<label class="assign"><span class="assign-label">' + (j.pilot ? '飛手' : '分派給') + '</span>' +
      '<span class="select-wrap"><select data-act="assign" data-id="' + id + '" aria-label="' + H.esc(j.name) + ' 分派給哪位飛手">' + opts + '</select></span></label>' +
      '<div class="job-btns">' +
      '<a class="btn btn-sm ' + (confirmed ? 'btn-ghost btn-resend' : 'btn-line') + '" data-act="confirm" data-id="' + id + '" href="' + H.esc(H.lineShare(msgFor(j))) + '" target="_blank" rel="noopener">' +
      (confirmed ? H.icon('line') + '再傳一次 LINE' : H.icon('line') + '確認並傳 LINE') + '</a>' +
      '<button type="button" class="btn btn-ghost btn-sm btn-done" data-act="done" data-id="' + id + '">' + H.icon('check') + '完成</button>' +
      (isTel(j.contact) ? '<a class="btn btn-ghost btn-sm tel-btn" href="tel:' + H.esc(String(j.contact).replace(/[^\d+]/g, '')) + '" aria-label="打電話給' + H.esc(j.name) + '">' + H.icon('phone') + '</a>' : '') +
      '</div></div>';
    return h + '</article>';
  }

  /* ---------- 自動排程 ----------
     1. 同一鄉鎮的工作先湊成一組，整組給同一位飛手（優先給當天已經在那個鄉鎮的人）
     2. 整組塞不下就一筆一筆給，挑剩最多容量的飛手
     3. 誰都塞不下的留在未分派 */
  function autoSchedule(d) {
    var un = st.jobs.filter(function (j) { return j.date === d && !j.pilot && j.status !== 'done'; });
    if (!un.length) return null;
    var rem = {}, towns = {};
    C.pilots.forEach(function (p) {
      rem[p.id] = H.pilotCap(p) - pilotLoad(p.id, d);
      towns[p.id] = {};
      st.jobs.forEach(function (j) { if (j.date === d && j.pilot === p.id) towns[p.id][j.town] = 1; });
    });
    var groups = {};
    un.forEach(function (j) { (groups[j.town] = groups[j.town] || []).push(j); });
    var glist = Object.keys(groups).map(function (t) {
      var js = groups[t].sort(function (a, b) { return area(b) - area(a); });
      return { town: t, jobs: js, total: sumArea(js) };
    }).sort(function (a, b) { return b.total - a.total; });

    function pick(town, need) {
      var ok = C.pilots.map(function (p) { return p.id; }).filter(function (id) { return rem[id] + 1e-9 >= need; });
      if (!ok.length) return null;
      var same = ok.filter(function (id) { return towns[id][town]; });
      var pool = same.length ? same : ok;
      return pool.sort(function (a, b) { return rem[b] - rem[a]; })[0];
    }
    var assigned = 0, overflow = [];
    function give(j, id) { j.pilot = id; rem[id] -= area(j); towns[id][j.town] = 1; assigned++; }
    glist.forEach(function (g) {
      var id = pick(g.town, g.total);
      if (id) { g.jobs.forEach(function (j) { give(j, id); }); return; }
      g.jobs.forEach(function (j) {
        var one = pick(g.town, area(j));
        if (one) give(j, one); else overflow.push(j);
      });
    });
    return { assigned: assigned, overflow: overflow };
  }

  /* ---------- 改到下一個有空的日子（下雨、排不下都用這個） ---------- */
  function free(id, d) { return cap(id) - pilotLoad(id, d); }
  // 那天有空＝總量放得下，而且至少有一位飛手自己排得下這筆
  function hasRoom(d, need) {
    if (dayLoad(d) + need > H.totalCap() + 1e-9) return false;
    return C.pilots.some(function (p) { return free(p.id, d) + 1e-9 >= need; });
  }
  function bestPilot(d, j) {
    var ok = C.pilots.filter(function (p) { return free(p.id, d) + 1e-9 >= area(j); });
    if (!ok.length) return null;
    var same = ok.filter(function (p) {
      return st.jobs.some(function (x) { return x.date === d && x.pilot === p.id && x.town === j.town; });
    });
    return (same.length ? same : ok).sort(function (a, b) { return free(b.id, d) - free(a.id, d); })[0].id;
  }
  function moveJobs(from, list, reason) {
    list.slice().sort(byTime).forEach(function (j) {
      var nd = null;
      for (var i = 1; i <= 60; i++) {
        var d = H.addDays(from, i);
        if (hasRoom(d, area(j))) { nd = d; break; }
      }
      if (!nd) nd = H.addDays(from, 1);
      // 原本的飛手新日子排得下就繼續給他；排不下就換一位有空的（原本沒分派的維持未分派）
      if (j.pilot && free(j.pilot, nd) + 1e-9 < area(j)) j.pilot = bestPilot(nd, j);
      j.movedFrom = from;
      j.moveReason = reason;
      j.date = nd;
      j.notified = false;
      j.status = reason === 'rain' ? 'rain' : 'pending';
    });
    return list;
  }

  /* ---------- 延期後的通知視窗 ---------- */
  function openSheet(reason, from, moved, prev) {
    sheet = { reason: reason, from: from, ids: moved.map(function (j) { return j.id; }), prev: prev };
    hideToast(); // 提示的「復原」會蓋在視窗按鈕上，先收起來
    document.body.classList.add('sheet-open');
    renderSheet();
    var el = document.querySelector('.sheet');
    if (el) el.focus();
  }
  function closeSheet() {
    sheet = null;
    document.body.classList.remove('sheet-open');
    $('#sheetRoot').innerHTML = '';
  }
  function renderSheet() {
    if (!sheet) { $('#sheetRoot').innerHTML = ''; return; }
    var jobs = sheet.ids.map(find).filter(Boolean);
    var rain = sheet.reason === 'rain';
    var sent = jobs.filter(function (j) { return j.notified; }).length;
    var title = (rain ? '已延期 ' : '已改期 ') + jobs.length + ' 筆';
    var sub = rain
      ? H.dateLabel(sheet.from) + '下雨，還沒噴的都移到下一個有空的日子。接著一個一個傳 LINE 通知農民：'
      : H.dateLabel(sheet.from) + '排不下的，移到下一個有空的日子。傳 LINE 問農民可不可以：';
    var rows = jobs.map(function (j) {
      var p = pilotName(j.pilot);
      return '<div class="mv">' +
        '<div class="mv-info"><div class="mv-name">' + H.esc(j.name) + (p ? '<span class="mv-pilot">' + H.esc(p) + '</span>' : '') + '</div>' +
        '<div class="mv-what">' + H.esc(j.town) + '・' + H.esc(j.crop) + ' ' + H.fen(j.area) + ' 分地</div>' +
        '<div class="mv-date">改到 ' + H.dateLabel(j.date) + H.slotLabel(j.slot) + '</div></div>' +
        '<a class="btn btn-sm ' + (j.notified ? 'btn-ghost' : 'btn-line') + '" data-notify="' + H.esc(j.id) + '" href="' + H.esc(H.lineShare(msgMoved(j))) + '" target="_blank" rel="noopener">' +
        (j.notified ? H.icon('check') + '已傳' : H.icon('line') + '傳 LINE 通知') + '</a></div>';
    }).join('');
    $('#sheetRoot').innerHTML =
      '<div class="sheet-back" data-sheet="back">' +
      '<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheetTitle" tabindex="-1">' +
      '<div class="sheet-head"><span class="sheet-ico' + (rain ? '' : ' full') + '">' + H.icon(rain ? 'rain' : 'clock') + '</span>' +
      '<div><div class="sheet-title" id="sheetTitle">' + title + '</div><div class="sheet-sub">' + sub + '</div></div>' +
      '<button type="button" class="icon-btn sheet-x" data-sheet="close" aria-label="關閉">' + H.icon('close') + '</button></div>' +
      '<div class="sheet-progress"><span>已通知 ' + sent + '／' + jobs.length + '</span><div class="bar"><i style="width:' + (jobs.length ? sent / jobs.length * 100 : 0) + '%"></i></div></div>' +
      '<div class="sheet-body">' + rows + '</div>' +
      '<div class="sheet-foot"><button type="button" class="btn btn-ghost" data-sheet="undo">復原' + (rain ? '延期' : '改期') + '</button>' +
      '<button type="button" class="btn btn-primary" data-sheet="close">' + (sent === jobs.length ? '都通知好了' : '先這樣') + '</button></div>' +
      '</div></div>';
  }

  /* ---------- 存檔與復原 ---------- */
  function commit() { H.save(st); render(); }
  function restore(snap) { st.jobs = JSON.parse(snap); notice = null; closeSheet(); commit(); }

  var toastTimer;
  function toast(msg, undoSnap) {
    var el = $('#toast');
    el.innerHTML = '<span>' + H.esc(msg) + '</span>' + (undoSnap ? '<button type="button">復原</button>' : '');
    el.classList.add('show');
    if (undoSnap) {
      el.querySelector('button').onclick = function () { restore(undoSnap); toast('已復原'); };
    }
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, undoSnap ? 6000 : 2600);
  }
  function hideToast() {
    clearTimeout(toastTimer);
    var el = $('#toast');
    el.classList.remove('show');
    el.innerHTML = '';
  }

  /* ---------- 事件 ---------- */
  $('#dayChips').addEventListener('click', function (e) {
    var b = e.target.closest('[data-date]');
    if (!b) return;
    sel = b.getAttribute('data-date');
    render();
  });
  $('#prevWeek').addEventListener('click', function () {
    weekStart = Math.max(0, weekStart - 7); sel = H.addDays(T, weekStart); render(); centerChip();
  });
  $('#nextWeek').addEventListener('click', function () {
    weekStart = Math.min(MAX_WEEK_START, weekStart + 7); sel = H.addDays(T, weekStart); render(); centerChip();
  });

  $('#autoBtn').addEventListener('click', function () {
    var prev = snapshot();
    var res = autoSchedule(sel);
    if (!res) { toast('這天沒有要分派的工作'); return; }
    notice = res.overflow.length ? { date: sel, assigned: res.assigned, ids: res.overflow.map(function (j) { return j.id; }) } : null;
    commit();
    toast(res.overflow.length
      ? '已分派 ' + res.assigned + ' 筆，' + res.overflow.length + ' 筆排不下'
      : '已分派 ' + res.assigned + ' 筆，都排得下', prev);
  });

  $('#rainBtn').addEventListener('click', function () {
    var list = st.jobs.filter(function (j) { return j.date === sel && j.status !== 'done'; });
    if (!list.length) { toast('這天沒有還沒噴的工作'); return; }
    var prev = snapshot(), from = sel;
    var moved = moveJobs(from, list, 'rain');
    notice = null;
    commit();
    openSheet('rain', from, moved, prev);
  });

  $('#notice').addEventListener('click', function (e) {
    if (!e.target.closest('#moveOverflow') || !notice) return;
    var from = notice.date;
    var list = notice.ids.map(find).filter(function (j) { return j && j.date === from && !j.pilot && j.status !== 'done'; });
    if (!list.length) return;
    var prev = snapshot();
    var moved = moveJobs(from, list, 'full');
    notice = null;
    commit();
    openSheet('full', from, moved, prev);
  });

  $('#board').addEventListener('change', function (e) {
    var el = e.target.closest('select[data-act="assign"]');
    if (!el) return;
    var j = find(el.getAttribute('data-id'));
    if (!j) return;
    var prev = snapshot(), id = el.value || null;
    j.pilot = id;
    commit();
    if (!id) { toast(j.name + ' 改回未分派', prev); return; }
    var over = pilotLoad(id, j.date) - cap(id);
    toast(over > 0 ? pilotName(id) + '這天超量 ' + H.fen(over) + ' 分地' : j.name + ' 分派給' + pilotName(id), prev);
  });

  $('#board').addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el || el.tagName === 'SELECT') return;
    var j = find(el.getAttribute('data-id'));
    if (!j) return;
    var act = el.getAttribute('data-act'), prev = snapshot();
    if (act === 'confirm') {
      // 不擋連結：LINE 照常打開，這邊只更新狀態
      var wasConfirmed = j.status === 'confirmed';
      j.status = 'confirmed';
      j.notified = true;
      H.save(st);
      setTimeout(render, 80);
      if (!wasConfirmed) toast(j.name + ' 已確認', prev);
    } else if (act === 'done') {
      j.status = 'done';
      commit();
      toast(j.name + ' 噴完了', prev);
    } else if (act === 'undone') {
      j.status = 'confirmed';
      commit();
    }
  });

  $('#sheetRoot').addEventListener('click', function (e) {
    var n = e.target.closest('[data-notify]');
    if (n) {
      var j = find(n.getAttribute('data-notify'));
      if (j) { j.notified = true; H.save(st); setTimeout(function () { renderSheet(); render(); }, 80); }
      return;
    }
    var a = e.target.closest('[data-sheet]');
    if (!a) return;
    var act = a.getAttribute('data-sheet');
    if (act === 'back' && e.target !== a) return; // 點到視窗裡面不算
    if (act === 'undo') { var snap = sheet && sheet.prev; if (snap) { restore(snap); toast('已復原'); } return; }
    closeSheet();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && sheet) closeSheet(); });

  var resetBtn = $('#resetBtn');
  if (resetBtn) resetBtn.addEventListener('click', function () {
    if (!window.confirm('把資料恢復成一開始的示範內容？新增的預約和分派都會清掉。')) return;
    st = H.resetDemo();
    notice = null; closeSheet(); weekStart = 0; sel = T;
    render(); centerChip();
    toast('已重設示範資料');
  });

  // 農民頁在別的分頁送出預約，這裡馬上更新
  window.addEventListener('storage', function (e) {
    if (e.key === C.storageKey) { st = H.getState(); render(); renderSheet(); }
  });

  /* ---------- 開始 ---------- */
  render();
  centerChip();
  if (focusId) {
    var el = document.getElementById('job-' + focusId);
    if (el) setTimeout(function () { el.scrollIntoView({ block: 'center' }); }, 60);
    setTimeout(function () { focusId = null; }, 4000);
  }
})();
