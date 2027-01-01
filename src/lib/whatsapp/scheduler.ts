import { createAdminClient } from "@/lib/supabase/admin";
import { getAppSettings, getRestrictedUserIds } from "@/lib/ops/controls";
import type { Language, TimeFormat } from "@/types/jadwalin";
import {
  isFonnteConfigured,
  isValidWhatsAppNumber,
  normalizeWhatsAppNumber,
  sendFonnteMessage,
  sleep,
} from "./fonnte";
import {
  buildTaskReminderMessage,
  hoursToReminderType,
} from "./messages";

export interface ReminderJobOptions {
  dryRun?: boolean;
  /** Cap messages sent in one cron invocation to respect serverless timeout & WA anti-spam limits */
  maxSendPerRun?: number;
}

export interface ReminderJobSummary {
  ok: boolean;
  configured: boolean;
  dryRun: boolean;
  checkedUsers: number;
  eligibleTasks: number;
  sentCount: number;
  wouldSendCount: number;
  skippedAlreadySent: number;
  failedCount: number;
  cappedByLimit: boolean;
  errors: string[];
  ranAt: string;
}

interface CandidateTask {
  id: string;
  title: string;
  course_name: string;
  due_at: string;
  elena_url: string | null;
}

export async function runWhatsAppReminderJob(
  options: ReminderJobOptions = {}
): Promise<ReminderJobSummary> {
  const dryRun = Boolean(options.dryRun);
  const maxSendPerRun = Math.max(1, Math.min(50, options.maxSendPerRun ?? 20));
  const now = new Date();
  const configured = isFonnteConfigured();

  const summary: ReminderJobSummary = {
    ok: true,
    configured,
    dryRun,
    checkedUsers: 0,
    eligibleTasks: 0,
    sentCount: 0,
    wouldSendCount: 0,
    skippedAlreadySent: 0,
    failedCount: 0,
    cappedByLimit: false,
    errors: [],
    ranAt: now.toISOString(),
  };

  const admin = createAdminClient();
  if (!admin) {
    summary.ok = false;
    summary.errors.push(
      "SUPABASE_SECRET_KEY belum dikonfigurasi di server."
    );
    return summary;
  }

  if (!configured && !dryRun) {
    summary.ok = false;
    summary.errors.push("FONNTE_TOKEN belum dikonfigurasi di server.");
    return summary;
  }

  const appSettings = await getAppSettings(admin);
  if (!appSettings.wa_global_enabled) {
    summary.errors.push("Global WA kill-switch aktif (wa_global_enabled=false).");
    return summary;
  }

  const restrictedUserIds = await getRestrictedUserIds("wa", admin);

  // 1. Fetch all profiles with WhatsApp reminder enabled
  const { data: profiles, error: profilesError } = await admin
    .from("profiles")
    .select(
      "id, full_name, email, whatsapp_number, wa_reminder_enabled, wa_reminder_hours_before, language, time_format"
    )
    .eq("wa_reminder_enabled", true)
    .not("whatsapp_number", "is", null);

  if (profilesError) {
    summary.ok = false;
    summary.errors.push(`Gagal mengambil daftar profil: ${profilesError.message}`);
    return summary;
  }

  const activeProfiles = (profiles || []).filter(
    (p) =>
      !restrictedUserIds.has(p.id) && isValidWhatsAppNumber(p.whatsapp_number)
  );
  summary.checkedUsers = activeProfiles.length;

  let processedSends = 0;

  for (const profile of activeProfiles) {
    if (processedSends >= maxSendPerRun) {
      summary.cappedByLimit = true;
      break;
    }

    const hoursBefore =
      profile.wa_reminder_hours_before === 12 ||
      profile.wa_reminder_hours_before === 24 ||
      profile.wa_reminder_hours_before === 48
        ? profile.wa_reminder_hours_before
        : 48;

    const reminderType = hoursToReminderType(hoursBefore);
    const windowEnd = new Date(now.getTime() + hoursBefore * 60 * 60 * 1000);
    const nowIso = now.toISOString();
    const windowEndIso = windowEnd.toISOString();

    // 2a. Personal tasks due within (now, now + hoursBefore] and not done
    const { data: personalTasks, error: personalErr } = await admin
      .from("tasks")
      .select("id, title, course_name, due_at, elena_url")
      .eq("user_id", profile.id)
      .is("class_id", null)
      .neq("status", "done")
      .gt("due_at", nowIso)
      .lte("due_at", windowEndIso)
      .order("due_at", { ascending: true });

    if (personalErr) {
      summary.errors.push(
        `User ${profile.id} personal tasks error: ${personalErr.message}`
      );
      continue;
    }

    // 2b. Class tasks for classes the user belongs to, excluding tasks marked done in task_user_status
    const classTasks: CandidateTask[] = [];
    const { data: memberships } = await admin
      .from("class_members")
      .select("class_id")
      .eq("user_id", profile.id);

    const classIds = (memberships || []).map((m) => m.class_id);
    if (classIds.length > 0) {
      const { data: sharedTasks } = await admin
        .from("tasks")
        .select("id, title, course_name, due_at, elena_url")
        .in("class_id", classIds)
        .gt("due_at", nowIso)
        .lte("due_at", windowEndIso)
        .order("due_at", { ascending: true });

      if (sharedTasks && sharedTasks.length > 0) {
        const sharedTaskIds = sharedTasks.map((t) => t.id);
        const { data: statuses } = await admin
          .from("task_user_status")
          .select("task_id, status")
          .eq("user_id", profile.id)
          .in("task_id", sharedTaskIds);

        const doneIds = new Set(
          (statuses || [])
            .filter((s) => s.status === "done")
            .map((s) => s.task_id)
        );

        for (const task of sharedTasks) {
          if (!doneIds.has(task.id)) {
            classTasks.push(task);
          }
        }
      }
    }

    // Deduplicate combined candidate list by task.id
    const candidateMap = new Map<string, CandidateTask>();
    for (const t of [...(personalTasks || []), ...classTasks]) {
      candidateMap.set(t.id, t);
    }
    const candidates = Array.from(candidateMap.values()).sort(
      (a, b) => Date.parse(a.due_at) - Date.parse(b.due_at)
    );

    if (candidates.length === 0) continue;
    summary.eligibleTasks += candidates.length;

    // 3. Idempotency check against wa_reminder_logs
    const candidateIds = candidates.map((c) => c.id);
    const { data: existingLogs } = await admin
      .from("wa_reminder_logs")
      .select("task_id")
      .eq("user_id", profile.id)
      .eq("reminder_type", reminderType)
      .eq("status", "sent")
      .in("task_id", candidateIds);

    const alreadySentIds = new Set(
      (existingLogs || [])
        .map((l) => l.task_id)
        .filter((id): id is string => Boolean(id))
    );

    const phone = normalizeWhatsAppNumber(profile.whatsapp_number);
    const language: Language = profile.language === "en" ? "en" : "id";
    const timeFormat: TimeFormat =
      profile.time_format === "12h" ? "12h" : "24h";
    const userName =
      profile.full_name?.trim() ||
      profile.email?.split("@")[0] ||
      (language === "en" ? "Student" : "Mahasiswa");

    for (const task of candidates) {
      if (alreadySentIds.has(task.id)) {
        summary.skippedAlreadySent += 1;
        continue;
      }

      if (processedSends >= maxSendPerRun) {
        summary.cappedByLimit = true;
        break;
      }

      if (dryRun) {
        summary.wouldSendCount += 1;
        processedSends += 1;
        continue;
      }

      // Gentle anti-spam spacing (2.5–3.5s) between consecutive WhatsApp messages
      if (processedSends > 0) {
        await sleep(2500 + Math.floor(Math.random() * 1000));
      }

      const message = buildTaskReminderMessage({
        userName,
        taskTitle: task.title,
        courseName: task.course_name || (language === "en" ? "Course" : "Mata Kuliah"),
        deadlineIso: task.due_at,
        hoursBefore,
        timeFormat,
        language,
        elenaUrl: task.elena_url,
      });

      const sendResult = await sendFonnteMessage({
        target: phone,
        message,
        delay: "2-4",
      });

      processedSends += 1;

      const { error: logErr } = await admin.from("wa_reminder_logs").insert({
        user_id: profile.id,
        task_id: task.id,
        phone_number: phone,
        provider: sendResult.provider,
        provider_message_id: sendResult.messageId,
        reminder_type: reminderType,
        status: sendResult.ok ? "sent" : "failed",
        error_message: sendResult.ok ? null : sendResult.error || "Unknown error",
      });

      // Ignore unique constraint collision (23505) if a concurrent run already logged it
      if (logErr && logErr.code !== "23505") {
        summary.errors.push(
          `Log insert error (${profile.id}/${task.id}): ${logErr.message}`
        );
      }

      if (sendResult.ok) {
        summary.sentCount += 1;
      } else {
        summary.failedCount += 1;
        summary.errors.push(
          `Send failed (${phone}/${task.title}): ${sendResult.error || "Unknown"}`
        );
      }
    }
  }

  return summary;
}
