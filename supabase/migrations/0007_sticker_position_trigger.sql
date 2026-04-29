-- Auto-place new stickers at the end of their category. Existing rows in a
-- category have positions 0..N; on insert we set position = max(existing)+1.
-- The trigger only fires when the client passes the default 0 (or unset),
-- so explicit positions during drag-reorder still take effect.

create or replace function public.set_sticker_position()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
    next_pos integer;
begin
    if new.position is null or new.position = 0 then
        select coalesce(max(position), -1) + 1 into next_pos
        from public.stickers
        where category_id = new.category_id;
        new.position = next_pos;
    end if;
    return new;
end;
$$;

create trigger stickers_set_position
    before insert on public.stickers
    for each row execute function public.set_sticker_position();
