import nodemailer from 'nodemailer';
import { getSiteSettings } from './siteSettings.js';

export async function sendMeetingNotification({ toEmails = [], subject, htmlBody }) {
  const recipients = Array.from(
    new Set(
      toEmails
        .flatMap((e) => String(e || '').split(','))
        .map((e) => e.trim())
        .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
    )
  );

  if (recipients.length === 0) return { sent: false, reason: 'No valid email recipients' };
  if (!process.env.ZOHO_SMTP_PASS) return { sent: false, reason: 'SMTP password not configured' };

  const settings = await getSiteSettings().catch(() => ({}));
  const companyName = settings.company_name || 'Emyris Everyday';

  const transporter = nodemailer.createTransport({
    host: process.env.ZOHO_SMTP_HOST || 'smtp.zoho.in',
    port: parseInt(process.env.ZOHO_SMTP_PORT || '465', 10),
    secure: true,
    auth: {
      user: process.env.ZOHO_SMTP_USER || 'info@vedicana.com',
      pass: process.env.ZOHO_SMTP_PASS,
    },
  });

  await transporter.sendMail({
    from: `"${companyName} Meetings" <${process.env.ZOHO_SMTP_USER || 'info@vedicana.com'}>`,
    to: recipients.join(', '),
    subject,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 620px; margin: 0 auto; padding: 24px; color: #1f2937; border: 1px solid #e5e7eb; border-radius: 12px;">
        <div style="border-bottom: 2px solid #006d39; padding-bottom: 12px; margin-bottom: 18px;">
          <h2 style="margin: 0; color: #006d39; font-size: 18px;">${companyName} — Meeting &amp; Task Tracker</h2>
        </div>
        ${htmlBody}
        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 22px 0;" />
        <p style="font-size: 11px; color: #6b7280; margin: 0;">
          Sent from ${companyName} Admin Command Center.
        </p>
      </div>
    `,
  });

  return { sent: true, recipients };
}
