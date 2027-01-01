import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { SharedClassRecord } from "@/lib/classCatalog";
import type {
  AcademicEvent,
  DayName,
  FeedbackCategory,
  Language,
  MemberProfile,
  ScheduleItem,
  SnowMode,
  StudyGroup,
  StudyGroupSubtask,
  TaskItem,
  TaskStatus,
  ThemeMode,
  TimeFormat,
  UserAcademicData,
  UserAccount,
  WaReminderLeadTime,
} from "@/types/jadwalin";
import type { Database, Json, Tables } from "./database.types";
import {
  buildCloudClassStructures,
  CloudUserPrefs,
  ensureEntityUuid,
  isUuid,
  mapDbEventToAcademicEvent,
  mapDbScheduleToScheduleItem,
  mapDbStudyGroupToUi,
  mapDbTaskToTaskItem,
  mapProfileToUserAndPrefs,
  uiToDbAnnouncementPriority,
  uiToDbDayOfWeek,
  uiToDbTaskStatus,
  uiToDbWaHours,
} from "./mappers";

export type TypedSupabaseClient = SupabaseClient<Database>;

export interface CloudSnapshot {
  account: UserAccount;
  prefs: CloudUserPrefs;
  academicData: UserAcademicData;
  classRegistry: Record<string, SharedClassRecord>;
  groupRegistry: Record<string, StudyGroup>;
  classCodeToId: Record<string, string>;
}

export async function ensureAndFetchProfile(
  supabase: TypedSupabaseClient,
  authUser: User
): Promise<Tables<"profiles">> {
  const { data: existing } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", authUser.id)
    .maybeSingle();

  if (existing) return existing;

  const meta = (authUser.user_metadata || {}) as Record<string, unknown>;
  const fullName =
    (typeof meta.full_name === "string" && meta.full_name.trim()) ||
    (typeof meta.name === "string" && meta.name.trim()) ||
    authUser.email?.split("@")[0] ||
    "Mahasiswa";

  const { data: created, error } = await supabase
    .from("profiles")
    .upsert(
      {
        id: authUser.id,
        email: (authUser.email || "").toLowerCase(),
        full_name: fullName,
        avatar_url:
          typeof meta.avatar_url === "string" ? meta.avatar_url : null,
        major:
          typeof meta.major === "string" && meta.major.trim()
            ? meta.major.trim()
            : "Bisnis Digital",
        semester:
          typeof meta.semester === "number" &&
          meta.semester >= 1 &&
          meta.semester <= 14
            ? meta.semester
            : 1,
        privacy_accepted: true,
        privacy_accepted_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    )
    .select("*")
    .single();

  if (error || !created) {
    throw error || new Error("Gagal memuat profil pengguna.");
  }
  return created;
}

export async function fetchCloudSnapshot(
  supabase: TypedSupabaseClient,
  authUser: User
): Promise<CloudSnapshot> {
  const userId = authUser.id;

  const [
    profile,
    classesRes,
    membersRes,
    annsRes,
    tasksRes,
    taskStatusRes,
    schedulesRes,
    eventsRes,
    groupsRes,
  ] = await Promise.all([
    ensureAndFetchProfile(supabase, authUser),
    supabase
      .from("classes")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase.from("class_members").select("*"),
    supabase
      .from("class_announcements")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase
      .from("tasks")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase.from("task_user_status").select("*").eq("user_id", userId),
    supabase
      .from("schedules")
      .select("*")
      .order("start_time", { ascending: true }),
    supabase
      .from("academic_events")
      .select("*")
      .order("start_date", { ascending: true }),
    supabase
      .from("study_groups")
      .select("*")
      .order("created_at", { ascending: false }),
  ]);

  const classesRows = classesRes.data || [];
  const membersRows = membersRes.data || [];
  const annsRows = annsRes.data || [];
  const tasksRows = tasksRes.data || [];
  const taskStatusRows = taskStatusRes.data || [];
  const schedulesRows = schedulesRes.data || [];
  const eventsRows = eventsRes.data || [];
  const groupsRows = groupsRes.data || [];

  const classIdToCode = new Map<string, string>();
  for (const c of classesRows) {
    classIdToCode.set(c.id, c.code);
  }

  const userStatusMap = new Map<string, Tables<"task_user_status">>();
  for (const s of taskStatusRows) {
    userStatusMap.set(s.task_id, s);
  }

  const tasks: TaskItem[] = tasksRows.map((row) =>
    mapDbTaskToTaskItem(row, userStatusMap, classIdToCode)
  );
  const schedules: ScheduleItem[] = schedulesRows.map((row) =>
    mapDbScheduleToScheduleItem(row, classIdToCode)
  );
  const events: AcademicEvent[] = eventsRows.map(mapDbEventToAcademicEvent);

  const { classRooms, registry, classCodeToId } = buildCloudClassStructures({
    userId,
    classes: classesRows,
    members: membersRows,
    announcements: annsRows,
    tasks,
    schedules,
  });

  // Fetch member names for each joined study group in parallel
  const groupMembersLists = await Promise.all(
    groupsRows.map(async (g) => {
      const { data } = await supabase.rpc("get_study_group_members", {
        p_group_id: g.id,
      });
      return (data || []).map((m) => m.full_name || "M");
    })
  );

  const groups: StudyGroup[] = groupsRows.map((g, idx) =>
    mapDbStudyGroupToUi(g, groupMembersLists[idx] || [])
  );

  const groupRegistry: Record<string, StudyGroup> = {};
  for (const grp of groups) {
    if (grp.code) {
      groupRegistry[grp.code] = grp;
    }
  }

  const provider =
    typeof authUser.app_metadata?.provider === "string"
      ? authUser.app_metadata.provider
      : undefined;
  const { account, prefs } = mapProfileToUserAndPrefs(profile, provider);

  return {
    account,
    prefs,
    academicData: {
      tasks,
      schedules,
      events,
      classes: classRooms,
      groups,
    },
    classRegistry: registry,
    groupRegistry,
    classCodeToId,
  };
}

/* ---------- Profile, Preferences & Storage ---------- */

function dataUrlToBlob(dataUrl: string): { blob: Blob; contentType: string } {
  const [header, base64] = dataUrl.split(",");
  const mimeMatch = header?.match(/data:(.*?);base64/);
  const contentType = mimeMatch?.[1] || "image/jpeg";
  const binary = atob(base64 || "");
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return { blob: new Blob([bytes], { type: contentType }), contentType };
}

export async function uploadCloudAvatar(
  supabase: TypedSupabaseClient,
  userId: string,
  avatarInput: string | null | undefined
): Promise<string | null | undefined> {
  if (avatarInput === undefined) return undefined;
  if (avatarInput === null) {
    await supabase.storage
      .from("avatars")
      .remove([`${userId}/avatar.jpg`])
      .catch(() => {});
    return null;
  }
  if (!avatarInput.startsWith("data:")) {
    return avatarInput;
  }

  const { blob, contentType } = dataUrlToBlob(avatarInput);
  const filePath = `${userId}/avatar.jpg`;
  const { error } = await supabase.storage
    .from("avatars")
    .upload(filePath, blob, {
      upsert: true,
      contentType,
    });

  if (error) {
    throw error;
  }

  const { data } = supabase.storage.from("avatars").getPublicUrl(filePath);
  return `${data.publicUrl}?t=${Date.now()}`;
}

export async function updateCloudUserProfile(
  supabase: TypedSupabaseClient,
  userId: string,
  patch: {
    name?: string;
    major?: string;
    semester?: number;
    avatarUrl?: string | null;
    waNumber?: string;
    waReminderEnabled?: boolean;
    waReminderLeadTime?: WaReminderLeadTime;
  }
): Promise<string | null | undefined> {
  const resolvedAvatar = await uploadCloudAvatar(
    supabase,
    userId,
    patch.avatarUrl
  );

  const dbUpdate: Database["public"]["Tables"]["profiles"]["Update"] = {};
  if (patch.name !== undefined) dbUpdate.full_name = patch.name;
  if (patch.major !== undefined) dbUpdate.major = patch.major;
  if (patch.semester !== undefined) dbUpdate.semester = patch.semester;
  if (resolvedAvatar !== undefined) dbUpdate.avatar_url = resolvedAvatar;
  if (patch.waNumber !== undefined)
    dbUpdate.whatsapp_number = patch.waNumber || null;
  if (patch.waReminderEnabled !== undefined)
    dbUpdate.wa_reminder_enabled = patch.waReminderEnabled;
  if (patch.waReminderLeadTime !== undefined) {
    const hours = uiToDbWaHours(patch.waReminderLeadTime);
    dbUpdate.wa_reminder_hours_before = hours;
    dbUpdate.wa_reminder_days_before = hours === 48 ? 2 : 1;
  }

  if (Object.keys(dbUpdate).length > 0) {
    const { error } = await supabase
      .from("profiles")
      .update(dbUpdate)
      .eq("id", userId);
    if (error) throw error;
  }

  return resolvedAvatar;
}

export async function updateCloudUserPrefs(
  supabase: TypedSupabaseClient,
  userId: string,
  patch: {
    theme?: ThemeMode;
    snowMode?: SnowMode;
    timeFormat?: TimeFormat;
    language?: Language;
    notifsLastReadAt?: string | null;
    onboardingCompleted?: boolean;
  }
): Promise<void> {
  const dbUpdate: Database["public"]["Tables"]["profiles"]["Update"] = {};
  if (patch.theme !== undefined) dbUpdate.theme = patch.theme;
  if (patch.snowMode !== undefined) dbUpdate.snow_mode = patch.snowMode;
  if (patch.timeFormat !== undefined) dbUpdate.time_format = patch.timeFormat;
  if (patch.language !== undefined) dbUpdate.language = patch.language;
  if (patch.notifsLastReadAt !== undefined)
    dbUpdate.notifs_last_read_at = patch.notifsLastReadAt;
  if (patch.onboardingCompleted !== undefined)
    dbUpdate.onboarding_completed = patch.onboardingCompleted;

  if (Object.keys(dbUpdate).length === 0) return;
  await supabase.from("profiles").update(dbUpdate).eq("id", userId);
}

/* ---------- Tasks CRUD ---------- */

export async function insertCloudTask(
  supabase: TypedSupabaseClient,
  userId: string,
  task: TaskItem,
  classId?: string | null,
  source: "manual" | "class" | "ics" | "alin_ai" = "manual"
): Promise<void> {
  const { id, externalUid } = ensureEntityUuid(task.id);
  const { error } = await supabase.from("tasks").insert({
    id,
    user_id: userId,
    class_id: classId || null,
    title: task.title,
    course_name: task.course || "Mata Kuliah Umum",
    description: task.description || null,
    private_notes: classId ? null : task.notes || null,
    due_at: task.deadline,
    elena_url: task.elenaUrl || null,
    status: classId ? "todo" : uiToDbTaskStatus(task.status),
    source: classId ? "class" : source,
    external_uid: externalUid || null,
  });
  if (error) throw error;
}

export async function updateCloudTask(
  supabase: TypedSupabaseClient,
  userId: string,
  task: TaskItem,
  patch: Partial<Omit<TaskItem, "id">>,
  isClassTask: boolean,
  isClassAdmin: boolean
): Promise<void> {
  if (!isUuid(task.id)) return;

  if (isClassTask) {
    if (patch.status !== undefined || patch.notes !== undefined) {
      const nextStatus = patch.status ?? task.status;
      const nextNotes = patch.notes !== undefined ? patch.notes : task.notes;
      const { error } = await supabase.from("task_user_status").upsert(
        {
          task_id: task.id,
          user_id: userId,
          status: uiToDbTaskStatus(nextStatus),
          private_notes: nextNotes || null,
          completed_at:
            nextStatus === "selesai" ? new Date().toISOString() : null,
        },
        { onConflict: "task_id,user_id" }
      );
      if (error) throw error;
    }

    if (
      isClassAdmin &&
      (patch.title !== undefined ||
        patch.course !== undefined ||
        patch.deadline !== undefined ||
        patch.description !== undefined ||
        patch.elenaUrl !== undefined)
    ) {
      const sharedUpdate: Database["public"]["Tables"]["tasks"]["Update"] = {};
      if (patch.title !== undefined) sharedUpdate.title = patch.title;
      if (patch.course !== undefined) sharedUpdate.course_name = patch.course;
      if (patch.deadline !== undefined) sharedUpdate.due_at = patch.deadline;
      if (patch.description !== undefined)
        sharedUpdate.description = patch.description || null;
      if (patch.elenaUrl !== undefined)
        sharedUpdate.elena_url = patch.elenaUrl || null;

      const { error } = await supabase
        .from("tasks")
        .update(sharedUpdate)
        .eq("id", task.id);
      if (error) throw error;
    }
    return;
  }

  const personalUpdate: Database["public"]["Tables"]["tasks"]["Update"] = {};
  if (patch.title !== undefined) personalUpdate.title = patch.title;
  if (patch.course !== undefined) personalUpdate.course_name = patch.course;
  if (patch.deadline !== undefined) personalUpdate.due_at = patch.deadline;
  if (patch.status !== undefined)
    personalUpdate.status = uiToDbTaskStatus(patch.status);
  if (patch.description !== undefined)
    personalUpdate.description = patch.description || null;
  if (patch.notes !== undefined)
    personalUpdate.private_notes = patch.notes || null;
  if (patch.elenaUrl !== undefined)
    personalUpdate.elena_url = patch.elenaUrl || null;

  if (Object.keys(personalUpdate).length > 0) {
    const { error } = await supabase
      .from("tasks")
      .update(personalUpdate)
      .eq("id", task.id)
      .eq("user_id", userId);
    if (error) throw error;
  }
}

export async function deleteCloudTask(
  supabase: TypedSupabaseClient,
  taskId: string
): Promise<void> {
  if (!isUuid(taskId)) return;
  const { error } = await supabase.from("tasks").delete().eq("id", taskId);
  if (error) throw error;
}

/* ---------- Schedules & Academic Events Sync ---------- */

export function toScheduleInsertPayload(
  userId: string,
  item: ScheduleItem,
  classCodeToId: Record<string, string>,
  source: "manual" | "class" | "ics" | "alin_ai" = "manual"
): Database["public"]["Tables"]["schedules"]["Insert"] {
  const { id, externalUid } = ensureEntityUuid(item.id);
  const classId = item.sourceClassCode
    ? classCodeToId[item.sourceClassCode] || null
    : null;

  return {
    id,
    user_id: userId,
    class_id: classId,
    course_name: item.course || "Mata Kuliah",
    day_of_week: uiToDbDayOfWeek(item.day),
    start_time: item.startTime,
    end_time: item.endTime,
    room: item.room || null,
    lecturer: item.lecturer || null,
    notes: item.notes || null,
    schedule_type: item.type || "Kuliah",
    event_date: item.date || null,
    exam_type: item.exam || null,
    class_code: item.classCode || null,
    effective_from: item.from || null,
    effective_until: item.until || null,
    exceptions: item.exceptions || [],
    link: item.link || null,
    source: classId ? "class" : source,
    external_uid: externalUid || null,
  };
}

export function toEventInsertPayload(
  userId: string,
  ev: AcademicEvent,
  source: "manual" | "ics" | "alin_ai" | "preset_sttnf" = "manual"
): Database["public"]["Tables"]["academic_events"]["Insert"] {
  const { id, externalUid } = ensureEntityUuid(ev.id);
  const resolvedUid = ev.externalUid || externalUid || null;
  const resolvedSource =
    resolvedUid?.startsWith("sttnf-") ? "preset_sttnf" : source;

  return {
    id,
    user_id: userId,
    title: ev.title,
    start_date: ev.startDate,
    end_date: ev.endDate,
    category: ev.category || "academic",
    suspend_classes: Boolean(ev.suspendClasses),
    notes: ev.notes || null,
    original_range: ev.originalRange || null,
    review_note: ev.reviewNote || null,
    source: resolvedSource,
    external_uid: resolvedUid,
  };
}

export async function syncSchedulesAndEventsDiff(params: {
  supabase: TypedSupabaseClient;
  userId: string;
  prevSchedules: ScheduleItem[];
  nextSchedules: ScheduleItem[];
  prevEvents: AcademicEvent[];
  nextEvents: AcademicEvent[];
  classCodeToId: Record<string, string>;
}): Promise<void> {
  const {
    supabase,
    userId,
    prevSchedules,
    nextSchedules,
    prevEvents,
    nextEvents,
    classCodeToId,
  } = params;

  const ops: PromiseLike<unknown>[] = [];

  // 1. Schedules diff (personal & admin-editable schedules)
  if (prevSchedules !== nextSchedules) {
    const prevMap = new Map(prevSchedules.map((s) => [s.id, s]));
    const nextMap = new Map(nextSchedules.map((s) => [s.id, s]));

    const toInsert: Database["public"]["Tables"]["schedules"]["Insert"][] = [];
    for (const item of nextSchedules) {
      const old = prevMap.get(item.id);
      if (!old) {
        toInsert.push(toScheduleInsertPayload(userId, item, classCodeToId));
      } else if (old !== item && JSON.stringify(old) !== JSON.stringify(item)) {
        if (isUuid(item.id)) {
          const payload = toScheduleInsertPayload(userId, item, classCodeToId);
          const { id: _id, user_id: _uid, source: _src, ...updateFields } =
            payload;
          ops.push(
            supabase.from("schedules").update(updateFields).eq("id", item.id)
          );
        }
      }
    }
    if (toInsert.length > 0) {
      ops.push(supabase.from("schedules").insert(toInsert));
    }

    const deletedScheduleIds = prevSchedules
      .filter((s) => !nextMap.has(s.id) && !s.sourceClassCode && isUuid(s.id))
      .map((s) => s.id);
    if (deletedScheduleIds.length > 0) {
      ops.push(
        supabase.from("schedules").delete().in("id", deletedScheduleIds)
      );
    }
  }

  // 2. Academic Events diff
  if (prevEvents !== nextEvents) {
    const prevMap = new Map(prevEvents.map((e) => [e.id, e]));
    const nextMap = new Map(nextEvents.map((e) => [e.id, e]));

    const toInsert: Database["public"]["Tables"]["academic_events"]["Insert"][] =
      [];
    for (const ev of nextEvents) {
      const old = prevMap.get(ev.id);
      if (!old) {
        toInsert.push(toEventInsertPayload(userId, ev));
      } else if (old !== ev && JSON.stringify(old) !== JSON.stringify(ev)) {
        if (isUuid(ev.id)) {
          const payload = toEventInsertPayload(userId, ev);
          const { id: _id, user_id: _uid, source: _src, ...updateFields } =
            payload;
          ops.push(
            supabase
              .from("academic_events")
              .update(updateFields)
              .eq("id", ev.id)
          );
        }
      }
    }
    if (toInsert.length > 0) {
      ops.push(supabase.from("academic_events").insert(toInsert));
    }

    const deletedEventIds = prevEvents
      .filter((e) => !nextMap.has(e.id) && isUuid(e.id))
      .map((e) => e.id);
    if (deletedEventIds.length > 0) {
      ops.push(
        supabase.from("academic_events").delete().in("id", deletedEventIds)
      );
    }
  }

  if (ops.length > 0) {
    await Promise.all(ops);
  }
}

export async function updateCloudClassSchedule(
  supabase: TypedSupabaseClient,
  scheduleId: string,
  patch: {
    day: DayName;
    course: string;
    startTime: string;
    endTime: string;
    room: string;
    type: ScheduleItem["type"];
  }
): Promise<void> {
  if (!isUuid(scheduleId)) return;
  const { error } = await supabase
    .from("schedules")
    .update({
      day_of_week: uiToDbDayOfWeek(patch.day),
      course_name: patch.course,
      start_time: patch.startTime,
      end_time: patch.endTime,
      room: patch.room || null,
      schedule_type: patch.type,
    })
    .eq("id", scheduleId);
  if (error) throw error;
}

export async function deleteCloudSchedule(
  supabase: TypedSupabaseClient,
  scheduleId: string
): Promise<void> {
  if (!isUuid(scheduleId)) return;
  const { error } = await supabase
    .from("schedules")
    .delete()
    .eq("id", scheduleId);
  if (error) throw error;
}

/* ---------- Classes & Announcements ---------- */

export async function createCloudClassRoom(
  supabase: TypedSupabaseClient,
  userId: string,
  input: { name: string; code: string }
): Promise<Tables<"classes">> {
  const { data, error } = await supabase
    .from("classes")
    .insert({
      code: input.code,
      name: input.name,
      created_by: userId,
    })
    .select("*")
    .single();

  if (error || !data) {
    throw error || new Error("Gagal membuat kelas.");
  }
  return data;
}

export async function renameCloudClassRoom(
  supabase: TypedSupabaseClient,
  classId: string,
  newName: string
): Promise<void> {
  const { error } = await supabase
    .from("classes")
    .update({ name: newName })
    .eq("id", classId);
  if (error) throw error;
}

export async function joinCloudClassByCode(
  supabase: TypedSupabaseClient,
  code: string
): Promise<Tables<"classes">> {
  const { data, error } = await supabase.rpc("join_class_by_code", {
    p_code: code,
  });
  if (error || !data) {
    throw error || new Error("Kode kelas tidak ditemukan.");
  }
  return data;
}

export async function leaveCloudClassRoom(
  supabase: TypedSupabaseClient,
  userId: string,
  classId: string
): Promise<void> {
  const { error } = await supabase
    .from("class_members")
    .delete()
    .eq("class_id", classId)
    .eq("user_id", userId);
  if (error) throw error;
}

export async function insertCloudAnnouncement(
  supabase: TypedSupabaseClient,
  userId: string,
  classId: string,
  authorName: string,
  input: { id: string; title: string; message: string; priority: "info" | "penting" }
): Promise<void> {
  const { error } = await supabase.from("class_announcements").insert({
    id: input.id,
    class_id: classId,
    author_id: userId,
    author_name: authorName,
    title: input.title,
    body: input.message,
    priority: uiToDbAnnouncementPriority(input.priority),
  });
  if (error) throw error;
}

export async function updateCloudAnnouncement(
  supabase: TypedSupabaseClient,
  announcementId: string,
  patch: { title: string; message: string; priority: "info" | "penting" }
): Promise<void> {
  if (!isUuid(announcementId)) return;
  const { error } = await supabase
    .from("class_announcements")
    .update({
      title: patch.title,
      body: patch.message,
      priority: uiToDbAnnouncementPriority(patch.priority),
    })
    .eq("id", announcementId);
  if (error) throw error;
}

export async function deleteCloudAnnouncement(
  supabase: TypedSupabaseClient,
  announcementId: string
): Promise<void> {
  if (!isUuid(announcementId)) return;
  const { error } = await supabase
    .from("class_announcements")
    .delete()
    .eq("id", announcementId);
  if (error) throw error;
}

/* ---------- Study Groups ---------- */

export async function createCloudStudyGroup(
  supabase: TypedSupabaseClient,
  userId: string,
  input: {
    id: string;
    name: string;
    course: string;
    code: string;
    memberCount: number;
    workspaceUrl?: string;
    notes?: string;
  }
): Promise<Tables<"study_groups">> {
  const { data, error } = await supabase
    .from("study_groups")
    .insert({
      id: input.id,
      name: input.name,
      course_name: input.course,
      invite_code: input.code,
      member_count_target: Math.max(2, Math.min(50, input.memberCount)),
      workspace_url: input.workspaceUrl || null,
      description: input.notes || null,
      progress: 0,
      subtasks: [] as unknown as NonNullable<Json>,
      created_by: userId,
    })
    .select("*")
    .single();

  if (error || !data) {
    throw error || new Error("Gagal membuat kelompok.");
  }
  return data;
}

export async function joinCloudStudyGroupByCode(
  supabase: TypedSupabaseClient,
  code: string
): Promise<Tables<"study_groups">> {
  const { data, error } = await supabase.rpc("join_study_group_by_code", {
    p_code: code,
  });
  if (error || !data) {
    throw error || new Error("Kode kelompok tidak ditemukan.");
  }
  return data;
}

export async function updateCloudStudyGroup(
  supabase: TypedSupabaseClient,
  groupId: string,
  patch: {
    name?: string;
    course?: string;
    memberCount?: number;
    workspaceUrl?: string | null;
    notes?: string | null;
    subtasks?: StudyGroupSubtask[];
    progress?: number;
  }
): Promise<void> {
  if (!isUuid(groupId)) return;
  const dbUpdate: Database["public"]["Tables"]["study_groups"]["Update"] = {};
  if (patch.name !== undefined) dbUpdate.name = patch.name;
  if (patch.course !== undefined) dbUpdate.course_name = patch.course;
  if (patch.memberCount !== undefined)
    dbUpdate.member_count_target = Math.max(2, Math.min(50, patch.memberCount));
  if (patch.workspaceUrl !== undefined)
    dbUpdate.workspace_url = patch.workspaceUrl || null;
  if (patch.notes !== undefined) dbUpdate.description = patch.notes || null;
  if (patch.subtasks !== undefined)
    dbUpdate.subtasks = patch.subtasks as unknown as NonNullable<Json>;
  if (patch.progress !== undefined)
    dbUpdate.progress = Math.max(0, Math.min(100, patch.progress));

  if (Object.keys(dbUpdate).length === 0) return;
  const { error } = await supabase
    .from("study_groups")
    .update(dbUpdate)
    .eq("id", groupId);
  if (error) throw error;
}

export async function deleteOrLeaveCloudStudyGroup(
  supabase: TypedSupabaseClient,
  userId: string,
  groupId: string
): Promise<void> {
  if (!isUuid(groupId)) return;
  // Leaders can delete the study group; non-leader members leave the group cleanly
  const { data: deleted } = await supabase
    .from("study_groups")
    .delete()
    .eq("id", groupId)
    .select("id");

  if (!deleted || deleted.length === 0) {
    await supabase
      .from("study_group_members")
      .delete()
      .eq("group_id", groupId)
      .eq("user_id", userId);
  }
}

/* ---------- Alin Chat History, Feedback & Reset Data ---------- */

export interface PersistedAlinMessage {
  id: string;
  role: "user" | "model";
  text: string;
  savedLabel?: string;
  savedAction?: { type: "tugas" } | { type: "jadwal"; date?: string };
}

export async function fetchCloudAlinHistory(
  supabase: TypedSupabaseClient,
  userId: string
): Promise<PersistedAlinMessage[]> {
  const { data, error } = await supabase
    .from("alin_messages")
    .select("id, role, content, metadata, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(40);

  if (error || !data) return [];

  return [...data].reverse().map((row) => {
    const meta =
      row.metadata && typeof row.metadata === "object"
        ? (row.metadata as Record<string, unknown>)
        : {};
    const savedLabel =
      typeof meta.savedLabel === "string" ? meta.savedLabel : undefined;
    const rawAct = meta.savedAction as Record<string, unknown> | undefined;
    const savedAction: PersistedAlinMessage["savedAction"] =
      rawAct?.type === "tugas"
        ? { type: "tugas" }
        : rawAct?.type === "jadwal"
        ? {
            type: "jadwal",
            date: typeof rawAct.date === "string" ? rawAct.date : undefined,
          }
        : undefined;

    return {
      id: row.id,
      role: row.role === "user" ? "user" : "model",
      text: row.content,
      savedLabel,
      savedAction,
    };
  });
}

export async function upsertCloudAlinMessage(
  supabase: TypedSupabaseClient,
  userId: string,
  msg: PersistedAlinMessage
): Promise<void> {
  if (!isUuid(msg.id)) return;
  const metadata: Record<string, unknown> = {};
  if (msg.savedLabel) metadata.savedLabel = msg.savedLabel;
  if (msg.savedAction) metadata.savedAction = msg.savedAction;

  await supabase.from("alin_messages").upsert(
    {
      id: msg.id,
      user_id: userId,
      session_id: userId, // Single continuous personal assistant thread per student
      role: msg.role === "user" ? "user" : "assistant",
      content: msg.text,
      metadata: metadata as unknown as NonNullable<Json>,
    },
    { onConflict: "id" }
  );
}

export async function clearCloudAlinHistory(
  supabase: TypedSupabaseClient,
  userId: string
): Promise<void> {
  await supabase.from("alin_messages").delete().eq("user_id", userId);
}

export async function insertCloudFeedback(
  supabase: TypedSupabaseClient,
  userId: string | null,
  input: {
    id: string;
    message: string;
    rating?: number;
    category?: FeedbackCategory;
    attachmentName?: string;
  }
): Promise<void> {
  if (!userId || !isUuid(userId)) return;
  await supabase.from("feedback").insert({
    id: isUuid(input.id) ? input.id : undefined,
    user_id: userId,
    message: input.message,
    rating: input.rating ?? null,
    category: input.category || "other",
    attachment_name: input.attachmentName || null,
  });
}

export async function resetCloudAccountData(
  supabase: TypedSupabaseClient,
  userId: string
): Promise<void> {
  await Promise.all([
    supabase
      .from("tasks")
      .delete()
      .eq("user_id", userId)
      .is("class_id", null),
    supabase.from("task_user_status").delete().eq("user_id", userId),
    supabase
      .from("schedules")
      .delete()
      .eq("user_id", userId)
      .is("class_id", null),
    supabase.from("academic_events").delete().eq("user_id", userId),
    supabase.from("class_members").delete().eq("user_id", userId),
    supabase.from("study_group_members").delete().eq("user_id", userId),
    supabase.from("alin_messages").delete().eq("user_id", userId),
    supabase.from("notifications").delete().eq("user_id", userId),
    supabase
      .from("profiles")
      .update({ notifs_last_read_at: null })
      .eq("id", userId),
  ]);
}

/* ---------- Class & Study Group Member Management ---------- */

export async function fetchCloudClassMembers(
  supabase: TypedSupabaseClient,
  classId: string
): Promise<MemberProfile[]> {
  if (!isUuid(classId)) return [];
  const { data, error } = await supabase.rpc("get_class_members", {
    p_class_id: classId,
  });
  if (error || !data) {
    throw new Error(error?.message || "Failed to load class members");
  }
  return data.map((row) => ({
    userId: row.user_id,
    fullName: row.full_name?.trim() || "Mahasiswa",
    avatarUrl: row.avatar_url || undefined,
    role: row.role === "admin" ? "admin" : "member",
    joinedAt: row.joined_at,
  }));
}

export async function updateCloudClassMemberRole(
  supabase: TypedSupabaseClient,
  classId: string,
  targetUserId: string,
  role: "admin" | "member"
): Promise<void> {
  if (!isUuid(classId) || !isUuid(targetUserId)) {
    throw new Error("Invalid member identifier");
  }
  const { error } = await supabase
    .from("class_members")
    .update({ role })
    .eq("class_id", classId)
    .eq("user_id", targetUserId);
  if (error) throw new Error(error.message);
}

export async function removeCloudClassMember(
  supabase: TypedSupabaseClient,
  classId: string,
  targetUserId: string
): Promise<void> {
  if (!isUuid(classId) || !isUuid(targetUserId)) {
    throw new Error("Invalid member identifier");
  }
  const { error } = await supabase
    .from("class_members")
    .delete()
    .eq("class_id", classId)
    .eq("user_id", targetUserId);
  if (error) throw new Error(error.message);
}

export async function fetchCloudStudyGroupMembers(
  supabase: TypedSupabaseClient,
  groupId: string
): Promise<MemberProfile[]> {
  if (!isUuid(groupId)) return [];
  const { data, error } = await supabase.rpc("get_study_group_members", {
    p_group_id: groupId,
  });
  if (error || !data) {
    throw new Error(error?.message || "Failed to load study group members");
  }
  return data.map((row) => ({
    userId: row.user_id,
    fullName: row.full_name?.trim() || "Mahasiswa",
    avatarUrl: row.avatar_url || undefined,
    role: row.role === "leader" ? "leader" : "member",
    joinedAt: row.joined_at,
  }));
}

export async function updateCloudStudyGroupMemberRole(
  supabase: TypedSupabaseClient,
  groupId: string,
  targetUserId: string,
  role: "leader" | "member"
): Promise<void> {
  if (!isUuid(groupId) || !isUuid(targetUserId)) {
    throw new Error("Invalid member identifier");
  }
  const { error } = await supabase
    .from("study_group_members")
    .update({ role })
    .eq("group_id", groupId)
    .eq("user_id", targetUserId);
  if (error) throw new Error(error.message);
}

export async function removeCloudStudyGroupMember(
  supabase: TypedSupabaseClient,
  groupId: string,
  targetUserId: string
): Promise<void> {
  if (!isUuid(groupId) || !isUuid(targetUserId)) {
    throw new Error("Invalid member identifier");
  }
  const { error } = await supabase
    .from("study_group_members")
    .delete()
    .eq("group_id", groupId)
    .eq("user_id", targetUserId);
  if (error) throw new Error(error.message);
}
