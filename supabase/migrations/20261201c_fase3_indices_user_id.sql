-- Índices nas colunas user_id (a segurança por linha filtra sempre por elas).
-- Já aplicada ao projeto Supabase "no-excuses". Fica aqui como registo.
create index plan_days_user_id_idx on public.plan_days (user_id);
create index plan_exercises_user_id_idx on public.plan_exercises (user_id);
create index exercise_logs_workout_user_idx on public.exercise_logs (workout_id, user_id);
