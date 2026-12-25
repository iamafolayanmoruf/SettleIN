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
  if new.status is distinct from old.status then
    if not (old.payment_status is distinct from 'paid' and new.status = 'cancelled') then
      raise exception 'A member can only cancel an unpaid CV request.';
    end if;
  end if;
  if new.assigned_to is distinct from old.assigned_to
    or new.assigned_name is distinct from old.assigned_name
    or new.review is distinct from old.review
    or new.interview_suggestions is distinct from old.interview_suggestions
    or new.recommendations is distinct from old.recommendations
    or new.internal_notes is distinct from old.internal_notes
    or new.work_started_at is distinct from old.work_started_at
    or new.paid_at is distinct from old.paid_at
    or new.chargeback_status is distinct from old.chargeback_status then
    raise exception 'Only the CV team can update delivery fields.';
  end if;
  return new;
end;
$$;
