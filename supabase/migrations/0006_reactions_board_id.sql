-- Add board_id to reactions so realtime subscribers can filter by board.
-- Without this, a per-board client would receive every reaction across every
-- board in the project. We backfill from stickers, then set NOT NULL and add
-- an FK + index. A trigger keeps board_id in sync on future inserts so clients
-- never have to remember to set it.

alter table public.reactions
    add column board_id uuid references public.boards (id) on delete cascade;

update public.reactions r
set board_id = s.board_id
from public.stickers s
where r.sticker_id = s.id;

alter table public.reactions
    alter column board_id set not null;

create index reactions_board_idx on public.reactions (board_id);

create or replace function public.set_reaction_board_id()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
    if new.board_id is null then
        select s.board_id into new.board_id
        from public.stickers s
        where s.id = new.sticker_id;
    end if;
    return new;
end;
$$;

create trigger reactions_set_board_id
    before insert on public.reactions
    for each row execute function public.set_reaction_board_id();
