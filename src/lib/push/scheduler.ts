import { createAdminClient } from "@/lib/supabase/admin";
import { getAppSettings, getRestrictedUserIds } from "@/lib/ops/controls";
import { formatDeadlineWib } from "@/lib/whatsapp/messages";
import type { Language, TimeFormat } from "@/types/jadwalin";
import { isWebPushConfigured, sendPushToUsers } from "./server";

export interface PushReminderJobSummary {
  ok: boolean;
  configured: boolean;
  dryRun: boolean;
  checkedUsers: number;
  sentCount: number;
  wouldSendCount: number;
  skippedAlreadySent: number;
  failedCount: number;
  errors: string[];
}

function getWibDateString(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/**
 * Runs alongside the 30-minute Vercel Schedule to send native Web Push notifications
 * for upcoming personal/class tasks (respecting 48h/24h/12h preference) and H-1/today exams.
 */
export async function runWebPushReminderJob(options?: {
  dryRun?: boolean;
}): Promise<PushReminderJobSummary> {
  const dryRun = Boolean(options?.dryRun);
  const configured = isWebPushConfigured();
  const summary: PushReminderJobSummary = {
    ok: true,
    configured,
    dryRun,
    checkedUsers: 0,
    sentCount: 0,
    wouldSendCount: 0,
    skippedAlreadySent: 0,
    failedCount: 0,
    errors: [],
  };

  const admin = createAdminClient();
  if (!admin || (!configured && !dryRun)) {
    return summary;
  }

  const appSettings = await getAppSettings(admin);
  if (!appSettings.push_global_enabled) {
    summary.errors.push("Global Push kill-switch aktif (push_global_enabled=false).");
    return summary;
  }

  const restrictedUserIds = await getRestrictedUserIds("push", admin);

  // 1. Find all distinct users who have at least one active push subscription
  const { data: subRows, error: subErr } = await admin
    .from("push_subscriptions")
    .select("user_id");

  if (subErr) {
    summary.ok = false;
    summary.errors.push(subErr.message);
    return summary;
  }

  const userIds = Array.from(
    new Set(
      (subRows || [])
        .map((r) => r.user_id)
        .filter((id) => !restrictedUserIds.has(id))
    )
  );
  if (userIds.length === 0) return summary;

  const { data: profiles } = await admin
    .from("profiles")
    .select("id, full_name, language, time_format, wa_reminder_hours_before")
    .in("id", userIds);

  const now = new Date();
  const nowIso = now.toISOString();
  const todayWib = getWibDateString(now);
  const tomorrowWib = getWibDateString(
    new Date(now.getTime() + 24 * 60 * 60 * 1000)
  );

  summary.checkedUsers = (profiles || []).length;

  for (const profile of profiles || []) {
    const hoursBefore =
      profile.wa_reminder_hours_before === 12 ||
      profile.wa_reminder_hours_before === 24 ||
      profile.wa_reminder_hours_before === 48
        ? profile.wa_reminder_hours_before
        : 48;
    const windowEndIso = new Date(
      now.getTime() + hoursBefore * 60 * 60 * 1000
    ).toISOString();
    const language: Language = profile.language === "en" ? "en" : "id";
    const timeFormat: TimeFormat =
      profile.time_format === "12h" ? "12h" : "24h";

    // Gather personal tasks + joined class tasks + upcoming exams
    const [personalTasksRes, membershipsRes, personalExamsRes] =
      await Promise.all([
        admin
          .from("tasks")
          .select("id, title, course_name, due_at")
          .eq("user_id", profile.id)
          .is("class_id", null)
          .neq("status", "done")
          .gt("due_at", nowIso)
          .lte("due_at", windowEndIso),
        admin
          .from("class_members")
          .select("class_id")
          .eq("user_id", profile.id),
        admin
          .from("schedules")
          .select("id, course_name, exam_type, event_date, start_time, room")
          .eq("user_id", profile.id)
          .is("class_id", null)
          .not("exam_type", "is", null)
          .in("event_date", [todayWib, tomorrowWib]),
      ]);

    const classIds = (membershipsRes.data || []).map((m) => m.class_id);
    const pendingTasks = [...(personalTasksRes.data || [])];
    const upcomingExams = [...(personalExamsRes.data || [])];

    if (classIds.length > 0) {
      const [classTasksRes, taskStatusesRes, classExamsRes] = await Promise.all([
        admin
          .from("tasks")
          .select("id, title, course_name, due_at")
          .in("class_id", classIds)
          .gt("due_at", nowIso)
          .lte("due_at", windowEndIso),
        admin
          .from("task_user_status")
          .select("task_id, status")
          .eq("user_id", profile.id),
        admin
          .from("schedules")
          .select("id, course_name, exam_type, event_date, start_time, room")
          .in("class_id", classIds)
          .not("exam_type", "is", null)
          .in("event_date", [todayWib, tomorrowWib]),
      ]);

      const doneIds = new Set(
        (taskStatusesRes.data || [])
          .filter((s) => s.status === "done")
          .map((s) => s.task_id)
      );

      for (const ct of classTasksRes.data || []) {
        if (!doneIds.has(ct.id)) pendingTasks.push(ct);
      }
      for (const ce of classExamsRes.data || []) {
        upcomingExams.push(ce);
      }
    }

    // Build candidate push notifications with deterministic idempotency keys
    const candidates: {
      eventKey: string;
      title: string;
      body: string;
      tag: string;
    }[] = [];

    for (const task of pendingTasks) {
      const { dateLabel, timeLabel } = formatDeadlineWib(
        task.due_at,
        timeFormat,
        language
      );
      candidates.push({
        eventKey: `task:${task.id}:${hoursBefore}h`,
        title:
          language === "en"
            ? `Task Due Soon · ${task.course_name || "Course"}`
            : `Deadline Dekat · ${task.course_name || "Mata Kuliah"}`,
        body:
          language === "en"
            ? `"${task.title}" is due ${dateLabel} at ${timeLabel}.`
            : `"${task.title}" deadline ${dateLabel} pukul ${timeLabel}.`,
        tag: `task-${task.id}`,
      });
    }

    for (const exam of upcomingExams) {
      const isToday = exam.event_date === todayWib;
      const startTime = (exam.start_time || "").slice(0, 5);
      candidates.push({
        eventKey: `exam:${exam.id}:${exam.event_date}`,
        title:
          language === "en"
            ? `${exam.exam_type || "Exam"} ${isToday ? "Today" : "Tomorrow"}`
            : `${exam.exam_type || "Ujian"} ${isToday ? "Hari Ini" : "Besok"}`,
        body: `${exam.course_name}${startTime ? ` · ${startTime}` : ""}${
          exam.room ? ` (${exam.room})` : ""
        }`,
        tag: `exam-${exam.id}`,
      });
    }

    if (candidates.length === 0) continue;

    // Check which event keys were already sent to this user
    const { data: existingLogs } = await admin
      .from("push_delivery_logs")
      .select("event_key")
      .eq("user_id", profile.id)
      .eq("status", "sent")
      .in(
        "event_key",
        candidates.map((c) => c.eventKey)
      );

    const alreadySent = new Set((existingLogs || []).map((l) => l.event_key));

    for (const item of candidates) {
      if (alreadySent.has(item.eventKey)) {
        summary.skippedAlreadySent += 1;
        continue;
      }

      if (dryRun) {
        summary.wouldSendCount += 1;
        continue;
      }

      const res = await sendPushToUsers([profile.id], {
        title: item.title,
        body: item.body,
        tag: item.tag,
        url: "/",
      });

      const delivered = res.delivered > 0;
      await admin
        .from("push_delivery_logs")
        .insert({
          user_id: profile.id,
          event_key: item.eventKey,
          status: delivered ? "sent" : "failed",
          error_message: delivered ? null : res.error || "No active device",
        })
        .then(
          () => {},
          () => {}
        );

      if (delivered) summary.sentCount += 1;
      else summary.failedCount += 1;
    }
  }

  return summary;
}
