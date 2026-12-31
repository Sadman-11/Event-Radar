import 'server-only';
import { notFound } from 'next/navigation';
import { sessionClient } from './supabase/server';
import { getViewer, type Viewer } from './viewer';

/**
 * For every admin page and action. Anyone else gets "not found", so the page does not say that it exists.
 * The database checks the role again for each thing it reads or changes.
 */
export async function requireStaff(role: 'moderator' | 'admin' = 'moderator'): Promise<{ viewer: Viewer; db: NonNullable<Awaited<ReturnType<typeof sessionClient>>> }> {
  const viewer = await getViewer();
  const db = viewer && (await sessionClient());
  if (!db || viewer.role === 'member' || (role === 'admin' && viewer.role !== 'admin')) notFound();
  return { viewer, db };
}
