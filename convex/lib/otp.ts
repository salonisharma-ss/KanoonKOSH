export async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function generateSixDigitCode(): string {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return String(100000 + (arr[0] % 900000));
}

export interface OtpDispatchResult {
  deliveredExternal: boolean;
  provider: "resend" | "twilio" | "sandbox";
  previewCode?: string;
}

/**
 * Dispatches an OTP verification code over Resend (email) or Twilio (SMS) when configured.
 * When live provider credentials are absent (and OTP_PROVIDER_ENABLED !== "true"), returns
 * a local preview code so flows remain testable end-to-end without blocking development.
 */
export async function dispatchOtpMessage(args: {
  channel: "email" | "sms";
  target: string;
  code: string;
  purposeLabel: string;
}): Promise<OtpDispatchResult> {
  if (args.channel === "email" && process.env.RESEND_API_KEY) {
    const from = process.env.OTP_FROM_EMAIL || "KanoonKOSH Security <security@kanoonkosh.in>";
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from,
        to: [args.target],
        subject: `KanoonKOSH Verification Code: ${args.code}`,
        text: `Your KanoonKOSH ${args.purposeLabel} code is ${args.code}. It expires in 10 minutes. Never share this code with anyone.`,
      }),
    });
    if (res.ok) {
      return { deliveredExternal: true, provider: "resend" };
    }
  }

  if (
    args.channel === "sms" &&
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_FROM_NUMBER
  ) {
    const sid = process.env.TWILIO_ACCOUNT_SID;
    const auth = btoa(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`);
    const body = new URLSearchParams({
      To: args.target,
      From: process.env.TWILIO_FROM_NUMBER,
      Body: `KanoonKOSH ${args.purposeLabel} OTP: ${args.code} (valid 10 mins).`,
    });
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
      {
        method: "POST",
        headers: {
          authorization: `Basic ${auth}`,
          "content-type": "application/x-www-form-urlencoded",
        },
        body: body.toString(),
      },
    );
    if (res.ok) {
      return { deliveredExternal: true, provider: "twilio" };
    }
  }

  const strictExternal = process.env.OTP_PROVIDER_ENABLED === "true";
  return {
    deliveredExternal: false,
    provider: "sandbox",
    ...(strictExternal ? {} : { previewCode: args.code }),
  };
}
