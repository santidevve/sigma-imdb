import { handleSchedule } from "@vercel/schedules";
import { isServerWebPushConfigured, processDueReleaseReminders } from "@/lib/server-push";

export const POST = handleSchedule(async (metadata) => {
  if (!isServerWebPushConfigured()) {
    console.warn("[schedule:release-reminders] Web Push not configured; skipping run.");
    return;
  }

  const summary = await processDueReleaseReminders(new Date());
  console.log(
    `[schedule:release-reminders] execution=${metadata.executionId} checked=${summary.checked} due=${summary.due} sent=${summary.sent} marked=${summary.marked}`
  );
});
