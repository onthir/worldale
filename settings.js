// Player settings, avatars and confetti.
{
  const KEY = 'worldale-settings';
  const defaults = { music: true, musicVolume: 50, sounds: true, soundVolume: 70, motion: true, miles: false, avatar: '' };
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* saving is blocked */ }
  const now = { ...defaults };
  for (const k in defaults) if (typeof saved[k] === typeof defaults[k]) now[k] = saved[k];
  const listeners = [], system = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => !now.motion || system.matches;
  const mark = () => document.documentElement.classList.toggle('still', still());
  system.addEventListener('change', () => { mark(); listeners.forEach(f => f('motion')); });

  window.Settings = {
    get: k => now[k],
    set(k, v) {
      now[k] = v;
      try { localStorage.setItem(KEY, JSON.stringify(now)); } catch { /* saving is blocked */ }
      mark();
      listeners.forEach(f => f(k));
    },
    on: f => listeners.push(f),
    still,
  };
  mark();

  // ---------- Avatars ----------
  // A code such as a3c5h2 picks the character, the background color and the extra.
  const INK = '#1a1446';
  const COLORS = [['Sun', '#ffc917'], ['Coral', '#ff6b5e'], ['Pink', '#ff7ac2'], ['Sky', '#3fc6ff'], ['Mint', '#1fd6b0'], ['Lime', '#a4e03a'], ['Violet', '#9b7bff'], ['Night', '#2d2a8c']];
  const eyes = (y = 55, gap = 11) => `<g class="blink" fill="${INK}"><circle cx="${50 - gap}" cy="${y}" r="4"/><circle cx="${50 + gap}" cy="${y}" r="4"/><g fill="#fff"><circle cx="${51.4 - gap}" cy="${y - 1.4}" r="1.4"/><circle cx="${51.4 + gap}" cy="${y - 1.4}" r="1.4"/></g></g>`;
  const smile = (y, w = 5) => `<path d="M${50 - w} ${y}q${w} ${w} ${w * 2} 0" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`;
  const head = (fill, rx = 28, ry = 25) => `<ellipse cx="50" cy="56" rx="${rx}" ry="${ry}" fill="${fill}"/>`;
  const body = fill => `<path d="M20 104c0-18 12-26 30-26s30 8 30 26z" fill="${fill}"/>`;
  const both = s => s + `<g transform="matrix(-1 0 0 1 100 0)">${s}</g>`;
  const CHARACTERS = [
    ['Fox', body('#1d3fff') + both('<path d="M24 46 25 19 45 34z" fill="#f2681c"/><path d="M28 39l1-12 9 7z" fill="#5b2412"/>') + head('#ff8230') + both('<path d="M22 58c10-2 20 4 28 14-3 7-6 9-9 8-10-2-19-10-19-22z" fill="#fff"/>') + eyes(54) + `<ellipse cx="50" cy="66" rx="4.5" ry="3.4" fill="${INK}"/>` + smile(71, 4)],
    ['Cat', body('#ff6b5e') + both('<path d="M24 48 24 21 44 35z" fill="#5a62a8"/><path d="M28 41l0-12 9 7z" fill="#ff9fcf"/>') + head('#6d76c4') + '<path d="M44 33h3v9h-3zM51 32h3v9h-3z" fill="#4c5497"/><ellipse cx="50" cy="67" rx="12" ry="8.5" fill="#dfe3ff"/>' + eyes(54) + '<path d="M46 62h8l-4 4.5z" fill="#ff6fae"/>' + smile(68, 4) + both(`<path d="M34 65 19 62M34 69l-14 2" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>`)],
    ['Panda', body('#1fc79f') + both(`<circle cx="28" cy="35" r="10" fill="${INK}"/>`) + head('#fff', 29) + both(`<ellipse cx="38" cy="55" rx="8" ry="9.5" transform="rotate(25 38 55)" fill="${INK}"/>`) + '<g class="blink"><circle cx="39" cy="54" r="3.6" fill="#fff"/><circle cx="61" cy="54" r="3.6" fill="#fff"/></g>' + `<ellipse cx="50" cy="65" rx="4" ry="3" fill="${INK}"/>` + smile(70, 4)],
    ['Frog', body('#ffc917') + both('<circle cx="35" cy="37" r="11" fill="#43c443"/>') + '<ellipse cx="50" cy="58" rx="31" ry="23" fill="#54d94f"/>' + both('<circle cx="35" cy="37" r="7.5" fill="#fff"/><circle cx="29" cy="64" r="4.5" fill="#ff8f8f"/>') + `<g class="blink" fill="${INK}"><circle cx="36" cy="38" r="4"/><circle cx="64" cy="38" r="4"/></g>` + `<path d="M34 63q16 14 32 0" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>`],
    ['Owl', body('#8a4b2a') + both('<path d="M25 42 24 24 42 34z" fill="#8a4b2a"/>') + head('#a8602f') + both('<circle cx="38" cy="54" r="12.5" fill="#ffe9c4"/>') + eyes(54, 12) + '<path d="M45 60h10l-5 9z" fill="#ffb01f"/>' + '<path d="M42 74q8 5 16 0" fill="none" stroke="#ffe9c4" stroke-width="2.4" stroke-linecap="round"/>'],
    ['Bunny', body('#9b7bff') + both('<ellipse cx="38" cy="24" rx="7.5" ry="19" transform="rotate(-9 38 24)" fill="#fff"/><ellipse cx="38" cy="25" rx="3.6" ry="13" transform="rotate(-9 38 25)" fill="#ff9fcf"/>') + head('#fff', 27) + both('<circle cx="30" cy="65" r="5" fill="#ffc4de"/>') + eyes(56) + '<path d="M46.5 63h7l-3.5 4z" fill="#ff6fae"/><path d="M46.5 70h7v5.5h-7z" fill="#fff" stroke="#1a1446" stroke-width="1.4"/>' + smile(68, 4)],
    ['Robot', body('#8fa0c8') + `<path d="M50 32V21" stroke="#8fa0c8" stroke-width="4"/><circle cx="50" cy="19" r="5" fill="#ff5a4e"/>` + both('<rect x="15" y="49" width="9" height="16" rx="4" fill="#8fa0c8"/>') + `<rect x="21" y="32" width="58" height="47" rx="13" fill="#d8e1f7"/><rect x="28" y="40" width="44" height="31" rx="9" fill="${INK}"/>` + '<g class="blink" fill="#35f0d0"><circle cx="40" cy="53" r="4.5"/><circle cx="60" cy="53" r="4.5"/></g><path d="M43 62q7 5 14 0" fill="none" stroke="#35f0d0" stroke-width="2.6" stroke-linecap="round"/>'],
    ['Lion', body('#ff6b5e') + '<g fill="#c9581a">' + Array.from({ length: 12 }, (_, i) => `<circle cx="${(50 + 27 * Math.cos(i * Math.PI / 6)).toFixed(1)}" cy="${(55 + 25 * Math.sin(i * Math.PI / 6)).toFixed(1)}" r="10"/>`).join('') + '</g>' + head('#ffc24a', 24, 22) + '<ellipse cx="50" cy="66" rx="10" ry="7.5" fill="#fff0cf"/>' + eyes(53, 10) + `<path d="M45.5 60h9l-4.5 5z" fill="${INK}"/>` + smile(67, 4)],
  ];
  const EXTRAS = [
    ['Nothing', ''],
    ['Sun hat', '<ellipse cx="50" cy="37" rx="35" ry="7.5" fill="#d9a24a"/><path d="M31 36c0-16 6-22 19-22s19 6 19 22c-10 4-28 4-38 0z" fill="#efbd62"/><path d="M31 31c11 4 27 4 38 0v5c-10 4-28 4-38 0z" fill="#d9203c"/>'],
    ['Beanie', '<path d="M25 41c0-18 10-26 25-26s25 8 25 26z" fill="#1d3fff"/><rect x="22" y="34" width="56" height="10" rx="5" fill="#ffc917"/><circle cx="50" cy="13" r="6.5" fill="#ffc917"/>'],
    ['Crown', '<path d="M30 38 27 15l12 10L50 11l11 14 12-10-3 23z" fill="#ffc917" stroke="#d98a00" stroke-width="2" stroke-linejoin="round"/><circle cx="50" cy="29" r="3.5" fill="#e8324a"/><circle cx="38" cy="31" r="2.5" fill="#1d3fff"/><circle cx="62" cy="31" r="2.5" fill="#1d3fff"/>'],
    ['Headphones', '<path d="M21 56C18 20 82 20 79 56" fill="none" stroke="#1a1446" stroke-width="6"/><rect x="14" y="47" width="13" height="21" rx="6.5" fill="#ff3d7f"/><rect x="73" y="47" width="13" height="21" rx="6.5" fill="#ff3d7f"/>'],
    ['Party hat', '<path d="M34 37 50 5l16 32c-9 4-23 4-32 0z" fill="#ff3d7f"/><path d="M41 23l18 0 3.5 7H37.5z" fill="#ffc917"/><circle cx="50" cy="6" r="5" fill="#35e0ff"/>'],
    ['Flower', '<g transform="translate(70 34)"><g fill="#ff5fa8"><circle cy="-7" r="6"/><circle cx="6.7" cy="-2" r="6"/><circle cx="4" cy="6" r="6"/><circle cx="-4" cy="6" r="6"/><circle cx="-6.7" cy="-2" r="6"/></g><circle r="5" fill="#ffc917"/></g>'],
    ['Glasses', '<g fill="#fff6" stroke="#e8324a" stroke-width="3.2"><circle cx="38" cy="54" r="9.5"/><circle cx="62" cy="54" r="9.5"/></g><path d="M47.5 53q2.5-2 5 0" fill="none" stroke="#e8324a" stroke-width="3.2"/>'],
  ];
  const parts = code => { const m = /^a([0-7])c([0-7])h([0-7])$/.exec(code); return m && m.slice(1).map(Number); };
  const random = () => `a${Math.floor(Math.random() * 8)}c${Math.floor(Math.random() * 8)}h${Math.floor(Math.random() * 8)}`;
  // Old scores have no avatar, so the name picks one.
  const fromName = name => { let n = 7; for (const ch of String(name)) n = (n * 31 + ch.codePointAt(0)) >>> 0; return `a${n % 8}c${(n >>> 3) % 8}h${(n >>> 6) % 8}`; };
  if (!parts(now.avatar)) Settings.set('avatar', random());
  window.Avatar = {
    CHARACTERS: CHARACTERS.map(c => c[0]), COLORS, EXTRAS: EXTRAS.map(e => e[0]), parts, random, fromName,
    svg(code, name = '') {
      const [a, c, h] = parts(code) || parts(fromName(name));
      return `<svg viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="${COLORS[c][1]}"/><circle cx="50" cy="58" r="42" fill="#fff" opacity=".22"/>${CHARACTERS[a][1]}${EXTRAS[h][1]}</svg>`;
    },
  };

  // ---------- Confetti ----------
  const canvas = document.getElementById('fx'), g = canvas.getContext('2d'), bits = [];
  let running = false, last = 0;
  const PAINT = ['#ffc917', '#ff5a4e', '#ff3d7f', '#1fd6b0', '#35b8ff', '#9b7bff', '#ffffff'];
  function frame(t) {
    const dt = Math.min(0.05, (t - last) / 1000), dpr = Math.min(2, devicePixelRatio || 1);
    last = t;
    if (canvas.width !== Math.round(innerWidth * dpr) || canvas.height !== Math.round(innerHeight * dpr)) { canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, innerWidth, innerHeight);
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i];
      b.age += dt;
      if (b.age > b.life || b.y > innerHeight + 30) { bits.splice(i, 1); continue; }
      g.globalAlpha = Math.min(1, (b.life - b.age) * 3);
      if (b.ring) {
        const p = b.age / b.life;
        g.strokeStyle = b.color; g.lineWidth = 6 * (1 - p); g.beginPath(); g.arc(b.x, b.y, 8 + 60 * (1 - (1 - p) ** 3), 0, 7); g.stroke();
        continue;
      }
      b.vy += 620 * dt; b.vx *= 1 - 1.6 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt;
      g.save(); g.translate(b.x, b.y); g.rotate(b.a); g.scale(1, Math.cos(b.age * b.flip));
      g.fillStyle = b.color;
      if (b.round) { g.beginPath(); g.arc(0, 0, b.s / 2, 0, 7); g.fill(); } else g.fillRect(-b.s / 2, -b.s / 3, b.s, b.s / 1.5);
      g.restore();
    }
    g.globalAlpha = 1;
    if (bits.length) requestAnimationFrame(frame); else { running = false; g.clearRect(0, 0, innerWidth, innerHeight); }
  }
  const go = () => { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } };
  const bit = (x, y, vx, vy) => bits.push({ x, y, vx, vy, a: Math.random() * 7, va: Math.random() * 10 - 5, s: 7 + Math.random() * 8, flip: 5 + Math.random() * 8, round: Math.random() < 0.3, color: PAINT[Math.floor(Math.random() * PAINT.length)], age: 0, life: 1.4 + Math.random() * 1.6 });
  window.FX = {
    burst(x, y, n = 26) {
      if (still()) return;
      bits.push({ ring: true, x, y, color: '#fff', age: 0, life: 0.7 });
      for (let i = 0; i < n; i++) { const a = Math.random() * 7, v = 120 + Math.random() * 300; bit(x, y, Math.cos(a) * v, Math.sin(a) * v - 180); }
      go();
    },
    party() {
      if (still()) return;
      for (const side of [0, 1]) for (let i = 0; i < 90; i++) bit(side * innerWidth, innerHeight * 0.75, (side ? -1 : 1) * (200 + Math.random() * 900), -400 - Math.random() * 800);
      go();
    },
  };
}
