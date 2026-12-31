/** The reader is shared with the website. Here the phone opens the link itself. */
import { importEvent as read, type ImportResult, type OpenPage } from '../../../shared/import';
import { openPage } from '../native/event-import';

export { findLinks, type Found, type ImportResult } from '../../../shared/import';

export const importEvent = (input: string, now: number, open: OpenPage = openPage): Promise<ImportResult> => read(input, now, open);
