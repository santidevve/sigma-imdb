import { NextResponse } from "next/server";
import {
  getMatchRoomServer,
  isServerWebPushConfigured,
  sendWebPushToUid,
  verifyFirebaseIdToken,
} from "@/lib/server-push";

interface MatchPushRequest {
  roomCode?: string;
  event?: "join" | "match";
  actorName?: string;
  titleName?: string;
  itemKey?: string;
}

export async function POST(request: Request) {
  if (!isServerWebPushConfigured()) {
    return NextResponse.json({ ok: false, skipped: "not_configured" }, { status: 200 });
  }

  const authHeader = request.headers.get("authorization") || "";
  const idToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const caller = await verifyFirebaseIdToken(idToken);
  if (!caller) {
    return NextResponse.json({ ok: false, error: "UNAUTHORIZED" }, { status: 401 });
  }

  let body: MatchPushRequest;
  try {
    body = (await request.json()) as MatchPushRequest;
  } catch {
    return NextResponse.json({ ok: false, error: "INVALID_BODY" }, { status: 400 });
  }

  const roomCode = (body.roomCode || "").trim().toUpperCase();
  if (roomCode.length < 4 || roomCode.length > 8) {
    return NextResponse.json({ ok: false, error: "INVALID_ROOM_CODE" }, { status: 400 });
  }

  const room = await getMatchRoomServer(roomCode);
  if (!room) {
    return NextResponse.json({ ok: false, error: "ROOM_NOT_FOUND" }, { status: 404 });
  }

  const isHost = room.hostUid === caller.uid;
  const isGuest = room.guestUid !== null && room.guestUid === caller.uid;
  if (!isHost && !isGuest) {
    return NextResponse.json({ ok: false, error: "FORBIDDEN" }, { status: 403 });
  }

  if (body.event === "join") {
    if (!isGuest) {
      return NextResponse.json({ ok: false, skipped: "caller_not_guest" }, { status: 200 });
    }
    const guestLabel = (body.actorName || room.guestName || "Tu invitado").slice(0, 60);
    const result = await sendWebPushToUid(room.hostUid, (lang) => ({
      title:
        lang === "es"
          ? `🎬 ${guestLabel} se unió a tu sala Match`
          : `🎬 ${guestLabel} joined your Match room`,
      body:
        lang === "es"
          ? `Sala ${room.code} activa. Entra ahora para deslizar y encontrar su película de hoy.`
          : `Room ${room.code} is live. Jump in to swipe and find tonight's movie.`,
      url: `/?match=${encodeURIComponent(room.code)}`,
      tag: `match-join-${room.code}`,
    }));
    return NextResponse.json({ ok: result.sent, reason: result.reason });
  }

  if (body.event === "match") {
    const itemKey = (body.itemKey || "").trim();
    if (!itemKey || !room.hostLikes.includes(itemKey) || !room.guestLikes.includes(itemKey)) {
      return NextResponse.json({ ok: false, skipped: "not_mutual_match" }, { status: 200 });
    }
    const targetUid = isHost ? room.guestUid : room.hostUid;
    if (!targetUid) {
      return NextResponse.json({ ok: false, skipped: "no_partner" }, { status: 200 });
    }

    const titleName = (body.titleName || "una película").slice(0, 100);
    const partnerLabel = isHost
      ? (room.hostName || "Host").slice(0, 60)
      : (room.guestName || "Invitado").slice(0, 60);

    const result = await sendWebPushToUid(targetUid, (lang) => ({
      title: lang === "es" ? `💛 ¡MATCH en Sala ${room.code}!` : `💛 IT'S A MATCH in Room ${room.code}!`,
      body:
        lang === "es"
          ? `Tú y ${partnerLabel} eligieron "${titleName}". ¡A ver el tráiler!`
          : `You and ${partnerLabel} both picked "${titleName}". Time to watch!`,
      url: `/?match=${encodeURIComponent(room.code)}`,
      tag: `match-mutual-${room.code}-${itemKey}`,
    }));
    return NextResponse.json({ ok: result.sent, reason: result.reason });
  }

  return NextResponse.json({ ok: false, error: "INVALID_EVENT" }, { status: 400 });
}
