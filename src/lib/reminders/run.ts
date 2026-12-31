import { generateVAPIDKeys, sendNotification } from 'web-push';
import type { Mailer } from './email';
import { toMail, toMessage, type Claimed, type Message } from './message';

type Rpc = (name: string, args: Record<string, unknown>) => Promise<unknown>;
export type Push = (to: Claimed['subscriptions'][number], message: Message & { tag: string }, keys: { publicKey: string; privateKey: string }) => Promise<void>;

const BATCH = 40;
const AT_ONCE = 8;

/** Sends one notification. A device that is gone answers 404 or 410, and the caller then forgets it. */
export const sendPush = (site: string): Push => async (to, message, keys) => {
  await sendNotification({ endpoint: to.endpoint, keys: { p256dh: to.p256dh, auth: to.auth } }, JSON.stringify(message), {
    vapidDetails: { subject: site, ...keys },
    TTL: 6 * 60 * 60,
    urgency: 'high',
    // A second copy of the same reminder replaces the first instead of ringing again.
    topic: message.tag,
    timeout: 10_000,
  });
};

const reason = (e: unknown) => {
  const { statusCode, code, message } = (e ?? {}) as { statusCode?: number; code?: string; message?: string };
  return [statusCode ?? code, message].filter(Boolean).join(' ').slice(0, 200) || 'Unknown';
};

interface Options {
  /** What the clock sent along. The database checks it; this site does not know it. */
  key: string;
  rpc: Rpc;
  push: Push;
  mailer: Mailer | null;
  site: string;
  /** Moves the clock, for tests. */
  now?: () => Date;
  /** Stops taking more after this many milliseconds, so the reports are always saved. */
  budget?: number;
}

/** Sends everything that is due. Several of these may run at once: the database gives each row to one of them. */
export async function runReminders({ key, rpc, push, mailer, site, now = () => new Date(), budget = 40_000 }: Options): Promise<{ sent: number; failed: number }> {
  const began = Date.now();
  const pair = async (args: Record<string, unknown> = {}) => ((await rpc('push_keys', { key, ...args })) as { public_key: string; private_key: string }[])[0];
  let keys = await pair();
  if (!keys) {
    const made = generateVAPIDKeys();
    keys = await pair({ new_public: made.publicKey, new_private: made.privateKey });
  }
  if (!keys) throw new Error('No push keys');
  const { public_key: publicKey, private_key: privateKey } = keys;

  const total = { sent: 0, failed: 0 };
  while (Date.now() - began < budget) {
    const at = now();
    const rows = (await rpc('claim_reminders', { key, batch: BATCH, daily_mail: mailer?.dailyLimit ?? 0, at: at.toISOString() })) as Claimed[];
    if (rows.length === 0) break;
    const gone: string[] = [];
    const deliver = async (row: Claimed) => {
      if (row.channel === 'email') {
        if (!mailer || !row.email) throw new Error('Email is off');
        return mailer.send(toMail(row, at.getTime(), site));
      }
      const message = { ...toMessage(row, at.getTime()), tag: row.id.replaceAll('-', '') };
      const tries = await Promise.allSettled(row.subscriptions.map((s) => push(s, message, { publicKey, privateKey })));
      tries.forEach((t, i) => {
        if (t.status === 'rejected' && [404, 410].includes((t.reason as { statusCode?: number }).statusCode ?? 0)) gone.push(row.subscriptions[i]!.id);
      });
      // One device is enough: trying again would ring twice on the one that worked.
      if (!tries.some((t) => t.status === 'fulfilled')) throw (tries.find((t) => t.status === 'rejected') as PromiseRejectedResult | undefined)?.reason ?? new Error('No device');
    };
    const results: { id: string; ok: boolean; error?: string }[] = [];
    const queue = [...rows];
    await Promise.all(Array.from({ length: AT_ONCE }, async () => {
      for (let row = queue.shift(); row; row = queue.shift()) {
        try {
          await deliver(row);
          results.push({ id: row.id, ok: true });
        } catch (e) {
          results.push({ id: row.id, ok: false, error: reason(e) });
        }
      }
    }));
    await rpc('finish_reminders', { key, results, gone, at: now().toISOString() });
    total.sent += results.filter((r) => r.ok).length;
    total.failed += results.filter((r) => !r.ok).length;
  }
  return total;
}
