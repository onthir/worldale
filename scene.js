// The animated home page: a real globe over the valley, and moving pictures on the game cards.
{
  const { countries } = window.WORLD, $ = id => document.getElementById(id);
  const byId = new Map(countries.map(c => [c.id, c]));
  const PAINT = window.REGION_COLORS;
  const canvas = $('sky-globe'), home = $('home');
  let lon = -20, last = 0, raf = 0, timer = 0;
  const showing = () => !document.hidden && document.body.classList.contains('at-home');
  function globe() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w) Globe.draw(canvas, { width: w, height: h, cx: w / 2, cy: h / 2, r: w / 2 - 10, lon, lat: 16, fill: c => PAINT[c.region], quick: true });
  }
  function frame(t) {
    raf = 0;
    if (!showing() || Settings.still()) return;
    if (t - last > 32) { lon += Math.min(100, t - last) * 0.007; last = t; globe(); }
    raf = requestAnimationFrame(frame);
  }

  // Card pictures use real outlines and flags.
  const outline = (id, box) => {
    const { d, box: [x0, y0, x1, y1] } = Globe.outline(byId.get(id)), k = Math.min(box[2] / (x1 - x0), box[3] / (y1 - y0));
    return `<path transform="translate(${box[0] + (box[2] - (x1 - x0) * k) / 2} ${box[1] + (box[3] - (y1 - y0) * k) / 2}) scale(${k}) translate(${-x0} ${-y0})" d="${d}"/>`;
  };
  const SHAPES = ['IT', 'BR', 'IN', 'AU', 'JP', 'NO', 'ZA', 'MX', 'TH', 'GB'], FLAGS = ['BR', 'JP', 'ZA', 'CA', 'KE', 'KR', 'JM', 'SE', 'IN', 'NP', 'GR', 'MX', 'BB', 'CH', 'SC'];
  $('art-countries').innerHTML = outline('BR', [8, 22, 62, 70]) + outline('IN', [74, 12, 56, 62]) + outline('AU', [132, 48, 62, 50]);
  $('art-pinpoint').innerHTML = outline('AU', [44, 14, 116, 90]);
  let shape = 0, flag = 0;
  function swap() {
    $('art-shapes').innerHTML = `<g class="flip">${outline(SHAPES[shape++ % SHAPES.length], [40, 8, 120, 94])}</g>`;
    $('art-flags').replaceChildren(...[0, 1, 2].map(i => { const img = new Image(); img.alt = ''; img.src = byId.get(FLAGS[(flag + i) % FLAGS.length]).flag; return img; }));
    flag += 3;
  }
  function start() {
    clearInterval(timer);
    if (!showing()) return;
    globe();
    if (Settings.still()) return;
    timer = setInterval(swap, 3200);
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }
  swap();
  // The hills drift a little with the mouse.
  home.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || Settings.still()) return;
    home.style.setProperty('--px', (e.clientX / innerWidth - 0.5).toFixed(3));
    home.style.setProperty('--py', (e.clientY / innerHeight - 0.5).toFixed(3));
  });
  new ResizeObserver(() => { if (showing()) globe(); }).observe(canvas);
  document.addEventListener('visibilitychange', start);
  Settings.on(k => { if (k === 'motion') start(); });
  window.Scene = { start };
  start();
}
