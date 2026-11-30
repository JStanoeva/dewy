-- The moment the use count last restarted, so a tick earlier on that ritual day no longer counts.
alter table public.products
  add column tracked_at timestamptz;

-- Every insert, and every update that sends tracked_from, restarts the count now; clients have no grant on tracked_at.
create function public.set_product_tracked_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.tracked_at := now();
  return new;
end;
$$;

create trigger products_set_tracked_at
  before insert or update of tracked_from on public.products
  for each row execute function public.set_product_tracked_at();

revoke execute on function public.set_product_tracked_at() from public, anon, authenticated;

-- Ticks since the count restarted; rows saved before 019 have no tracked_at and keep counting by ritual day.
create or replace function public.product_uses()
returns table (product_id uuid, uses integer)
language sql
stable
security invoker
set search_path = ''
as $$
  select c.product_id, count(*)::integer
  from public.routine_completions c
  join public.products p on p.id = c.product_id and p.user_id = c.user_id
  where c.user_id = (select auth.uid())
    and case
      when p.tracked_at is null then c.local_date >= p.tracked_from
      else c.completed_at >= p.tracked_at
    end
  group by c.product_id;
$$;
