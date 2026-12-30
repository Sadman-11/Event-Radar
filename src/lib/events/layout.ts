import type { EventView } from './types';

export type CardShape = 'card' | 'big' | 'ticket';
export interface PlacedEvent {
  event: EventView;
  shape: CardShape;
  /** Column spans out of 12, for tablet and desktop. Phones are always one column. */
  md: 6 | 12;
  xl: 3 | 4 | 5 | 7;
}

/**
 * Fills a 12-column grid in date order with no gaps. Rows of three alternate with rows of two.
 * A card is only large when its event is featured, so size always means something.
 */
export function placeEvents(events: EventView[]): PlacedEvent[] {
  const out: PlacedEvent[] = [];
  let i = 0;
  let threes = true;
  let ticketFirst = true;
  while (i < events.length) {
    const left = events.length - i;
    const size = left === 1 ? 1 : left === 2 || left === 4 ? 2 : threes ? 3 : 2;
    const row = events.slice(i, i + size);
    if (size === 3) {
      const star = row.findIndex((e) => e.featured);
      const rest: (3 | 4)[] = [4, 3];
      row.forEach((event, n) => {
        const big = n === star;
        out.push({ event, shape: big ? 'big' : 'card', md: big || (star < 0 && n === 0) ? 12 : 6, xl: big ? 5 : star < 0 ? 4 : rest.shift()! });
      });
    } else if (size === 2) {
      const ticketAt = ticketFirst ? 0 : 1;
      row.forEach((event, n) => {
        const ticket = n === ticketAt;
        out.push({ event, shape: ticket ? 'ticket' : 'card', md: 12, xl: ticket ? 7 : 5 });
      });
      ticketFirst = !ticketFirst;
    } else {
      out.push({ event: row[0]!, shape: 'ticket', md: 12, xl: 7 });
    }
    i += size;
    threes = !threes;
  }
  return out;
}
