// The spinning globe and the distances behind the Mystery game.
{
  const { countries, other, miller } = window.WORLD;
  const RAD = Math.PI / 180, EARTH = 6371;

  // The flat map uses the Miller projection, so undo it to get longitude and latitude.
  const place = ([x, y]) => [
    (x - miller.x) / miller.k / RAD + miller.lon,
    (2.5 * Math.atan(Math.exp(0.8 * (miller.y - y) / miller.k)) - 0.625 * Math.PI) / RAD,
  ];
  // A place as a point on a ball with radius 1.
  const vector = ([lon, lat]) => [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(a, b))));

  const ringOf = s => s.replace('Z', '').split('L').map(p => p.split(',').map(Number));
  const pieces = d => d.split('M').filter(Boolean);
  const area = r => r.reduce((a, p, i) => { const q = r[(i + 1) % r.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
  // Moving points onto a grid thins them out while shared borders still match exactly.
  function thin(ring, grid) {
    const out = [];
    for (const p of ring) {
      const q = [Math.round(p[0] / grid) * grid, Math.round(p[1] / grid) * grid], last = out[out.length - 1];
      if (!last || last[0] !== q[0] || last[1] !== q[1]) out.push(q);
    }
    return out.length > 3 ? out : null;
  }
  // Rings ready to draw: lists of x, y, z.
  const solid = (rings, grid) => {
    const biggest = rings.reduce((a, b) => (b.length > a.length ? b : a), []);
    return rings.map(r => (grid ? thin(r, grid) || (r === biggest ? r : null) : r)).filter(Boolean).map(r => Float64Array.from(r.flatMap(p => vector(place(p)))));
  };
  const levels = rings => ({ rings, rough: solid(rings, 0.4), quick: solid(rings, 0.9), fine: null });

  const info = new Map();
  let land;
  const grid = [];
  function build() {
    if (land) return;
    const plain = pieces(other).map(ringOf);
    for (const c of countries) {
      const near = new Set(pieces(window.Globe.outline(c).d)), home = [];
      const all = pieces(c.d).map(s => ({ s, ring: ringOf(s) })).map(r => ({ ...r, area: area(r.ring) }));
      const main = all.reduce((a, b) => (Math.abs(b.area) > Math.abs(a.area) ? b : a));
      for (const r of all) {
        // Holes are left out: the small countries inside them are drawn on top.
        if (Math.sign(r.area) !== Math.sign(main.area)) continue;
        // Sizable territories far from the mainland do not count for distance, so they are drawn as plain land.
        (near.has(r.s) || Math.abs(r.area) < Math.abs(main.area) * 0.02 ? home : plain).push(r.ring);
      }
      const at = place(c.at), v = vector(at), shape = levels(home);
      let reach = 0;
      for (const r of shape.rough) for (let i = 0; i < r.length; i += 3) reach = Math.max(reach, angle(v, [r[i], r[i + 1], r[i + 2]]));
      info.set(c.id, { at, v, reach, shape });
    }
    land = levels(plain);
    const line = (from, to, at) => { const l = []; for (let i = from; i <= to; i += 3) l.push(...vector(at(i))); return Float64Array.from(l); };
    for (let lon = -180; lon < 180; lon += 15) grid.push(line(-75, 75, lat => [lon, lat]));
    for (let lat = -75; lat <= 75; lat += 15) grid.push(line(-180, 180, lon => [lon, lat]));
  }
  const order = [...countries].sort((a, b) => b.area - a.area); // big first, so small ones end up on top

  // Points around a country's mainland, for measuring.
  const points = new Map();
  function around(c) {
    if (!points.has(c.id)) {
      const all = pieces(window.Globe.outline(c).d).flatMap(ringOf), seen = new Map(), step = all.length > 300 ? 0.2 : 0.01;
      for (const p of all) seen.set(`${Math.round(p[0] / step)},${Math.round(p[1] / step)}`, p);
      points.set(c.id, [...seen.values()].map(p => vector(place(p))));
    }
    return points.get(c.id);
  }

  const known = new Map();
  window.Globe = {
    outline: null, // set by game.js
    // Kilometers between the closest edges of two countries. Neighbors are 0.
    distance(a, b) {
      if (a === b || (a.borders.includes(b.id) && b.borders.includes(a.id))) return 0;
      const key = a.id < b.id ? a.id + b.id : b.id + a.id;
      if (known.has(key)) return known.get(key);
      let best = -1;
      for (const p of around(a)) for (const q of around(b)) {
        const d = p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
        if (d > best) best = d;
      }
      known.set(key, Math.max(1, Math.round(Math.acos(Math.min(1, best)) * EARTH)));
      return known.get(key);
    },
    at(c) { build(); return info.get(c.id).at; },
    // Draws the globe facing lon, lat and returns a function that says where a country is on screen.
    draw(canvas, { width, height, cx, cy, r, lon, lat, fill, quick }) {
      build();
      const dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.round(width * dpr), H = Math.round(height * dpr);
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      const g = canvas.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, width, height);
      // Directions on screen: right, up, and toward the viewer.
      const a = lon * RAD, b = lat * RAD, right = [-Math.sin(a), Math.cos(a), 0];
      const up = [-Math.sin(b) * Math.cos(a), -Math.sin(b) * Math.sin(a), Math.cos(b)], front = vector([lon, lat]);
      // Points behind the globe slide to its edge, so a country that goes around it ends there.
      const trace = v => {
        for (let i = 0; i < v.length; i += 3) {
          let x = v[i] * right[0] + v[i + 1] * right[1], y = v[i] * up[0] + v[i + 1] * up[1] + v[i + 2] * up[2];
          if (v[i] * front[0] + v[i + 1] * front[1] + v[i + 2] * front[2] < 0) { const n = Math.hypot(x, y) || 1; x /= n; y /= n; }
          if (i) g.lineTo(cx + x * r, cy - y * r); else g.moveTo(cx + x * r, cy - y * r);
        }
      };
      const detail = s => (r > 900 ? s.fine ||= solid(s.rings, 0) : quick ? s.quick : s.rough);
      const seen = v => { for (let i = 0; i < v.length; i += 3) if (v[i] * front[0] + v[i + 1] * front[1] + v[i + 2] * front[2] > 0) return true; return false; };
      const paint = (shape, color, line) => {
        g.beginPath();
        for (const v of detail(shape)) if (seen(v)) { trace(v); g.closePath(); }
        g.fillStyle = color; g.fill();
        g.strokeStyle = line; g.lineWidth = 0.7; g.stroke();
      };
      g.lineJoin = 'round';
      g.beginPath(); g.arc(cx, cy, r, 0, 2 * Math.PI);
      const sea = g.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
      sea.addColorStop(0, '#4f8dff'); sea.addColorStop(0.55, '#1d4fff'); sea.addColorStop(1, '#1430c4');
      g.fillStyle = sea; g.fill();
      g.beginPath();
      for (const v of grid) if (seen(v)) trace(v);
      g.strokeStyle = 'rgb(255 255 255 / .22)'; g.lineWidth = 0.6; g.stroke();
      paint(land, '#a9b8ea', '#5c74cc');
      // Skip what is behind the globe or off screen.
      const far = Math.hypot(Math.max(cx, width - cx), Math.max(cy, height - cy)), limit = Math.asin(Math.min(1, far / r));
      for (const c of order) {
        const i = info.get(c.id);
        if (angle(front, i.v) - i.reach < limit) paint(i.shape, fill(c) || '#edf1ff', '#1a1446');
      }
      g.beginPath(); g.arc(cx, cy, r, 0, 2 * Math.PI);
      // Light from the upper left and shade on the far side make it look round.
      if (r < 900) {
        const shade = g.createRadialGradient(cx - r * 0.4, cy - r * 0.45, r * 0.2, cx, cy, r * 1.02);
        shade.addColorStop(0, 'rgb(255 255 255 / .2)'); shade.addColorStop(0.45, 'rgb(255 255 255 / 0)'); shade.addColorStop(0.8, 'rgb(20 10 80 / .06)'); shade.addColorStop(1, 'rgb(20 10 80 / .38)');
        g.fillStyle = shade; g.fill();
      }
      g.strokeStyle = 'rgb(255 255 255 / .75)'; g.lineWidth = 2.5; g.stroke();
      return c => {
        const { v, at } = info.get(c.id), t = angle(front, v);
        return { x: cx + dot(v, right) * r, y: cy - dot(v, up) * r, px: c.size / miller.k * r * Math.cos(at[1] * RAD) * Math.max(0.2, Math.cos(t)), front: t < 1.5 };
      };
    },
  };
}
