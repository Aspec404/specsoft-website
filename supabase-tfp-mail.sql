-- TFP mailbox. Run AFTER supabase-admin.sql. Safe to run again.
create table if not exists public.tfp_mail (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('Update','Announcement','News','Reward')),
  title text not null check (char_length(title) between 1 and 80),
  body text not null check (char_length(body) between 1 and 4000),
  sender text not null check (char_length(sender) between 1 and 40),
  created_at timestamptz not null default now()
);
alter table public.tfp_mail enable row level security;
drop policy if exists "letters are public" on public.tfp_mail;
create policy "letters are public" on public.tfp_mail for select using (true);
revoke insert, update, delete on public.tfp_mail from anon, authenticated;
grant select on public.tfp_mail to anon, authenticated;

create or replace function public.admin_tfp_mail_publish(p_type text, p_title text, p_body text, p_sender text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_err text := public.admin_gate('admin', 'tfp_mail_publish'); v_id uuid;
begin
  if v_err is not null then return jsonb_build_object('ok', false, 'error', v_err); end if;
  insert into public.tfp_mail (type, title, body, sender)
  values (p_type, btrim(p_title), btrim(p_body), btrim(p_sender)) returning id into v_id;
  perform public.admin_log('tfp_mail_publish', null, null, true, null, jsonb_build_object('title', p_title), null, 'tfp_mail', v_id::text);
  return jsonb_build_object('ok', true);
end; $$;

create or replace function public.admin_tfp_mail_delete(p_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_err text := public.admin_gate('admin', 'tfp_mail_delete'); v_old jsonb;
begin
  if v_err is not null then return jsonb_build_object('ok', false, 'error', v_err); end if;
  delete from public.tfp_mail m where m.id = p_id returning to_jsonb(m) into v_old;
  perform public.admin_log('tfp_mail_delete', null, null, true, v_old, null, null, 'tfp_mail', p_id::text);
  return jsonb_build_object('ok', true);
end; $$;

revoke all on function public.admin_tfp_mail_publish(text,text,text,text), public.admin_tfp_mail_delete(uuid) from public, anon;
grant execute on function public.admin_tfp_mail_publish(text,text,text,text), public.admin_tfp_mail_delete(uuid) to authenticated;
