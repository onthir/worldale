{
  const { w: W, h: H, other, countries } = window.WORLD;
  const $ = id => document.getElementById(id);
  const byId = new Map(countries.map(c => [c.id, c]));
  const TOTAL = countries.length;
  const MODES = {
    countries: { save: 'worldale', tagline: 'Name every country in the world', hint: 'Country name', label: 'Guess a country', won: 'All 197 countries, every one on the map. Incredible.' },
    flags: { save: 'worldale-flags', tagline: 'Name the country for every flag', hint: 'Country name', label: 'Which country has this flag?', won: 'All 197 flags, every one correct. Incredible.', asks: true },
    capitals: { save: 'worldale-capitals', tagline: 'Name every capital city', hint: 'Capital city', label: 'Name the capital', won: 'All 197 capitals, every one correct. Incredible.', asks: true },
  };
  // Names that need "the" in a sentence.
  const THE = new Set(['AE', 'BS', 'CD', 'CF', 'CG', 'DO', 'GB', 'GM', 'KM', 'MH', 'MV', 'NL', 'PH', 'SB', 'SC', 'US']);
  const inText = c => (THE.has(c.id) ? 'the ' : '') + c.name;
  // Flags that are almost impossible to tell apart.
  const TWINS = { TD: 'RO', RO: 'TD', ID: 'MC', MC: 'ID', NL: 'LU', LU: 'NL' };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const wide = matchMedia('(min-width: 900px)');

  // ---------- Matching names ----------
  // Ignores capitals, accents, punctuation, spaces and a leading "the".
  const clean = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/&/g, ' and ').replace(/\bst\b\.?/g, 'saint').replace(/^\s*the\s+/, '')
    .replace(/[^\p{L}\p{N}]/gu, '');
  const lookup = new Map();
  for (const c of countries) lookup.set(clean(c.name), c.id);
  for (const c of countries) for (const n of c.names) if (!lookup.has(clean(n))) lookup.set(clean(n), c.id);
  const capitalLookup = new Set(countries.flatMap(c => c.capitals.map(clean)));

  // One wrong, missing, extra or swapped letter.
  function oneSlip(a, b) {
    if (a === b) return true;
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    const x = a.slice(i), y = b.slice(i);
    return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1)
      || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
  }
  // For a single question: exact, or one slip in a longer word unless that spells a different place.
  const matches = (text, names, known) => names.some(n => clean(n) === text)
    || (!known.has(text) && names.some(n => clean(n).length >= 6 && oneSlip(text, clean(n))));

  // ---------- State ----------
  // Each mode keeps its own game: found (ids, oldest first), over, and queue (ids still to ask, current one first).
  const shuffled = ids => {
    for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
    return ids;
  };
  const freshGame = () => ({ found: [], over: false, queue: shuffled(countries.map(c => c.id)) });
  let started = false;
  function load(key) {
    const g = freshGame();
    try {
      const s = JSON.parse(localStorage.getItem(key));
      if (s && Array.isArray(s.found)) {
        started = true;
        g.found = [...new Set(s.found)].filter(id => byId.has(id));
        g.over = !!s.over || g.found.length === TOTAL;
        g.queue = [...new Set([...(Array.isArray(s.queue) ? s.queue : []), ...g.queue])].filter(id => byId.has(id) && !g.found.includes(id));
      }
    } catch { /* nothing saved, or saving is blocked */ }
    return g;
  }
  const games = {};
  for (const m in MODES) games[m] = load(MODES[m].save);
  let mode = 'countries';
  let game = games[mode];
  const target = () => (MODES[mode].asks && !game.over ? byId.get(game.queue[0]) : null);
  const store = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
  const save = () => store(MODES[mode].save, JSON.stringify({ found: game.found, over: game.over, ...(MODES[mode].asks && { queue: game.queue }) }));

  // ---------- Build the page ----------
  const svgPath = (d, cls) => {
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', d);
    if (cls) p.setAttribute('class', cls);
    $('world').append(p);
    return p;
  };
  svgPath(other, 'other');
  const measure = document.createElement('canvas').getContext('2d');
  for (const c of countries) {
    c.path = svgPath(c.d);
    c.flag = `flags/${c.id.toLowerCase()}.svg`;
    c.capital = c.capitals[0];
    c.label = document.createElement('span');
    c.label.textContent = c.name;
    c.dot = document.createElement('i');
    c.label.hidden = c.dot.hidden = true;
    $('labels').append(c.dot, c.label);
  }
  const widths = new Map();
  const widthOf = text => {
    if (!widths.has(text)) {
      measure.font = '700 10px Lato, system-ui, sans-serif';
      widths.set(text, measure.measureText(text).width / 10);
    }
    return widths.get(text);
  };

  const regions = {};
  for (const names of [['Americas', 'Oceania', 'Africa'], ['Europe', 'Asia']]) {
    const col = document.createElement('div');
    col.className = 'col';
    for (const name of names) {
      const box = document.createElement('details');
      box.open = true;
      box.innerHTML = `<summary><b>${name}</b><span></span></summary><ul></ul>`;
      col.append(box);
      regions[name] = { count: box.querySelector('span'), list: box.querySelector('ul'), total: countries.filter(c => c.region === name).length };
    }
    $('regions').append(col);
  }

  // ---------- Map view ----------
  const map = $('map');
  let view = { x: 0, y: 0, k: 1 }, minK = 1, home = view, touched = false, queued = false, anim = 0;
  const MAX = 90;

  // The part of the map not covered by the panel.
  const clear = () => ({ left: wide.matches ? 472 : 0, w: map.clientWidth - (wide.matches ? 472 : 0), h: map.clientHeight });

  function fit() {
    const a = clear();
    minK = Math.min((a.w - 16) / W, (a.h - 16) / H);
    home = { k: minK, x: a.left + (a.w - W * minK) / 2, y: (a.h - H * minK) / 2 };
    if (!touched) view = { ...home };
    redraw();
  }
  function setView(v) {
    const a = clear(), k = Math.min(Math.max(v.k, minK), minK * MAX);
    const cx = a.left + a.w / 2, cy = a.h / 2;
    // Keep some of the world under the middle of the visible area.
    view = { k, x: Math.min(cx, Math.max(cx - W * k, v.x)), y: Math.min(cy, Math.max(cy - H * k, v.y)) };
    touched = k > minK * 1.001 || Math.abs(view.x - home.x) > 1 || Math.abs(view.y - home.y) > 1;
    redraw();
  }
  function zoomAt(px, py, f) {
    const k = Math.min(Math.max(view.k * f, minK), minK * MAX), r = k / view.k;
    setView({ k, x: px - (px - view.x) * r, y: py - (py - view.y) * r });
  }
  function glide(to) {
    cancelAnimationFrame(anim);
    if (calm.matches) return setView(to);
    const from = { ...view }, t0 = performance.now(), a = clear(), cx = a.left + a.w / 2, cy = a.h / 2;
    const mid = v => [(cx - v.x) / v.k, (cy - v.y) / v.k];
    const [ax, ay] = mid(from), [bx, by] = mid(to);
    const step = now => {
      const t = Math.min(1, Math.max(0, (now - t0) / 600)), e = 1 - (1 - t) ** 3;
      const k = from.k * (to.k / from.k) ** e;
      setView({ k, x: cx - (ax + (bx - ax) * e) * k, y: cy - (ay + (by - ay) * e) * k });
      if (t < 1) anim = requestAnimationFrame(step);
    };
    anim = requestAnimationFrame(step);
  }
  function goTo(c) {
    const a = clear(), k = Math.min(Math.max(Math.min(a.w, a.h) * 0.4 / Math.max(c.size, 0.5), minK), minK * 40);
    pinned = [c.id];
    glide({ k, x: a.left + a.w / 2 - c.at[0] * k, y: a.h / 2 - c.at[1] * k });
  }
  function redraw() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; draw(); });
  }

  // ---------- Labels ----------
  // Biggest countries are placed first and a label that would overlap another waits until you zoom in.
  // The country being asked about, then the newest guess or the one you jumped to, always win their spot.
  let pinned = [];
  function draw() {
    $('world').setAttribute('transform', `translate(${view.x} ${view.y}) scale(${view.k})`);
    const have = new Set(game.found), a = clear(), vw = a.left + a.w, taken = [];
    // The flag quiz must not show where its answer is.
    const asked = mode === 'capitals' ? target() : null;
    const first = [...(asked ? [asked.id] : []), ...pinned];
    const rank = c => { const i = first.indexOf(c.id); return i < 0 ? first.length : i; };
    const shown = countries.filter(c => game.over || have.has(c.id) || c === asked)
      .sort((p, q) => rank(p) - rank(q) || q.area - p.area);
    const hidden = new Set(countries);
    const hits = b => taken.some(t => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]);
    for (const c of shown) {
      const x = c.at[0] * view.k + view.x, y = c.at[1] * view.k + view.y;
      const px = c.size * view.k, tiny = px < (c === asked ? 40 : 9); // keep the name off a small highlighted country
      const state = have.has(c.id) ? '' : c === asked ? 'target' : 'missed';
      const text = mode === 'capitals' && c !== asked ? c.capital : c.name, em = widthOf(text);
      const visible = x > a.left - 60 && x < vw + 60 && y > -20 && y < a.h + 20;
      c.dot.hidden = !(tiny && visible);
      if (!c.dot.hidden) {
        c.dot.style.transform = `translate(${x}px,${y}px)`;
        c.dot.className = state;
      }
      if (!visible) continue;
      const size = Math.min(wide.matches ? 20 : 13, Math.max(11, px * 0.75 / em)), w = em * size, h = size;
      // Inside the country first, then beside it.
      const gap = tiny ? 8 : 4, spots = tiny
        ? [[x + gap, y - h / 2], [x - gap - w, y - h / 2], [x - w / 2, y - gap - h], [x - w / 2, y + gap]]
        : [[x - w / 2, y - h / 2]];
      if (!tiny && first.includes(c.id)) spots.forEach(s => { s[0] = Math.max(a.left + 4, Math.min(vw - w - 4, s[0])); });
      const inside = s => !tiny || (s[0] >= a.left && s[0] + w <= vw);
      const spot = spots.find(s => inside(s) && !hits([s[0] - 3, s[1] - 2, s[0] + w + 3, s[1] + h + 2]));
      if (!spot) continue;
      taken.push([spot[0] - 3, spot[1] - 2, spot[0] + w + 3, spot[1] + h + 2]);
      hidden.delete(c);
      c.label.hidden = false;
      if (c.label.textContent !== text) c.label.textContent = text;
      c.label.className = state;
      c.label.style.fontSize = `${size}px`;
      c.label.style.transform = `translate(${spot[0]}px,${spot[1]}px)`;
    }
    for (const c of hidden) c.label.hidden = true;
    for (const c of countries) if (!shown.includes(c)) c.dot.hidden = true;
  }

  // ---------- Panel ----------
  function render() {
    const { found, over } = game, have = new Set(found), t = target(), m = MODES[mode];
    $('score').textContent = `${found.length} / ${TOTAL}`;
    $('tagline').textContent = m.tagline;
    $('guess').placeholder = m.hint;
    $('guess-label').textContent = m.label;
    for (const a of document.querySelectorAll('nav a')) a.hash === `#${mode}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
    $('ask').hidden = !t;
    if (t) {
      if ($('flag').getAttribute('src') !== t.flag) $('flag').src = t.flag;
      $('flag').alt = mode === 'flags' ? 'The flag to guess' : '';
      $('ask').className = mode === 'capitals' ? 'small' : '';
      if (mode === 'flags') $('question').textContent = 'Which country has this flag?';
      else {
        const b = document.createElement('b');
        b.textContent = t.name;
        $('question').replaceChildren(`What is the capital of ${THE.has(t.id) ? 'the ' : ''}`, b, '?');
      }
      $('skip').hidden = game.queue.length < 2;
      $('where').hidden = mode !== 'capitals';
      if (game.queue[1]) new Image().src = byId.get(game.queue[1]).flag; // ready before it is needed
    }
    $('form').hidden = $('give-up').hidden = over;
    $('new').hidden = !over;
    for (const c of countries) c.path.setAttribute('class', have.has(c.id) ? 'found' : over ? 'missed' : mode === 'capitals' && c === t ? 'target' : '');
    const newest = [...found].reverse().map(id => byId.get(id));
    for (const [name, r] of Object.entries(regions)) {
      const mine = newest.filter(c => c.region === name);
      const rest = over ? countries.filter(c => c.region === name && !have.has(c.id)) : [];
      r.count.textContent = `${mine.length}/${r.total}`;
      r.list.replaceChildren(...[...rest, ...mine].map(c => {
        const li = document.createElement('li'), b = document.createElement('button'), s = document.createElement('span'), img = new Image(20, 15);
        if (!have.has(c.id)) li.className = 'missed';
        if (mode === 'capitals') {
          const small = document.createElement('small');
          small.textContent = c.name;
          s.append(c.capital, small);
        } else s.textContent = c.name;
        img.loading = 'lazy';
        img.alt = '';
        img.src = c.flag;
        b.type = 'button';
        b.title = 'Show on map';
        b.append(img, s);
        b.onclick = () => goTo(c);
        li.append(b);
        return li;
      }));
    }
    redraw();
  }
  const say = (text, good) => { $('message').textContent = text; $('message').className = good ? 'good' : ''; };

  // In the capitals quiz, bring the country being asked about into view if you have zoomed away from it.
  function reveal() {
    const t = mode === 'capitals' && target();
    if (!t) return;
    const a = clear(), x = t.at[0] * view.k + view.x, y = t.at[1] * view.k + view.y;
    if (x > a.left + 20 && x < a.left + a.w - 20 && y > 20 && y < a.h - 20) return;
    glide({ k: view.k, x: a.left + a.w / 2 - t.at[0] * view.k, y: a.h / 2 - t.at[1] * view.k });
  }
  function correct(c, text) {
    $('guess').value = '';
    game.found.push(c.id);
    game.queue = game.queue.filter(id => id !== c.id);
    pinned = [c.id];
    say(text, true);
    if (game.found.length === TOTAL) {
      game.over = true;
      $('won-text').textContent = MODES[mode].won;
      $('won').showModal();
    }
    save();
    render();
    reveal();
  }

  $('form').onsubmit = e => {
    e.preventDefault();
    const text = clean($('guess').value);
    if (!text || game.over) return;
    const id = lookup.get(text), t = target();
    if (mode === 'capitals') {
      if (matches(text, t.capitals, capitalLookup)) return correct(t, `Correct! ${t.capital} is the capital of ${inText(t)}.`);
      return say(id === t.id ? `That’s the country. What is its capital?` : 'Not quite. Give it another try!');
    }
    if (mode === 'flags') {
      if (matches(text, [t.name, ...t.names], lookup)) return correct(t, `Correct! That was the flag of ${inText(t)}.`);
      if (id && TWINS[t.id] === id) return say(`So close! The flag of ${inText(byId.get(id))} looks almost the same. Which other country is it?`);
      return say(id ? `Not ${byId.get(id).name}. Give it another try!` : 'Not a guessable country. Give it another try!');
    }
    if (!id) return say('Not a guessable country. Give it another try!');
    if (game.found.includes(id)) { $('guess').value = ''; pinned = [id]; redraw(); return say('Country already guessed!'); }
    correct(byId.get(id), '');
  };
  $('guess').oninput = () => say('');
  $('skip').onclick = () => {
    game.queue.push(game.queue.shift());
    $('guess').value = '';
    say('Skipped. It will come back later.', true);
    save(); render(); reveal();
    $('guess').focus({ preventScroll: true });
  };
  $('where').onclick = () => { const t = target(); goTo(t); pinned = []; };
  $('give-up').onclick = () => { $('confirm').returnValue = 'no'; $('confirm').showModal(); };
  $('confirm').onclose = () => {
    if ($('confirm').returnValue !== 'yes') return;
    game.over = true; pinned = [];
    say(`You named ${game.found.length} of ${TOTAL} ${mode}.`, true);
    save(); render();
    $('panel').scrollTop = 0;
  };
  $('new').onclick = () => {
    game = games[mode] = freshGame(); pinned = [];
    say(''); save(); render(); glide(home);
    $('guess').focus();
  };
  $('welcome').onclose = () => { save(); if (wide.matches) $('guess').focus(); };

  // ---------- Switching modes ----------
  // The mode lives in the address (#flags), so it can be linked to and the back button works.
  function pick() {
    let m = location.hash.slice(1);
    if (!Object.hasOwn(MODES, m)) {
      try { m = localStorage.getItem('worldale-mode'); } catch { /* private mode */ }
      if (!m || !Object.hasOwn(MODES, m)) m = 'countries';
    }
    const changed = m !== mode;
    mode = m; game = games[m];
    store('worldale-mode', m);
    if (changed) {
      cancelAnimationFrame(anim);
      for (const d of document.querySelectorAll('dialog[open]:not(#welcome)')) d.close('no');
      pinned = [];
      $('guess').value = '';
      say('');
      view = { ...home };
      touched = false;
      $('panel').scrollTop = 0;
    }
    render();
    if (changed && wide.matches && !game.over && !$('welcome').open) $('guess').focus();
  }
  addEventListener('hashchange', pick);

  // ---------- Mouse, touch and wheel ----------
  const pointers = new Map();
  const local = e => { const r = map.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const spread = () => { const [p, q] = [...pointers.values()]; return { d: Math.hypot(p[0] - q[0], p[1] - q[1]), x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2 }; };
  map.addEventListener('pointerdown', e => {
    if (e.target.closest('#zoom')) return;
    cancelAnimationFrame(anim);
    map.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, local(e));
    map.classList.add('dragging');
  });
  map.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return;
    const now = local(e);
    if (pointers.size === 1) {
      const was = pointers.get(e.pointerId);
      pointers.set(e.pointerId, now);
      setView({ k: view.k, x: view.x + now[0] - was[0], y: view.y + now[1] - was[1] });
    } else if (pointers.size === 2) {
      const a = spread();
      pointers.set(e.pointerId, now);
      const b = spread();
      setView({ ...view, x: view.x + b.x - a.x, y: view.y + b.y - a.y });
      if (a.d > 0) zoomAt(b.x, b.y, b.d / a.d);
    }
  });
  for (const type of ['pointerup', 'pointercancel']) map.addEventListener(type, e => {
    pointers.delete(e.pointerId);
    if (!pointers.size) map.classList.remove('dragging');
  });
  map.addEventListener('wheel', e => {
    e.preventDefault();
    cancelAnimationFrame(anim);
    const unit = e.deltaMode === 1 ? 30 : 1;
    zoomAt(...local(e), Math.exp(-Math.max(-200, Math.min(200, e.deltaY * unit)) * (e.ctrlKey ? 0.01 : 0.0025)));
  }, { passive: false });
  const step = f => {
    const a = clear(), cx = a.left + a.w / 2, cy = a.h / 2, k = Math.min(Math.max(view.k * f, minK), minK * MAX), r = k / view.k;
    glide({ k, x: cx - (cx - view.x) * r, y: cy - (cy - view.y) * r });
  };
  $('zoom-in').onclick = () => step(2);
  $('zoom-out').onclick = () => step(0.5);
  $('zoom-reset').onclick = () => glide(home);

  new ResizeObserver(fit).observe(map);
  document.fonts?.ready.then(() => { widths.clear(); redraw(); });
  pick();
  if (!started) $('welcome').showModal();
}
