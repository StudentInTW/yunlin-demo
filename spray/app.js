/* 農民預約頁 */
(function () {
  'use strict';
  var C = window.HSK_CONFIG, H = window.HSK;
  var $ = function (s) { return document.querySelector(s); };
  var form = $('#bookForm');
  var st = H.getState();
  var minFen = Math.ceil(C.minCharge / C.pricePerFen);

  /* ---------- 套用設定 ---------- */
  H.applyConfig(document);
  document.title = C.shopName + '｜手機預約噴藥' + (C.isDemo ? '（示範版）' : '');
  var tl = String(C.tagline).split('，');
  $('#heroTitle').innerHTML = tl.length > 1 ? H.esc(tl[0]) + '，<br>' + H.esc(tl.slice(1).join('，')) : H.esc(C.tagline);
  $('#townCount').textContent = C.serviceTowns.length;
  $('#perkPrice').textContent = H.money(C.pricePerFen);
  $('#perkHours').textContent = C.confirmWithinHours;
  ['#perkIco1', '#perkIco2', '#perkIco3'].forEach(function (s) { $(s).outerHTML = H.icon('check'); });
  $('#callIco').outerHTML = H.icon('phone');
  $('#doneIco').innerHTML = H.icon('check');
  $('#doneClock').outerHTML = H.icon('clock');
  $('#doneLineIco').outerHTML = H.icon('line');
  $('#doneHours').textContent = C.confirmWithinHours;
  $('#priceHint').innerHTML = '1 甲 = 10 分地，可以填小數，例如 3.5。<br>每分地 ' + H.money(C.pricePerFen) +
    '。<br>未滿 ' + minFen + ' 分地，算 ' + H.money(C.minCharge) + ' 出勤費。';

  $('#cropChips').innerHTML = C.crops.map(function (c) {
    return '<label class="chip"><input type="radio" name="crop" value="' + H.esc(c) + '"><span>' + H.esc(c) + '</span></label>';
  }).join('');
  $('#town').innerHTML = '<option value="">選鄉鎮市</option>' + C.serviceTowns.map(function (t) {
    return '<option value="' + H.esc(t) + '">' + H.esc(t) + '</option>';
  }).join('');
  renderDates();
  if (st.profile) {
    if (st.profile.name) $('#name').value = st.profile.name;
    if (st.profile.contact) $('#contact').value = st.profile.contact;
  }

  /* ---------- 小工具 ---------- */
  function val(name) {
    var el = form.elements[name];
    return el ? String(el.value || '').trim() : '';
  }
  function readArea() {
    var n = parseFloat(H.toHalf($('#area').value).replace(/[^\d.]/g, ''));
    return isFinite(n) && n > 0 ? Math.round(n * 10) / 10 : 0;
  }
  function dayLevel(d) {
    var r = H.dayLoad(st.jobs, d) / H.totalCap();
    return r >= 1 ? 'full' : r >= 0.8 ? 'busy' : 'ok';
  }

  /* ---------- 日期（明天起算） ---------- */
  function renderDates() {
    var cur = form.elements.date ? val('date') : '';
    var T = H.today(), html = '';
    var AV = { ok: '有空', busy: '快滿', full: '很滿' };
    for (var i = 1; i <= C.bookingDaysAhead; i++) {
      var d = H.addDays(T, i), lv = dayLevel(d);
      html += '<label class="date-chip"><input type="radio" name="date" value="' + d + '"' + (d === cur ? ' checked' : '') + '>' +
        '<span class="dc"><span class="dc-rel">' + H.relLabel(d) + '</span><span class="dc-date">' + H.md(d) + '</span>' +
        '<span class="dc-av ' + lv + '">' + AV[lv] + '</span></span></label>';
    }
    $('#dateStrip').innerHTML = html;
  }

  /* ---------- 即時估價 ---------- */
  var lastAmt = '';
  function updateEstimate() {
    var a = readArea(), amt = $('#estAmt'), note = $('#estNote');
    var text = a ? H.money(H.price(a)) : '—';
    amt.textContent = text;
    note.textContent = !a ? '填幾分地就會算' :
      H.isMin(a) ? '未滿 ' + minFen + ' 分地，算出勤費' : H.fen(a) + ' 分地 × ' + H.money(C.pricePerFen);
    if (text !== lastAmt && a) { amt.classList.remove('bump'); void amt.offsetWidth; amt.classList.add('bump'); }
    lastAmt = text;
  }

  /* ---------- 檢查每一步 ---------- */
  var CHECKS = {
    'step-crop': function () { return val('crop') ? '' : '請選一種作物'; },
    'step-area': function () { return readArea() > 0 ? '' : '請填幾分地（數字）'; },
    'step-town': function () { return !val('town') ? '請選鄉鎮市' : val('place').length < 2 ? '請寫一下田在哪裡（地標或地段）' : ''; },
    'step-date': function () { return !val('date') ? '請選哪一天' : !val('slot') ? '請選上午或下午' : ''; },
    'step-chem': function () { return val('chem') ? '' : '請選農藥誰準備'; },
    'step-contact': function () { return !val('name') ? '請留一個稱呼' : val('contact').length < 4 ? '請留電話或 LINE ID' : ''; }
  };
  function refreshSteps(showErr) {
    var first = null, count = 0;
    Object.keys(CHECKS).forEach(function (id) {
      var msg = CHECKS[id](), el = document.getElementById(id), err = el.querySelector('.err');
      el.classList.toggle('ok', !msg);
      if (!msg) { el.classList.remove('invalid'); err.hidden = true; return; }
      if (showErr || el.classList.contains('invalid')) {
        el.classList.add('invalid'); err.textContent = msg; err.hidden = false;
        count++; if (!first) first = el;
      }
    });
    return { first: first, count: count };
  }
  function updateDayWarn() {
    var d = val('date'), w = $('#dayWarn');
    if (d && dayLevel(d) === 'full') {
      w.textContent = H.dateLabel(d) + '預約很多，確認時可能會跟你商量改到隔天。';
      w.hidden = false;
    } else w.hidden = true;
  }

  function onChange() { updateEstimate(); refreshSteps(false); updateDayWarn(); }
  form.addEventListener('input', onChange);
  form.addEventListener('change', onChange);
  $('#area').addEventListener('blur', function () {
    var a = readArea();
    if (this.value && a) this.value = H.fen(a);
  });
  Array.prototype.forEach.call(document.querySelectorAll('.step-btn'), function (b) {
    b.addEventListener('click', function () {
      var a = Math.max(0, Math.round((readArea() + Number(b.getAttribute('data-step'))) * 10) / 10);
      $('#area').value = a ? H.fen(a) : '';
      onChange();
    });
  });

  /* ---------- 送出 ---------- */
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var r = refreshSteps(true);
    if (r.first) {
      r.first.scrollIntoView({ behavior: 'smooth', block: 'center' });
      toast(r.count > 1 ? '還有 ' + r.count + ' 個地方沒填好' : '還有 1 個地方沒填好');
      return;
    }
    st = H.getState(); // 拿最新的（業者頁可能在別的分頁改過）
    var date = val('date');
    var job = {
      id: H.nextId(st.jobs, date), date: date,
      name: val('name'), contact: val('contact'), crop: val('crop'), area: readArea(),
      town: val('town'), place: val('place'), slot: val('slot'), chem: val('chem'),
      status: 'pending', pilot: null, demo: false, createdAt: Date.now()
    };
    st.jobs.push(job);
    st.profile = { name: job.name, contact: job.contact };
    H.save(st);
    showDone(job);
  });

  function farmerMsg(j) {
    return '你好，我要預約無人機噴藥\n' +
      '預約編號：' + j.id + '\n' +
      '作物：' + j.crop + '\n' +
      '面積：' + H.fen(j.area) + ' 分地\n' +
      '地點：' + j.town + '，' + j.place + '\n' +
      '日期：' + H.dateLabel(j.date) + H.slotLabel(j.slot) + '\n' +
      '農藥：' + H.chemLabel(j.chem) + '\n' +
      '估價：' + H.money(H.price(j.area)) + '\n' +
      '稱呼：' + j.name + '\n' +
      '聯絡：' + j.contact;
  }

  function showDone(j) {
    var rows = [
      ['作物', j.crop + '，' + H.fen(j.area) + ' 分地'],
      ['地點', j.town + '，' + j.place],
      ['日期', H.dateLabel(j.date) + H.slotLabel(j.slot)],
      ['農藥', H.chemLabel(j.chem)],
      ['估價', H.money(H.price(j.area)) + (j.chem === 'buy' ? '（藥錢另計）' : '')],
      ['聯絡', j.name + '，' + j.contact]
    ];
    $('#doneId').textContent = j.id;
    $('#doneList').innerHTML = rows.map(function (r) {
      return '<div><dt>' + r[0] + '</dt><dd>' + H.esc(r[1]) + '</dd></div>';
    }).join('');
    $('#doneLine').href = H.lineToShop(farmerMsg(j));
    $('#doneAdmin').href = 'admin.html?date=' + j.date + '&focus=' + encodeURIComponent(j.id);
    form.hidden = true;
    clearTimeout(toastTimer);
    $('#toast').classList.remove('show'); // 先前「還有幾個地方沒填好」的提示不要蓋到 LINE 按鈕
    var done = $('#done');
    done.hidden = false;
    var top = done.getBoundingClientRect().top + window.pageYOffset - 12;
    window.scrollTo(0, Math.max(0, top));
    done.focus({ preventScroll: true });
  }

  $('#again').addEventListener('click', function () {
    var keep = { name: val('name'), contact: val('contact') };
    form.reset();
    $('#name').value = keep.name;
    $('#contact').value = keep.contact;
    st = H.getState();
    renderDates();
    Array.prototype.forEach.call(form.querySelectorAll('.step'), function (s) { s.classList.remove('invalid'); });
    onChange();
    $('#done').hidden = true;
    form.hidden = false;
    var top = form.getBoundingClientRect().top + window.pageYOffset - 12;
    window.scrollTo(0, Math.max(0, top));
  });

  /* ---------- 重設示範資料 ---------- */
  $('#resetBtn').addEventListener('click', function () {
    if (!window.confirm('把資料恢復成一開始的示範內容？你送出的預約會清掉。')) return;
    st = H.resetDemo();
    renderDates();
    onChange();
    toast('已重設示範資料');
  });

  // 業者頁在別的分頁改了資料，日期的「有空／很滿」跟著更新
  window.addEventListener('storage', function (e) {
    if (e.key === C.storageKey) { st = H.getState(); renderDates(); updateDayWarn(); }
  });

  /* ---------- 提示 ---------- */
  var toastTimer;
  function toast(msg) {
    var el = $('#toast');
    el.innerHTML = '<span>' + H.esc(msg) + '</span>';
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2600);
  }

  onChange();
})();
