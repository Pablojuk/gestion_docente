-- The mandatory password-change flag may only be cleared by the trusted Edge Function
-- after it verifies the user's new password against Supabase Auth.
revoke all on function public.complete_required_password_change() from public, anon, authenticated, service_role;
drop function if exists public.complete_required_password_change();
