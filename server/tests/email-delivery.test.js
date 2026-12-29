const test = require("node:test");
const assert = require("node:assert/strict");
const { transporter } = require("../config/nodemailer");
const { sendEmail } = require("../utils/email/sendEmail");

test("sendEmail uses Resend HTTPS API when RESEND_API_KEY is set", async () => {
  const originalFetch = global.fetch;
  const originalKey = process.env.RESEND_API_KEY;
  const originalFrom = process.env.RESEND_FROM;
  const originalSendMail = transporter.sendMail;
  let capturedUrl;
  let capturedOptions;
  let smtpCalls = 0;

  process.env.RESEND_API_KEY = "re_test_key";
  process.env.RESEND_FROM = "ShopSphere <no-reply@example.com>";
  transporter.sendMail = async () => {
    smtpCalls++;
  };
  global.fetch = async (url, options) => {
    capturedUrl = url;
    capturedOptions = options;
    return { ok: true, status: 200 };
  };

  try {
    await sendEmail("user@example.com", "Reset", "<p>Hi</p>", "Hi");
    assert.equal(smtpCalls, 0);
    assert.equal(capturedUrl, "https://api.resend.com/emails");
    assert.equal(capturedOptions.method, "POST");
    assert.equal(capturedOptions.headers.Authorization, "Bearer re_test_key");
    const body = JSON.parse(capturedOptions.body);
    assert.deepEqual(body.to, ["user@example.com"]);
    assert.equal(body.from, "ShopSphere <no-reply@example.com>");
    assert.equal(body.text, "Hi");

    global.fetch = async () => ({ ok: false, status: 422 });
    await assert.rejects(
      () => sendEmail("user@example.com", "Reset", "<p>Hi</p>"),
      /Resend API error \(422\)/,
    );
  } finally {
    global.fetch = originalFetch;
    transporter.sendMail = originalSendMail;
    if (originalKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = originalKey;
    if (originalFrom === undefined) delete process.env.RESEND_FROM;
    else process.env.RESEND_FROM = originalFrom;
  }
});

test("sendEmail falls back to Nodemailer when RESEND_API_KEY is unset", async () => {
  const originalKey = process.env.RESEND_API_KEY;
  const originalUser = process.env.EMAIL_USER;
  const originalSendMail = transporter.sendMail;
  let capturedMessage;

  delete process.env.RESEND_API_KEY;
  process.env.EMAIL_USER = "sender@example.com";
  transporter.sendMail = async (message) => {
    capturedMessage = message;
  };

  try {
    await sendEmail("user@example.com", "Order", "<p>Done</p>");
    assert.equal(capturedMessage.from, "sender@example.com");
    assert.equal(capturedMessage.to, "user@example.com");
    assert.equal(capturedMessage.subject, "Order");
  } finally {
    transporter.sendMail = originalSendMail;
    if (originalKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = originalKey;
    if (originalUser === undefined) delete process.env.EMAIL_USER;
    else process.env.EMAIL_USER = originalUser;
  }
});
