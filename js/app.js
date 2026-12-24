// MBTI City Match: eight travel questions, or the four letters you already know, to one of 16 cities.
(function () {
  'use strict';

  const AXES = ['EI', 'SN', 'TF', 'JP'];
  const QUESTIONS = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8'].map((key, i) => ({ key, axis: AXES[i % 4] }));
  // Options 0 and 1 belong to the first letter, 2 and 3 to the second; 0 and 2 count double.
  // The order on screen changes per question so that a position never gives the letter away.
  const ORDER = [[0, 2, 1, 3], [2, 0, 3, 1], [1, 3, 0, 2], [3, 1, 2, 0]];
  const CITY = {
    INTJ: 'tokyo', ENFP: 'barcelona', ISTJ: 'london', INFP: 'paris', ENTP: 'newYork', ISFJ: 'copenhagen', ENTJ: 'singapore', INFJ: 'kyoto',
    ESTP: 'dubai', ISFP: 'florence', ESTJ: 'berlin', INTP: 'reykjavik', ESFP: 'rio', ISTP: 'oslo', ESFJ: 'seoul', ENFJ: 'amsterdam',
  };
  const PAGE = 'https://dopabrain.com/mbti-city/';
  const $ = (id) => document.getElementById(id);
  const t = (key) => (window.i18n ? window.i18n.t(key, '') : '');
  const lang = () => (window.i18n && window.i18n.currentLang) || 'en';
  const scene = (type) => window.MBTI_CITY_SCENES[CITY[type]];
  const sent = new Set();
  let answers = [];
  let index = 0;
  let locked = false;
  let mine = '';
  let buddy = ['', '', '', ''];
  let openCity = '';

  // No answer, letter or city is ever part of an event.
  function track(name, detail) {
    if (sent.has(name)) return;
    sent.add(name);
    if (typeof gtag === 'function') gtag('event', name, { event_category: 'mbti_city_match', app_language: lang(), ...detail });
  }

  function show(id) {
    document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
    window.scrollTo(0, 0);
  }

  function make(tag, className, text) {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (text) e.textContent = text;
    return e;
  }

  function renderQuestion(focus) {
    const q = QUESTIONS[index];
    const box = $('question-container');
    $('progress-text').textContent = `${index + 1} / ${QUESTIONS.length}`;
    $('progress-bar').style.width = `${((index + 1) / QUESTIONS.length) * 100}%`;
    const title = make('h2', 'question-text', t(`questions.${q.key}.text`));
    title.tabIndex = -1;
    const options = make('div', 'options');
    ORDER[index % 4].forEach((n) => {
      const b = make('button', 'option-btn');
      b.type = 'button';
      if (answers[index] === n) b.classList.add('selected');
      const icon = make('span', 'option-icon', t(`questions.${q.key}.options.${n}.icon`));
      icon.setAttribute('aria-hidden', 'true');
      b.append(icon, make('span', '', t(`questions.${q.key}.options.${n}.text`)));
      b.addEventListener('click', () => choose(n, b));
      options.append(b);
    });
    box.replaceChildren(title, options);
    if (focus) title.focus({ preventScroll: true });
  }

  function choose(n, button) {
    if (locked) return;
    locked = true;
    answers[index] = n;
    button.parentElement.querySelectorAll('.selected').forEach((b) => b.classList.remove('selected'));
    button.classList.add('selected');
    setTimeout(() => {
      locked = false;
      index += 1;
      if (index < QUESTIONS.length) { history.pushState({ step: index }, ''); renderQuestion(true); return; }
      track('mbti_city_complete');
      openResult(typeFromAnswers());
    }, 260);
  }

  function typeFromAnswers() {
    const score = {};
    answers.forEach((n, i) => {
      const letter = QUESTIONS[i].axis[n < 2 ? 0 : 1];
      score[letter] = (score[letter] || 0) + (n % 2 ? 1 : 2);
    });
    return AXES.map((a) => ((score[a[0]] || 0) >= (score[a[1]] || 0) ? a[0] : a[1])).join('');
  }

  // Four letter pairs as buttons; `picked` is changed in place.
  function renderLetters(box, picked, changed) {
    box.replaceChildren(...AXES.map((axis, i) => {
      const pair = make('div', 'letter');
      [...axis].forEach((letter) => {
        const b = make('button', '', letter);
        b.type = 'button';
        b.setAttribute('aria-pressed', String(picked[i] === letter));
        b.addEventListener('click', () => {
          picked[i] = letter;
          pair.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
          changed();
        });
        pair.append(b);
      });
      return pair;
    }));
  }

  function rows(items) {
    const list = make('ul', 'how');
    items.forEach(([mark, text, className]) => {
      const li = make('li', className);
      li.append(make('b', '', mark), make('span', '', text));
      list.append(li);
    });
    return list;
  }

  function openResult(type) {
    mine = type;
    buddy = ['', '', '', ''];
    openCity = '';
    history.pushState({ step: 'result' }, '');
    renderResult();
    show('result-screen');
  }

  function renderResult() {
    const card = make('article', 'postcard');
    card.innerHTML = scene(mine);
    card.firstChild.setAttribute('aria-hidden', 'true');
    const text = make('div', 'postcard-text');
    text.append(make('p', 'eyebrow', t('v2.eyebrow')), make('h1', '', t(`results.${mine}.name`)), make('div', 'postmark', mine), make('p', 'tagline', t(`results.${mine}.tagline`)));
    card.append(text);

    const actions = make('div', 'actions');
    const send = make('button', 'btn primary', t('v2.send'));
    const save = make('button', 'btn secondary', t('v2.save'));
    send.type = save.type = 'button';
    send.addEventListener('click', () => sendToFriend(send));
    save.addEventListener('click', savePostcard);
    actions.append(send, save);

    const how = make('section', 'panel');
    how.append(make('h2', '', t('v2.how')), rows([...mine].map((l) => [l, t(`v2.${l}`)])));
    $('result-container').replaceChildren(card, make('p', 'story', t(`results.${mine}.description`)), actions, how);
    renderLetters($('buddy-letters'), buddy, renderBuddy);
    renderBuddy();
    renderCities();
  }

  function renderBuddy() {
    const box = $('buddy-result');
    if (buddy.includes('')) { box.replaceChildren(); return; }
    track('mbti_city_buddy');
    const type = buddy.join('');
    const same = AXES.filter((a, i) => mine[i] === buddy[i]).length;
    const top = make('div', 'buddy-city');
    top.innerHTML = scene(type);
    top.firstChild.setAttribute('aria-hidden', 'true');
    const label = make('div');
    label.append(make('span', '', t('v2.their')), make('strong', '', t(`results.${type}.name`)), make('span', '', t('v2.score').replace('{n}', same)));
    top.append(label);
    box.replaceChildren(top, rows(AXES.map((a, i) => (mine[i] === buddy[i]
      ? [mine[i], t(`v2.s${a}`), 'same']
      : [`${mine[i]}·${buddy[i]}`, t(`v2.d${a}`), 'differ']))));
  }

  function renderCities() {
    $('all-cities').replaceChildren(...Object.keys(CITY).filter((k) => k !== mine).map((type) => {
      const b = make('button', 'city');
      const open = openCity === type;
      b.type = 'button';
      b.innerHTML = scene(type);
      b.firstChild.setAttribute('aria-hidden', 'true');
      const name = make('span', '', t(`results.${type}.name`));
      name.prepend(make('small', '', type));
      b.append(name);
      b.setAttribute('aria-expanded', String(open));
      if (open) b.append(make('span', 'city-story', t(`results.${type}.description`)));
      b.addEventListener('click', () => {
        openCity = open ? '' : type;
        track('mbti_city_browse');
        renderCities();
        const again = [...$('all-cities').children].find((x) => x.querySelector('small').textContent === type);
        again.focus({ preventScroll: true });
        again.scrollIntoView({ block: 'nearest' });
      });
      return b;
    }));
  }

  const shareText = () => `${t('share.text').replace('{city}', t(`results.${mine}.name`)).replace('{mbti}', mine)} ${t('share.cta')}`;
  const shareUrl = () => `${PAGE}?lang=${lang()}&source=city_share`;

  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).catch(() => copyOld(text));
    return copyOld(text);
  }
  function copyOld(text) {
    const area = make('textarea');
    area.value = text;
    area.style.cssText = 'position:fixed;opacity:0';
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok ? Promise.resolve() : Promise.reject(new Error('copy'));
  }

  function sendToFriend(button) {
    const touch = window.matchMedia('(pointer: coarse)').matches;
    if (navigator.share && touch) {
      navigator.share({ text: shareText(), url: shareUrl() }).then(() => track('mbti_city_share', { method: 'native' })).catch(() => {});
      return;
    }
    copy(`${shareText()} ${shareUrl()}`).then(() => {
      track('mbti_city_share', { method: 'copy' });
      button.textContent = t('share.copied');
      setTimeout(() => { button.textContent = t('v2.send'); }, 2000);
    }).catch(() => {});
  }

  function wrapText(ctx, text, width) {
    const parts = /[\u3040-\u30ff\u4e00-\u9fff]/.test(text) ? [...text] : text.split(/(?<= )/);
    const lines = [''];
    parts.forEach((part) => {
      const next = lines[lines.length - 1] + part;
      if (ctx.measureText(next.trimEnd()).width > width && lines[lines.length - 1]) lines.push(part); else lines[lines.length - 1] = next;
    });
    return lines.map((l) => l.trim());
  }

  async function drawPostcard() {
    const c = make('canvas');
    c.width = 1080; c.height = 1350;
    const x = c.getContext('2d');
    const family = '"Gowun Batang", Georgia, "Noto Serif", serif';
    x.fillStyle = '#F3E7D3'; x.fillRect(0, 0, 1080, 1350);
    for (let i = -2; i < 30; i += 1) {
      x.fillStyle = i % 2 ? '#2C5FA8' : '#C2183F';
      [0, 1322].forEach((y) => { x.beginPath(); x.moveTo(i * 44 + 14, y); x.lineTo(i * 44 + 38, y); x.lineTo(i * 44 + 24, y + 28); x.lineTo(i * 44, y + 28); x.fill(); });
    }
    x.fillStyle = '#FFFFFF'; x.fillRect(60, 80, 960, 1190);
    const image = new Image();
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(scene(mine))}`;
    await image.decode();
    x.drawImage(image, 84, 104, 912, 570);
    x.save(); x.translate(882, 800); x.rotate(-0.2); x.strokeStyle = '#2C5FA8';
    x.lineWidth = 5; x.beginPath(); x.arc(0, 0, 96, 0, 7); x.stroke(); x.lineWidth = 2; x.beginPath(); x.arc(0, 0, 80, 0, 7); x.stroke();
    x.fillStyle = '#1D437C'; x.font = '900 48px system-ui, sans-serif'; x.textAlign = 'center'; x.fillText(mine, 0, 17); x.restore();
    x.fillStyle = '#A81236'; x.font = '700 32px system-ui, sans-serif'; x.fillText(t('v2.eyebrow'), 104, 750);
    x.fillStyle = '#3B0F1F';
    let size = 84;
    const name = t(`results.${mine}.name`);
    do { size -= 4; x.font = `800 ${size}px ${family}`; } while (x.measureText(name).width > 640 && size > 40);
    x.fillText(name, 104, 850);
    x.fillStyle = '#54283A'; x.font = '600 38px system-ui, sans-serif';
    let y = 930;
    wrapText(x, t(`results.${mine}.tagline`), 660).slice(0, 2).forEach((line) => { x.fillText(line, 104, y); y += 52; });
    y = Math.max(y + 24, 1010); x.font = '400 32px system-ui, sans-serif';
    wrapText(x, t(`v2.${mine[0]}`), 870).slice(0, 3).forEach((line) => { x.fillText(line, 104, y); y += 48; });
    x.fillStyle = '#A81236'; x.font = '700 34px system-ui, sans-serif'; x.fillText('dopabrain.com/mbti-city', 104, 1230);
    return c;
  }

  async function savePostcard() {
    try {
      const canvas = await drawPostcard();
      const url = canvas.toDataURL('image/png');
      track('mbti_city_postcard');
      if (!window.matchMedia('(pointer: coarse)').matches) {
        const a = make('a');
        a.href = url; a.download = 'mbti-city.png'; a.click();
        return;
      }
      // Phone browsers and in-app browsers all allow saving a picture by holding it.
      $('card-image').src = url;
      $('card-image').alt = `${t(`results.${mine}.name`)} (${mine})`;
      $('card-dialog').showModal();
    } catch (e) { console.warn('postcard', e); }
  }

  function init() {
    const known = ['', '', '', ''];
    $('start-btn').addEventListener('click', () => {
      answers = []; index = 0; locked = false;
      history.pushState({ step: 0 }, '');
      renderQuestion(false);
      show('question-screen');
      track('mbti_city_start');
    });
    $('know-btn').addEventListener('click', () => {
      const open = $('know-panel').hidden;
      $('know-panel').hidden = !open;
      $('know-btn').setAttribute('aria-expanded', String(open));
    });
    renderLetters($('know-letters'), known, () => { $('know-go').disabled = known.includes(''); });
    $('know-go').addEventListener('click', () => { track('mbti_city_known_type'); openResult(known.join('')); });
    // Each step is one history entry, so the phone's back button goes to the previous question.
    $('back-btn').addEventListener('click', () => { if (!locked) history.back(); });
    window.addEventListener('popstate', (event) => {
      const step = event.state && event.state.step;
      if (step === 'result' && mine) { show('result-screen'); return; }
      if (typeof step === 'number' && answers.length >= step) { index = step; renderQuestion(false); show('question-screen'); return; }
      show('start-screen');
    });
    $('retry-btn').addEventListener('click', () => show('start-screen'));
    $('card-close').addEventListener('click', () => $('card-dialog').close());
    document.querySelectorAll('[data-target-slug]').forEach((a) => a.addEventListener('click', () => track('mbti_city_related_click', { target_slug: a.dataset.targetSlug })));

    const select = $('lang-select');
    select.addEventListener('change', () => window.i18n.switchLang(select.value));
    document.addEventListener('mbticity:language', refresh);
    function refresh() {
      select.value = lang();
      document.querySelectorAll('.next a').forEach((a) => { a.href = `/${a.dataset.targetSlug}/?lang=${lang()}`; });
      if ($('question-screen').classList.contains('active')) renderQuestion(false);
      if ($('result-screen').classList.contains('active')) renderResult();
    }

    const from = Date.now();
    const wait = setInterval(() => {
      if (!(window.i18n && window.i18n.initialized) && Date.now() - from < 2000) return;
      clearInterval(wait);
      refresh();
      $('app-loader').classList.add('hidden');
      track('mbti_city_view');
      if (new URLSearchParams(location.search).get('source') === 'city_share') track('mbti_city_share_open');
      if ('serviceWorker' in navigator) navigator.serviceWorker.register('/mbti-city/sw.js', { scope: '/mbti-city/' }).catch(() => {});
    }, 50);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
