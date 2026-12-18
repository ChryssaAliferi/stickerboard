-- "Your boards" on the landing page (STICK-1).
--
-- The landing page lists the boards this browser has opened. A membership
-- row is created the first time someone opens /b/:slug (or creates a board),
-- so "boards I've entered" == my membership rows. This migration adds:
--
--   1. memberships.last_seen_at — the user's own last visit, used for the
--      "Last visit" column and to sort the list (most recent first).
--   2. touch_board_visit(board) — stamps last_seen_at with the server clock.
--   3. A self-leave DELETE policy so a non-admin can remove a board from
--      their list (re-opening the board re-creates the membership).
--   4. A guard that stops the last admin of a board from being removed,
--      whether by leaving or via the admin panel, so a board can never be
--      left without anyone able to manage it.

-- ---------------------------------------------------------------
-- 1. last_seen_at
-- ---------------------------------------------------------------
alter table public.memberships
    add column if not exists last_seen_at timestamptz;

-- Existing rows: best guess is when they joined.
update public.memberships
set last_seen_at = created_at
where last_seen_at is null;

alter table public.memberships
    alter column last_seen_at set default now(),
    alter column last_seen_at set not null;

create index if not exists memberships_user_last_seen_idx
    on public.memberships (user_id, last_seen_at desc);

-- ---------------------------------------------------------------
-- 2. touch_board_visit
-- SECURITY INVOKER: runs under the caller's RLS. The existing
-- "memberships: rename self" policy lets a user update their own row,
-- and the self-promote trigger still blocks role changes.
-- ---------------------------------------------------------------
create or replace function public.touch_board_visit(target_board uuid)
returns void
language sql
security invoker
set search_path = public
as $$
    update public.memberships
    set last_seen_at = now()
    where board_id = target_board
      and user_id = auth.uid();
$$;

grant execute on function public.touch_board_visit(uuid) to authenticated;

-- ---------------------------------------------------------------
-- 3. Self-leave
-- Admins can already delete any membership on their board via
-- "memberships: admins manage roles" (FOR ALL), which covers an admin
-- leaving. This adds the same ability for regular members, for their
-- own row only.
-- ---------------------------------------------------------------
drop policy if exists "memberships: leave self" on public.memberships;
create policy "memberships: leave self"
    on public.memberships for delete to authenticated
    using (user_id = auth.uid());

-- ---------------------------------------------------------------
-- 4. Never remove the last admin
-- Skipped when the delete is a cascade from the board or the auth user
-- being deleted (the parent row is already gone by then).
-- ---------------------------------------------------------------
create or replace function public.prevent_last_admin_removal()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
    if old.role <> 'admin' then
        return old;
    end if;
    if not exists (select 1 from public.boards where id = old.board_id) then
        return old;
    end if;
    if not exists (select 1 from auth.users where id = old.user_id) then
        return old;
    end if;
    if not exists (
        select 1 from public.memberships
        where board_id = old.board_id
          and role = 'admin'
          and user_id <> old.user_id
    ) then
        raise exception 'A board needs at least one admin. Promote someone else before leaving.'
            using errcode = '42501';
    end if;
    return old;
end;
$$;

drop trigger if exists memberships_prevent_last_admin_removal on public.memberships;
create trigger memberships_prevent_last_admin_removal
    before delete on public.memberships
    for each row execute function public.prevent_last_admin_removal();
