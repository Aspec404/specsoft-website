-- ==========================================================================
-- SPECSOFT supabase-chat-polls.sql  (chat POLLS)
-- Run ONCE in Supabase > SQL Editor. Safe to run again (everything is "if not exists" / "or replace").
--
-- How it works:
--   * A poll is a normal chat message whose body is   [[poll:{"q":"Question","o":["A","B"],"m":0,"a":0,"e":"2026-12-25T10:00:00Z"}]]
--       q = question, o = options (2 to 10), m = 1 allows several answers, a = 1 hides who voted, e = closing time (optional)
--     It is sent with the normal chat_send, so unread counts, notifications and realtime all work like any other message.
--   * Votes live in chat_poll_votes. Nobody can read or write that table directly (RLS on, no policies):
--     everything goes through the two functions below, which check that you are a member of the chat.
--   * This file only assumes chat_messages(id, room_id, body, deleted_at), chat_members(room_id, user_id)
--     and profiles(id, username, display_name, avatar_url), which chats.js already uses.
-- ==========================================================================

create table if not exists public.chat_poll_votes (
    msg_id      uuid     not null references public.chat_messages(id) on delete cascade,
    user_id     uuid     not null references auth.users(id) on delete cascade,
    option_idx  smallint not null check (option_idx between 0 and 9),
    created_at  timestamptz not null default now(),
    primary key (msg_id, user_id, option_idx)
);
create index if not exists chat_poll_votes_msg_idx on public.chat_poll_votes (msg_id);

alter table public.chat_poll_votes enable row level security;
revoke all on public.chat_poll_votes from anon, authenticated;       -- no policies on purpose: only the functions below can touch it

-- ---- read the poll definition out of a message body (null when it is not a valid poll) ----
create or replace function public._chat_poll_def(p_body text)
returns jsonb
language plpgsql
immutable
set search_path = public
as $$
declare d jsonb;
begin
    if p_body is null or left(p_body, 7) <> '[[poll:' or right(p_body, 2) <> ']]' then return null; end if;
    d := substr(p_body, 8, length(p_body) - 9)::jsonb;
    if jsonb_typeof(d) <> 'object' or jsonb_typeof(d->'o') <> 'array' then return null; end if;
    if jsonb_array_length(d->'o') < 2 or jsonb_array_length(d->'o') > 10 then return null; end if;
    return d;
exception when others then
    return null;
end;
$$;

-- ---- one poll's numbers, as seen by p_uid ----
create or replace function public._chat_poll_entry(p_msg uuid, p_uid uuid, p_def jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
    n       int := jsonb_array_length(p_def->'o');
    counts  int[];
    mine    int[];
    total   int;
    voters  jsonb := '{}'::jsonb;
    closed  boolean := false;
begin
    select coalesce(array_agg(coalesce(c.cnt, 0) order by g.i), '{}')
      into counts
      from generate_series(0, n - 1) as g(i)
      left join (select option_idx::int as idx, count(*)::int as cnt
                   from public.chat_poll_votes where msg_id = p_msg group by option_idx) c on c.idx = g.i;

    select count(distinct user_id)::int into total from public.chat_poll_votes where msg_id = p_msg;

    select coalesce(array_agg(option_idx::int order by option_idx), '{}')
      into mine
      from public.chat_poll_votes where msg_id = p_msg and user_id = p_uid;

    begin
        closed := (p_def ? 'e') and ((p_def->>'e')::timestamptz <= now());
    exception when others then
        closed := false;
    end;

    -- who voted (first 4 per option): never sent for anonymous polls
    if coalesce((p_def->>'a')::int, 0) <> 1 then
        select coalesce(jsonb_object_agg(k, arr), '{}'::jsonb)
          into voters
          from (
              select k, jsonb_agg(j order by rn) as arr
                from (
                    select v.option_idx::text as k,
                           jsonb_build_object('u', p.username, 'n', p.display_name, 'a', p.avatar_url) as j,
                           row_number() over (partition by v.option_idx order by v.created_at) as rn
                      from public.chat_poll_votes v
                      join public.profiles p on p.id = v.user_id
                     where v.msg_id = p_msg
                ) s
               where rn <= 4
               group by k
          ) t;
    end if;

    return jsonb_build_object('c', to_jsonb(counts), 't', total, 'm', to_jsonb(mine), 'v', voters, 'x', closed);
end;
$$;

-- ---- numbers for many polls at once (the chat screen asks for every poll it shows) ----
create or replace function public.chat_poll_results(p_msgs uuid[])
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
    uid uuid := auth.uid();
    out jsonb := '{}'::jsonb;
    r   record;
    d   jsonb;
begin
    if uid is null then return out; end if;
    for r in
        select m.id, m.body
          from public.chat_messages m
         where m.id = any(p_msgs)
           and m.deleted_at is null
           and exists (select 1 from public.chat_members cm where cm.room_id = m.room_id and cm.user_id = uid)
         limit 60
    loop
        d := public._chat_poll_def(r.body);
        if d is null then continue; end if;
        out := out || jsonb_build_object(r.id::text, public._chat_poll_entry(r.id, uid, d));
    end loop;
    return out;
end;
$$;

-- ---- vote: click an option to vote, click it again to take the vote back ----
-- single answer polls: voting for another option MOVES your vote. Several answers polls: each option toggles on its own.
create or replace function public.chat_poll_vote(p_msg uuid, p_option int)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
    uid    uuid := auth.uid();
    msg    record;
    d      jsonb;
    multi  boolean;
    closed boolean := false;
begin
    if uid is null then raise exception 'not_signed_in'; end if;

    select m.id, m.room_id, m.body, m.deleted_at into msg from public.chat_messages m where m.id = p_msg;
    if not found or msg.deleted_at is not null then raise exception 'poll_not_found'; end if;

    d := public._chat_poll_def(msg.body);
    if d is null then raise exception 'poll_not_found'; end if;

    if not exists (select 1 from public.chat_members cm where cm.room_id = msg.room_id and cm.user_id = uid) then
        raise exception 'not_a_member';
    end if;

    if p_option is null or p_option < 0 or p_option >= jsonb_array_length(d->'o') then raise exception 'bad_option'; end if;

    begin
        closed := (d ? 'e') and ((d->>'e')::timestamptz <= now());
    exception when others then
        closed := false;
    end;
    if closed then raise exception 'poll_closed'; end if;

    multi := coalesce((d->>'m')::int, 0) = 1;

    if exists (select 1 from public.chat_poll_votes where msg_id = p_msg and user_id = uid and option_idx = p_option) then
        delete from public.chat_poll_votes where msg_id = p_msg and user_id = uid and option_idx = p_option;
    else
        if not multi then
            delete from public.chat_poll_votes where msg_id = p_msg and user_id = uid;
        end if;
        insert into public.chat_poll_votes (msg_id, user_id, option_idx) values (p_msg, uid, p_option);
    end if;

    return public._chat_poll_entry(p_msg, uid, d);
end;
$$;

revoke all on function public._chat_poll_def(text)                  from public, anon, authenticated;
revoke all on function public._chat_poll_entry(uuid, uuid, jsonb)   from public, anon, authenticated;
revoke all on function public.chat_poll_results(uuid[])             from public, anon;
revoke all on function public.chat_poll_vote(uuid, int)             from public, anon;
grant execute on function public.chat_poll_results(uuid[]) to authenticated;
grant execute on function public.chat_poll_vote(uuid, int) to authenticated;
