-- Routine weekday history (6.4): from each date on, which weekdays had any routine step, so the streak judges a past day by the routine it had then.
set local lock_timeout = '5s';

create table public.routine_weekday_history (
  user_id uuid not null references auth.users (id) on delete cascade,
  effective_from date not null,
  weekdays smallint[] not null
    check (
      coalesce(array_ndims(weekdays), 1) = 1
      and weekdays <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]
      and array_position(weekdays, null) is null
    ),
  primary key (user_id, effective_from)
);

alter table public.routine_weekday_history enable row level security;

create policy "Users can view their own weekday history"
  on public.routine_weekday_history for select
  to authenticated
  using (user_id = (select auth.uid()));

-- Only the trigger below writes it.
revoke all on public.routine_weekday_history from anon, authenticated;
grant select on public.routine_weekday_history to authenticated;

-- Dated in UTC (the database doesn't know the phone's time zone); never fails the step write that fired it.
create function public.record_routine_weekdays()
returns trigger
language plpgsql
security definer
set search_path = ''
set lock_timeout = '500ms'
as $$
declare
  owner_id uuid;
  today date;
  current_days smallint[];
  earlier_days smallint[];
  today_days smallint[];
  has_today_row boolean;
begin
  today := (now() at time zone 'utc')::date;
  if tg_op = 'DELETE' then
    owner_id := old.user_id;
  else
    owner_id := new.user_id;
  end if;
  -- An account delete's cascade: the user is already gone.
  if not exists (select 1 from auth.users u where u.id = owner_id) then
    return null;
  end if;
  -- One writer per user at a time, so each recompute sees the other's committed steps.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('routine_weekday_history:' || owner_id::text, 0)
  );

  select coalesce(array_agg(distinct d order by d), '{}'::smallint[]) into current_days
  from public.routine_steps s
  cross join lateral unnest(s.weekdays) as d
  where s.user_id = owner_id;

  select h.weekdays into earlier_days
  from public.routine_weekday_history h
  where h.user_id = owner_id and h.effective_from < today
  order by h.effective_from desc
  limit 1;

  select h.weekdays into today_days
  from public.routine_weekday_history h
  where h.user_id = owner_id and h.effective_from = today;
  has_today_row := found;

  -- No row before the first one means no steps, the same as '{}'.
  if current_days = coalesce(earlier_days, '{}'::smallint[]) then
    if has_today_row then
      delete from public.routine_weekday_history
      where user_id = owner_id and effective_from = today;
    end if;
  elsif not has_today_row then
    insert into public.routine_weekday_history (user_id, effective_from, weekdays)
    values (owner_id, today, current_days)
    on conflict (user_id, effective_from) do update set weekdays = excluded.weekdays;
  elsif today_days is distinct from current_days then
    update public.routine_weekday_history
    set weekdays = current_days
    where user_id = owner_id and effective_from = today;
  end if;
  return null;
exception when others then
  raise log 'record_routine_weekdays skipped for % (%): % %', owner_id, tg_op, sqlstate, sqlerrm;
  return null;
end;
$$;

create trigger routine_steps_record_weekdays
  after insert or delete or update of weekdays on public.routine_steps
  for each row execute function public.record_routine_weekdays();

revoke execute on function public.record_routine_weekdays() from public, anon, authenticated;

-- Existing routines: today's weekdays, from each user's first step on.
insert into public.routine_weekday_history (user_id, effective_from, weekdays)
select
  s.user_id,
  min((s.created_at at time zone 'utc')::date),
  array_agg(distinct d order by d)
from public.routine_steps s
cross join lateral unnest(s.weekdays) as d
group by s.user_id
on conflict (user_id, effective_from) do nothing;
