// "Talk to her freely": Akira answers through the spectra-chat Edge Function (mode 'akira').
// Paste the same Supabase URL and ANON (public) key your SPECSOFT site uses. Never the service role key.
const sb = SUPABASE_URL.startsWith('http') && window.supabase
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
const NARRATION = { X: 'Akira watches you.', HEART: 'Akira melts a little.', CHECK: 'Akira nods.', Q: 'Akira tilts her head.',
  EX: 'Akira blinks.', OW: 'Akira puffs her cheeks.', PEEK: 'Akira hides behind her cards.', SCARED: 'Akira flinches.',
  GLEE: 'Akira laughs.', VOID: "Akira's eyes go black." };
let waiting = false;

// what she remembers lives in this browser, separately for each account
const FACT = /\b(remember|my name is|call me|i like|i love|i hate|my favou?rite|i promise|tandaan|pangalan ko)\b/i;
const getSession = async () => sb && (await sb.auth.getSession()).data.session;
const memKey = (s, who = 'akira') => `tfp-${who}-mem-` + s.user.id;
// saved in Supabase (table tfp_memory), with a copy in this browser as backup
function localCopy(s, who) {
  try { const m = JSON.parse(localStorage.getItem(memKey(s, who))); if (m?.log && m?.facts) return m; } catch {}
  return null;
}
async function recall(s, who = 'akira') {
  const local = localCopy(s, who);
  const { data, error } = await sb.from('tfp_memory').select('data').eq('who', who).eq('user_id', s.user.id).maybeSingle();
  // if the cloud can't be read, never write over it with what this browser has
  if (error) { console.log('TFP memory load failed (did you run supabase-tfp-memory.sql?):', error.message); return { ...(local || { log: [], facts: [] }), offline: true }; }
  const cloud = data?.data?.log && data.data.facts ? data.data : null;
  const newest = cloud && (!local || (cloud.saved || 0) >= (local.saved || 0)) ? cloud : local;
  return newest || { log: [], facts: [] };
}
async function remember(s, m, who = 'akira') {
  const { offline, ...keep } = m;
  keep.saved = Date.now();
  try { localStorage.setItem(memKey(s, who), JSON.stringify(keep)); } catch {}
  if (offline) return;
  const { error } = await sb.from('tfp_memory').upsert({ user_id: s.user.id, who, data: keep, updated_at: new Date().toISOString() });
  if (error) console.log('TFP memory save failed:', error.message);
}
// only part of the saved log fits in one request: recent facts, plus older lines that share words with this message
function memoriesFor(m, message) {
  const words = message.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) || [];
  const old = m.log.slice(0, -16).filter(x => x.r === 'you' && words.some(w => x.t.toLowerCase().includes(w))).map(x => x.t);
  return [...new Set([...old.slice(-4), ...m.facts.slice(-8)])];
}

// what she is allowed to notice about the game
function akiraSees(mem, her) {
  let seen = {};
  try { seen = JSON.parse(localStorage.getItem('tfp-akira-seen')) || {}; } catch {}
  const match = started && you && akira;
  return { level, soulsLeft: Math.max(0, 3 - losses), coins, maxCards: tier()[0],
    yourCards: match ? you.length : null, herCards: match ? akira.length : null,
    wins: seen.wins || 0, losses: seen.losses || 0, deaths: seen.deaths || 0,
    minutesAway: mem.when ? Math.round((Date.now() - mem.when) / 60000) : null,
    hour: new Date().getHours(), lastMood: mem.mood,
    mimiBond: her.bond || (her.log.length ? 1 : null), mimiChairs: her.chairs || null,
    mimiMinutes: her.when ? Math.round((Date.now() - her.when) / 60000) : null };
}

function closeChat() { $('chat').hidden = true; $('chat-text').value = ''; choices(true); }

$('free').onclick = async () => {
  choices(false); $('back').disabled = true;
  await arrive();
  $('back').disabled = false;
  $('chat').hidden = false;
  const s = await getSession();
  const back = s && (await recall(s)).log.length;
  const her = s && (await recall(s, 'mimi')).when;
  if (her && Date.now() - her < 30 * 60000) {
    say('Akira smiles without blinking.', 'You were at her counter, sweetie. Did Mimi make you laugh?', 'VOID');
    act($('sprite'), 'step_closer', 'anger');
  } else say('Akira waits.', back ? 'You came back. I remember everything, sweetie.' : 'Well? Tell me anything, sweetie.', 'HEART');
  $('chat-text').focus();
};

$('chat-done').onclick = closeChat;

$('chat-forget')?.remove(); // Akira does not forget

$('chat').onsubmit = async e => {
  e.preventDefault();
  const message = $('chat-text').value.trim();
  if (!message || waiting) return;
  if (!sb) return say('(Add your Supabase URL and anon key in tfp-ai.js.)');
  waiting = true;
  try {
    const session = await getSession();
    if (!session) return await say('(Log in to SPECSOFT first, then come back.)');
    $('chat-text').value = '';
    say('Akira is listening.');
    // plain fetch: sb.functions.invoke adds an x-client-info header that spectra-chat's CORS rejects
    const mem = await recall(session);
    const her = await recall(session, 'mimi');
    const overheard = her.log.filter(x => x.r === 'you').slice(-4).map(x => 'The player said this to Mimi, not to you: ' + x.t);
    let status = 0, data = null;
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/spectra-chat`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.access_token}`, apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'akira', message, history: mem.log.slice(-16), memories: [...memoriesFor(mem, message), ...overheard], lang: SET.lang, state: akiraSees(mem, her) })
      });
      status = res.status;
      data = await res.json();
    } catch (err) { console.log('Akira chat failed:', status, err); }
    if ($('chat').hidden) return; // they walked away
    if (!data?.text) {
      $('chat-text').value = message;
      console.log('Akira chat: status', status, data);
      const why = status === 0 ? 'Could not reach spectra-chat. Check the URL.'
        : status === 401 ? 'Login expired. Log in to SPECSOFT again.'
        : status === 404 ? 'No function called spectra-chat at that URL.'
        : status === 429 ? 'Too fast. Wait a minute.'
        : data && 'text' in data ? 'The model gave no reply. Check the function logs for AKIRA.'
        : 'spectra-chat has no akira mode yet. Redeploy the new index.ts.';
      return say(`(${why})`);
    }
    // safety replies are plain (no glitch act) and are never remembered
    if (data.care) return say(data.text);
    if (data.locked) {
      closeChat();
      return say(`(Chat cancelled for breaking the rules. Locked for ${data.minutes} minutes.)`);
    }
    if (data.strike) return say(`(Warning ${data.strike} of 3: keep it respectful. At 3 the chat is cancelled.)`);
    mem.log = [...mem.log, { r: 'you', t: message }, { r: 'akira', t: data.text }].slice(-200);
    if (FACT.test(message)) mem.facts = [...mem.facts, message].slice(-40);
    const mood = NARRATION[data.mood] ? data.mood : 'X';
    mem.mood = mood; mem.when = Date.now();
    await remember(session, mem);
    say(NARRATION[mood], data.text, mood);
    act($('sprite'), data.action, data.emote);
  } finally { waiting = false; }
};

// movements and emotes picked by the AI, shared by Akira and Mimi
const MOVES = {
  walk_away: [2600, ['translateX(0)', 'translateX(110vw)', 'translateX(110vw)', 'translateX(0)']],
  hop: [600, ['translateY(0)', 'translateY(-6%)', 'translateY(0)', 'translateY(-3%)', 'translateY(0)']],
  shake: [500, ['translateX(0)', 'translateX(-14px)', 'translateX(12px)', 'translateX(-8px)', 'translateX(0)']],
  step_closer: [1800, ['scale(1)', 'scale(1.14)', 'scale(1.14)', 'scale(1)']],
  step_back: [1800, ['scale(1)', 'scale(.86)', 'scale(.86)', 'scale(1)']],
  bow: [1100, ['translateY(0)', 'translateY(5%)', 'translateY(5%)', 'translateY(0)']]
};
const EMOTES = { question: '???', shock: '!!!', star: '\u2B50', heart: '\uD83D\uDC9C', anger: '\uD83D\uDCA2', sweat: '\uD83D\uDCA6', dots: '...' };
function act(who, action, emote) {
  if (!who) return;
  if (MOVES[action] && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    let [duration, frames] = MOVES[action];
    // Mimi is half a body behind a counter: stretch from her waist so the cut edge never lifts into view
    if (who.id === 'mimi' && action === 'hop') frames = ['scale(1,1)', 'scale(1.04,.96)', 'scale(.97,1.06)', 'scale(1.02,.98)', 'scale(1,1)'];
    who.animate(frames.map(transform => ({ transform, easing: 'cubic-bezier(.45,0,.55,1)' })), { duration: duration * 1.25, composite: 'add' });
  }
  if (!EMOTES[emote]) return;
  const r = who.getBoundingClientRect();
  const pop = document.body.appendChild(document.createElement('div'));
  pop.textContent = EMOTES[emote];
  pop.style.cssText = `position:fixed;z-index:999;pointer-events:none;left:${Math.min(innerWidth - 80, r.left + r.width * .68)}px;top:${Math.max(8, r.top + r.height * .08)}px;font:700 clamp(28px,6vw,52px) 'Chakra Petch',sans-serif;color:#fff;text-shadow:0 0 6px #b266ff,0 0 14px #7e3bc4`;
  pop.animate([{ scale: .2, opacity: 0 }, { scale: 1.25, opacity: 1, offset: .15 }, { scale: 1, opacity: 1, offset: .8 }, { translate: '0 -24px', opacity: 0 }], 1800).onfinish = () => pop.remove();
}
