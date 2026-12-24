-- The Fallen Prosperity: run once in the Supabase SQL editor
create table if not exists public.tfp_save (
  user_id uuid primary key references auth.users on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
create table if not exists public.tfp_wallet (
  user_id uuid primary key references auth.users on delete cascade,
  coins int not null default 50, pick int not null default 1, eye int not null default 1,
  mind int not null default 1, crosses int not null default 0, last_win timestamptz
);
alter table public.tfp_save enable row level security;
alter table public.tfp_wallet enable row level security;

drop policy if exists tfp_save_own on public.tfp_save;
create policy tfp_save_own on public.tfp_save for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
-- wallet: players can only READ it; changes go through the function below
drop policy if exists tfp_wallet_read on public.tfp_wallet;
create policy tfp_wallet_read on public.tfp_wallet for select to authenticated using (auth.uid() = user_id);

create or replace function public.tfp_wallet_do(action text, item text default null)
returns public.tfp_wallet language plpgsql security definer set search_path = public as $$
declare w public.tfp_wallet; price int;
begin
  if auth.uid() is null then raise exception 'log in first'; end if;
  insert into tfp_wallet (user_id) values (auth.uid()) on conflict do nothing;
  select * into w from tfp_wallet where user_id = auth.uid() for update;
  if action = 'buy' then
    price := case item when 'pick' then 40 when 'eye' then 25 when 'mind' then 30 when 'cross' then 100 end;
    if price is null or w.coins < price then return w; end if;
    w.coins := w.coins - price;
  elsif action = 'win' then
    if item is null or item not in ('pick','eye','mind') or w.last_win > now() - interval '20 seconds' then return w; end if;
    w.coins := w.coins + 30; w.last_win := now();
  elsif action <> 'use' then return w;
  end if;
  price := case when action = 'use' then -1 else 1 end; -- now: how many of the item
  if item = 'pick' then w.pick := greatest(0, w.pick + price);
  elsif item = 'eye' then w.eye := greatest(0, w.eye + price);
  elsif item = 'mind' then w.mind := greatest(0, w.mind + price);
  elsif item = 'cross' then w.crosses := greatest(0, w.crosses + price);
  end if;
  update tfp_wallet set coins = w.coins, pick = w.pick, eye = w.eye, mind = w.mind,
    crosses = w.crosses, last_win = w.last_win where user_id = w.user_id;
  return w;
end $$;
revoke all on function public.tfp_wallet_do(text, text) from public, anon;
grant execute on function public.tfp_wallet_do(text, text) to authenticated;
