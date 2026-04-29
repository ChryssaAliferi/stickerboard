-- Store display name alongside membership so the admin panel can list members
-- by name. auth.users isn't queryable from the client, and we don't want to
-- depend on any sticker existing for that user.

alter table public.memberships add column display_name text;

-- Best-effort backfill from existing stickers (most-recent author_name per user).
update public.memberships m
set display_name = sub.author_name
from (
    select distinct on (board_id, author_id)
        board_id,
        author_id as user_id,
        author_name
    from public.stickers
    where author_id is not null
    order by board_id, author_id, created_at desc
) sub
where m.board_id = sub.board_id and m.user_id = sub.user_id;

-- Allow members to update their own membership row (so display_name can be
-- changed after first join). Self-promotion is blocked by the trigger below.
create policy "memberships: rename self"
    on public.memberships for update to authenticated
    using (user_id = auth.uid())
    with check (user_id = auth.uid());

create or replace function public.prevent_member_self_promote()
returns trigger
language plpgsql
as $$
begin
    if new.role is distinct from old.role then
        if not public.is_board_admin(new.board_id) then
            raise exception 'Only admins can change member roles'
                using errcode = '42501';
        end if;
    end if;
    return new;
end;
$$;

create trigger memberships_prevent_self_promote
    before update on public.memberships
    for each row execute function public.prevent_member_self_promote();
