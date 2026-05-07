/* =========================================================================
   Эксперимент «Google и прайминг» — онлайн-версия (v2)
   Логика воспроизводит PsychoPy-проект googleprime.psyexp 1-в-1.
   CSV выводится в нативном PsychoPy-формате (149 колонок, разделитель ';').
   ========================================================================= */

const STAGE = document.getElementById('stage');
const INTAKE = document.getElementById('intake');
const FS_WARN = document.getElementById('fs-warn');

// Высота окна = базовая единица PsychoPy 'height'
function H() { return window.innerHeight; }
function W() { return window.innerWidth; }
function pxX(hx) { return W()/2 + hx * H(); }
function pxY(hy) { return H()/2 - hy * H(); }
function pxSize(hs) { return hs * H(); }

/* ============== Глобальные часы эксперимента ============== */
const expClock = (() => {
  let t0 = 0;
  return {
    reset() { t0 = performance.now(); },
    t() { return (performance.now() - t0) / 1000; },  // секунды от старта
  };
})();

/* ============== Состояние ============== */
const STATE = {
  participantId: '',
  gender: '',
  birthdate: '',
  age: '',
  expStartISO: '',
  expStartLabel: '',
  dateLabel: '',
  rows: [],          // строки CSV-выгрузки (объекты с полями = заголовкам)
  conditions: [],
};

/* ============== Парсинг условий из googleprime.csv ============== */
async function loadConditions() {
  const resp = await fetch('googleprime.csv');
  if (!resp.ok) throw new Error('Не удалось загрузить googleprime.csv');
  const text = await resp.text();
  const lines = text.trim().split(/\r?\n/);
  const headers = lines[0].split(',');
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const cells = lines[i].split(',');
    const row = {};
    headers.forEach((h, idx) => { row[h] = (cells[idx] || '').trim(); });
    rows.push(row);
  }
  return rows;
}

/* ============== DOM-слои ============== */
function clearStage() { STAGE.innerHTML = ''; }

function makeText(text, opts = {}) {
  const el = document.createElement('div');
  el.className = 'layer';
  el.textContent = text;
  el.style.color = opts.color || '#000';
  el.style.fontSize = (opts.heightPx || pxSize(0.05)) + 'px';
  el.style.lineHeight = '1.4';
  if (opts.wrap) el.style.maxWidth = opts.wrap + 'px';
  el.style.left = pxX(opts.x || 0) + 'px';
  el.style.top = pxY(opts.y || 0) + 'px';
  el.style.whiteSpace = opts.wrap ? 'normal' : 'pre-line';
  if (opts.id) el.dataset.id = opts.id;
  if (opts.clickable) el.classList.add('clickable');
  STAGE.appendChild(el);
  return el;
}

function makeImage(src, opts = {}) {
  const el = document.createElement('img');
  el.src = 'resources/' + src;
  el.style.position = 'absolute';
  el.style.left = pxX(opts.x || 0) + 'px';
  el.style.top = pxY(opts.y || 0) + 'px';
  el.style.transform = 'translate(-50%, -50%)';
  if (opts.w) el.style.width  = pxSize(opts.w) + 'px';
  if (opts.h) el.style.height = pxSize(opts.h) + 'px';
  el.style.pointerEvents = 'none';
  STAGE.appendChild(el);
  return el;
}

/* Шумовая маска — заменяет PsychoPy GratingComponent */
function makeNoiseMask(opts = {}) {
  const wpx = pxSize(opts.w || 1.8);
  const hpx = pxSize(opts.h || 1.0);
  const c = document.createElement('canvas');
  c.id = 'mask-canvas';
  c.width  = Math.round(wpx);
  c.height = Math.round(hpx);
  c.style.width  = wpx + 'px';
  c.style.height = hpx + 'px';
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(c.width, c.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = Math.random() < 0.5 ? 0 : 255;
    d[i] = d[i+1] = d[i+2] = v;
    d[i+3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  STAGE.appendChild(c);
  return c;
}

/* ============== Слайдер ============== */
function makeSlider(labels, opts = {}) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'slider-wrap';
    wrap.style.left = pxX(opts.x || 0) + 'px';
    wrap.style.top = pxY(opts.y || 0) + 'px';
    wrap.style.transform = 'translate(-50%, -50%)';
    const widthPx = pxSize(opts.w || 1.0);
    wrap.style.width = widthPx + 'px';

    // Масштабирование элементов слайдера от высоты окна
    const labelFontPx = pxSize(0.035);   // ≈ 38 px на FullHD
    const tickHeightPx = pxSize(0.04);   // ≈ 43 px
    const trackHeightPx = pxSize(0.008); // ≈ 9 px
    const markerSizePx = pxSize(0.03);   // ≈ 32 px
    const labelWidthPx = pxSize(0.32);   // ≈ 345 px на FullHD — влезает «скорее не знаю»

    const track = document.createElement('div');
    track.className = 'slider-track';
    track.style.height = trackHeightPx + 'px';
    wrap.appendChild(track);

    const marker = document.createElement('div');
    marker.className = 'slider-marker';
    marker.style.width = markerSizePx + 'px';
    marker.style.height = markerSizePx + 'px';
    marker.style.top = (-markerSizePx/2 + trackHeightPx/2) + 'px';
    track.appendChild(marker);

    const labelsRow = document.createElement('div');
    labelsRow.className = 'slider-labels';
    labelsRow.style.height = (labelFontPx * 2.5) + 'px';
    labelsRow.style.marginTop = (tickHeightPx * 0.6) + 'px';
    wrap.appendChild(labelsRow);

    const N = labels.length;
    for (let i = 0; i < N; i++) {
      const t = N === 1 ? 0.5 : i / (N - 1);
      const tick = document.createElement('div');
      tick.className = 'slider-tick';
      tick.style.left = (t * 100) + '%';
      tick.style.height = tickHeightPx + 'px';
      tick.style.top = (-tickHeightPx/2 + trackHeightPx/2) + 'px';
      tick.style.width = Math.max(2, Math.round(pxSize(0.004))) + 'px';
      track.appendChild(tick);

      const lab = document.createElement('div');
      lab.className = 'slider-label';
      lab.textContent = labels[i];
      lab.style.left = (t * 100) + '%';
      lab.style.fontSize = labelFontPx + 'px';
      lab.style.width = labelWidthPx + 'px';
      labelsRow.appendChild(lab);
    }

    const hit = document.createElement('div');
    hit.className = 'slider-hit';
    hit.style.top = (-tickHeightPx) + 'px';
    hit.style.bottom = (-tickHeightPx) + 'px';
    track.appendChild(hit);

    const startTime = performance.now();
    let chosen = null;

    function pickFromX(clientX) {
      const rect = track.getBoundingClientRect();
      const t = (clientX - rect.left) / rect.width;
      const continuousVal = 1 + t * (N - 1);
      chosen = Math.max(1, Math.min(N, Math.round(continuousVal * 1000) / 1000));
      marker.style.display = 'block';
      const tt = Math.max(0, Math.min(1, (chosen - 1) / (N - 1)));
      marker.style.left = (tt * 100) + '%';
    }

    hit.addEventListener('click', (e) => {
      pickFromX(e.clientX);
      const rt = (performance.now() - startTime) / 1000;
      setTimeout(() => {
        wrap.remove();
        resolve({ value: chosen, rt });
      }, 150);
    });

    STAGE.appendChild(wrap);
  });
}

/* ============== Ожидания ============== */
function waitMs(ms) { return new Promise(r => setTimeout(r, ms)); }
function waitFrames(n) {
  return new Promise(resolve => {
    let i = 0;
    function tick() { i++; if (i >= n) resolve(); else requestAnimationFrame(tick); }
    requestAnimationFrame(tick);
  });
}
// Точное ожидание ≤ N мс. Использует requestAnimationFrame, чтобы не блокировать UI,
// но опирается на performance.now() для замера. Минимальная фактическая задержка —
// 1 кадр монитора (~16.7 мс на 60 Гц, ~6.9 мс на 144 Гц). Это физический предел браузера.
function waitMsExact(ms) {
  return new Promise(resolve => {
    const t0 = performance.now();
    function tick() {
      if (performance.now() - t0 >= ms) resolve();
      else requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  });
}
function waitKey(keys = ['Space']) {
  return new Promise(resolve => {
    function onKey(e) {
      const matched = keys.includes(e.code) || keys.map(k=>k.toLowerCase()).includes(e.key.toLowerCase());
      if (matched) {
        document.removeEventListener('keydown', onKey);
        resolve({ code: e.code, t: expClock.t() });
      }
    }
    document.addEventListener('keydown', onKey);
  });
}

/* ============== Запись данных в строки CSV ============== */
function pushRow(data) {
  const row = Object.assign({}, data);
  // Дублируем общие метаданные в каждую строку, как делает PsychoPy
  row.participant = STATE.participantId;
  row['Пол'] = STATE.gender;
  row['Дата'] = STATE.birthdate;
  row.date = STATE.dateLabel;
  row.expName = 'googleprime';
  row.psychopyVersion = 'web-1.0';
  row.expStart = STATE.expStartLabel;
  STATE.rows.push(row);
}

/* ============== ROUTINE: instr ============== */
async function routineInstr() {
  clearStage();
  const instr_started = expClock.t();
  await waitMs(100);

  const text_started = expClock.t();
  const t1 = makeText('Привет!\n\nСейчас мы предлагаем тебе поучаствовать в эксперименте!',
    { heightPx: pxSize(0.05), wrap: pxSize(1.5) });
  await waitMs(2000);
  const text_stopped = expClock.t();
  t1.remove();

  await waitMs(100);
  const text_3_started = expClock.t();
  const t2 = makeText(
    'Эксперимент будет состоять из тренировки и двух частей.\n\n' +
    'Первый этап тренировки начинается.\n\n' +
    'На экране будут появляться слова.\n' +
    'Тебе нужно будет с помощью мышки отметить свой уровень знания данного слова.\n\n' +
    'Нажми "ПРОБЕЛ", чтобы приступить к тренировке.',
    { heightPx: pxSize(0.05), wrap: pxSize(1.6) });

  await waitMs(900);
  const key_resp_started = expClock.t();
  const k = await waitKey(['Space']);
  const instr_stopped = expClock.t();
  t2.remove();

  pushRow({
    'instr.started': instr_started,
    'text.started': text_started,
    'text.stopped': text_stopped,
    'text_3.started': text_3_started,
    'key_resp.started': key_resp_started,
    'instr.stopped': instr_stopped,
    'key_resp.keys': 'space',
    'key_resp.rt': k.t - key_resp_started,
    'key_resp.duration': 'None',
  });
}

/* ============== ROUTINE: ravilno1 (тренировка 1) ============== */
async function routineRavilno1(cond, idx) {
  clearStage();
  const ravilno1_started = expClock.t();

  await waitMs(200);
  const text_2_started = expClock.t();
  const word = makeText(cond.words, { heightPx: pxSize(0.1) });

  await waitMs(600);
  const slider_started = expClock.t();
  const sliderRes = await makeSlider(
    ['точно не знаю', 'скорее не знаю', 'скорее знаю', 'точно знаю'],
    { x: 0, y: -0.3, w: 1.0 }
  );
  const ravilno1_stopped = expClock.t();
  word.remove();

  pushRow({
    words: cond.words, first: cond.first, secon: cond.secon, thir: cond.thir,
    thisN: idx, thisTrialN: idx, thisRepN: 0,
    'slider.response': sliderRes.value,
    'slider.rt': sliderRes.rt,
    'trials.thisRepN': 0, 'trials.thisTrialN': idx, 'trials.thisN': idx, 'trials.thisIndex': idx,
    'thisRow.t': ravilno1_started,
    'ravilno1.started': ravilno1_started,
    'text_2.started': text_2_started,
    'slider.started': slider_started,
    'ravilno1.stopped': ravilno1_stopped,
    'trials.slider.response': sliderRes.value,
    'trials.slider.rt': sliderRes.rt,
  });
}

/* ============== ROUTINE: nachalo ============== */
async function routineNachalo() {
  clearStage();
  const nachalo_started = expClock.t();

  await waitMs(100);
  const text_9_started = expClock.t();
  const t = makeText(
    'Теперь приготовься приступить к основной части эксперимента!\n\n' +
    'На экране будут появляться слова.\n' +
    'Тебе нужно будет с помощью мышки отметить свой уровень знания данного слова.\n\n' +
    'Постарайся отвечать как можно быстрее! На прохождение эксперимента у тебя есть 10 минут.\n\n' +
    'Чтобы начать, нажми "ПРОБЕЛ".',
    { heightPx: pxSize(0.05), wrap: pxSize(1.6) });

  await waitMs(900);
  const key_resp_3_started = expClock.t();
  const k = await waitKey(['Space']);
  const nachalo_stopped = expClock.t();
  t.remove();

  pushRow({
    'nachalo.started': nachalo_started,
    'text_9.started': text_9_started,
    'key_resp_3.started': key_resp_3_started,
    'nachalo.stopped': nachalo_stopped,
    'key_resp_3.keys': 'space',
    'key_resp_3.rt': k.t - key_resp_3_started,
    'key_resp_3.duration': 'None',
  });
}

/* ============== ROUTINE: ravilno2 (картинки) ============== */
async function routineRavilno2(cond, idx) {
  clearStage();
  const ravilno2_started = expClock.t();

  const image_3_started = expClock.t();
  const image_4_started = expClock.t();
  if (cond.pictur) makeImage(cond.pictur, { x: 0, y: 0, w: 1.7, h: 1 });
  makeImage('belyy.png', { x: 0, y: -0.3, w: 0.6, h: 0.2 });

  await waitMs(200);
  const slider_2_started = expClock.t();
  const sliderRes = await makeSlider(
    ['точно не знаю', 'скорее не знаю', 'скорее знаю', 'точно знаю'],
    { x: 0, y: -0.3, w: 1.0 }
  );
  const ravilno2_stopped = expClock.t();

  pushRow({
    words: cond.words, first: cond.first, secon: cond.secon, thir: cond.thir,
    correc: cond.correc, praim: cond.praim, tippraim: cond.tippraim,
    omon: cond.omon, sinon: cond.sinon, pictur: cond.pictur,
    thisN: idx, thisTrialN: idx, thisRepN: 0,
    'slider_2.response': sliderRes.value,
    'slider_2.rt': sliderRes.rt,
    'trials_3.thisRepN': 0, 'trials_3.thisTrialN': idx, 'trials_3.thisN': idx, 'trials_3.thisIndex': idx,
    'thisRow.t': ravilno2_started,
    'ravilno2.started': ravilno2_started,
    'image_3.started': image_3_started,
    'image_4.started': image_4_started,
    'slider_2.started': slider_2_started,
    'ravilno2.stopped': ravilno2_stopped,
    'trials_3.slider_2.response': sliderRes.value,
    'trials_3.slider_2.rt': sliderRes.rt,
  });
}

/* ============== ROUTINE: instr2 / instr2_2 ============== */
async function routineInstr2(text, isSecond) {
  clearStage();
  const started = expClock.t();
  await waitMs(100);
  const text_started = expClock.t();
  const t = makeText(text, { heightPx: pxSize(0.05), wrap: pxSize(1.6) });
  await waitMs(400);
  const key_started = expClock.t();
  const k = await waitKey(['Space']);
  const stopped = expClock.t();
  t.remove();

  if (isSecond) {
    pushRow({
      'instr2_2.started': started,
      'text_12.started': text_started,
      'key_resp_4.started': key_started,
      'instr2_2.stopped': stopped,
      'key_resp_4.keys': 'space',
      'key_resp_4.rt': k.t - key_started,
      'key_resp_4.duration': 'None',
    });
  } else {
    pushRow({
      'instr2.started': started,
      'text_4.started': text_started,
      'key_resp_2.started': key_started,
      'instr2.stopped': stopped,
      'key_resp_2.keys': 'space',
      'key_resp_2.rt': k.t - key_started,
      'key_resp_2.duration': 'None',
    });
  }
}

/* ============== ROUTINE: znanie1 + cviaz1 (тренировка категорий) ============== */
async function routineZnanie1(cond, idx) {
  clearStage();
  const znanie1_started = expClock.t();

  await waitMs(100);
  const text_5_started = expClock.t();
  const word = makeText(cond.words, { heightPx: pxSize(0.1) });
  await waitMs(1500);
  const text_5_stopped = expClock.t();
  word.remove();

  const cats = [
    { id: 'text_6', label: cond.first,  x: -0.3, y: 0    },
    { id: 'text_7', label: cond.secon,  x:  0,   y: 0.3  },
    { id: 'text_8', label: cond.thir,   x:  0.3, y: 0    },
  ];
  const text_6_started = expClock.t();
  const text_7_started = expClock.t();
  const text_8_started = expClock.t();
  const mouse_started = expClock.t();

  let clicked = null;
  let clickXY = { x: 0, y: 0 };
  await new Promise(resolve => {
    cats.forEach(c => {
      const el = makeText(c.label, {
        x: c.x, y: c.y, heightPx: pxSize(0.1), id: c.id, clickable: true
      });
      el.addEventListener('click', (ev) => {
        clicked = c.id;
        const rect = STAGE.getBoundingClientRect();
        clickXY.x = ((ev.clientX - rect.left) - W()/2) / H();
        clickXY.y = -((ev.clientY - rect.top) - H()/2) / H();
        resolve();
      });
    });
  });
  const rt = expClock.t() - mouse_started;
  const znanie1_stopped = expClock.t();

  // Логика CodeComponent code.End_Routine: text_6 или text_7 = "Правильно!", text_8 = "Неверно :("
  let res;
  if (clicked === 'text_6' || clicked === 'text_7') res = 'Правильно!';
  else if (clicked === 'text_8') res = 'Неверно :(';
  else res = 'Нужно нажимать на категорию';

  pushRow({
    words: cond.words, first: cond.first, secon: cond.secon, thir: cond.thir,
    thisN: idx, thisTrialN: idx, thisRepN: 0,
    'mouse.x': clickXY.x, 'mouse.y': clickXY.y,
    'mouse.leftButton': 1, 'mouse.midButton': 0, 'mouse.rightButton': 0,
    'mouse.time': rt, 'mouse.clicked_name': clicked,
    'trials_2.thisRepN': 0, 'trials_2.thisTrialN': idx, 'trials_2.thisN': idx, 'trials_2.thisIndex': idx,
    'thisRow.t': znanie1_started,
    'znanie1.started': znanie1_started,
    'text_5.started': text_5_started,
    'text_5.stopped': text_5_stopped,
    'text_6.started': text_6_started,
    'text_7.started': text_7_started,
    'text_8.started': text_8_started,
    'mouse.started': mouse_started,
    'znanie1.stopped': znanie1_stopped,
    'trials_2.mouse.x': clickXY.x,
    'trials_2.mouse.y': clickXY.y,
    'trials_2.mouse.leftButton': 1,
    'trials_2.mouse.midButton': 0,
    'trials_2.mouse.rightButton': 0,
    'trials_2.mouse.time': rt,
    'trials_2.mouse.clicked_name': clicked,
  });

  // cviaz1 — фидбек 1с
  clearStage();
  const cviaz1_started = expClock.t();
  const text_10_started = expClock.t();
  const colorOk = (res === 'Правильно!');
  makeText(res, {
    heightPx: pxSize(0.1),
    color: colorOk ? '#0a8a2a' : (res.startsWith('Неверно') ? '#c22' : '#000'),
  });
  await waitMs(1000);
  const text_10_stopped = expClock.t();
  const cviaz1_stopped = expClock.t();
  pushRow({
    'cviaz1.started': cviaz1_started,
    'text_10.started': text_10_started,
    'text_10.stopped': text_10_stopped,
    'cviaz1.stopped': cviaz1_stopped,
  });
}

/* ============== ROUTINE: praim3 + znanie2 + sure (основная 2 — С ПРАЙМИНГОМ) ============== */
async function routineMain2(cond, idx) {
  /* Тайминги: 2с пустого экрана → 5 мс прайм → 1.5 с шумовая маска.
     Для прайма 5 мс используем waitMsExact (минимум — 1 кадр монитора). */
  clearStage();
  const praim3_started = expClock.t();
  await waitMs(2000);

  const prime = makeText(cond.praim, { heightPx: pxSize(0.1) });
  const text_13_started = expClock.t();
  await waitMsExact(5);
  prime.remove();
  const text_13_stopped = expClock.t();

  const mask = makeNoiseMask({ w: 1.8, h: 1.0 });
  const grating_2_started = expClock.t();
  await waitMs(1500);
  mask.remove();
  const grating_2_stopped = expClock.t();
  const praim3_stopped = expClock.t();

  // ---- znanie2 ----
  clearStage();
  const znanie2_started = expClock.t();
  await waitMs(100);
  const text_14_started = expClock.t();
  const word = makeText(cond.words, { heightPx: pxSize(0.1) });
  await waitMs(1000);
  const text_14_stopped = expClock.t();
  word.remove();

  const cats = [
    { id: 'text_15', label: cond.first,  x: -0.3, y: 0    },
    { id: 'text_16', label: cond.secon,  x:  0,   y: 0.3  },
    { id: 'text_17', label: cond.thir,   x:  0.3, y: 0    },
  ];
  const text_15_started = expClock.t();
  const text_16_started = expClock.t();
  const text_17_started = expClock.t();
  const mouse_2_started = expClock.t();

  let clicked = null;
  let clickXY = { x: 0, y: 0 };
  await new Promise(resolve => {
    cats.forEach(c => {
      const el = makeText(c.label, {
        x: c.x, y: c.y, heightPx: pxSize(0.1), id: c.id, clickable: true
      });
      el.addEventListener('click', (ev) => {
        clicked = c.id;
        const rect = STAGE.getBoundingClientRect();
        clickXY.x = ((ev.clientX - rect.left) - W()/2) / H();
        clickXY.y = -((ev.clientY - rect.top) - H()/2) / H();
        resolve();
      });
    });
  });
  const rt = expClock.t() - mouse_2_started;
  const isCorrect = (clicked === cond.correc) ? 1 : 0;
  const znanie2_stopped = expClock.t();

  // ---- sure ----
  clearStage();
  const sure_started = expClock.t();
  const text_20_started = expClock.t();
  makeText(
    'Как ты выбирал категорию?\n\nНужно с помощью мышки отметить свой уровень уверенности при выборе категории данного слова.',
    { x: 0, y: 0.2, heightPx: pxSize(0.05), wrap: pxSize(1.6) });
  await waitMs(200);
  const slider_3_started = expClock.t();
  const sureRes = await makeSlider(
    ['Наугад', 'Предчувствие', 'Некоторая уверенность', 'Сильная уверенность'],
    { x: 0, y: -0.1, w: 1.0 }
  );
  const sure_stopped = expClock.t();

  pushRow({
    words: cond.words, first: cond.first, secon: cond.secon, thir: cond.thir,
    correc: cond.correc, praim: cond.praim, tippraim: cond.tippraim,
    omon: cond.omon, sinon: cond.sinon, pictur: cond.pictur,
    thisN: idx, thisTrialN: idx, thisRepN: 0,
    'mouse_2.x': clickXY.x, 'mouse_2.y': clickXY.y,
    'mouse_2.leftButton': 1, 'mouse_2.midButton': 0, 'mouse_2.rightButton': 0,
    'mouse_2.time': rt, 'mouse_2.corr': isCorrect, 'mouse_2.clicked_name': clicked,
    'slider_3.response': sureRes.value, 'slider_3.rt': sureRes.rt,
    'trials_4.thisRepN': 0, 'trials_4.thisTrialN': idx, 'trials_4.thisN': idx, 'trials_4.thisIndex': idx,
    'thisRow.t': praim3_started,
    'praim3.started': praim3_started,
    'text_13.started': text_13_started,
    'text_13.stopped': text_13_stopped,
    'grating_2.started': grating_2_started,
    'grating_2.stopped': grating_2_stopped,
    'praim3.stopped': praim3_stopped,
    'znanie2.started': znanie2_started,
    'text_14.started': text_14_started,
    'text_14.stopped': text_14_stopped,
    'text_15.started': text_15_started,
    'text_16.started': text_16_started,
    'text_17.started': text_17_started,
    'mouse_2.started': mouse_2_started,
    'znanie2.stopped': znanie2_stopped,
    'trials_4.mouse_2.x': clickXY.x,
    'trials_4.mouse_2.y': clickXY.y,
    'trials_4.mouse_2.leftButton': 1,
    'trials_4.mouse_2.midButton': 0,
    'trials_4.mouse_2.rightButton': 0,
    'trials_4.mouse_2.time': rt,
    'trials_4.mouse_2.corr': isCorrect,
    'trials_4.mouse_2.clicked_name': clicked,
    'sure.started': sure_started,
    'text_20.started': text_20_started,
    'slider_3.started': slider_3_started,
    'sure.stopped': sure_stopped,
    'trials_4.slider_3.response': sureRes.value,
    'trials_4.slider_3.rt': sureRes.rt,
  });
}

/* ============== ROUTINE: end ============== */
async function routineEnd() {
  clearStage();
  makeText('На этом всё!\nСпасибо за участие!\n\nПрошу вас подойти к экспериментатору для небольшой беседы.',
    { heightPx: pxSize(0.05), color: 'rgb(28, 178, 49)', wrap: pxSize(1.6) });
  makeImage('cat.jpeg', { x: 0, y: -0.3, w: 0.5, h: 0.5 });
  await waitMs(3000);
}

/* ============== Сохранение CSV — нативный PsychoPy-формат ============== */

// Полный список колонок в правильном порядке (149 шт), как в эталонном файле
const CSV_HEADERS = [
  'words', 'first', 'secon', 'thir', 'correc', 'praim', 'tippraim',
  'omon', 'sinon', 'pictur', 'thisN', 'thisTrialN', 'thisRepN',
  'slider.response', 'slider.rt',
  'mouse.x', 'mouse.y', 'mouse.leftButton', 'mouse.midButton', 'mouse.rightButton',
  'mouse.time', 'mouse.clicked_name',
  'slider_2.response', 'slider_2.rt',
  'mouse_2.x', 'mouse_2.y', 'mouse_2.leftButton', 'mouse_2.midButton', 'mouse_2.rightButton',
  'mouse_2.time', 'mouse_2.corr', 'mouse_2.clicked_name',
  'slider_3.response', 'slider_3.rt',
  'trials.thisRepN', 'trials.thisTrialN', 'trials.thisN', 'trials.thisIndex',
  'trials_2.thisRepN', 'trials_2.thisTrialN', 'trials_2.thisN', 'trials_2.thisIndex',
  'trials_3.thisRepN', 'trials_3.thisTrialN', 'trials_3.thisN', 'trials_3.thisIndex',
  'trials_4.thisRepN', 'trials_4.thisTrialN', 'trials_4.thisN', 'trials_4.thisIndex',
  'thisRow.t', 'notes',
  'instr.started', 'text.started', 'text.stopped', 'text_3.started',
  'key_resp.started', 'instr.stopped', 'key_resp.keys', 'key_resp.rt', 'key_resp.duration',
  'ravilno1.started', 'text_2.started', 'slider.started', 'ravilno1.stopped',
  'trials.slider.response', 'trials.slider.rt',
  'instr2.started', 'text_4.started', 'key_resp_2.started', 'instr2.stopped',
  'key_resp_2.keys', 'key_resp_2.rt', 'key_resp_2.duration',
  'znanie1.started', 'text_5.started', 'text_5.stopped',
  'text_6.started', 'text_7.started', 'text_8.started', 'mouse.started', 'znanie1.stopped',
  'trials_2.mouse.x', 'trials_2.mouse.y', 'trials_2.mouse.leftButton',
  'trials_2.mouse.midButton', 'trials_2.mouse.rightButton', 'trials_2.mouse.time',
  'trials_2.mouse.clicked_name',
  'cviaz1.started', 'text_10.started', 'text_10.stopped', 'cviaz1.stopped',
  'nachalo.started', 'text_9.started', 'key_resp_3.started', 'nachalo.stopped',
  'key_resp_3.keys', 'key_resp_3.rt', 'key_resp_3.duration',
  'ravilno2.started', 'image_3.started', 'image_4.started', 'slider_2.started', 'ravilno2.stopped',
  'trials_3.slider_2.response', 'trials_3.slider_2.rt',
  'instr2_2.started', 'text_12.started', 'key_resp_4.started', 'instr2_2.stopped',
  'key_resp_4.keys', 'key_resp_4.rt', 'key_resp_4.duration',
  'praim3.started', 'text_13.started', 'text_13.stopped',
  'grating_2.started', 'grating_2.stopped', 'praim3.stopped',
  'znanie2.started', 'text_14.started', 'text_14.stopped',
  'text_15.started', 'text_16.started', 'text_17.started', 'mouse_2.started', 'znanie2.stopped',
  'trials_4.mouse_2.x', 'trials_4.mouse_2.y', 'trials_4.mouse_2.leftButton',
  'trials_4.mouse_2.midButton', 'trials_4.mouse_2.rightButton', 'trials_4.mouse_2.time',
  'trials_4.mouse_2.corr', 'trials_4.mouse_2.clicked_name',
  'sure.started', 'text_20.started', 'slider_3.started', 'sure.stopped',
  'trials_4.slider_3.response', 'trials_4.slider_3.rt',
  'participant', 'Пол', 'Дата', 'date', 'expName', 'psychopyVersion', 'expStart',
];

function buildCSV() {
  function esc(v) {
    if (v === undefined || v === null || v === '') return '';
    const s = String(v);
    if (/[";\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }
  const lines = [CSV_HEADERS.join(';')];
  for (const r of STATE.rows) {
    lines.push(CSV_HEADERS.map(h => esc(r[h])).join(';'));
  }
  // BOM + CRLF (как у нативного PsychoPy)
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

function downloadCSV() {
  const csv = buildCSV();
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeId = (STATE.participantId || 'anon')
    .replace(/[\\\/:*?"<>|\s]+/g, '_');  // запрещённые в Windows + пробелы → _
  // Имя в стиле PsychoPy: <id>_<expName>_<date>.csv
  a.download = `${safeId}_googleprime_${STATE.dateLabel}.csv`;
  a.href = url;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 1500);
}

/* ============== Главный поток ============== */
async function runExperiment() {
  expClock.reset();
  const now = new Date();
  STATE.expStartISO = now.toISOString();
  // Метка как в PsychoPy: 2026-04-30_13h12.54.403
  const pad = (n, w=2) => String(n).padStart(w, '0');
  STATE.dateLabel = `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}_${pad(now.getHours())}h${pad(now.getMinutes())}.${pad(now.getSeconds())}.${pad(now.getMilliseconds(),3)}`;
  STATE.expStartLabel = `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())} ${pad(now.getHours())}h${pad(now.getMinutes())}.${pad(now.getSeconds())}.${pad(now.getMilliseconds(),3)}000 +0000`;

  STATE.conditions = await loadConditions();
  const trainRows = STATE.conditions.slice(30, 36);
  const mainRows  = STATE.conditions.slice(0, 30);

  // 1) Приветствие + тренировка 1 (слайдер знания)
  await routineInstr();
  for (let i = 0; i < trainRows.length; i++) await routineRavilno1(trainRows[i], i);

  // 2) Основная часть 1 — картинки
  await routineNachalo();
  for (let i = 0; i < mainRows.length; i++) await routineRavilno2(mainRows[i], i);

  // 3) Тренировка 2 — категории с фидбеком
  await routineInstr2(
    'Тренировка продолжается!\n\nСейчас будут появляться слова.\n\n' +
    'Тебе нужно предположить к какой категории они относятся.\n' +
    'Для того, чтобы выбрать категорию, нужно навести мышку на нужную категорию.\n\n' +
    'Чтобы начать, нажми "ПРОБЕЛ".', false);
  for (let i = 0; i < trainRows.length; i++) await routineZnanie1(trainRows[i], i);

  // 4) Основная часть 2 — С ПРАЙМИНГОМ
  await routineInstr2(
    'Сейчас будут появляться слова.\n\n' +
    'Тебе нужно предположить к какой категории они относятся.\n' +
    'Для того, чтобы выбрать категорию, нужно навести мышку на нужную категорию.\n\n' +
    'Чтобы начать, нажми "ПРОБЕЛ".', true);
  for (let i = 0; i < mainRows.length; i++) await routineMain2(mainRows[i], i);

  await routineEnd();
  downloadCSV();

  // Финальный экран с кнопкой повторного скачивания
  clearStage();
  const msg = makeText(
    'Эксперимент завершён.\n\nЕсли файл с результатами не скачался автоматически — нажми кнопку ниже.',
    { heightPx: pxSize(0.04), wrap: pxSize(1.6) });
  msg.style.top = pxY(0.15) + 'px';

  const btn = document.createElement('button');
  btn.textContent = 'Скачать результаты';
  btn.style.cssText = 'position:absolute; left:50%; top:55%; transform:translateX(-50%); padding:12px 24px; font-size:16px; cursor:pointer; background:#2a6df4; color:#fff; border:0; border-radius:4px; pointer-events:auto;';
  btn.addEventListener('click', () => { downloadCSV(); });
  STAGE.appendChild(btn);
}

/* ============== Старт ============== */
document.getElementById('start-btn').addEventListener('click', async () => {
  const pname = document.getElementById('pname').value.trim();
  const pdate = document.getElementById('pdate').value.trim();
  const age = document.getElementById('age').value.trim();
  if (!pname) { alert('Введи имя, пожалуйста.'); return; }
  if (!pdate) { alert('Введи дату прохождения, пожалуйста.'); return; }
  if (!age) { alert('Введи возраст, пожалуйста.'); return; }
  // participantId теперь "Имя_Дата" — будет использовано в имени CSV-файла
  STATE.participantId = pname + '_' + pdate;
  STATE.gender = document.getElementById('gender')?.value.trim() || '';
  STATE.age = age;
  // В колонку CSV "Дата" пишем введённую дату прохождения.
  STATE.birthdate = pdate;

  try { await document.documentElement.requestFullscreen(); } catch (e) { console.warn('Fullscreen denied:', e); }

  INTAKE.style.display = 'none';

  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement) {
      FS_WARN.style.display = 'block';
      setTimeout(() => { FS_WARN.style.display = 'none'; }, 5000);
    }
  });

  try {
    await runExperiment();
  } catch (err) {
    console.error(err);
    clearStage();
    makeText('Ошибка: ' + err.message + '\n\n(см. консоль браузера)', { heightPx: pxSize(0.04), wrap: pxSize(1.6) });
  }
});
