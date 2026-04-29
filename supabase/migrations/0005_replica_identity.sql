-- Without REPLICA IDENTITY FULL, DELETE events in the WAL only contain the
-- primary key. Supabase Realtime then can't match a board_id filter against
-- those events, so subscribers never see DELETEs. FULL logs the entire old
-- row so filters work.

alter table public.stickers   replica identity full;
alter table public.reactions  replica identity full;
alter table public.categories replica identity full;
