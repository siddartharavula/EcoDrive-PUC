export function deliveryConfigured() {
  const from = process.env.OTP_EMAIL_FROM?.trim();
  // Resend requires a verified sending domain. Gmail addresses can only receive codes.
  return Boolean(process.env.RESEND_API_KEY?.trim() && from && !/@(?:gmail|googlemail)\.com>?$/i.test(from));
}

export async function sendPasswordOtp(destination, otp, minutes) {
  const message = `Your ecoDrive password code is ${otp}. It expires in ${minutes} minutes. Do not share it with anyone.`;
  const options = { method: "POST", signal: AbortSignal.timeout(10000), redirect: "error" };
  const response = await fetch("https://api.resend.com/emails", {
    ...options,
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.OTP_EMAIL_FROM,
      to: [destination],
      subject: "Your ecoDrive password verification code",
      text: message,
    }),
  });
  // Provider responses can contain the message and contact details.
  await response.body?.cancel();
  if (!response.ok) throw new Error("OTP delivery failed");
}
