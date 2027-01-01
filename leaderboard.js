// Leaderboards: most correct answers first, then the fastest time. In the daily games, "correct" is the number of guesses and fewer is better.
// Shared through Firestore when config.js names a project, otherwise kept on this device.
{
  const project = window.WORLDALE?.project || '';
  const host = window.WORLDALE?.host || 'https://firestore.googleapis.com';
  const root = `projects/${project}/databases/(default)/documents`;
  const MAX_MS = 99999999;
  const read = (k, or) => { try { return JSON.parse(localStorage.getItem(k)) ?? or; } catch { return or; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* saving is blocked */ } };
  const newId = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');

  // A random id for this browser, so one player shows up once per board with their best score.
  let me = read('worldale-player', '');
  if (typeof me !== 'string' || me.length !== 24) write('worldale-player', me = newId());

  const call = async (path, body) => {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 10000);
    try {
      return await fetch(`${host}/v1/${path}`, { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' }, signal: stop.signal });
    } finally { clearTimeout(timer); }
  };
  // Says in plain words why the database refused, to help whoever sets it up.
  const reason = (status, text) =>
    /datastore mode/i.test(text) ? 'the database is in Datastore mode, not Native mode'
      : /SERVICE_DISABLED|has not been used|is disabled/i.test(text) ? 'Firestore is not turned on for this project'
      : status === 404 ? 'the Firestore database has not been created'
      : /insufficient permissions/i.test(text) ? 'the database rules have not been published'
      : status === 429 ? 'the free daily limit has been reached'
      : `the database answered with error ${status}`;
  const query = (mode, limit) => call(`${root}:runQuery`, { structuredQuery: {
    from: [{ collectionId: `scores_${mode}` }], orderBy: [{ field: { fieldPath: 'rank' }, direction: 'DESCENDING' }], limit,
  } });
  async function send({ id, mode, name, player, correct, ms, rank, avatar }) {
    const int = n => ({ integerValue: String(n) });
    const res = await call(`${root}/scores_${mode}?documentId=${id}`, {
      fields: { name: { stringValue: name }, player: { stringValue: player }, correct: int(correct), ms: int(ms), rank: int(rank), ...(avatar && { avatar: { stringValue: avatar } }) },
    });
    if (res.ok || res.status === 409) return true;       // 409: it already arrived on an earlier try
    // Refused. If the board itself can be read, the score is the problem and trying again cannot help.
    // If not, the database is not set up yet, so the score waits.
    if ((res.status === 400 || res.status === 403) && (await query(mode, 1)).ok) return false;
    throw new Error(`leaderboard ${res.status}`);
  }

  // Scores that could not be sent (no connection) wait here and are sent on a later visit.
  let flushing = null;
  const flush = () => flushing ??= (async () => {
    let refused = false;
    try {
      for (const s of read('worldale-pending', [])) {
        if (!await send(s)) refused = true;
        write('worldale-pending', read('worldale-pending', []).filter(p => p.id !== s.id));
      }
    } finally { flushing = null; }
    return !refused;
  })();

  const best = rows => {
    const seen = new Set();
    return rows.sort((a, b) => b.rank - a.rank).filter(r => !seen.has(r.player) && seen.add(r.player));
  };

  const onDevice = mode => best(read(`worldale-board-${mode}`, []));

  window.Leaderboard = {
    onDevice,
    shared: !!project,
    me,
    // Resolves to true once the score is on the board, false if it was refused. Rejects if it has to wait.
    async add(mode, name, correct, ms, avatar) {
      ms = Math.min(MAX_MS, Math.max(0, Math.round(ms)));
      const s = { id: newId(), mode, name, avatar, player: me, correct, ms, rank: (mode.startsWith('mystery') ? 198 - correct : correct) * (MAX_MS + 1) + MAX_MS - ms };
      // Always kept on this device too, to show when the shared board cannot be reached.
      write(`worldale-board-${mode}`, best([...onDevice(mode), { ...s, player: name.toLowerCase() }]).slice(0, 50));
      if (!project) return true;
      write('worldale-pending', [...read('worldale-pending', []), s].slice(-20));
      if (flushing) await flushing.catch(() => {});
      return flush();
    },
    async top(mode, limit = 50) {
      if (!project) return onDevice(mode);
      const res = await query(mode, limit);
      if (!res.ok) throw new Error(reason(res.status, await res.text().catch(() => '')));
      return best((await res.json()).filter(r => r.document).map(({ document: { fields: f } }) => ({
        name: f.name.stringValue, avatar: f.avatar?.stringValue, player: f.player.stringValue, correct: +f.correct.integerValue, ms: +f.ms.integerValue, rank: +f.rank.integerValue,
      })));
    },
  };
  if (project && read('worldale-pending', []).length) flush().catch(() => {});
}
