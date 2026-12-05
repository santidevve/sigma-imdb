import { NextResponse } from "next/server";
import {
  isServerWebPushConfigured,
  sendWebPushToUid,
  verifyFirebaseIdToken,
} from "@/lib/server-push";

export async function POST(request: Request) {
  if (!isServerWebPushConfigured()) {
    return NextResponse.json(
      { ok: false, error: "WEB_PUSH_NOT_CONFIGURED" },
      { status: 503 }
    );
  }

  const authHeader = request.headers.get("authorization") || "";
  const idToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const caller = await verifyFirebaseIdToken(idToken);
  if (!caller) {
    return NextResponse.json({ ok: false, error: "UNAUTHORIZED" }, { status: 401 });
  }

  let body: { lang?: "es" | "en" } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    // Allow empty JSON body
  }

  const lang = body.lang === "en" ? "en" : "es";
  const payload = {
    title: lang === "es" ? "🔔 SigmaIMDb Push Activo" : "🔔 SigmaIMDb Push Active",
    body:
      lang === "es"
        ? "¡Web Push desde servidor conectado! Recibirás alertas de estrenos y salas Match incluso con la app cerrada."
        : "Server Web Push is live! You'll get release and Match alerts even when the app is closed.",
    url: "/?tab=foryou",
    tag: "sigmaimdb-test-push",
  };

  // Always dispatch strictly to the caller's own verified subscription stored in Firestore
  // (prevents SSRF / arbitrary endpoint relay abuse).
  const result = await sendWebPushToUid(caller.uid, () => payload);
  const status = result.sent
    ? 200
    : result.reason === "no_subscription" || result.reason === "subscription_expired_pruned"
      ? 404
      : 502;
  return NextResponse.json({ ok: result.sent, reason: result.reason }, { status });
}
