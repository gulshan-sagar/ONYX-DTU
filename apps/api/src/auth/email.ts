interface TransactionalEmail {
  to: string;
  subject: string;
  html: string;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** Send transactional mail through Resend without adding another SDK dependency. */
export async function sendTransactionalEmail(email: TransactionalEmail): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;

  if (!apiKey || !from) {
    throw new Error(
      "Email delivery is not configured. Set RESEND_API_KEY and RESEND_FROM_EMAIL before using verification or password reset.",
    );
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [email.to],
      subject: email.subject,
      html: email.html,
    }),
  });

  if (!response.ok) {
    const responseBody = await response.text();
    throw new Error(`Email provider rejected the message (${response.status}): ${responseBody}`);
  }
}

export function createActionEmailHtml(title: string, actionUrl: string, actionLabel: string): string {
  const safeTitle = escapeHtml(title);
  const safeUrl = escapeHtml(actionUrl);
  const safeLabel = escapeHtml(actionLabel);

  return `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:32px auto;padding:28px;color:#211c22;background:#ffffff;border:1px solid #eee8ed;border-radius:14px">
      <p style="font-size:12px;letter-spacing:2px;font-weight:700;color:#a64b60">ONYX PLATFORM</p>
      <h1 style="font-size:24px">${safeTitle}</h1>
      <p>Use the secure link below to continue. If you did not request this, you can ignore this email.</p>
      <p style="margin:28px 0"><a href="${safeUrl}" style="background:#a64b60;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:700">${safeLabel}</a></p>
      <p style="font-size:12px;color:#777">For your security, do not share this link with anyone.</p>
    </div>
  `;
}
