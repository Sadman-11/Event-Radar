/** A pretend mail server. It takes every email, sends none on, and shows them at http://127.0.0.1:2580/. */
import { createServer as createHttp } from 'node:http';
import { createServer } from 'node:net';

export async function startMailbox(smtpPort = 2525, httpPort = 2580) {
  const mails = [];
  const smtp = createServer((socket) => {
    let text = '';
    let inMail = false;
    let to = [];
    const say = (line) => socket.write(`${line}\r\n`);
    say('220 pretend mail server');
    socket.on('error', () => {});
    socket.on('data', (chunk) => {
      text += chunk;
      for (;;) {
        if (inMail) {
          const end = text.indexOf('\r\n.\r\n');
          if (end < 0) return;
          mails.push({ to, raw: text.slice(0, end) });
          text = text.slice(end + 5);
          inMail = false;
          to = [];
          say('250 taken');
          continue;
        }
        const line = text.indexOf('\r\n');
        if (line < 0) return;
        const command = text.slice(0, line);
        text = text.slice(line + 2);
        if (/^EHLO/i.test(command)) say('250-hello\r\n250-AUTH PLAIN LOGIN\r\n250 8BITMIME');
        else if (/^AUTH/i.test(command)) say('235 welcome');
        else if (/^RCPT TO:<([^>]+)>/i.test(command)) {
          to.push(/<([^>]+)>/.exec(command)[1]);
          say('250 ok');
        } else if (/^DATA/i.test(command)) {
          inMail = true;
          say('354 go on');
        } else if (/^QUIT/i.test(command)) {
          say('221 bye');
          socket.end();
        } else say('250 ok');
      }
    });
  });
  const http = createHttp((_, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(mails));
  });
  await Promise.all([new Promise((r) => smtp.listen(smtpPort, '127.0.0.1', r)), new Promise((r) => http.listen(httpPort, '127.0.0.1', r))]);
  return {
    env: { SMTP_HOST: '127.0.0.1', SMTP_PORT: String(smtpPort), SMTP_USER: 'robot@example.com', SMTP_PASSWORD: 'pretend', MAILBOX: `http://127.0.0.1:${httpPort}/` },
    stop: () => {
      smtp.close();
      http.close();
      http.closeAllConnections();
    },
  };
}
