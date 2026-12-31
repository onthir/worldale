{
  const { w: W, h: H, other, countries } = window.WORLD;
  const $ = id => document.getElementById(id);
  const byId = new Map(countries.map(c => [c.id, c]));
  const MODES = {
    countries: { tagline: 'Name every country in the world', hint: 'Country name', label: 'Guess a country', noun: 'countries', title: 'Countries' },
    flags: { tagline: 'Name the country for every flag', hint: 'Country name', label: 'Which country has this flag?', noun: 'flags', title: 'Flags', asks: true },
    capitals: { tagline: 'Name every capital city', hint: 'Capital city', label: 'Name the capital', noun: 'capitals', title: 'Capitals', asks: true },
    shapes: { tagline: 'Name the country from its outline', hint: 'Country name', label: 'Which country has this shape?', noun: 'shapes', title: 'Shapes', asks: true },
    mystery: { tagline: 'Find the mystery country', hint: 'Guess any country', label: 'Guess the mystery country', noun: 'guesses', title: 'Mystery' },
  };
  // The countries each game asks about. Shapes leaves out tiny ones, whose outlines are only a few points.
  for (const m in MODES) MODES[m].pool = new Set(countries.filter(c => m !== 'shapes' || c.area >= 2).map(c => c.id));
  const totalOf = m => MODES[m].pool.size;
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
  // Every accepted spelling, pointing to the countries it can mean.
  const index = namesOf => {
    const m = new Map();
    for (const c of countries) for (const n of namesOf(c)) {
      const k = clean(n);
      if (!m.has(k)) m.set(k, new Set());
      m.get(k).add(c.id);
    }
    return m;
  };
  const countryNames = index(c => [c.name, ...c.names]);
  const capitalNames = index(c => c.capitals);

  // Letters that are wrong, missing, extra or swapped. Stops counting past max.
  function slips(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let two = [], one = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const row = [i];
      for (let j = 1; j <= b.length; j++) {
        row[j] = Math.min(one[j] + 1, row[j - 1] + 1, one[j - 1] + (a[i - 1] !== b[j - 1]));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], two[j - 2] + 1);
      }
      if (Math.min(...row) > max) return max + 1;
      [two, one] = [one, row];
    }
    return one[b.length];
  }
  // What a typed answer means: exact, fixed (one slip, only one possibility), or a few close suggestions.
  // It looks only at what was typed, so it never hints at the answer to a question.
  function understand(text, names) {
    if (names.has(text)) return { ids: names.get(text) };
    const max = text.length < 4 ? 0 : text.length < 5 ? 1 : text.length < 8 ? 2 : 3;
    const all = [];
    if (max) for (const [k, ids] of names) {
      const n = k.length < 4 ? max + 1 : slips(text, k, max);
      if (n <= max) all.push({ ids, n });
    }
    // Several spellings can point to the same place, so keep the closest one for each.
    const near = [], seen = new Set();
    for (const x of all.sort((a, b) => a.n - b.n || b.ids.size - a.ids.size)) {
      if ([...x.ids].every(id => seen.has(id))) continue;
      x.ids.forEach(id => seen.add(id));
      near.push(x);
    }
    if (text.length >= 5 && near[0]?.n === 1 && !(near[1]?.n === 1)) return { ids: near[0].ids, fixed: true };
    return { near: near.filter(x => x.n <= near[0].n + 1).map(x => x.ids) };
  }

  // ---------- State ----------
  // One game at a time: mode, player name, practice, shown (the answer revealed in practice), start and end time, found (ids, oldest first), queue (ids still to ask, current one first).
  const GAME = 'worldale-game';
  const shuffled = ids => {
    for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
    return ids;
  };
  const store = (k, v) => { try { localStorage.setItem(k, v); } catch { /* saving is blocked */ } };
  const recall = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const everyone = m => shuffled([...MODES[m].pool]);
  const idle = () => ({ mode: 'countries', name: '', practice: false, shown: null, start: 0, end: 0, over: false, found: [], queue: [] });

  // ---------- Mystery ----------
  // In Mystery, found holds the guesses and queue holds just the hidden country until it is guessed.
  const today = () => { const d = new Date(); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`; };
  // Everyone gets the same country each day, and none repeats until all 197 have been used.
  function mysteryOf(day) {
    const n = Math.round(Date.UTC(+day.slice(0, 4), +day.slice(4, 6) - 1, +day.slice(6)) / 864e5);
    let seed = Math.floor(n / countries.length) + 1;
    const random = () => { // mulberry32
      seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const ids = countries.map(c => c.id).sort();
    for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
    return ids[n % ids.length];
  }
  const playedToday = () => recall('worldale-mystery-day') === today();
  const boardOf = (m, day = today()) => (m === 'mystery' ? `mystery_${day}` : m);
  const answerId = () => game.queue[0] || game.found.at(-1);
  // Pale is far, dark red is touching.
  const HEAT = [[0, [128, 0, 32]], [0.04, [189, 0, 38]], [0.13, [240, 59, 32]], [0.3, [253, 141, 60]], [0.55, [254, 204, 92]], [1, [255, 243, 200]]];
  function heat(km) {
    const t = Math.min(1, km / 15000), i = Math.max(1, HEAT.findIndex(h => h[0] >= t)), [a, p] = HEAT[i - 1], [b, q] = HEAT[i];
    const f = (t - a) / (b - a);
    return `rgb(${p.map((v, j) => Math.round(v + (q[j] - v) * f)).join()})`;
  }
  const away = c => Globe.distance(c, byId.get(answerId()));
  const far = km => (km === 0 ? 'Touching it' : `${km.toLocaleString('en-US')} km`);

  function load() {
    try {
      const s = JSON.parse(recall(GAME));
      if (!s || !Object.hasOwn(MODES, s.mode) || !(s.start > 0) || !Array.isArray(s.found)) return idle();
      const { pool } = MODES[s.mode];
      if (s.mode === 'mystery') {
        const guesses = [...new Set(s.found)].filter(id => pool.has(id)), hidden = [s.queue?.[0]].filter(id => pool.has(id) && !guesses.includes(id));
        if (!hidden.length && !s.over) return idle();
        return { mode: s.mode, name: String(s.name), practice: !!s.practice, shown: s.practice && hidden.includes(s.shown) ? s.shown : null, day: String(s.day), start: s.start, end: s.end || 0, over: !!s.over, found: guesses, queue: hidden };
      }
      const found = [...new Set(s.found)].filter(id => pool.has(id));
      const queue = [...new Set([...(Array.isArray(s.queue) ? s.queue : []), ...everyone(s.mode)])].filter(id => pool.has(id) && !found.includes(id));
      return { mode: s.mode, name: String(s.name), practice: !!s.practice, shown: s.practice && queue.includes(s.shown) ? s.shown : null, start: s.start, end: s.end || 0, over: !!s.over, found, queue };
    } catch { return idle(); }
  }
  let game = load(), mode = game.mode;
  const playing = () => game.start > 0 && !game.over;
  const target = () => (MODES[mode].asks && playing() ? byId.get(game.queue[0]) : null);
  // The country highlighted on the map: an answer shown in practice, or the one a capital question is about.
  const marked = () => (playing() && game.shown ? byId.get(game.shown) : mode === 'capitals' ? target() : null);
  const save = () => store(GAME, JSON.stringify(game));

  // The outline of a country's mainland and nearby islands, without far away territories, and the box it fits in.
  function outline(c) {
    const rings = c.d.split('M').filter(Boolean).map(d => {
      const p = d.replace('Z', '').split('L').map(q => q.split(',').map(Number));
      const xs = p.map(q => q[0]), ys = p.map(q => q[1]);
      const area = Math.abs(p.reduce((a, q, i) => { const n = p[(i + 1) % p.length]; return a + q[0] * n[1] - n[0] * q[1]; }, 0)) / 2;
      return { d: `M${d}`, area, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
    }).sort((a, b) => b.area - a.area);
    const main = rings[0], reach = c.size * 0.3, keep = [main];
    let box = main.box, rest = rings.slice(1).filter(r => r.area > main.area * 0.002), found;
    do {
      // Near enough, or a big part of the country, like the two halves of Malaysia.
      found = rest.find(({ box: b, area }) => area > main.area * 0.5 || Math.max(b[0] - box[2], box[0] - b[2], b[1] - box[3], box[1] - b[3]) < reach);
      if (found) {
        const b = found.box;
        keep.push(found);
        rest = rest.filter(r => r !== found);
        box = [Math.min(box[0], b[0]), Math.min(box[1], b[1]), Math.max(box[2], b[2]), Math.max(box[3], b[3])];
      }
    } while (found);
    return { d: keep.map(r => r.d).join(''), box };
  }

  Globe.outline = outline;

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
      regions[name] = { count: box.querySelector('span'), list: box.querySelector('ul') };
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
    if (mode === 'mystery') { spin.zoom = closer(spin.zoom * f); return redraw(); }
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

  // The globe: what it faces and how close it is.
  let spin = { lon: 15, lat: 20, zoom: 1 }, moving = false; // a moving globe is drawn with less detail
  const pointers = new Map();
  const radius = () => { const a = clear(); return Math.max(40, Math.min(a.w, a.h) / 2 - 14) * spin.zoom; };
  const tilt = lat => Math.max(-85, Math.min(85, lat));
  const closer = z => Math.max(1, Math.min(40, z));
  function turn(to) {
    cancelAnimationFrame(anim);
    moving = false;
    if (calm.matches) { spin = to; return redraw(); }
    const from = { ...spin }, t0 = performance.now(), way = ((to.lon - from.lon) % 360 + 540) % 360 - 180;
    const step = now => {
      const t = Math.min(1, Math.max(0, (now - t0) / 700)), e = 1 - (1 - t) ** 3;
      spin = { lon: from.lon + way * e, lat: from.lat + (to.lat - from.lat) * e, zoom: from.zoom * (to.zoom / from.zoom) ** e };
      moving = t < 1;
      redraw();
      if (t < 1) anim = requestAnimationFrame(step);
    };
    anim = requestAnimationFrame(step);
  }
  const turnTo = (c, zoom = spin.zoom) => { const [lon, lat] = Globe.at(c); turn({ lon, lat: tilt(lat), zoom }); };

  function goTo(c) {
    if (mode === 'mystery') { pinned = [c.id]; return turnTo(c, closer(Math.max(spin.zoom, Math.min(12, 30 / Math.max(c.size, 2))))); }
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
    const have = new Set(game.found), a = clear(), vw = a.left + a.w, taken = [], round = mode === 'mystery';
    let spotOf = c => ({ x: c.at[0] * view.k + view.x, y: c.at[1] * view.k + view.y, px: c.size * view.k, front: true });
    const color = c => (!round ? '' : c.id === answerId() ? (have.has(c.id) ? '#3cb371' : playing() && !game.shown ? '' : '#4aa3ff') : have.has(c.id) ? heat(away(c)) : '');
    if (round) {
      spotOf = Globe.draw($('globe'), { width: map.clientWidth, height: map.clientHeight, cx: a.left + a.w / 2, cy: a.h / 2, r: radius(), lon: spin.lon, lat: spin.lat, fill: color, quick: moving || pointers.size > 0 });
    } else $('world').setAttribute('transform', `translate(${view.x} ${view.y}) scale(${view.k})`);
    // The flag and shape quizzes must not show where the answer is, until practice reveals it.
    const asked = marked();
    const first = [...(asked ? [asked.id] : []), ...pinned];
    const rank = c => { const i = first.indexOf(c.id); return i < 0 ? first.length : i; };
    const shown = countries.filter(c => (game.over && (round ? c.id === answerId() : MODES[mode].pool.has(c.id))) || have.has(c.id) || c === asked)
      .sort((p, q) => rank(p) - rank(q) || q.area - p.area);
    const hidden = new Set(countries);
    const hits = b => taken.some(t => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]);
    for (const c of shown) {
      const { x, y, px, front } = spotOf(c), tiny = px < (c === asked ? 40 : 9); // keep the name off a small highlighted country
      const state = have.has(c.id) ? '' : c === asked ? 'target' : 'missed';
      const text = mode === 'capitals' && c !== asked ? c.capital : c.name, em = widthOf(text);
      const visible = front && x > a.left - 60 && x < vw + 60 && y > -20 && y < a.h + 20;
      c.dot.hidden = !(tiny && visible);
      if (!c.dot.hidden) {
        c.dot.style.transform = `translate(${x}px,${y}px)`;
        c.dot.className = state;
        c.dot.style.background = color(c);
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
    const round = mode === 'mystery';
    $('score').textContent = round ? `${found.length} ${found.length === 1 ? 'guess' : 'guesses'}` : `${found.length} / ${totalOf(mode)}`;
    $('globe').hidden = $('guesses').hidden = !round;
    $('shapes').style.display = round ? 'none' : '';
    $('regions').hidden = round;
    map.classList.toggle('round', round);
    if (round) listGuesses();
    $('tagline').textContent = m.tagline;
    $('player').textContent = game.name;
    $('who').hidden = !game.start;
    tick();
    $('guess').placeholder = m.hint;
    $('guess-label').textContent = m.label;
    $('ask').hidden = !t;
    if (t) {
      if (mode === 'shapes') $('flag').removeAttribute('src');
      else if ($('flag').getAttribute('src') !== t.flag) $('flag').src = t.flag;
      $('flag').alt = mode === 'flags' ? 'The flag to guess' : '';
      $('ask').className = mode === 'capitals' ? 'small' : mode;
      if (mode === 'shapes') {
        const { d, box: [x0, y0, x1, y1] } = outline(t);
        $('shape').setAttribute('viewBox', `${x0} ${y0} ${x1 - x0} ${y1 - y0}`);
        $('shape').firstChild.setAttribute('d', d);
      }
      if (mode !== 'capitals') $('question').textContent = m.label;
      else {
        const b = document.createElement('b');
        b.textContent = t.name;
        $('question').replaceChildren(`What is the capital of ${THE.has(t.id) ? 'the ' : ''}`, b, '?');
      }
      $('skip').hidden = game.queue.length < 2;
      $('skip').textContent = game.shown ? 'Next' : 'Skip';
      $('where').hidden = mode !== 'capitals';
      if (mode !== 'shapes' && game.queue[1]) new Image().src = byId.get(game.queue[1]).flag; // ready before it is needed
    }
    $('form').hidden = $('give-up').hidden = !playing();
    $('new').hidden = !over;
    $('show').hidden = !(playing() && game.practice && !((t || round) && game.shown));
    $('show').textContent = t || round ? 'Show answer' : 'Show me a country';
    for (const c of countries) c.path.setAttribute('class', have.has(c.id) ? 'found' : !m.pool.has(c.id) ? 'other' : over ? 'missed' : c === marked() ? 'target' : '');
    const newest = [...found].reverse().map(id => byId.get(id));
    for (const [name, r] of Object.entries(regions)) {
      const mine = newest.filter(c => c.region === name);
      const rest = over ? countries.filter(c => c.region === name && m.pool.has(c.id) && !have.has(c.id)) : [];
      r.count.textContent = `${mine.length}/${countries.filter(c => c.region === name && m.pool.has(c.id)).length}`;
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
  const say = (text, good) => { $('suggest').hidden = true; $('message').textContent = text; $('message').className = good ? 'good' : ''; };

  function listGuesses() {
    const rows = game.found.map(id => byId.get(id)).map(c => ({ c, km: away(c), hit: c.id === answerId() })).sort((a, b) => b.hit - a.hit || a.km - b.km);
    $('scale').querySelector('i').style.background = `linear-gradient(90deg, ${[15000, 9000, 6000, 3000, 1500, 500, 0].map(heat).join()})`;
    $('guesses').querySelector('ol').replaceChildren(...rows.map(({ c, km, hit }) => {
      const li = document.createElement('li'), b = document.createElement('button'), dot = document.createElement('i'), img = new Image(20, 15), name = document.createElement('span'), d = document.createElement('span');
      dot.style.background = hit ? '#3cb371' : heat(km);
      img.alt = ''; img.src = c.flag;
      name.textContent = c.name;
      d.textContent = hit ? 'Found it!' : far(km);
      if (hit) li.className = 'answer';
      b.type = 'button'; b.title = 'Show on globe';
      b.append(dot, img, name, d);
      b.onclick = () => goTo(c);
      li.append(b);
      return li;
    }));
  }
  function guessMystery(c, note) {
    const before = game.found.length ? away(byId.get(game.found.at(-1))) : null;
    $('guess').value = '';
    game.found.push(c.id);
    pinned = [c.id];
    if (c.id === game.queue[0]) { game.queue = []; turnTo(c); return finish(); }
    const km = away(c), trend = before === null ? '' : km < before ? ' Warmer!' : km > before ? ' Colder.' : ' Just as close.';
    say(km === 0 ? `${note}${c.name} touches the mystery country!${trend}` : `${note}${c.name} is ${far(km)} away.${trend}`, true);
    save(); render(); turnTo(c);
  }

  // Bring the highlighted country into view if you have zoomed away from it.
  function reveal() {
    const t = marked();
    if (!t) return;
    if (mode === 'mystery') return turnTo(t);
    const a = clear(), x = t.at[0] * view.k + view.x, y = t.at[1] * view.k + view.y;
    if (x > a.left + 20 && x < a.left + a.w - 20 && y > 20 && y < a.h - 20) return;
    glide({ k: view.k, x: a.left + a.w / 2 - t.at[0] * view.k, y: a.h / 2 - t.at[1] * view.k });
  }
  function correct(c, text) {
    $('guess').value = '';
    game.found.push(c.id);
    game.queue = game.queue.filter(id => id !== c.id);
    if (target() || game.shown === c.id || !game.queue.length) game.shown = null;
    pinned = [c.id];
    say(text, true);
    if (game.found.length === totalOf(mode)) return finish();
    save();
    render();
    reveal();
  }

  // Mark an answer that is understood. ids: the countries it can mean. note: said first when the spelling was fixed.
  function answer(ids, note = '') {
    const t = target(), id = [...ids][0], named = byId.get(id);
    if (mode === 'capitals') {
      if (ids.has(t.id)) return correct(t, `Correct! ${t.capital} is the capital of ${inText(t)}.`);
      return say(`${note}${named.capital} is not the capital of ${inText(t)}. Give it another try!`);
    }
    if (t) {
      if (id === t.id) return correct(t, `Correct! That was ${mode === 'flags' ? 'the flag' : 'the shape'} of ${inText(t)}.`);
      if (mode === 'flags' && TWINS[t.id] === id) return say(`So close! The flag of ${inText(named)} looks almost the same. Which other country is it?`);
      return say(`${note}Not ${inText(named)}. Give it another try!`);
    }
    if (game.found.includes(id)) { $('guess').value = ''; pinned = [id]; redraw(); return say(`${named.name} is already guessed!`); }
    if (mode === 'mystery') return guessMystery(named, note);
    correct(named, note);
  }
  $('form').onsubmit = e => {
    e.preventDefault();
    const text = clean($('guess').value);
    if (!text || !playing()) return;
    const names = mode === 'capitals' ? capitalNames : countryNames;
    const label = id => (mode === 'capitals' ? byId.get(id).capital : byId.get(id).name);
    if (mode === 'capitals' && !names.has(text) && countryNames.get(text)?.has(target().id)) return say('That’s the country. What is its capital?');
    const { ids, fixed, near } = understand(text, names);
    if (ids) return answer(ids, fixed ? `Spelling fixed: ${label([...ids][0])}. ` : '');
    const offer = near.filter(([id]) => MODES[mode].asks || !game.found.includes(id)).slice(0, 3);
    if (!offer.length) return say(mode === 'capitals' ? 'Not a capital city we know. Give it another try!' : 'Not a guessable country. Give it another try!');
    say('');
    $('suggest').hidden = false;
    $('suggest').replaceChildren('Did you mean', ...offer.map(ids => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label([...ids][0]);
      b.onclick = () => { answer(ids); $('guess').focus({ preventScroll: true }); };
      return b;
    }));
  };
  $('guess').oninput = () => say('');
  // Practice only. A shown answer counts once it is typed, otherwise the question comes back later.
  $('show').onclick = () => {
    if (!playing() || !game.practice) return;
    const t = target();
    if (t || mode === 'mystery') game.shown = game.queue[0];
    else {
      const rest = game.queue.filter(id => id !== game.shown);
      if (rest.length) game.shown = rest[Math.floor(Math.random() * rest.length)];
    }
    const c = byId.get(game.shown);
    $('guess').value = '';
    say(mode === 'capitals' ? `The capital of ${inText(c)} is ${c.capital}. Type it, or press Next.`
      : t ? `This is ${inText(c)}. Type it, or press Next.` : mode === 'mystery' ? `The mystery country is ${inText(c)}. Type it to finish.` : `This is ${inText(c)}. Type it to add it to your map.`, true);
    pinned = [];
    save(); render(); reveal();
    $('guess').focus({ preventScroll: true });
  };
  $('skip').onclick = () => {
    const seen = game.shown;
    game.shown = null;
    game.queue.push(game.queue.shift());
    $('guess').value = '';
    say(seen ? '' : 'Skipped. It will come back later.', true);
    save(); render(); reveal();
    $('guess').focus({ preventScroll: true });
  };
  $('where').onclick = () => { const t = target(); goTo(t); pinned = []; };
  $('give-up').onclick = () => {
    $('confirm').returnValue = 'no';
    $('confirm-text').textContent = mode === 'mystery' ? `Your game ends here and the mystery country is shown.${game.practice ? '' : ' There is no score, and the next new country comes tomorrow.'}` : game.practice ? 'Your practice ends here, and every one you missed is shown on the map.'
      : 'Your game ends here, your score goes on the leaderboard, and every one you missed is shown on the map.';
    $('confirm').showModal();
  };
  $('confirm').onclose = () => { if ($('confirm').returnValue === 'yes' && playing()) finish(); };
  $('new').onclick = () => openStart();

  // ---------- Clock ----------
  const elapsed = () => Math.max(0, (game.end || Date.now()) - game.start);
  function time(ms) {
    const t = Math.floor(ms / 1000), h = Math.floor(t / 3600), two = n => String(n).padStart(2, '0');
    return h ? `${h}:${two(Math.floor(t / 60) % 60)}:${two(t % 60)}` : `${Math.floor(t / 60)}:${two(t % 60)}`;
  }
  function tick() { if (game.start) $('clock').textContent = game.practice ? 'Practice' : time(elapsed()); }
  setInterval(tick, 500);

  // ---------- Leaderboards ----------
  const boards = document.querySelectorAll('.board');
  // Shared boards know a player by browser, device boards by name.
  const mine = r => r.player === (Leaderboard.shared ? Leaderboard.me : game.name.toLowerCase());
  async function showBoard(box, m, rows) {
    const h = document.createElement('h3'), note = document.createElement('p'), round = m === 'mystery';
    h.textContent = round ? 'Today’s Mystery leaderboard' : `${MODES[m].title} leaderboard`;
    note.className = 'note';
    note.textContent = 'Loading…';
    box.replaceChildren(h, note);
    let why = '';
    const turn = box.turn = {}; // ignore a slow answer for a board that is no longer shown
    try { rows = await (rows || Leaderboard.top(boardOf(m))); } catch (e) { rows = null; why = /^(the|Firestore) /.test(e.message) ? ` Reason: ${e.message}.` : ' Reason: no answer from the database. A connection problem or an ad blocker can cause this.'; }
    if (box.turn !== turn) return;
    if (!rows) { note.textContent = `The leaderboard could not be loaded. You can still play.${why}`; return; }
    const list = document.createElement('ol');
    rows.slice(0, 20).forEach((r, i) => {
      const li = document.createElement('li');
      for (const text of [i + 1, r.name, round ? `${r.correct} ${r.correct === 1 ? 'guess' : 'guesses'}` : `${r.correct}/${totalOf(m)}`, time(r.ms)]) {
        const cell = document.createElement('span');
        cell.textContent = text;
        li.append(cell);
      }
      if (mine(r)) li.className = 'mine';
      list.append(li);
    });
    note.textContent = (rows.length ? round ? 'Fewest guesses wins. Ties go to the fastest time.' : 'Most correct wins. Ties go to the fastest time.' : 'No scores yet. Be the first!')
      + (Leaderboard.shared ? '' : ' Scores are saved on this device only for now.');
    box.replaceChildren(h, list, note);
  }

  async function finish() {
    game.over = true;
    game.end = Date.now();
    game.shown = null;
    pinned = [];
    const { name, found, practice } = game, m = mode, ms = elapsed(), round = m === 'mystery', solved = !round || !game.queue.length, board = boardOf(m, game.day);
    const n = solved ? found.length : 0, tries = `${n} ${n === 1 ? 'guess' : 'guesses'}`;
    if (round) {
      const c = byId.get(answerId());
      say(solved ? `You found ${inText(c)} in ${tries}${practice ? '' : ` and ${time(ms)}`}.` : `The mystery country was ${inText(c)}.`, true);
    } else say(`You named ${n} of ${totalOf(m)} ${MODES[m].noun}${practice ? ' in practice' : ` in ${time(ms)}`}.`, true);
    save(); render();
    $('panel').scrollTop = 0;
    if (round) { pinned = [answerId()]; turnTo(byId.get(answerId())); }
    $('result-title').textContent = round ? (solved ? 'You found it!' : 'Better luck next time!') : n === totalOf(m) ? 'You named them all!' : `Well played, ${name}!`;
    $('result-text').textContent = $('message').textContent;
    $('result-place').textContent = practice ? 'Ready for the real thing? Turn practice off to get on the leaderboard.' : n ? 'Saving your score…' : round ? 'A new country arrives tomorrow. Practice has as many as you like.' : 'Get at least one right to join the leaderboard.';
    $('result').returnValue = 'map';
    $('result').showModal();
    if (practice) return showBoard(boards[1], m);
    let place = '';
    const posted = n ? Leaderboard.add(board, name, n, ms) : Promise.resolve();
    const rows = posted.then(ok => { if (ok === false) place = 'This score could not be accepted by the leaderboard.'; },
      () => { place = 'The leaderboard could not be reached. Your score is kept and will be sent next time you open the game.'; }).then(() => Leaderboard.top(board));
    await showBoard(boards[1], m, rows);
    if (!n) return;
    const list = await rows.catch(() => []);
    const at = list.findIndex(mine);
    $('result-place').textContent = place || (at < 0 ? 'Your score is saved.'
      : list[at].correct === n && list[at].ms === Math.round(ms) ? `You are number ${at + 1} on the leaderboard!` : `Your best is still ${list[at].correct} in ${time(list[at].ms)}, at number ${at + 1}.`);
  }
  $('result').onclose = () => { if ($('result').returnValue === 'again') openStart(); };

  // ---------- Start screen ----------
  const chosen = () => $('start-form').elements.game.value;
  function startNote() {
    const practice = $('practice').checked, done = chosen() === 'mystery' && !practice && playedToday();
    $('go').disabled = done;
    $('start-note').textContent = done ? 'You have already played today’s mystery country. Come back tomorrow, or tick Practice mode for a random one.'
      : practice ? 'Take your time. You can play one game at a time.'
      : chosen() === 'mystery' ? 'One hidden country a day, the same for everyone. The clock starts right away and you can play one game at a time.'
      : 'The clock starts right away and keeps running until you finish or give up. You can play one game at a time.';
  }
  function openStart() {
    const link = location.hash.slice(1); // worldale/#flags opens with Flags picked
    $('start-form').elements.game.value = game.start ? mode : Object.hasOwn(MODES, link) ? link : 'countries';
    $('name').value = game.name || recall('worldale-name') || '';
    $('practice').checked = game.practice;
    startNote();
    $('start').showModal();
    showBoard(boards[0], chosen());
  }
  $('start-form').onchange = e => { if (e.target.name === 'game') showBoard(boards[0], chosen()); startNote(); };
  $('name').oninput = () => $('name').setCustomValidity('');
  $('start').oncancel = e => { if (!game.start) e.preventDefault(); };
  $('start').onkeydown = e => { if (e.key === 'Escape' && !game.start) e.preventDefault(); };
  $('start').onclose = () => { if (!game.start) openStart(); };
  $('start-form').onsubmit = e => {
    e.preventDefault();
    const name = [...$('name').value.replace(/\p{C}/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 20).join('');
    if ($('go').disabled) return;
    if (!name) { $('name').setCustomValidity('Please enter a name.'); $('name').reportValidity(); return; }
    // Another tab may have started a game while this screen was open.
    const other = load();
    if (other.start && !other.over) return location.reload();
    store('worldale-name', name);
    mode = chosen();
    game = { mode, name, practice: $('practice').checked, shown: null, start: Date.now(), end: 0, over: false, found: [], queue: everyone(mode) };
    if (mode === 'mystery') {
      game.day = today();
      game.queue = game.practice ? game.queue.slice(0, 1) : [mysteryOf(game.day)];
      if (!game.practice) store('worldale-mystery-day', game.day);
      spin = { lon: 15, lat: 20, zoom: 1 };
    }
    pinned = [];
    $('guess').value = '';
    say(''); save();
    $('start').close();
    render(); glide(home);
    $('guess').focus({ preventScroll: true });
  };
  // Keep tabs in step, so two games cannot run side by side.
  addEventListener('storage', e => { if (e.key === GAME || e.key === null) location.reload(); });

  // ---------- Mouse, touch and wheel ----------
  function drag(dx, dy) {
    if (mode !== 'mystery') return setView({ k: view.k, x: view.x + dx, y: view.y + dy });
    const f = 180 / Math.PI / radius();
    spin = { ...spin, lon: spin.lon - dx * f / Math.max(0.3, Math.cos(spin.lat * Math.PI / 180)), lat: tilt(spin.lat + dy * f) };
    redraw();
  }
  const local = e => { const r = map.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const spread = () => { const [p, q] = [...pointers.values()]; return { d: Math.hypot(p[0] - q[0], p[1] - q[1]), x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2 }; };
  map.addEventListener('pointerdown', e => {
    if (e.target.closest('#zoom')) return;
    cancelAnimationFrame(anim);
    moving = false;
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
      drag(now[0] - was[0], now[1] - was[1]);
    } else if (pointers.size === 2) {
      const a = spread();
      pointers.set(e.pointerId, now);
      const b = spread();
      drag(b.x - a.x, b.y - a.y);
      if (a.d > 0) zoomAt(b.x, b.y, b.d / a.d);
    }
  });
  for (const type of ['pointerup', 'pointercancel']) map.addEventListener(type, e => {
    pointers.delete(e.pointerId);
    if (!pointers.size) { map.classList.remove('dragging'); redraw(); }
  });
  map.addEventListener('wheel', e => {
    e.preventDefault();
    cancelAnimationFrame(anim);
    moving = false;
    const unit = e.deltaMode === 1 ? 30 : 1;
    zoomAt(...local(e), Math.exp(-Math.max(-200, Math.min(200, e.deltaY * unit)) * (e.ctrlKey ? 0.01 : 0.0025)));
  }, { passive: false });
  const step = f => {
    if (mode === 'mystery') return turn({ ...spin, zoom: closer(spin.zoom * f) });
    const a = clear(), cx = a.left + a.w / 2, cy = a.h / 2, k = Math.min(Math.max(view.k * f, minK), minK * MAX), r = k / view.k;
    glide({ k, x: cx - (cx - view.x) * r, y: cy - (cy - view.y) * r });
  };
  $('zoom-in').onclick = () => step(2);
  $('zoom-out').onclick = () => step(0.5);
  $('zoom-reset').onclick = () => (mode === 'mystery' ? turn({ ...spin, zoom: 1 }) : glide(home));

  new ResizeObserver(fit).observe(map);
  document.fonts?.ready.then(() => { widths.clear(); redraw(); });
  for (const k of ['worldale', 'worldale-flags', 'worldale-capitals', 'worldale-mode']) { try { localStorage.removeItem(k); } catch { /* saving is blocked */ } } // old untimed games
  render();
  if (!game.start) openStart();
}
