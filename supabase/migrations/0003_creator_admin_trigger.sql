-- When a board is created, auto-register the creator as its admin.
-- This avoids a chicken-and-egg in RLS: the creator can't insert their own
-- admin membership row because they aren't yet an admin of any board.

create or replace function public.handle_new_board()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
    if new.created_by is not null then
        insert into public.memberships (board_id, user_id, role)
        values (new.id, new.created_by, 'admin');
    end if;
    return new;
end;
$$;

create trigger boards_set_admin_membership
    after insert on public.boards
    for each row execute function public.handle_new_board();
