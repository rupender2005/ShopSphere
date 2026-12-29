const { transporter } = require("../../config/nodemailer");

const sendViaResend = async ({ to, subject, html, text }) => {
  const from = process.env.RESEND_FROM || process.env.EMAIL_USER;
  if (!from) {
    throw new Error("RESEND_FROM or EMAIL_USER must be set when using RESEND_API_KEY");
  }

  const payload = { from, to: [to], subject, html };
  if (text) payload.text = text;

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    const error = new Error(`Resend API error (${response.status})`);
    error.name = "ResendDeliveryError";
    throw error;
  }
};

const sendEmail = async (to, subject, html, text) => {
  try {
    if (process.env.RESEND_API_KEY) {
      await sendViaResend({ to, subject, html, text });
      return;
    }

    const message = {
      from: process.env.EMAIL_USER,
      to,
      subject,
      html,
    };
    if (text) message.text = text;

    await transporter.sendMail(message);
  } catch (error) {
    console.error("Email delivery failed:", error?.name || "Error");
    throw error;
  }
};

module.exports = {
  sendEmail,
};
