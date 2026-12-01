-- À exécuter après video.sql
create table payments (id uuid primary key default gen_random_uuid(), user_id uuid not null references profiles, plan_id text not null references plans, amount_xof int not null, credits int not null,
  status text not null default 'pending', provider text, provider_token text unique, created_at timestamptz default now(), paid_at timestamptz);
alter table payments enable row level security;
create policy "own payments" on payments for select using (user_id = auth.uid());
alter table profiles add column plan_id text, add column plan_until timestamptz;

-- Validation atomique et idempotente : un paiement ne crédite jamais deux fois
create function complete_payment(p_payment uuid) returns boolean language plpgsql security definer as $$
declare pay payments;
begin
  update payments set status='paid', paid_at=now() where id=p_payment and status='pending' returning * into pay;
  if not found then return false; end if;
  update wallets set balance = balance + pay.credits where user_id = pay.user_id;
  insert into credit_transactions(user_id,amount,reason) values (pay.user_id, pay.credits, 'payment:'||pay.plan_id);
  update profiles set plan_id = pay.plan_id, plan_until = now() + interval '30 days' where id = pay.user_id;
  return true;
end $$;
revoke execute on function complete_payment from anon, authenticated;
