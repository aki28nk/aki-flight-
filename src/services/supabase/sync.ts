import type { PersistentState } from '../../state/types';
import { getSupabase, isSupabaseConfigured } from './client';

export type SyncPayload = Pick<PersistentState, 'search' | 'alerts' | 'watched' | 'notifications' | 'mapLayer'>;

const TABLE = 'vaanam_user_state';

/**
 * Best-effort cloud sync for Vaanam state (Supabase).
 * No-op when Supabase is not configured or user is not signed in.
 *
 * Expected table (create in Supabase SQL editor):
 *   create table public.vaanam_user_state (
 *     user_id uuid primary key references auth.users(id) on delete cascade,
 *     state jsonb not null default '{}'::jsonb,
 *     updated_at timestamptz not null default now()
 *   );
 *   alter table public.vaanam_user_state enable row level security;
 *   create policy "own state" on public.vaanam_user_state
 *     for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
 */
export async function pushStateToSupabase(payload: SyncPayload): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  await supabase.from(TABLE).upsert({ user_id: user.id, state: payload, updated_at: new Date().toISOString() });
}

export async function pullStateFromSupabase(): Promise<Partial<SyncPayload> | null> {
  const supabase = getSupabase();
  if (!supabase) return null;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase.from(TABLE).select('state').eq('user_id', user.id).maybeSingle();
  if (error || !data?.state) return null;
  return data.state as Partial<SyncPayload>;
}

export { isSupabaseConfigured };
