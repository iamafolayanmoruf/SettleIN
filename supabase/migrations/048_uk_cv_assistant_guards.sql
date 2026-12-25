create or replace function public.cv_requests_guard()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if auth.role() = 'service_role' or public.is_dashboard_admin() then
    return new;
  end if;
  if new.user_id <> old.user_id then
    raise exception 'A CV request cannot be moved to another account.';
  end if;
  if new.payment_status = 'paid' and old.payment_status is distinct from 'paid' then
    raise exception 'Payment can be confirmed only after a verified payment.';
  end if;
  if new.status not in ('payment_pending', 'cancelled') then
    raise exception 'A member can only cancel an unpaid CV request.';
  end if;
  return new;
end;
$$;

drop trigger if exists cv_requests_guard on public.cv_requests;
create trigger cv_requests_guard
before update on public.cv_requests
for each row execute function public.cv_requests_guard();

create or replace function public.cv_payments_guard()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if auth.role() = 'service_role' or public.is_dashboard_admin() then
    return new;
  end if;
  if new.status = 'paid' and old.status is distinct from 'paid' then
    raise exception 'Payment can be confirmed only after a verified payment.';
  end if;
  return new;
end;
$$;

drop trigger if exists cv_payments_guard on public.cv_payments;
create trigger cv_payments_guard
before update on public.cv_payments
for each row execute function public.cv_payments_guard();
