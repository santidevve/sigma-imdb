import { NextResponse } from "next/server";
import {
  isServerWebPushConfigured,
  sendWebPushRaw,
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

  let body: {
    lang?: "es" | "en";
    subscription?: { endpoint: string; p256dh: string; auth: string };
  } = {};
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

  if (
    body.subscription?.endpoint &&
    body.subscription?.p256dh &&
    body.subscription?.auth &&
    body.subscription.endpoint.startsWith("https://")
  ) {
    const res = await sendWebPushRaw(body.subscription, payload);
    return NextResponse.json({ ok: res.ok, expired: Boolean(res.expired) }, { status: res.ok ? 200 : 502 });
  }

  const result = await sendWebPushToUid(caller.uid, () => payload);
  return NextResponse.json(
    { ok: result.sent, reason: result.reason },
    { status: result.sent ? 200 : 404 }
  );
}
