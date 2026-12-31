import { useMemo } from 'react';
import { useAccount } from './account';
import { useStore } from './store';

/** Every event this person may see, the public ones and those of their teams, soonest first. */
export function useEvents() {
  const { events } = useStore();
  const { team } = useAccount();
  return useMemo(() => {
    const byId = new Map([...events.events, ...(team?.events ?? [])].map((e) => [e.id, e]));
    const all = [...byId.values()].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
    return { all, find: (id: string | undefined) => (id ? byId.get(id) : undefined) };
  }, [events.events, team]);
}
