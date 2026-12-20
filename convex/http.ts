import { httpRouter } from "convex/server";
import { internal } from "./_generated/api";
import { httpAction } from "./_generated/server";
import { auth } from "./auth";
import { verifyHmacSignature } from "./razorpay";

const http = httpRouter();
auth.addHttpRoutes(http);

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
