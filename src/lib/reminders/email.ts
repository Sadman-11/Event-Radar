import { createTransport } from 'nodemailer';
import type { Mail } from './message';

/**
 * The only place that knows how email is sent. To change provider, change this file.
 * Gmail with an app password works for now: smtp.gmail.com takes 500 emails a day, so we stop at 400.
 */
export interface Mailer {
  dailyLimit: number;
  send: (mail: Mail) => Promise<void>;
  close: () => void;
}

export function openMailer(): Mailer | null {
  const { SMTP_USER: user, SMTP_PASSWORD: pass, SMTP_HOST: host = 'smtp.gmail.com', SMTP_PORT: port = '465', SMTP_FROM: from, MAIL_DAILY_LIMIT: limit = '400' } = process.env;
  if (!user || !pass) return null;
  const line = createTransport({ host, port: Number(port), secure: Number(port) === 465, auth: { user, pass }, pool: true, maxConnections: 3, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000 });
  return {
    dailyLimit: Number(limit) || 0,
    send: async ({ headers, ...mail }) => {
      await line.sendMail({ from: { name: 'Event Radar', address: from ?? user }, headers, ...mail });
    },
    close: () => line.close(),
  };
}
