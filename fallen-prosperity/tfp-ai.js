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
function recall(s, who) {
  try { const m = JSON.parse(localStorage.getItem(memKey(s, who))); if (m?.log && m?.facts) return m; } catch {}
  return { log: [], facts: [] };
}
function remember(s, m, who) { try { localStorage.setItem(memKey(s, who), JSON.stringify(m)); } catch {} }
// only part of the saved log fits in one request: recent facts, plus older lines that share words with this message
function memoriesFor(m, message) {
  const words = message.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) || [];
  const old = m.log.slice(0, -16).filter(x => x.r === 'you' && words.some(w => x.t.toLowerCase().includes(w))).map(x => x.t);
  return [...new Set([...old.slice(-4), ...m.facts.slice(-8)])];
}

// what she is allowed to notice about the game
function akiraSees(mem) {
  let seen = {};
  try { seen = JSON.parse(localStorage.getItem('tfp-akira-seen')) || {}; } catch {}
  const match = started && you && akira;
  return { level, soulsLeft: Math.max(0, 3 - losses), coins, maxCards: tier()[0],
    yourCards: match ? you.length : null, herCards: match ? akira.length : null,
    wins: seen.wins || 0, losses: seen.losses || 0, deaths: seen.deaths || 0,
    minutesAway: mem.when ? Math.round((Date.now() - mem.when) / 60000) : null,
    hour: new Date().getHours(), lastMood: mem.mood };
}

function closeChat() { $('chat').hidden = true; $('chat-text').value = ''; choices(true); }

$('free').onclick = async () => {
  choices(false); $('back').disabled = true;
  await arrive();
  $('back').disabled = false;
  $('chat').hidden = false;
  const s = await getSession();
  const back = s && recall(s).log.length;
  say('Akira waits.', back ? 'You came back. I remember everything, sweetie.' : 'Well? Tell me anything, sweetie.', 'HEART');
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
    const mem = recall(session);
    let status = 0, data = null;
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/spectra-chat`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.access_token}`, apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'akira', message, history: mem.log.slice(-16), memories: memoriesFor(mem, message), lang: SET.lang, state: akiraSees(mem) })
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
        : data && 'text' in data ? 'Gemini gave no reply. Check the function logs for AKIRA.'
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
    remember(session, mem);
    say(NARRATION[mood], data.text, mood);
  } finally { waiting = false; }
};
