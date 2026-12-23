-- =============================================================
-- Ліміт AI-аналізів резюме на користувача і на весь сервіс
-- Виконати в Supabase → SQL Editor ДО оновлення функції analyze-resume.
-- Повторний запуск безпечний.
-- =============================================================

create table if not exists ai_usage (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_ai_usage_user_time on ai_usage(user_id, created_at);
create index if not exists idx_ai_usage_time on ai_usage(created_at);

-- RLS без жодної політики: з браузера таблицю не видно і не змінити.
-- Працює з нею лише Edge Function (service_role).
alter table ai_usage enable row level security;
revoke all on ai_usage from anon, authenticated;
grant select, insert, delete on ai_usage to service_role;

-- Перевіряє ліміти за останні 24 години і одразу займає одну спробу.
-- Блокування не дає обійти ліміт паралельними запитами.
create or replace function claim_ai_analysis(p_user uuid, p_user_limit int, p_total_limit int)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  since timestamptz := now() - interval '24 hours';
  claim_id uuid;
begin
  perform pg_advisory_xact_lock(hashtext('claim_ai_analysis'));

  if (select count(*) from ai_usage where user_id = p_user and created_at > since) >= p_user_limit then
    return jsonb_build_object('allowed', false, 'reason', 'user_limit');
  end if;

  if (select count(*) from ai_usage where created_at > since) >= p_total_limit then
    return jsonb_build_object('allowed', false, 'reason', 'total_limit');
  end if;

  insert into ai_usage (user_id) values (p_user) returning id into claim_id;
  return jsonb_build_object('allowed', true, 'claim_id', claim_id);
end;
$$;

-- Supabase за замовчуванням дозволяє нові функції ролям anon і authenticated, тому забираємо явно
revoke all on function claim_ai_analysis(uuid, int, int) from public, anon, authenticated;
grant execute on function claim_ai_analysis(uuid, int, int) to service_role;
