import nodemailer from "nodemailer";

export interface TransactionalEmail {
  to: string;
  subject: string;
  html: string;
  directUrl?: string;
  token?: string;
  type?: "reset-password" | "verify-email" | "general";
}

export interface DevActionRecord {
  type: string;
  to: string;
  subject: string;
  directUrl?: string;
  token?: string;
  createdAt: Date;
}

/** Official platform email address and default sender lockup */
export const DEFAULT_PLATFORM_EMAIL = "onyxplatforms.gg@gmail.com";
export const DEFAULT_PLATFORM_FROM = `ONYX Platform <${DEFAULT_PLATFORM_EMAIL}>`;

// In-memory record of recent auth actions for local development & diagnosis
export const devLatestActions = new Map<string, DevActionRecord>();

export type EmailProvider = "smtp" | "resend";

/**
 * Determine which email provider to use:
 * - Defaults to 'smtp' (Gmail SMTP using onyxplatforms.gg@gmail.com)
 * - Can be explicitly forced via EMAIL_PROVIDER="smtp" or EMAIL_PROVIDER="resend"
 * - Resend is kept strictly optional as a fallback
 */
export function resolveEmailProvider(): EmailProvider {
  const configured = process.env.EMAIL_PROVIDER?.trim().toLowerCase();
  if (configured === "resend") return "resend";
  if (configured === "smtp") return "smtp";

  // Auto-detect: if SMTP password or user is present, or EMAIL_PROVIDER is unset, prefer SMTP
  if (getSanitizedSmtpPass() || process.env.SMTP_USER) return "smtp";
  if (process.env.RESEND_API_KEY && !getSanitizedSmtpPass()) return "resend";

  return "smtp";
}

/**
 * Returns the sanitized sender address.
 * Ensures the sender is ALWAYS the dedicated onyxplatforms.gg@gmail.com address,
 * guarding against any personal email being mistakenly set in environment variables.
 */
export function getSenderAddress(): string {
  return DEFAULT_PLATFORM_FROM;
}

/**
 * Returns the sanitized SMTP password.
 * Google App Passwords are generated as 16 letters grouped with spaces (e.g. "xxxx xxxx xxxx xxxx").
 * This strips enclosing quotes and all internal whitespace so that authentication with smtp.gmail.com succeeds cleanly.
 */
export function getSanitizedSmtpPass(): string | undefined {
  const raw = process.env.SMTP_PASS?.trim();
  if (!raw) return undefined;
  const unquoted = raw.replace(/^["']|["']$/g, "").trim();
  const cleaned = unquoted.replace(/\s+/g, "");
  return cleaned.length > 0 ? cleaned : undefined;
}

/**
 * Creates a Nodemailer transporter configured for Gmail SMTP
 * Host: smtp.gmail.com | Port: 465 | Secure: true
 */
export function createSmtpTransporter() {
  const smtpHost = process.env.SMTP_HOST?.trim() || "smtp.gmail.com";
  const port = Number(process.env.SMTP_PORT || 465);
  const secure = process.env.SMTP_SECURE !== undefined ? process.env.SMTP_SECURE === "true" : port === 465;
  const user = process.env.SMTP_USER?.trim() || DEFAULT_PLATFORM_EMAIL;

  if (user.toLowerCase() !== DEFAULT_PLATFORM_EMAIL) {
    throw new Error(
      `SMTP_USER must be ${DEFAULT_PLATFORM_EMAIL}.`
    );
  }

  const pass = getSanitizedSmtpPass();

  if (!pass) {
    return null;
  }

  return nodemailer.createTransport({
    host: smtpHost,
    port,
    secure,
    auth: {
      user,
      pass,
    },
  });
}

/**
 * Verifies SMTP connection to smtp.gmail.com without sending an email.
 */
export async function verifySmtpConnection(): Promise<{ success: boolean; message: string; host?: string; user?: string }> {
  const host = process.env.SMTP_HOST?.trim() || "smtp.gmail.com";
  const user = process.env.SMTP_USER?.trim() || DEFAULT_PLATFORM_EMAIL;

if (user.toLowerCase() !== DEFAULT_PLATFORM_EMAIL) {
  throw new Error(
    `SMTP_USER must be ${DEFAULT_PLATFORM_EMAIL}.`
  );
}
  const pass = getSanitizedSmtpPass();

  if (!pass) {
    return {
      success: false,
      message: "SMTP_PASS is not set in .env. Enter your 16-character Gmail App Password to connect.",
      host,
      user,
    };
  }

  const transporter = createSmtpTransporter();
  if (!transporter) {
    return {
      success: false,
      message: "Could not create SMTP transporter.",
      host,
      user,
    };
  }

  try {
    await transporter.verify();
    return {
      success: true,
      message: `Verified SMTP connection with ${host}:465 as ${user}`,
      host,
      user,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      message: `SMTP verification failed: ${errorMsg}`,
      host,
      user,
    };
  }
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Send transactional email with Gmail SMTP as primary and Resend as optional fallback.
 * Always sends from onyxplatforms.gg@gmail.com.
 */
export async function sendTransactionalEmail(email: TransactionalEmail): Promise<void> {
  const recipient = email.to.trim().toLowerCase();
  const directUrl = email.directUrl;
  const token = email.token;
  const emailType = email.type || "general";
  const from = getSenderAddress();

  // Cache latest action in dev registry (disabled in production)
  if (process.env.NODE_ENV !== "production") {
    devLatestActions.set(recipient, {
      type: emailType,
      to: email.to,
      subject: email.subject,
      directUrl,
      token,
      createdAt: new Date(),
    });
  }

  const provider = resolveEmailProvider();

  // 1. Primary path: Gmail SMTP (Nodemailer)
  if (provider === "smtp") {
    const smtpHost = process.env.SMTP_HOST?.trim() || "smtp.gmail.com";
    const port = Number(process.env.SMTP_PORT || 465);
    const smtpUser = process.env.SMTP_USER?.trim() || DEFAULT_PLATFORM_EMAIL;

    if (smtpUser.toLowerCase() !== DEFAULT_PLATFORM_EMAIL) {
      throw new Error(
        `SMTP_USER must be ${DEFAULT_PLATFORM_EMAIL}.`
      );
    }
    const smtpPass = getSanitizedSmtpPass();

    if (smtpPass) {
      try {
        const transporter = nodemailer.createTransport({
          host: smtpHost,
          port,
          secure: process.env.SMTP_SECURE !== undefined ? process.env.SMTP_SECURE === "true" : port === 465,
          auth: {
            user: smtpUser,
            pass: smtpPass,
          },
        });

        await transporter.sendMail({
          from,
          to: email.to,
          subject: email.subject,
          html: email.html,
        });

        console.log(`[ONYX EMAIL] Dispatched via Gmail SMTP (${smtpHost}:${port}) from "${from}" to "${email.to}"`);
        return;
      } catch (smtpError) {
        console.error(`[ONYX EMAIL] Gmail SMTP delivery failed:`, smtpError);
        if (process.env.NODE_ENV === "production" && !process.env.RESEND_API_KEY) {
          throw smtpError;
        }
        // In dev, fall through to dev log/fallback
      }
    } else {
      // SMTP_PASS is empty
      if (process.env.NODE_ENV === "production" || process.env.NODE_ENV === "test" || process.env.VITEST) {
        throw new Error(
          "Email delivery is not configured. Set RESEND_API_KEY and RESEND_FROM_EMAIL (or SMTP_USER and SMTP_PASS) before using verification or password reset.",
        );
      }

      console.warn(`\n============================================================`);
      console.warn(`[ONYX EMAIL NOTICE: GMAIL SMTP PASS NOT SET]`);
      console.warn(`Sender: ${from}`);
      console.warn(`Recipient: ${email.to}`);
      console.warn(`Subject: ${email.subject}`);
      console.warn(`To deliver real emails to actual inboxes:`);
      console.warn(`  1. Generate a 16-character Google App Password for ${DEFAULT_PLATFORM_EMAIL}`);
      console.warn(`     at https://myaccount.google.com/apppasswords`);
      console.warn(`  2. Paste it into SMTP_PASS="" in .env`);
      if (directUrl) {
        console.warn(`\n[DEV RECOVERY ACTION LINK]:`);
        console.warn(`  ${directUrl}`);
      }
      console.warn(`============================================================\n`);

      // If Resend key is available, attempt Resend fallback
      if (!process.env.RESEND_API_KEY) {
        return;
      }
    }
  }

  // 2. Optional Secondary path: Resend API (only when configured or fallback)
  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  const resendFrom = process.env.RESEND_FROM_EMAIL?.trim() || from;

  if (resendApiKey) {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: resendFrom,
        to: [email.to],
        subject: email.subject,
        html: email.html,
      }),
    });

    if (response.ok) {
      console.log(`[ONYX EMAIL] Dispatched via Resend from "${resendFrom}" to "${email.to}"`);
      return;
    }

    const responseBody = await response.text();
    const isResendSandboxRestriction =
      response.status === 403 &&
      (responseBody.includes("only send testing emails to your own email address") ||
        responseBody.includes("resend.com/domains") ||
        responseBody.includes("validation_error"));

    if (isResendSandboxRestriction) {
      console.warn(`\n[ONYX EMAIL] Resend sandbox restriction: Resend cannot deliver to external addresses.`);
      console.warn(`Gmail SMTP with ${DEFAULT_PLATFORM_EMAIL} is recommended. Set SMTP_PASS in .env.`);
      if (directUrl) {
        console.warn(`[DEV ACTION LINK]: ${directUrl}\n`);
      }

      if (process.env.NODE_ENV === "production") {
        throw new Error(`Resend sandbox restriction. Use Gmail SMTP instead: ${responseBody}`);
      }
      return;
    }

    throw new Error(`Email provider rejected the message (${response.status}): ${responseBody}`);
  }

  // 3. Fallback when neither SMTP credentials nor Resend key is configured
  throw new Error(
    "Email delivery is not configured. Set RESEND_API_KEY and RESEND_FROM_EMAIL (or SMTP_USER and SMTP_PASS) before using verification or password reset.",
  );
}

/**
 * Creates HTML email content using ONYX 2.0 brand identity
 */
export function createActionEmailHtml(title: string, actionUrl: string, actionLabel: string): string {
  const safeTitle = escapeHtml(title);
  const safeUrl = escapeHtml(actionUrl);
  const safeLabel = escapeHtml(actionLabel);

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${safeTitle}</title>
</head>
<body style="margin:0;padding:0;background-color:#0b0c10;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#f1f5f9;">
  <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color:#0b0c10;padding:40px 16px;">
    <tr>
      <td align="center">
        <table width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width:540px;background:#14161f;border:1px solid #232635;border-radius:16px;overflow:hidden;box-shadow:0 12px 40px rgba(0,0,0,0.5);">
          <!-- Brand Header -->
          <tr>
            <td style="padding:28px 32px 20px;border-bottom:1px solid #232635;background:linear-gradient(90deg, rgba(123,97,255,0.12) 0%, rgba(255,38,63,0.06) 100%);">
              <span style="font-size:20px;font-weight:900;letter-spacing:2px;color:#ffffff;display:inline-block;">ONYX <span style="color:#7B61FF;">2.0</span></span>
              <span style="display:block;font-size:9px;letter-spacing:2px;color:#94a3b8;margin-top:4px;font-weight:700;">ESPORTS OPERATIONS PLATFORM</span>
            </td>
          </tr>
          <!-- Main Content -->
          <tr>
            <td style="padding:32px 32px 26px;">
              <h1 style="margin:0 0 16px;font-size:22px;font-weight:800;color:#ffffff;letter-spacing:-0.4px;">${safeTitle}</h1>
              <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#cbd5e1;">
                We received a request for your ONYX account. Use the secure button below to proceed. This link is valid for 1 hour.
              </p>
              <div style="margin:28px 0 32px;">
                <a href="${safeUrl}" style="background:linear-gradient(135deg, #7B61FF 0%, #5b3fed 100%);color:#ffffff;padding:14px 28px;border-radius:10px;text-decoration:none;font-weight:700;font-size:14px;display:inline-block;letter-spacing:0.4px;box-shadow:0 4px 16px rgba(123,97,255,0.4);">
                  ${safeLabel} &rarr;
                </a>
              </div>
              <p style="margin:0 0 8px;font-size:12px;color:#64748b;line-height:1.5;">
                If the button above does not open, copy and paste this link directly into your browser:
              </p>
              <p style="margin:0;font-size:11px;word-break:break-all;background:#0b0c10;padding:10px 14px;border-radius:8px;border:1px solid #232635;">
                <a href="${safeUrl}" style="color:#a78bfa;text-decoration:none;">${safeUrl}</a>
              </p>
            </td>
          </tr>
          <!-- Security Notice & Footer -->
          <tr>
            <td style="padding:20px 32px;background:#0e1017;border-top:1px solid #232635;font-size:11px;color:#64748b;line-height:1.5;">
              <p style="margin:0 0 4px;">For your security, do not share this link with anyone. If you did not make this request, you can safely ignore this email.</p>
              <p style="margin:0 0 4px;">Official Support: <a href="mailto:${DEFAULT_PLATFORM_EMAIL}" style="color:#a78bfa;text-decoration:none;">${DEFAULT_PLATFORM_EMAIL}</a></p>
              <p style="margin:0;">&copy; ONYX Platform. Compete. Connect. Conquer.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
