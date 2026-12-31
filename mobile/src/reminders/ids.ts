const MAX_ID = 0x7fffffff;

/** Kept free for the "check it works" notification. */
export const TEST_NOTIFICATION_ID = MAX_ID;

export function reminderKey(itemId: string, offset: number): string {
  return `${offset}:${itemId}`;
}

/** FNV-1a, folded to a positive signed 32-bit integer. */
export function hashId(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  }
  return (hash & MAX_ID) || 1;
}

/**
 * Gives every key its own id. Keys are handled in sorted order, so the same set
 * always gets the same ids whatever order the items arrive in. When two keys
 * collide, the later one moves to its next free hash.
 */
export function assignIds(keys: Iterable<string>, hash: (text: string) => number = hashId): Map<string, number> {
  const ids = new Map<string, number>();
  const taken = new Set<number>([TEST_NOTIFICATION_ID]);
  for (const key of [...new Set(keys)].sort()) {
    let id = hash(key);
    for (let attempt = 1; taken.has(id); attempt++) id = hash(`${key}#${attempt}`);
    taken.add(id);
    ids.set(key, id);
  }
  return ids;
}
