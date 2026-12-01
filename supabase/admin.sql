-- À exécuter après schema.sql
create table plans (id text primary key, name text not null, price_xof int not null default 0, credits int not null default 0, active boolean not null default true);
insert into plans values ('free','Gratuit',0,10,true),('starter','Starter',0,0,true),('pro','Professionnelle',0,0,true),('premium','Premium',0,0,true);
alter table plans enable row level security;
create policy "plans visibles" on plans for select using (active);

create function admin_add_credits(p_user uuid, p_amount int, p_admin uuid) returns void language plpgsql security definer as $$
begin
  update wallets set balance = greatest(0, balance + p_amount) where user_id = p_user;
  insert into credit_transactions(user_id,amount,reason) values (p_user,p_amount,'admin:'||p_admin);
end $$;
revoke execute on function admin_add_credits from anon, authenticated;

-- Pour vous nommer administrateur (remplacez l'e-mail) :
-- update profiles set role='admin' where id = (select id from auth.users where email='votre@email.com');
