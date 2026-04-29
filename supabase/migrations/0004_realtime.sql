-- Add tables to the supabase_realtime publication so client subscriptions
-- receive INSERT/UPDATE/DELETE events for them.

alter publication supabase_realtime add table public.stickers;
alter publication supabase_realtime add table public.reactions;
alter publication supabase_realtime add table public.categories;
alter publication supabase_realtime add table public.boards;
