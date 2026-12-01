-- À exécuter dans Supabase > SQL Editor. Puis créer un bucket PRIVÉ nommé "creations" dans Storage.
create table profiles (id uuid primary key references auth.users on delete cascade, role text not null default 'user', active boolean not null default true, created_at timestamptz default now());
create table wallets (user_id uuid primary key references profiles on delete cascade, balance int not null default 10 check (balance >= 0));
create table settings (key text primary key, value text not null);
insert into settings values ('voice_credits_per_100_chars','1');
create table generations (id uuid primary key default gen_random_uuid(), user_id uuid not null references profiles, type text not null, status text not null default 'pending', provider text, input jsonb, output_path text, credits int not null, cost_usd numeric, error text, created_at timestamptz default now());
create table credit_transactions (id bigserial primary key, user_id uuid not null, amount int not null, reason text not null, generation_id uuid, created_at timestamptz default now());

-- Nouveau compte = profil + 10 crédits gratuits
create function handle_new_user() returns trigger language plpgsql security definer as $$
begin insert into profiles(id) values (new.id); insert into wallets(user_id) values (new.id); return new; end $$;
create trigger on_signup after insert on auth.users for each row execute function handle_new_user();

-- Réservation atomique : échoue si solde insuffisant
create function reserve_credits(p_user uuid, p_amount int, p_type text, p_input jsonb) returns uuid language plpgsql security definer as $$
declare gid uuid;
begin
  update wallets set balance = balance - p_amount where user_id = p_user and balance >= p_amount;
  if not found then raise exception 'INSUFFICIENT_CREDITS'; end if;
  insert into generations(user_id,type,input,credits) values (p_user,p_type,p_input,p_amount) returning id into gid;
  insert into credit_transactions(user_id,amount,reason,generation_id) values (p_user,-p_amount,p_type,gid);
  return gid;
end $$;

create function refund_credits(p_generation uuid, p_error text) returns void language plpgsql security definer as $$
declare g generations;
begin
  select * into g from generations where id = p_generation and status = 'pending' for update;
  if not found then return; end if;
  update wallets set balance = balance + g.credits where user_id = g.user_id;
  update generations set status='failed', error=p_error where id = p_generation;
  insert into credit_transactions(user_id,amount,reason,generation_id) values (g.user_id,g.credits,'refund',p_generation);
end $$;

-- Sécurité : chaque utilisateur ne voit que ses données
alter table profiles enable row level security; alter table wallets enable row level security;
alter table generations enable row level security; alter table credit_transactions enable row level security; alter table settings enable row level security;
create policy "own profile" on profiles for select using (id = auth.uid());
create policy "own wallet" on wallets for select using (user_id = auth.uid());
create policy "own generations" on generations for select using (user_id = auth.uid());
create policy "own transactions" on credit_transactions for select using (user_id = auth.uid());
revoke execute on function reserve_credits, refund_credits from anon, authenticated;
