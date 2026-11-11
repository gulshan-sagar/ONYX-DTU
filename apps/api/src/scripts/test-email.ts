import {
  verifySmtpConnection,
  sendTransactionalEmail,
  createActionEmailHtml,
  getSenderAddress,
  resolveEmailProvider,
  getSanitizedSmtpPass,
  DEFAULT_PLATFORM_EMAIL,
} from "../auth/email";

async function main() {
  const recipient = process.argv[2]?.trim();
  const sanitizedPass = getSanitizedSmtpPass();

  console.log("=================================================");
  console.log("   ONYX Platform — Gmail SMTP Test Utility      ");
  console.log("=================================================");
  console.log(`Configured Provider:  ${resolveEmailProvider()}`);
  console.log(`SMTP Host:            ${process.env.SMTP_HOST || "smtp.gmail.com"}`);
  console.log(`SMTP Port:            ${process.env.SMTP_PORT || "465"} (Secure: ${process.env.SMTP_SECURE || "true"})`);
  console.log(`SMTP User:            ${process.env.SMTP_USER || DEFAULT_PLATFORM_EMAIL}`);
  console.log(`Sender Address:       ${getSenderAddress()}`);
  console.log(`SMTP_PASS set:        ${Boolean(sanitizedPass) ? `YES (${sanitizedPass?.length} chars normalized)` : "NO (empty)"}`);
  console.log("-------------------------------------------------");

  if (!sanitizedPass) {
    console.warn("⚠️ NOTICE: SMTP_PASS is empty in .env.");
    console.warn("To test real email delivery with Gmail SMTP:");
    console.warn("1. Sign in to your dedicated ONYX account: onyxplatforms.gg@gmail.com");
    console.warn("2. Ensure 2-Step Verification is ON: https://myaccount.google.com/security");
    console.warn("3. Generate an App Password: https://myaccount.google.com/apppasswords");
    console.warn("   (App name: 'ONYX Platform')");
    console.warn("4. Copy the 16-character code into .env as: SMTP_PASS=\"xxxx xxxx xxxx xxxx\"");
    console.warn("5. Re-run this command: pnpm --filter @onyx/api test:email <your-independent-email>\n");

    const verifyResult = await verifySmtpConnection();
    console.log(`Transporter Check: ${verifyResult.message}`);
    process.exit(0);
  }

  console.log("🔍 Testing SMTP connection to smtp.gmail.com:465...");
  const verifyResult = await verifySmtpConnection();
  if (!verifyResult.success) {
    console.error(`❌ Connection failed: ${verifyResult.message}`);
    process.exit(1);
  }
  console.log(`✅ ${verifyResult.message}`);

  if (!recipient || !recipient.includes("@")) {
    console.log("\n💡 SMTP connection is verified and operational!");
    console.log("To send an actual test email to an inbox, pass a recipient address:");
    console.log("  pnpm --filter @onyx/api test:email your-email@example.com");
    process.exit(0);
  }

  console.log(`\n📧 Sending test transactional email to: ${recipient}...`);
  const webUrl = process.env.WEB_URL ?? "http://localhost:5173";
  const actionUrl = `${webUrl}/reset-password?token=test-verification-${Date.now()}`;
  const html = createActionEmailHtml("Test Verification & Password Reset", actionUrl, "Verify Test Email");

  await sendTransactionalEmail({
    to: recipient,
    subject: "ONYX Platform: Test Email Delivery (Gmail SMTP)",
    html,
    directUrl: actionUrl,
    type: "general",
  });

  console.log(`✅ Success! Test email has been sent from "${getSenderAddress()}" to "${recipient}".`);
  console.log("Please check the inbox (and spam folder) of that address.");
}

main().catch((err) => {
  console.error("❌ Fatal Error:", err);
  process.exit(1);
});
