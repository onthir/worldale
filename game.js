{
  const { w: W, h: H, other, countries } = window.WORLD;
  const $ = id => document.getElementById(id);
  const byId = new Map(countries.map(c => [c.id, c]));
  const TOTAL = countries.length;
  const SAVE = 'worldale';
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

  // ---------- State ----------
  let found = [];       // ids, oldest first
  let over = false;
  let started = false;
  try {
    const s = JSON.parse(localStorage.getItem(SAVE));
    if (s) { found = s.found.filter(id => byId.has(id)); over = !!s.over; started = true; }
  } catch { /* no saved game */ }
  const save = () => { try { localStorage.setItem(SAVE, JSON.stringify({ found, over })); } catch { /* private mode */ } };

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
    c.flag = [...c.id].map(l => String.fromCodePoint(127397 + l.charCodeAt())).join('');
    c.label = document.createElement('span');
    c.label.textContent = c.name;
    c.dot = document.createElement('i');
    c.label.hidden = c.dot.hidden = true;
    $('labels').append(c.dot, c.label);
  }
  const measureAll = () => {
    measure.font = '700 10px Lato, system-ui, sans-serif';
    for (const c of countries) c.em = measure.measureText(c.name).width / 10;
  };
  measureAll();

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
    pinned = c.id;
    glide({ k, x: a.left + a.w / 2 - c.at[0] * k, y: a.h / 2 - c.at[1] * k });
  }
  function redraw() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; draw(); });
  }

  // ---------- Labels ----------
  // Biggest countries are placed first and a label that would overlap another waits until you zoom in.
  // The newest guess (or the country you jumped to) always wins its spot.
  let pinned = null;
  function draw() {
    $('world').setAttribute('transform', `translate(${view.x} ${view.y}) scale(${view.k})`);
    const have = new Set(found), a = clear(), vw = a.left + a.w, taken = [];
    const shown = countries.filter(c => over || have.has(c.id))
      .sort((p, q) => (q.id === pinned) - (p.id === pinned) || q.area - p.area);
    const hidden = new Set(countries);
    const hits = b => taken.some(t => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]);
    for (const c of shown) {
      const x = c.at[0] * view.k + view.x, y = c.at[1] * view.k + view.y;
      const px = c.size * view.k, tiny = px < 9, missed = !have.has(c.id);
      const visible = x > a.left - 60 && x < vw + 60 && y > -20 && y < a.h + 20;
      c.dot.hidden = !(tiny && visible);
      if (!c.dot.hidden) {
        c.dot.style.transform = `translate(${x}px,${y}px)`;
        c.dot.className = missed ? 'missed' : '';
      }
      if (!visible) continue;
      const size = Math.min(wide.matches ? 20 : 13, Math.max(11, px * 0.75 / c.em)), w = c.em * size, h = size;
      // Inside the country first, then beside it.
      const gap = tiny ? 8 : 4, spots = tiny
        ? [[x + gap, y - h / 2], [x - gap - w, y - h / 2], [x - w / 2, y - gap - h], [x - w / 2, y + gap]]
        : [[x - w / 2, y - h / 2]];
      if (!tiny && c.id === pinned) spots.forEach(s => { s[0] = Math.max(a.left + 4, Math.min(vw - w - 4, s[0])); });
      const inside = s => !tiny || (s[0] >= a.left && s[0] + w <= vw);
      const spot = spots.find(s => inside(s) && !hits([s[0] - 3, s[1] - 2, s[0] + w + 3, s[1] + h + 2]));
      if (!spot) continue;
      taken.push([spot[0] - 3, spot[1] - 2, spot[0] + w + 3, spot[1] + h + 2]);
      hidden.delete(c);
      c.label.hidden = false;
      c.label.className = missed ? 'missed' : '';
      c.label.style.fontSize = `${size}px`;
      c.label.style.transform = `translate(${spot[0]}px,${spot[1]}px)`;
    }
    for (const c of hidden) c.label.hidden = true;
    for (const c of countries) if (!over && !have.has(c.id)) c.dot.hidden = true;
  }

  // ---------- Panel ----------
  function render() {
    const have = new Set(found);
    $('score').textContent = `${found.length} / ${TOTAL}`;
    $('form').hidden = $('give-up').hidden = over;
    $('new').hidden = !over;
    for (const c of countries) c.path.setAttribute('class', have.has(c.id) ? 'found' : over ? 'missed' : '');
    const newest = [...found].reverse().map(id => byId.get(id));
    for (const [name, r] of Object.entries(regions)) {
      const mine = newest.filter(c => c.region === name);
      const rest = over ? countries.filter(c => c.region === name && !have.has(c.id)) : [];
      r.count.textContent = `${mine.length}/${r.total}`;
      r.list.replaceChildren(...[...rest, ...mine].map(c => {
        const li = document.createElement('li'), b = document.createElement('button'), s = document.createElement('span');
        if (!have.has(c.id)) li.className = 'missed';
        s.textContent = c.name;
        b.type = 'button';
        b.title = 'Show on map';
        b.append(c.flag, s);
        b.onclick = () => goTo(c);
        li.append(b);
        return li;
      }));
    }
    redraw();
  }
  const say = (text, good) => { $('message').textContent = text; $('message').className = good ? 'good' : ''; };

  $('form').onsubmit = e => {
    e.preventDefault();
    const text = clean($('guess').value);
    if (!text) return;
    const id = lookup.get(text);
    if (!id) return say('Not a guessable country. Give it another try!');
    $('guess').value = '';
    if (found.includes(id)) { pinned = id; redraw(); return say('Country already guessed!'); }
    found.push(id);
    pinned = id;
    say('');
    if (found.length === TOTAL) { over = true; $('won').showModal(); }
    save();
    render();
  };
  $('guess').oninput = () => say('');
  $('give-up').onclick = () => { $('confirm').returnValue = 'no'; $('confirm').showModal(); };
  $('confirm').onclose = () => {
    if ($('confirm').returnValue !== 'yes') return;
    over = true; pinned = null;
    say(`You named ${found.length} of ${TOTAL} countries.`, true);
    save(); render();
    $('panel').scrollTop = 0;
  };
  $('new').onclick = () => {
    found = []; over = false; pinned = null;
    say(''); save(); render(); glide(home);
    $('guess').focus();
  };
  $('welcome').onclose = () => { save(); if (wide.matches) $('guess').focus(); };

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
  document.fonts?.ready.then(() => { measureAll(); redraw(); });
  render();
  if (!started) $('welcome').showModal();
}
