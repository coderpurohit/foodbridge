import nodemailer from 'nodemailer';

const clean = (value) => (typeof value === 'string' ? value.trim() : value);

// Env vars pasted into hosting dashboards are sometimes stored wrapped in quotes.
const stripQuotes = (value) => String(value || '').replace(/^["']+|["']+$/g, '');

export function isSmtpConfigured() {
  return Boolean(clean(process.env.SMTP_HOST) && clean(process.env.SMTP_USER) && process.env.SMTP_PASS);
}

function getPort() {
  const parsed = Number(clean(process.env.SMTP_PORT));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 587;
}

// Port 465 uses implicit TLS (secure: true); 587/25 use STARTTLS (secure: false).
// Vercel blocks outbound port 25 but keeps 465 and 587 open.
function createTransporter() {
  const port = getPort();
  return nodemailer.createTransport({
    host: clean(process.env.SMTP_HOST),
    port,
    secure: port === 465,
    auth: {
      user: stripQuotes(clean(process.env.SMTP_USER)),
      // Gmail App Passwords are shown with spaces and are often copy-pasted with quotes.
      pass: stripQuotes(process.env.SMTP_PASS).replace(/\s+/g, ''),
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
}

function getFromAddress() {
  return clean(process.env.EMAIL_FROM) || `FoodBridge <${stripQuotes(clean(process.env.SMTP_USER))}>`;
}

async function sendMail({ to, subject, html }) {
  if (!isSmtpConfigured()) {
    return { sent: false, reason: 'smtp_not_configured' };
  }

  const transporter = createTransporter();
  const info = await transporter.sendMail({
    from: getFromAddress(),
    to,
    subject,
    html,
  });

  return { sent: true, messageId: info.messageId };
}

const shell = (body) => `
  <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; color: #0f172a;">
    ${body}
  </div>
`;

const button = (href, label) => `
  <p style="margin: 24px 0;">
    <a href="${href}" style="background:#0f766e;color:#ffffff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block;">
      ${label}
    </a>
  </p>
  <p style="font-size: 12px; color: #64748b;">Or copy and paste this link into your browser:<br />${href}</p>
`;

export async function sendPasswordResetEmail({ to, name, resetUrl }) {
  return sendMail({
    to,
    subject: 'Reset your FoodBridge password',
    html: shell(`
      <h2 style="color: #0f766e;">FoodBridge Password Reset</h2>
      <p>Hi ${name || 'there'},</p>
      <p>We received a request to reset your password. Click the button below to choose a new password (valid for 15 minutes):</p>
      ${button(resetUrl, 'Reset Password')}
      <p style="font-size: 12px; color: #64748b;">If you did not request this, you can safely ignore this email.</p>
    `),
  });
}

export async function sendVerificationEmail({ to, name, verifyUrl }) {
  return sendMail({
    to,
    subject: 'Verify your FoodBridge email address',
    html: shell(`
      <h2 style="color: #0f766e;">Verify your email</h2>
      <p>Hi ${name || 'there'},</p>
      <p>Thanks for joining FoodBridge. Please confirm this email address to activate your account (the link is valid for 24 hours):</p>
      ${button(verifyUrl, 'Verify Email')}
      <p style="font-size: 12px; color: #64748b;">If you did not create a FoodBridge account, you can safely ignore this email.</p>
    `),
  });
}
