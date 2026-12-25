revoke all on public.platform_payments from anon;
revoke all on public.platform_webhook_events from anon;
revoke all on public.platform_payment_audits from anon;

revoke delete, truncate, references, trigger on public.platform_payments from authenticated;
revoke insert, update, delete, truncate, references, trigger on public.platform_webhook_events from authenticated;
revoke update, delete, truncate, references, trigger on public.platform_payment_audits from authenticated;
