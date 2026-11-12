
import {
  verifySmtpConnection,
  sendTransactionalEmail,
  createActionEmailHtml,
  getSenderAddress,
  resolveEmailProvider,
  getSanitizedSmtpPass,
  DEFAULT_PLATFORM_EMAIL,
} from "../auth/email.js";

async function main() {
  const recipient = process.argv[2]?.trim();
  const sanitizedPass = getSanitizedSmtpPass();

  console.log("=================================================");
  console.log("       ONYX Platform - Gmail SMTP Test Utility");
  console.log("=================================================");
  console.log(`Configured Provider: ${resolveEmailProvider()}`);
  console.log(`SMTP Host: ${process.env.SMTP_HOST || "smtp.gmail.com"}`);
  console.log(`SMTP Port: ${process.env.SMTP_PORT || "465"}`);
  console.log(`SMTP User: ${process.env.SMTP_USER || DEFAULT_PLATFORM_EMAIL}`);
  console.log(`Sender Address: ${getSenderAddress()}`);
  console.log(`SMTP_PASS configured: ${Boolean(sanitizedPass) ? "YES" : "NO"}`);
  console.log("-------------------------------------------------");

  if (!sanitizedPass) {
    console.error("SMTP_PASS is missing from your environment.");
    process.exit(1);
  }

  if (!recipient) {
    console.error(
      "Usage: pnpm --filter @onyx/api test:email <recipient-email>"
    );
    process.exit(1);
  }

  const verifyResult = await verifySmtpConnection();

  if (!verifyResult.success) {
    console.error("SMTP connection failed:", verifyResult.message);
    process.exit(1);
  }

  console.log("SMTP connection verified. Sending test email...");

  const actionUrl = "https://example.com/onyx-email-test";

  const html = createActionEmailHtml(
    "ONYX SMTP Test",
    actionUrl,
    "Open ONYX Platform"
  );

  await sendTransactionalEmail({
    to: recipient,
    subject: "ONYX Platform: Test Email Delivery (Gmail SMTP)",
    html,
    directUrl: actionUrl,
    type: "general",
  });

  console.log(
    `Success! Test email sent from "${getSenderAddress()}" to "${recipient}".`
  );
  console.log("Please check the inbox and spam folder.");
}

main().catch((error) => {
  console.error(
    "Email test failed:",
    error instanceof Error ? error.message : "Unknown error"
  );
  process.exitCode = 1;
});
