import { httpRouter } from "convex/server";
import { internal } from "./_generated/api";
import { httpAction } from "./_generated/server";
import { auth } from "./auth";
import { verifyHmacSignature } from "./razorpay";

const http = httpRouter();
auth.addHttpRoutes(http);

const oauthCallbackMatch = http.lookup("/api/auth/callback/_probe", "GET");

function resolveSafeRedirectBase(request: Request): string {
  const siteUrl = (process.env.SITE_URL || "https://nyaya-setu-henna.vercel.app").replace(/\/$/, "");
  const allowedOrigins = new Set([
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:3100",
    "https://nyaya-setu-henna.vercel.app",
    "https://nyaya-setu-git-staging-saloni-sharmas-projects-90dd7ce6.vercel.app",
  ]);
  try {
    allowedOrigins.add(new URL(siteUrl).origin);
  } catch {
    // ignore
  }
  const cookieHeader = request.headers.get("cookie") || "";
  const match = cookieHeader.match(
    /(?:^|;\s*)(?:__Host-)?google(?:OAuth)?RedirectTo=([^;]+)/i,
  );
  if (match && match[1]) {
    try {
      const decoded = decodeURIComponent(match[1]);
      if (decoded.startsWith("/")) {
        const cleanPath = decoded.split("?")[0];
        return `${siteUrl}${cleanPath}`;
      }
      const parsed = new URL(decoded);
      if (allowedOrigins.has(parsed.origin)) {
        return `${parsed.origin}${parsed.pathname}`;
      }
    } catch {
      // Fallback to /login
    }
  }
  return `${siteUrl}/login`;
}

function appendQueryParam(urlStr: string, key: string, value: string): string {
  try {
    const u = new URL(urlStr);
    u.searchParams.set(key, value);
    return u.toString();
  } catch {
    return urlStr;
  }
}

http.route({
  path: "/api/auth/callback/google",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const reqUrl = new URL(request.url);
    const errorParam = reqUrl.searchParams.get("error");
    const codeParam = reqUrl.searchParams.get("code");
    const stateParam = reqUrl.searchParams.get("state");
    const safeBase = resolveSafeRedirectBase(request);

    if (errorParam) {
      const reason =
        errorParam === "access_denied" ? "oauth_cancelled" : `oauth_provider_${errorParam.slice(0, 40)}`;
      await ctx.runMutation(internal.security.recordOAuthSecurityEventInternal, {
        provider: "google",
        eventType: "oauth_cancelled",
        reason,
      });
      return Response.redirect(
        appendQueryParam(safeBase, "oauthError", errorParam === "access_denied" ? "cancelled" : "provider_error"),
        302,
      );
    }

    if (!codeParam || !stateParam) {
      await ctx.runMutation(internal.security.recordOAuthSecurityEventInternal, {
        provider: "google",
        eventType: "oauth_invalid_callback",
        reason: "missing_code_or_state",
      });
      return Response.redirect(appendQueryParam(safeBase, "oauthError", "invalid_callback"), 302);
    }

    if (!oauthCallbackMatch) {
      return Response.redirect(appendQueryParam(safeBase, "oauthError", "callback_failed"), 302);
    }

    const capturedErrors: string[] = [];
    const origConsoleError = console.error;
    console.error = (...errArgs: unknown[]) => {
      try {
        capturedErrors.push(
          errArgs
            .map((item) =>
              item instanceof Error ? `${item.message}\n${item.stack ?? ""}` : String(item),
            )
            .join(" "),
        );
      } catch {
        // ignore capture formatting issues
      }
      origConsoleError(...errArgs);
    };

    let res: Response;
    try {
      res = await (oauthCallbackMatch[0] as any)._handler(ctx, request);
    } finally {
      console.error = origConsoleError;
    }

    const loc = res.headers.get("location");
    if (loc) {
      try {
        const destUrl = new URL(loc);
        // Success path always carries `?code=<oneTimeVerifierCode>`
        if (destUrl.searchParams.has("code")) {
          return res;
        }
        // Failure inside OIDC exchange / `createOrUpdateUser` redirects without `code`
        const combinedErr = capturedErrors.join("\n");
        let eventReason = "oauth_callback_failed";
        let friendlyCode = "callback_failed";

        if (combinedErr.includes("EMAIL_ACCOUNT_EXISTS_LINK_REQUIRED")) {
          eventReason = "EMAIL_ACCOUNT_EXISTS_LINK_REQUIRED";
          friendlyCode = "account_exists";
        } else if (combinedErr.includes("GOOGLE_EMAIL_UNVERIFIED")) {
          eventReason = "GOOGLE_EMAIL_UNVERIFIED";
          friendlyCode = "email_unverified";
        } else if (/invalid state|nonce|verifier/i.test(combinedErr)) {
          eventReason = "invalid_state_or_nonce";
          friendlyCode = "invalid_callback";
        }

        await ctx.runMutation(internal.security.recordOAuthSecurityEventInternal, {
          provider: "google",
          eventType: "oauth_error",
          reason: eventReason,
        });

        const headers = new Headers(res.headers);
        headers.set("Location", appendQueryParam(loc, "oauthError", friendlyCode));
        return new Response(null, { status: 302, headers });
      } catch {
        return res;
      }
    }
    return res;
  }),
});

http.route({
  path: "/webhooks/razorpay",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
    if (!webhookSecret) {
      return new Response(
        JSON.stringify({ error: "RAZORPAY_WEBHOOK_SECRET is not configured." }),
        { status: 503, headers: { "content-type": "application/json" } },
      );
    }

    const rawBody = await request.text();
    const sigHeader = request.headers.get("x-razorpay-signature") || "";
    const eventIdHeader = request.headers.get("x-razorpay-event-id") || "";

    const signatureValid = await verifyHmacSignature(rawBody, sigHeader, webhookSecret);

    let parsed: any = {};
    try {
      parsed = JSON.parse(rawBody || "{}");
    } catch {
      return new Response(JSON.stringify({ error: "Malformed JSON payload." }), {
        status: 400,
        headers: { "content-type": "application/json" },
      });
    }

    const eventType = String(parsed?.event || "unknown");
    const eventId =
      eventIdHeader.trim() ||
      String(parsed?.payload?.payment?.entity?.id || parsed?.payload?.refund?.entity?.id || "") +
        ":" +
        eventType;

    const result = await ctx.runMutation(internal.razorpay.processWebhookPayloadInternal, {
      razorpayEventId: eventId || `evt_${Date.now()}`,
      eventType,
      signatureValid,
      payload: parsed,
    });

    if (!result.ok) {
      return new Response(JSON.stringify({ error: "Invalid webhook signature." }), {
        status: 401,
        headers: { "content-type": "application/json" },
      });
    }

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }),
});

export default http;
