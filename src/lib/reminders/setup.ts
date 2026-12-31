/** Whether this site can send email. Kept apart from the sender, so pages that only ask do not load it. */
export const emailIsSetUp = () => Boolean(process.env.SMTP_USER && process.env.SMTP_PASSWORD);
