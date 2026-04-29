-- Row-level security: open-link reads, author-write, admin-all.
-- Lock model: when a board.is_locked = true, only admins can mutate its data.

alter table public.boards       enable row level security;
alter table public.categories   enable row level security;
alter table public.stickers     enable row level security;
alter table public.reactions    enable row level security;
alter table public.memberships  enable row level security;

-- ---------------------------------------------------------------
-- Helper: is the current user an admin of the given board?
-- SECURITY DEFINER lets policies call this without recursing into RLS on memberships.
-- ---------------------------------------------------------------
create or replace function public.is_board_admin(target_board uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
    select exists (
        select 1 from public.memberships
        where board_id = target_board
          and user_id = auth.uid()
          and role = 'admin'
    );
$$;

create or replace function public.is_board_unlocked(target_board uuid)
returns boolean
language sql
stable
as $$
    select coalesce(
        (select not is_locked from public.boards where id = target_board),
        false
    );
$$;

-- ---------------------------------------------------------------
-- boards
-- ---------------------------------------------------------------
create policy "boards: anyone with link can read"
    on public.boards for select
    using (true);

create policy "boards: authenticated can create"
    on public.boards for insert to authenticated
    with check (auth.uid() = created_by);

create policy "boards: only admins can update"
    on public.boards for update to authenticated
    using (public.is_board_admin(id))
    with check (public.is_board_admin(id));

create policy "boards: only admins can delete"
    on public.boards for delete to authenticated
    using (public.is_board_admin(id));

-- ---------------------------------------------------------------
-- categories
-- ---------------------------------------------------------------
create policy "categories: anyone can read"
    on public.categories for select
    using (true);

create policy "categories: only admins can write"
    on public.categories for all to authenticated
    using (public.is_board_admin(board_id))
    with check (public.is_board_admin(board_id));

-- ---------------------------------------------------------------
-- stickers
-- ---------------------------------------------------------------
create policy "stickers: anyone can read"
    on public.stickers for select
    using (true);

create policy "stickers: authenticated can create on unlocked boards"
    on public.stickers for insert to authenticated
    with check (
        author_id = auth.uid()
        and (public.is_board_unlocked(board_id) or public.is_board_admin(board_id))
    );

create policy "stickers: authors edit own, admins edit any"
    on public.stickers for update to authenticated
    using (
        (author_id = auth.uid() and public.is_board_unlocked(board_id))
        or public.is_board_admin(board_id)
    )
    with check (
        (author_id = auth.uid() and public.is_board_unlocked(board_id))
        or public.is_board_admin(board_id)
    );

create policy "stickers: authors delete own, admins delete any"
    on public.stickers for delete to authenticated
    using (
        (author_id = auth.uid() and public.is_board_unlocked(board_id))
        or public.is_board_admin(board_id)
    );

-- ---------------------------------------------------------------
-- reactions
-- ---------------------------------------------------------------
create policy "reactions: anyone can read"
    on public.reactions for select
    using (true);

create policy "reactions: authenticated can react on unlocked boards"
    on public.reactions for insert to authenticated
    with check (
        user_id = auth.uid()
        and exists (
            select 1 from public.stickers s
            where s.id = sticker_id
              and (public.is_board_unlocked(s.board_id) or public.is_board_admin(s.board_id))
        )
    );

create policy "reactions: users delete own, admins delete any"
    on public.reactions for delete to authenticated
    using (
        user_id = auth.uid()
        or exists (
            select 1 from public.stickers s
            where s.id = sticker_id and public.is_board_admin(s.board_id)
        )
    );

-- ---------------------------------------------------------------
-- memberships
-- ---------------------------------------------------------------
create policy "memberships: anyone can read"
    on public.memberships for select
    using (true);

create policy "memberships: admins manage roles"
    on public.memberships for all to authenticated
    using (public.is_board_admin(board_id))
    with check (public.is_board_admin(board_id));

-- Self-join: a user can insert their own membership row as 'user'
-- (used when joining a board via the share link).
create policy "memberships: self-join as user"
    on public.memberships for insert to authenticated
    with check (
        user_id = auth.uid() and role = 'user'
    );
