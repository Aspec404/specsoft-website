// Cloud save + cloud wallet. Load last, after tfp-ai.js. Guests keep playing on local saves.
(() => {
  if (!sb) return;
  const KEYS = [AUTO, ...SLOTS.map(slotKey)], OWNER = 'tfp-cloud-owner';
  let uid = null, sent = '', queue = Promise.resolve(), waitingCalls = 0;

  const bundle = () => Object.fromEntries(KEYS.map(k => [k, read(k)]));
  const newest = b => Math.max(0, ...KEYS.map(k => b?.[k]?.when || 0));

  function apply(w) {
    if (!w) return;
    coins = w.coins; inv = { pick: w.pick, eye: w.eye, mind: w.mind }; cross = w.crosses;
    if (you && !busy) render();
  }
  window.cloudWallet = (action, item) => {
    if (!uid) return;
    waitingCalls++;
    queue = queue.then(async () => {
      const { data, error } = await sb.rpc('tfp_wallet_do', { action, item });
      if (--waitingCalls) return;
      if (error) console.log('Wallet failed:', error.message); else apply(data);
    }).catch(err => console.log('Wallet failed:', err));
  };

  async function push() {
    if (!uid) return;
    const data = bundle(), text = JSON.stringify(data);
    if (text === sent || !newest(data)) return;
    const { error } = await sb.from('tfp_save').upsert({ user_id: uid, data, updated_at: new Date().toISOString() });
    if (error) console.log('Cloud save failed:', error.message); else sent = text;
  }
  // the game reads saves when it starts, so a newer cloud save means a reload
  function replaceLocal(data) {
    frozen = true;
    KEYS.forEach(k => data?.[k] ? write(k, data[k]) : localStorage.removeItem(k));
    location.reload();
  }
  async function sync() {
    const session = (await sb.auth.getSession()).data.session;
    if (!session) { uid = null; return; }
    const id = session.user.id, owner = localStorage.getItem(OWNER);
    const { data: row, error } = await sb.from('tfp_save').select('data').eq('user_id', id).maybeSingle();
    if (error) return console.log('Cloud load failed:', error.message);
    localStorage.setItem(OWNER, id);
    // someone else used this device: never upload their progress to this account
    const other = owner && owner !== id;
    if (row && (other || newest(row.data) > newest(bundle()))) return replaceLocal(row.data);
    if (other) return replaceLocal(null);
    uid = id;
    cloudWallet('get');
    await push();
  }
  sync();
  setInterval(push, 5000);
  document.addEventListener('visibilitychange', () => (document.hidden ? push() : sync()));
})();
