// ============================================================================
// SPECSOFT(R) Supabase Edge Function:  chat-push
// FOLDER: supabase/functions/chat-push/index.ts   (this is NOT spectra-chat / spectra-voice / spectra-journal)
//
// A Database Webhook calls this every time a row is INSERTED into chat_inbox
// (the site already writes one row per receiver for every message and invite).
// It decides if that person should get a phone ping, and if so sends it through Expo.
//
// Same rules as the website's chat-notify.js:
//   - never ping the sender (their own inbox row is already "read")
//   - blocked people never ping
//   - muted chats stay quiet, unless somebody @mentions you
//   - invites ping too
// Not in here yet: the community "None / @Mentions" levels and the sensitive-word filter.
//
// Secrets (Edge Functions > Secrets):  PUSH_WEBHOOK_SECRET   (you make it up, same text goes in the webhook header)
//   optional:                          EXPO_ACCESS_TOKEN     (only if you turn on "enhanced push security" at expo.dev)
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are filled in by Supabase by itself.
// Deploy with JWT verification OFF (the secret header is the lock):
//   npx supabase functions deploy chat-push --no-verify-jwt
// ============================================================================
import { createClient } from 'npm:@supabase/supabase-js@2';

const EXPO_URL = 'https://exp.host/--/api/v2/push/send';
const SECRET = (Deno.env.get('PUSH_WEBHOOK_SECRET') ?? '').trim();
const EXPO_TOKEN = Deno.env.get('EXPO_ACCESS_TOKEN') ?? '';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const json = (obj: unknown, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });

// what the lock screen shows (same idea as previewOf in chat-notify.js)
function previewOf(body: string | null | undefined): string {
  const t = String(body ?? '').trim();
  if (!t) return '';
  if (/^https:\/\/(?:media\d*|i)\.giphy\.com\/\S+\.(?:gif|webp)$/i.test(t)) return 'GIF';
  if (/^Attachment:\s*voice-\S+\.(webm|m4a|mp4|ogg)$/i.test(t)) return '\u{1F3A4} Voice message';
  if (t.slice(0, 6) === '[[bug:') return '\u{1F41B} Bug report';
  const att = /^Attachment:\s*(.+)$/i.exec(t);
  if (att) return '\u{1F4CE} ' + att[1].slice(0, 60);
  return t.length > 140 ? t.slice(0, 137) + '...' : t;
}

function mentions(body: string | null | undefined, username: string | null | undefined): boolean {
  const u = String(username ?? '').replace(/[^A-Za-z0-9_]/g, '');
  if (!u) return false;
  return new RegExp('(?<![A-Za-z0-9_])@' + u + '(?![A-Za-z0-9_])', 'i').test(body ?? '');
}

type Ping = { title: string; body: string; data: Record<string, unknown> };

// ---------- one message in a chat ----------
async function buildMessagePing(row: any): Promise<Ping | null> {
  const to: string = row.user_id;
  const [pref, block, room, sender, me, msg] = await Promise.all([
    sb.from('chat_prefs').select('muted').eq('user_id', to).eq('room_id', row.room_id).maybeSingle(),
    sb.from('chat_blocks').select('blocker_id').eq('blocker_id', to).eq('blocked_id', row.from_id).maybeSingle(),
    sb.from('chat_rooms').select('kind,name').eq('id', row.room_id).maybeSingle(),
    sb.from('profiles').select('username,display_name').eq('id', row.from_id).maybeSingle(),
    sb.from('profiles').select('username').eq('id', to).maybeSingle(),
    row.message_id
      ? sb.from('chat_messages').select('body,deleted_at').eq('id', row.message_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  if (block.data) return null;                                        // you blocked them
  const m: any = msg.data;
  if (m && m.deleted_at) return null;                                 // deleted before we got to it

  const text: string = (m && m.body) || row.preview || '';
  const mention = mentions(text, (me.data as any)?.username);
  if ((pref.data as any)?.muted && !mention) return null;            // muted, and nobody @mentioned you

  const name = (sender.data as any)?.display_name || (sender.data as any)?.username || 'Someone';
  const dm = (room.data as any)?.kind === 'dm';
  const roomName = (room.data as any)?.name || 'Chat';
  const preview = previewOf(text) || 'Sent a message';

  return {
    title: dm ? name : name + ' \u00B7 ' + roomName,                  // WHO chatted you comes first
    body: mention ? 'mentioned you: ' + preview : preview,
    data: { type: 'message', roomId: row.room_id, messageId: row.message_id ?? null },
  };
}

// ---------- a chat invite ----------
async function buildInvitePing(row: any): Promise<Ping | null> {
  const [room, sender] = await Promise.all([
    sb.from('chat_rooms').select('name').eq('id', row.room_id).maybeSingle(),
    row.from_id
      ? sb.from('profiles').select('username,display_name').eq('id', row.from_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const who = (sender.data as any)?.display_name || (sender.data as any)?.username || 'Someone';
  const name = (room.data as any)?.name || 'a chat';
  return { title: 'New invite', body: who + ' invited you to ' + name, data: { type: 'invite', roomId: row.room_id } };
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  if (!SECRET) return json({ error: 'unauthorized', why: 'secret_not_set_on_server' }, 401);
  if ((req.headers.get('x-push-secret') ?? '').trim() !== SECRET) return json({ error: 'unauthorized', why: 'secret_mismatch' }, 401);

  let payload: any;
  try {
    payload = await req.json();
  } catch {
    return json({ error: 'bad_json' }, 400);
  }

  const row = payload?.record;
  if (payload?.type !== 'INSERT' || payload?.table !== 'chat_inbox' || !row?.user_id) return json({ skipped: 'not_inbox_insert' });
  if (row.read_at) return json({ skipped: 'already_read' });          // the sender's own row
  if (row.from_id && row.from_id === row.user_id) return json({ skipped: 'self' });
  if (row.kind !== 'message' && row.kind !== 'invite') return json({ skipped: 'kind_' + row.kind });

  // does this person have a phone to ping?
  const tk = await sb.from('push_tokens').select('token').eq('user_id', row.user_id);
  const tokens: string[] = (tk.data ?? []).map((r: any) => r.token);
  if (!tokens.length) return json({ skipped: 'no_tokens' });

  const ping = row.kind === 'invite' ? await buildInvitePing(row) : await buildMessagePing(row);
  if (!ping) return json({ skipped: 'rules' });

  const messages = tokens.map((to) => ({
    to,
    title: ping.title,
    body: ping.body,
    data: ping.data,
    sound: 'default',
    channelId: 'chat',
    priority: 'high',
  }));

  const headers: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json' };
  if (EXPO_TOKEN) headers.Authorization = 'Bearer ' + EXPO_TOKEN;

  const res = await fetch(EXPO_URL, { method: 'POST', headers, body: JSON.stringify(messages) });
  const out = await res.json().catch(() => null);

  // phones that uninstalled the app: forget their token so we stop trying
  const tickets: any[] = Array.isArray(out?.data) ? out.data : [];
  const dead: string[] = [];
  tickets.forEach((t, i) => {
    if (t?.status === 'error' && t?.details?.error === 'DeviceNotRegistered') dead.push(tokens[i]);
  });
  if (dead.length) await sb.from('push_tokens').delete().in('token', dead);

  console.log('expo tickets', JSON.stringify(out));
  return json({ sent: tokens.length, removed: dead.length, expo: res.status, tickets: out?.data ?? out });
});