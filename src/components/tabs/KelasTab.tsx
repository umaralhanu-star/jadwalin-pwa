"use client";

import React, { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  ExternalLink,
  FileText,
  KeyRound,
  LogOut,
  Megaphone,
  Pencil,
  Plus,
  Search,
  Shield,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { useBackHandler } from "@/lib/backNavigation";
import {
  formatClockTime,
  formatDeadlineRelative,
  toLocalDatetimeInput,
  WEEKDAYS,
} from "@/lib/dateUtils";
import { getDayLabel, getScheduleTypeLabel, tr } from "@/lib/i18n";
import { SPRING_SNAPPY } from "@/lib/motion";
import { localDate, nextDate, type ScheduleView } from "@/lib/schedule";
import { playSound } from "@/lib/sound";
import { DayName, MemberProfile, ScheduleItem } from "@/types/jadwalin";
import { MembersSection } from "./MembersSection";

const accent = "text-teal-brand dark:text-teal-400";
const muted = "text-slate-600 dark:text-zinc-400";
const iconBtn =
  "press-icon grid size-11 shrink-0 cursor-pointer place-items-center rounded-full transition-colors";
const inputCls =
  "h-11 w-full rounded-xl bg-slate-100 px-4 text-sm text-slate-900 placeholder:text-slate-500 outline-none ring-teal-brand focus:ring-2 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-400 dark:ring-teal-400";
const menuRow =
  "press-card flex min-h-14 w-full items-center gap-3.5 text-left cursor-pointer py-2.5";

interface KelasTabProps {
  onOpenTask: (id: string) => void;
  onSchedule?: (view: ScheduleView, date?: string) => void;
  initialClassCode?: string | null;
  onConsumeInitialClassCode?: () => void;
}

export function KelasTab({
  onOpenTask,
  onSchedule,
  initialClassCode,
  onConsumeInitialClassCode,
}: KelasTabProps) {
  const {
    currentUser,
    academicData,
    classRegistry,
    groupRegistry,
    timeFormat,
    language,
    createClassRoom,
    updateClassNameAsAdmin,
    joinClassByCode,
    leaveClassRoom,
    addClassTaskAsAdmin,
    updateClassTaskAsAdmin,
    deleteClassTaskAsAdmin,
    addClassScheduleAsAdmin,
    updateClassScheduleAsAdmin,
    deleteClassScheduleAsAdmin,
    addClassAnnouncementAsAdmin,
    updateClassAnnouncementAsAdmin,
    deleteClassAnnouncementAsAdmin,
    addStudyGroup,
    joinStudyGroupByCode,
    updateStudyGroup,
    addStudyGroupSubtask,
    toggleStudyGroupSubtask,
    deleteStudyGroupSubtask,
    updateStudyGroupProgress,
    deleteStudyGroup,
    getClassMembers,
    setClassMemberRoleAsAdmin,
    removeClassMemberAsAdmin,
    getStudyGroupMembers,
    setStudyGroupMemberRoleAsLeader,
    removeStudyGroupMemberAsLeader,
  } = useApp();

  const t = (id: string, en: string) => tr(language, id, en);

  const [subTab, setSubTab] = useState<"kelas" | "kelompok">("kelas");
  const [query, setQuery] = useState("");

  // Modals & live-resolved selections (never stale snapshots)
  const [showActionMenu, setShowActionMenu] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [showAddGroupModal, setShowAddGroupModal] = useState(false);
  const [showJoinGroupModal, setShowJoinGroupModal] = useState(false);
  const [selectedClassCode, setSelectedClassCode] = useState<string | null>(null);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [confirmLeaveClass, setConfirmLeaveClass] = useState(false);
  const [confirmDeleteGroup, setConfirmDeleteGroup] = useState(false);

  // Live member lists for active Class Detail & Study Group Detail modals
  const [classMembers, setClassMembers] = useState<MemberProfile[]>([]);
  const [loadingClassMembers, setLoadingClassMembers] = useState(false);
  const [groupMembers, setGroupMembers] = useState<MemberProfile[]>([]);
  const [loadingGroupMembers, setLoadingGroupMembers] = useState(false);

  const selectedClass = useMemo(
    () =>
      selectedClassCode
        ? academicData.classes.find((c) => c.code === selectedClassCode) || null
        : null,
    [academicData.classes, selectedClassCode]
  );

  const selectedGroup = useMemo(
    () =>
      selectedGroupId
        ? academicData.groups.find((g) => g.id === selectedGroupId) || null
        : null,
    [academicData.groups, selectedGroupId]
  );

  const selectedClassMemberCount = selectedClass
    ? classRegistry[selectedClass.code]?.memberCount ?? selectedClass.memberCount
    : 0;

  useEffect(() => {
    if (!selectedClass) {
      setClassMembers([]);
      setLoadingClassMembers(false);
      return;
    }
    let cancelled = false;
    setLoadingClassMembers(true);
    void getClassMembers(selectedClass.code)
      .then((list) => {
        if (!cancelled) setClassMembers(list);
      })
      .catch(() => {
        if (!cancelled) setClassMembers([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingClassMembers(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedClass?.code, selectedClassMemberCount, getClassMembers]);

  const selectedGroupMemberCount = selectedGroup
    ? (selectedGroup.code && groupRegistry[selectedGroup.code]?.memberCount) ||
      selectedGroup.memberCount
    : 0;

  useEffect(() => {
    if (!selectedGroup) {
      setGroupMembers([]);
      setLoadingGroupMembers(false);
      return;
    }
    let cancelled = false;
    setLoadingGroupMembers(true);
    void getStudyGroupMembers(selectedGroup.id)
      .then((list) => {
        if (!cancelled) setGroupMembers(list);
      })
      .catch(() => {
        if (!cancelled) setGroupMembers([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingGroupMembers(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedGroup?.id, selectedGroupMemberCount, getStudyGroupMembers]);

  const isSelectedGroupLeader = useMemo(
    () =>
      Boolean(
        currentUser &&
          groupMembers.some(
            (m) => m.userId === currentUser.id && m.role === "leader"
          )
      ),
    [currentUser, groupMembers]
  );

  // Create class form
  const [newClassName, setNewClassName] = useState("");
  const [newClassCode, setNewClassCode] = useState("");
  const [createErr, setCreateErr] = useState("");

  // Join class form
  const [joinCode, setJoinCode] = useState("");
  const [joinMsg, setJoinMsg] = useState<{
    type: "ok" | "err";
    text: string;
    joinedCode?: string;
  } | null>(null);

  // Admin dashboard inside selectedClass
  const [copiedCode, setCopiedCode] = useState(false);
  const [renamingClass, setRenamingClass] = useState(false);
  const [renameClassInput, setRenameClassInput] = useState("");
  const [editingAnnId, setEditingAnnId] = useState<string | null>(null);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editingSchId, setEditingSchId] = useState<string | null>(null);
  const [confirmAdminDelete, setConfirmAdminDelete] = useState<{
    kind: "ann" | "task" | "sch";
    id: string;
    label: string;
  } | null>(null);
  const [adminMode, setAdminMode] = useState<
    "overview" | "add_task" | "add_schedule" | "add_announcement"
  >("overview");
  useBackHandler(
    Boolean(selectedClass) && (adminMode !== "overview" || renamingClass),
    () => {
      setAdminMode("overview");
      setRenamingClass(false);
      setEditingAnnId(null);
      setEditingTaskId(null);
      setEditingSchId(null);
    },
    120
  );

  const [admAnnTitle, setAdmAnnTitle] = useState("");
  const [admAnnMsg, setAdmAnnMsg] = useState("");
  const [admAnnPriority, setAdmAnnPriority] = useState<"info" | "penting">(
    "penting"
  );
  const [admTaskTitle, setAdmTaskTitle] = useState("");
  const [admTaskCourse, setAdmTaskCourse] = useState("");
  const [admDescription, setAdmDescription] = useState("");
  const [admTaskDeadline, setAdmTaskDeadline] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    d.setHours(23, 59, 0, 0);
    return toLocalDatetimeInput(d);
  });
  const [admSchCourse, setAdmSchCourse] = useState("");
  const [admSchDay, setAdmSchDay] = useState<DayName>("Senin");
  const [admSchStart, setAdmSchStart] = useState("09:00");
  const [admSchEnd, setAdmSchEnd] = useState("10:40");
  const [admSchRoom, setAdmSchRoom] = useState("Ruang B-101");
  const [admSchType, setAdmSchType] = useState<ScheduleItem["type"]>("Kuliah");
  const [admSchErr, setAdmSchErr] = useState<string | null>(null);

  // Add / Join / Edit group state
  const [grpName, setGrpName] = useState("");
  const [grpCourse, setGrpCourse] = useState("");
  const [grpMembers, setGrpMembers] = useState("4");
  const [grpCodeInput, setGrpCodeInput] = useState("");
  const [grpUrlInput, setGrpUrlInput] = useState("");
  const [grpNotesInput, setGrpNotesInput] = useState("");
  const [grpCreateErr, setGrpCreateErr] = useState("");

  const [joinGroupCode, setJoinGroupCode] = useState("");
  const [joinGroupMsg, setJoinGroupMsg] = useState<{
    type: "ok" | "err";
    text: string;
    joinedGroupId?: string;
  } | null>(null);

  const [copiedGroupCode, setCopiedGroupCode] = useState(false);
  const [editingGroup, setEditingGroup] = useState(false);
  const [editGrpName, setEditGrpName] = useState("");
  const [editGrpCourse, setEditGrpCourse] = useState("");
  const [editGrpMembers, setEditGrpMembers] = useState("4");
  const [editGrpUrl, setEditGrpUrl] = useState("");
  const [editGrpNotes, setEditGrpNotes] = useState("");
  const [subTitleInput, setSubTitleInput] = useState("");
  const [subAssigneeInput, setSubAssigneeInput] = useState("");

  useBackHandler(
    Boolean(selectedGroup) && editingGroup,
    () => setEditingGroup(false),
    120
  );

  const userInitial = (currentUser?.name || "J").charAt(0).toUpperCase();

  const filteredClasses = useMemo(() => {
    const q = query.trim().toLowerCase();
    return academicData.classes.filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q)
    );
  }, [academicData.classes, query]);

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return academicData.groups.filter(
      (g) =>
        !q ||
        g.name.toLowerCase().includes(q) ||
        g.course.toLowerCase().includes(q) ||
        (g.code && g.code.toLowerCase().includes(q))
    );
  }, [academicData.groups, query]);

  const resetAdminFormStates = () => {
    setAdminMode("overview");
    setRenamingClass(false);
    setEditingAnnId(null);
    setEditingTaskId(null);
    setEditingSchId(null);
    setConfirmAdminDelete(null);
    setConfirmLeaveClass(false);
    setAdmSchErr(null);
  };

  const openClassDetail = (code: string) => {
    setSelectedClassCode(code);
    resetAdminFormStates();
  };

  useEffect(() => {
    if (!initialClassCode) return;
    if (academicData.classes.some((c) => c.code === initialClassCode)) {
      setSubTab("kelas");
      setSelectedClassCode(initialClassCode);
      setAdminMode("overview");
      setConfirmLeaveClass(false);
      setAdmSchErr(null);
    }
    onConsumeInitialClassCode?.();
  }, [initialClassCode, academicData.classes, onConsumeInitialClassCode]);

  const openJoinSheet = (prefillCode = "") => {
    setJoinCode(prefillCode);
    setJoinMsg(null);
    setShowActionMenu(false);
    setShowJoinModal(true);
  };

  const openCreateSheet = () => {
    setCreateErr("");
    setShowActionMenu(false);
    setShowCreateModal(true);
  };

  const openAddGroupSheet = () => {
    setGrpCreateErr("");
    setShowActionMenu(false);
    setShowAddGroupModal(true);
  };

  const openJoinGroupSheet = (prefillCode = "") => {
    setJoinGroupCode(prefillCode);
    setJoinGroupMsg(null);
    setShowActionMenu(false);
    setShowJoinGroupModal(true);
  };

  const openGroupDetail = (groupId: string) => {
    setSelectedGroupId(groupId);
    setEditingGroup(false);
    setConfirmDeleteGroup(false);
    setSubTitleInput("");
    setSubAssigneeInput("");
  };

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateErr("");
    const res = await createClassRoom({ name: newClassName, code: newClassCode });
    if (!res.ok) {
      setCreateErr(res.error || t("Gagal membuat kelas.", "Failed to create class."));
      return;
    }
    setNewClassName("");
    setNewClassCode("");
    setShowCreateModal(false);
    setSubTab("kelas");
    if (res.code) {
      // Immediately open the new class so Admin can copy & share its code
      openClassDetail(res.code);
    }
  };

  const handleJoinClass = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinMsg(null);
    const normalizedInput = joinCode
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, "");
    const res = await joinClassByCode(joinCode);
    if (!res.ok) {
      setJoinMsg({
        type: "err",
        text: res.error || t("Kode tidak ditemukan.", "Class code not found."),
      });
      return;
    }
    setJoinMsg({
      type: "ok",
      joinedCode: normalizedInput,
      text: t(
        `Berhasil gabung ${res.className}! ${res.syncedSchedules} jadwal & ${res.syncedTasks} tugas tersinkron.`,
        `Joined ${res.className}! ${res.syncedSchedules} schedule(s) & ${res.syncedTasks} task(s) synced.`
      ),
    });
    setJoinCode("");
    setSubTab("kelas");
  };

  const handleCopyCode = (code: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleAdminAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClass || !admTaskTitle.trim()) return;
    const payload = {
      title: admTaskTitle.trim(),
      course: admTaskCourse.trim() || selectedClass.name,
      description: admDescription.trim() || undefined,
      deadline: new Date(admTaskDeadline).toISOString(),
      elenaUrl: "https://elena.nurulfikri.ac.id",
    };
    if (editingTaskId) {
      updateClassTaskAsAdmin(selectedClass.code, editingTaskId, payload);
    } else {
      addClassTaskAsAdmin(selectedClass.code, payload);
    }
    setAdmTaskTitle("");
    setAdmTaskCourse("");
    setAdmDescription("");
    setEditingTaskId(null);
    setAdminMode("overview");
  };

  const handleAdminAddSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    setAdmSchErr(null);
    if (!selectedClass || !admSchCourse.trim()) return;
    if (admSchEnd <= admSchStart) {
      setAdmSchErr(
        t(
          "Jam selesai harus lebih akhir dari jam mulai.",
          "End time must be later than start time."
        )
      );
      return;
    }
    const payload = {
      day: admSchDay,
      course: admSchCourse.trim(),
      startTime: admSchStart,
      endTime: admSchEnd,
      room: admSchRoom.trim() || t("Ruang Kuliah", "Classroom"),
      type: admSchType,
    };
    if (editingSchId) {
      updateClassScheduleAsAdmin(selectedClass.code, editingSchId, payload);
    } else {
      addClassScheduleAsAdmin(selectedClass.code, payload);
    }
    setAdmSchCourse("");
    setEditingSchId(null);
    setAdminMode("overview");
  };

  const handleAdminAddAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClass || !admAnnTitle.trim() || !admAnnMsg.trim()) return;
    if (editingAnnId) {
      updateClassAnnouncementAsAdmin(selectedClass.code, editingAnnId, {
        title: admAnnTitle,
        message: admAnnMsg,
        priority: admAnnPriority,
      });
    } else {
      addClassAnnouncementAsAdmin(selectedClass.code, {
        title: admAnnTitle,
        message: admAnnMsg,
        priority: admAnnPriority,
      });
    }
    setAdmAnnTitle("");
    setAdmAnnMsg("");
    setEditingAnnId(null);
    setAdminMode("overview");
  };

  const handleAddGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    setGrpCreateErr("");
    if (!grpName.trim() || !grpCourse.trim()) return;
    const res = await addStudyGroup({
      name: grpName,
      course: grpCourse,
      memberCount: Number(grpMembers) || 4,
      code: grpCodeInput || undefined,
      workspaceUrl: grpUrlInput || undefined,
      notes: grpNotesInput || undefined,
    });
    if (!res.ok) {
      setGrpCreateErr(
        res.error || t("Gagal membuat kelompok.", "Failed to create group.")
      );
      return;
    }
    setGrpName("");
    setGrpCourse("");
    setGrpCodeInput("");
    setGrpUrlInput("");
    setGrpNotesInput("");
    setShowAddGroupModal(false);
    setSubTab("kelompok");
    if (res.groupId) {
      openGroupDetail(res.groupId);
    }
  };

  const handleJoinGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinGroupMsg(null);
    const res = await joinStudyGroupByCode(joinGroupCode);
    if (!res.ok) {
      setJoinGroupMsg({
        type: "err",
        text:
          res.error ||
          t("Kode kelompok tidak ditemukan.", "Group code not found."),
      });
      return;
    }
    setJoinGroupMsg({
      type: "ok",
      joinedGroupId: res.groupId,
      text: t(
        `Berhasil gabung ${res.groupName} (${res.code})!`,
        `Joined ${res.groupName} (${res.code})!`
      ),
    });
    setJoinGroupCode("");
    setSubTab("kelompok");
  };

  const handleCopyGroupCode = (code: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedGroupCode(true);
    setTimeout(() => setCopiedGroupCode(false), 1800);
  };

  const classTasks = useMemo(() => {
    if (!selectedClass) return [];
    return academicData.tasks.filter(
      (item) => item.sourceClassCode === selectedClass.code
    );
  }, [academicData.tasks, selectedClass]);

  const classSchedules = useMemo(() => {
    if (!selectedClass) return [];
    return academicData.schedules.filter(
      (s) => s.sourceClassCode === selectedClass.code
    );
  }, [academicData.schedules, selectedClass]);

  const classAnnouncements = useMemo(() => {
    if (!selectedClass) return [];
    return classRegistry[selectedClass.code]?.announcements || [];
  }, [classRegistry, selectedClass]);

  const hasQuery = query.trim().length > 0;

  return (
    <div>
      {/* Editorial Left-Aligned Header matching Tugas, Jadwal & Profil */}
      <header className="px-5 min-[375px]:px-6 pb-2 pt-[max(1.25rem,env(safe-area-inset-top))] text-slate-900 dark:text-zinc-50">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-[28px] font-bold leading-tight tracking-tight">
              {t("Kelas", "Classes")}
            </h1>
            <p className={`mt-1 text-[13px] ${muted}`}>
              {t(
                `${academicData.classes.length} kelas · ${academicData.groups.length} kelompok`,
                `${academicData.classes.length} classes · ${academicData.groups.length} groups`
              )}
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              onClick={() =>
                subTab === "kelompok" ? openJoinGroupSheet() : openJoinSheet()
              }
              aria-label={
                subTab === "kelompok"
                  ? t("Gabung Kode Kelompok", "Join Group Code")
                  : t("Gabung Kode Kelas", "Join Class Code")
              }
              title={
                subTab === "kelompok"
                  ? t("Gabung Kode Kelompok", "Join Group Code")
                  : t("Gabung Kode Kelas", "Join Class Code")
              }
              className={`${iconBtn} text-slate-600 hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800`}
            >
              <KeyRound size={19} />
            </button>
            <button
              type="button"
              onClick={() => {
                playSound("tap");
                setShowActionMenu(true);
              }}
              aria-label={t("Tambah kelas atau kelompok", "Add class or group")}
              className={`${iconBtn} bg-teal-50 text-teal-brand hover:bg-teal-100 dark:bg-teal-400/10 dark:text-teal-400 dark:hover:bg-teal-400/20`}
            >
              <Plus size={23} />
            </button>
          </div>
        </div>

        {/* Search Bar matching TugasTab */}
        <label className="mt-4 flex h-11 items-center gap-3 rounded-xl bg-slate-100 px-4 ring-teal-brand focus-within:ring-2 dark:bg-zinc-900 dark:ring-teal-400">
          <Search size={18} className="shrink-0 text-slate-500 dark:text-zinc-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={
              subTab === "kelas"
                ? t("Cari nama kelas atau kode kelas", "Search class name or code")
                : t("Cari kelompok atau mata kuliah", "Search study group or course")
            }
            placeholder={
              subTab === "kelas"
                ? t("Cari nama kelas atau kode kelas", "Search class name or code")
                : t("Cari kelompok atau mata kuliah", "Search study group or course")
            }
            className="h-full w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-slate-500 dark:placeholder:text-zinc-400"
          />
        </label>
      </header>

      <div className="px-5 min-[375px]:px-6">
        {/* Underline Sub-tab Switcher matching Tugas & Jadwal */}
        <div
          role="tablist"
          className="flex border-b border-slate-200 dark:border-zinc-800"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "kelas"}
            onClick={() => {
              if (subTab !== "kelas") playSound("tap");
              setSubTab("kelas");
            }}
            className={`relative min-h-11 flex-1 cursor-pointer text-sm font-semibold transition-colors ${
              subTab === "kelas" ? accent : muted
            }`}
          >
            {t("Kelas Kuliah", "Classes")} ({academicData.classes.length})
            {subTab === "kelas" && (
              <motion.span
                layoutId="kelas-subtab-underline"
                transition={SPRING_SNAPPY}
                className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-current"
              />
            )}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "kelompok"}
            onClick={() => {
              if (subTab !== "kelompok") playSound("tap");
              setSubTab("kelompok");
            }}
            className={`relative min-h-11 flex-1 cursor-pointer text-sm font-semibold transition-colors ${
              subTab === "kelompok" ? accent : muted
            }`}
          >
            {t("Kelompok Tugas", "Study Groups")} ({academicData.groups.length})
            {subTab === "kelompok" && (
              <motion.span
                layoutId="kelas-subtab-underline"
                transition={SPRING_SNAPPY}
                className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-current"
              />
            )}
          </button>
        </div>

        {/* ---------- SUB-TAB 1: KELAS KULIAH ---------- */}
        {subTab === "kelas" && (
          <div className="pt-2">
            {filteredClasses.length === 0 ? (
              hasQuery ? (
                <section className="py-10 text-center">
                  <h2 className="text-base font-bold">
                    {t("Tidak ada kelas yang cocok", "No matching classes")}
                  </h2>
                  <p className={`mt-1.5 text-sm ${muted}`}>
                    {t(
                      "Coba kata kunci nama kelas atau kode lain.",
                      "Try another class name or code."
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    className={`mt-4 text-sm font-semibold hover:underline cursor-pointer ${accent}`}
                  >
                    {t("Reset pencarian", "Clear search")}
                  </button>
                </section>
              ) : (
                <section className="py-9 text-center space-y-4">
                  <div>
                    <h2 className="text-lg font-bold">
                      {t("Belum tergabung di kelas", "Not in any class yet")}
                    </h2>
                    <p className={`mt-1.5 text-sm ${muted}`}>
                      {t(
                        "Masukkan Kode Kelas untuk menyinkronkan jadwal & tugas otomatis, atau buat kelas baru sebagai Admin.",
                        "Enter a Class Code to sync schedules & assignments automatically, or create a new class as Admin."
                      )}
                    </p>
                  </div>

                  <div className="flex flex-col gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => openJoinSheet()}
                      className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-teal-brand hover:bg-[#0D655E] text-white text-sm font-semibold cursor-pointer"
                    >
                      <KeyRound size={17} />
                      {t("Gabung dengan Kode Kelas", "Join with Class Code")}
                    </button>
                    <button
                      type="button"
                      onClick={openCreateSheet}
                      className={`flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold hover:underline cursor-pointer ${accent}`}
                    >
                      <Shield size={16} />
                      {t("Buat Kelas Baru (Admin)", "Create New Class (Admin)")}
                    </button>
                  </div>
                </section>
              )
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-zinc-800">
                {filteredClasses.map((cls) => {
                  const taskCount = academicData.tasks.filter(
                    (item) => item.sourceClassCode === cls.code
                  ).length;
                  const schCount = academicData.schedules.filter(
                    (s) => s.sourceClassCode === cls.code
                  ).length;
                  const annCount =
                    classRegistry[cls.code]?.announcements?.length || 0;
                  const liveMemberCount =
                    classRegistry[cls.code]?.memberCount ?? cls.memberCount;

                  return (
                    <button
                      key={cls.id}
                      type="button"
                      onClick={() => openClassDetail(cls.code)}
                      className="group flex w-full items-center justify-between gap-3 py-4 text-left cursor-pointer"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[15px] font-semibold text-slate-900 dark:text-zinc-50 group-hover:underline truncate">
                            {cls.name}
                          </span>
                          <span
                            className={`shrink-0 rounded-md bg-slate-100 dark:bg-zinc-900 px-2 py-0.5 font-mono text-[11px] font-bold ${accent}`}
                          >
                            {cls.code}
                          </span>
                        </div>
                        <p className={`mt-1 text-[13px] ${muted}`}>
                          {liveMemberCount} {t("anggota", "members")} · {schCount}{" "}
                          {t("jadwal", "classes")} · {taskCount}{" "}
                          {t("tugas", "tasks")}
                          {annCount > 0
                            ? ` · ${annCount} ${t("info", "notices")}`
                            : ""}
                        </p>
                        <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-zinc-400">
                          <span
                            className={`size-1.5 rounded-full ${
                              cls.role === "admin"
                                ? "bg-teal-brand dark:bg-teal-400"
                                : "bg-slate-400 dark:bg-zinc-500"
                            }`}
                          />
                          {cls.role === "admin"
                            ? t("Admin Kelas", "Class Admin")
                            : t("Anggota · Tersinkron", "Member · Synced")}
                        </p>
                      </div>
                      <ChevronRight size={18} className={`shrink-0 ${muted}`} />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ---------- SUB-TAB 2: KELOMPOK TUGAS ---------- */}
        {subTab === "kelompok" && (
          <div className="pt-2">
            {filteredGroups.length === 0 ? (
              hasQuery ? (
                <section className="py-10 text-center">
                  <h2 className="text-base font-bold">
                    {t("Tidak ada kelompok yang cocok", "No matching study groups")}
                  </h2>
                  <p className={`mt-1.5 text-sm ${muted}`}>
                    {t(
                      "Coba kata kunci nama kelompok atau mata kuliah lain.",
                      "Try another group name or course."
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    className={`mt-4 text-sm font-semibold hover:underline cursor-pointer ${accent}`}
                  >
                    {t("Reset pencarian", "Clear search")}
                  </button>
                </section>
              ) : (
                <section className="py-9 text-center space-y-4">
                  <div>
                    <h2 className="text-lg font-bold">
                      {t("Belum ada kelompok tugas", "No study groups yet")}
                    </h2>
                    <p className={`mt-1.5 text-sm ${muted}`}>
                      {t(
                        "Buat kelompok tugas untuk memantau progres presentasi atau proyek bareng teman.",
                        "Create a study group to track presentation or project progress together."
                      )}
                    </p>
                  </div>
                  <div className="flex flex-col gap-2 pt-1">
                    <button
                      type="button"
                      onClick={openAddGroupSheet}
                      className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-teal-brand hover:bg-[#0D655E] text-white text-sm font-semibold cursor-pointer"
                    >
                      <Plus size={18} />
                      {t("Buat Kelompok Tugas", "Create Study Group")}
                    </button>
                    <button
                      type="button"
                      onClick={() => openJoinGroupSheet()}
                      className={`flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold hover:underline cursor-pointer ${accent}`}
                    >
                      <KeyRound size={16} />
                      {t("Gabung dengan Kode Kelompok", "Join with Group Code")}
                    </button>
                  </div>
                </section>
              )
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-zinc-800">
                {filteredGroups.map((grp) => {
                  const liveMemberCount =
                    (grp.code && groupRegistry[grp.code]?.memberCount) ||
                    grp.memberCount;
                  const extraMembers = Math.max(0, liveMemberCount - 1);
                  const totalSub = grp.subtasks?.length || 0;
                  const doneSub =
                    grp.subtasks?.filter((s) => s.done).length || 0;
                  return (
                    <button
                      key={grp.id}
                      type="button"
                      onClick={() => openGroupDetail(grp.id)}
                      className="group block w-full py-4 text-left cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="text-[15px] font-semibold text-slate-900 dark:text-zinc-50 group-hover:underline truncate">
                              {grp.name}
                            </p>
                            {grp.code && (
                              <span
                                className={`shrink-0 rounded-md bg-slate-100 dark:bg-zinc-900 px-2 py-0.5 font-mono text-[11px] font-bold ${accent}`}
                              >
                                {grp.code}
                              </span>
                            )}
                          </div>
                          <p className={`mt-0.5 text-[13px] truncate ${muted}`}>
                            {grp.course} · {liveMemberCount}{" "}
                            {t("anggota", "members")}
                            {totalSub > 0
                              ? ` · ${doneSub}/${totalSub} ${t("sub-tugas", "subtasks")}`
                              : ""}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 text-sm font-bold tabular-nums ${accent}`}
                        >
                          {grp.progress}%
                        </span>
                      </div>

                      <div className="mt-3 flex items-center gap-3">
                        <div className="flex items-center -space-x-1.5 shrink-0">
                          <span className="grid size-6 place-items-center rounded-full bg-amber-brand text-[10px] font-bold text-zinc-950 ring-2 ring-white dark:ring-[#09090B]">
                            {userInitial}
                          </span>
                          {extraMembers > 0 && (
                            <span className="grid h-6 min-w-6 px-1.5 place-items-center rounded-full bg-slate-100 dark:bg-zinc-800 text-[10px] font-bold text-slate-600 dark:text-zinc-300 ring-2 ring-white dark:ring-[#09090B] tabular-nums">
                              +{extraMembers}
                            </span>
                          )}
                        </div>
                        <div className="h-1.5 flex-1 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-teal-brand dark:bg-teal-400 transition-all"
                            style={{ width: `${grp.progress}%` }}
                          />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ---------- MODAL: MENU TAMBAH (+) ---------- */}
      <BottomSheet
        open={showActionMenu}
        onClose={() => setShowActionMenu(false)}
        title={t("Tambah di Kelas", "Add to Classes")}
      >
        <div className="divide-y divide-slate-200 dark:divide-zinc-800">
          <button
            type="button"
            onClick={() => openJoinSheet()}
            className={menuRow}
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-teal-50 dark:bg-teal-400/10">
              <KeyRound size={18} className={accent} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">
                {t("Gabung dengan Kode Kelas", "Join with Class Code")}
              </span>
              <span className={`block text-xs ${muted}`}>
                {t(
                  "Sinkronkan jadwal, tugas & pengumuman kelas",
                  "Sync class schedules, tasks & announcements"
                )}
              </span>
            </span>
            <ChevronRight size={17} className={muted} />
          </button>

          <button
            type="button"
            onClick={openCreateSheet}
            className={menuRow}
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-slate-100 dark:bg-zinc-800">
              <Shield size={18} className={accent} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">
                {t("Buat Kelas Baru (Admin)", "Create New Class (Admin)")}
              </span>
              <span className={`block text-xs ${muted}`}>
                {t(
                  "Kelola jadwal, tugas & info untuk satu kelas",
                  "Manage schedules, tasks & notices for a class"
                )}
              </span>
            </span>
            <ChevronRight size={17} className={muted} />
          </button>

          <button
            type="button"
            onClick={openAddGroupSheet}
            className={menuRow}
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-slate-100 dark:bg-zinc-800">
              <Users size={18} className={accent} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">
                {t("Buat Kelompok Tugas", "Create Study Group")}
              </span>
              <span className={`block text-xs ${muted}`}>
                {t(
                  "Checklist sub-tugas, link dokumen & kode kelompok",
                  "Subtask checklist, workspace link & group code"
                )}
              </span>
            </span>
            <ChevronRight size={17} className={muted} />
          </button>

          <button
            type="button"
            onClick={() => openJoinGroupSheet()}
            className={menuRow}
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-slate-100 dark:bg-zinc-800">
              <KeyRound size={18} className={accent} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">
                {t("Gabung dengan Kode Kelompok", "Join with Group Code")}
              </span>
              <span className={`block text-xs ${muted}`}>
                {t(
                  "Sinkronkan progres & pembagian tugas kelompok",
                  "Sync group progress & subtask assignments"
                )}
              </span>
            </span>
            <ChevronRight size={17} className={muted} />
          </button>
        </div>
      </BottomSheet>

      {/* ---------- MODAL: DASHBOARD ADMIN / DETAIL KELAS ---------- */}
      <BottomSheet
        open={Boolean(selectedClass)}
        onClose={() => {
          setSelectedClassCode(null);
          resetAdminFormStates();
        }}
        title={selectedClass?.name || t("Detail Kelas", "Class Detail")}
        badge={
          selectedClass?.role === "admin"
            ? `${t("Admin Kelas", "Class Admin")} · ${selectedClass.code}`
            : `${t("Anggota", "Member")} · ${selectedClass?.code}`
        }
      >
        {selectedClass && (
          <div className="space-y-4">
            {/* Code Copy Box + Optional Admin Rename */}
            <div className="rounded-xl bg-slate-100 dark:bg-zinc-900 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    {t("Kode Kelas", "Class Code")}
                  </p>
                  <p className={`text-base font-mono font-extrabold ${accent}`}>
                    {selectedClass.code}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {selectedClass.role === "admin" && (
                    <button
                      type="button"
                      onClick={() => {
                        setRenameClassInput(selectedClass.name);
                        setRenamingClass((v) => !v);
                      }}
                      aria-label={t("Ubah nama kelas", "Edit class name")}
                      title={t("Ubah nama kelas", "Edit class name")}
                      className="grid size-9 place-items-center rounded-full bg-white dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 shadow-2xs cursor-pointer"
                    >
                      <Pencil size={14} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleCopyCode(selectedClass.code)}
                    className="h-9 px-3.5 rounded-full bg-white dark:bg-zinc-800 text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
                  >
                    {copiedCode ? (
                      <>
                        <Check size={14} className={accent} />{" "}
                        {t("Tersalin", "Copied")}
                      </>
                    ) : (
                      <>
                        <Copy size={14} /> {t("Salin Kode", "Copy Code")}
                      </>
                    )}
                  </button>
                </div>
              </div>

              {renamingClass && selectedClass.role === "admin" && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const res = await updateClassNameAsAdmin(
                      selectedClass.code,
                      renameClassInput
                    );
                    if (res.ok) setRenamingClass(false);
                  }}
                  className="flex gap-2 pt-1"
                >
                  <input
                    type="text"
                    required
                    value={renameClassInput}
                    onChange={(e) => setRenameClassInput(e.target.value)}
                    placeholder={t("Nama kelas", "Class name")}
                    className="h-10 flex-1 rounded-xl bg-white dark:bg-zinc-800 px-3 text-xs font-semibold outline-none ring-teal-brand focus:ring-2"
                  />
                  <button
                    type="submit"
                    className="h-10 px-3 rounded-xl bg-teal-brand text-white text-xs font-semibold cursor-pointer"
                  >
                    {t("Simpan", "Save")}
                  </button>
                </form>
              )}
            </div>

            {/* Admin Quick Actions */}
            {selectedClass.role === "admin" && (
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingAnnId(null);
                    setAdmAnnTitle("");
                    setAdmAnnMsg("");
                    setAdmAnnPriority("penting");
                    setAdminMode((m) =>
                      m === "add_announcement" && !editingAnnId
                        ? "overview"
                        : "add_announcement"
                    );
                  }}
                  className={`h-10 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    adminMode === "add_announcement"
                      ? "bg-teal-brand text-white"
                      : "bg-slate-100 text-slate-800 dark:bg-zinc-900 dark:text-zinc-200"
                  }`}
                >
                  <Megaphone size={14} /> {t("+ Info", "+ Notice")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingTaskId(null);
                    setAdmTaskTitle("");
                    setAdmTaskCourse(selectedClass.name);
                    setAdmDescription("");
                    setAdminMode((m) =>
                      m === "add_task" && !editingTaskId
                        ? "overview"
                        : "add_task"
                    );
                  }}
                  className={`h-10 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    adminMode === "add_task"
                      ? "bg-teal-brand text-white"
                      : "bg-slate-100 text-slate-800 dark:bg-zinc-900 dark:text-zinc-200"
                  }`}
                >
                  <FileText size={14} /> {t("+ Tugas", "+ Task")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingSchId(null);
                    setAdmSchCourse("");
                    setAdmSchErr(null);
                    setAdminMode((m) =>
                      m === "add_schedule" && !editingSchId
                        ? "overview"
                        : "add_schedule"
                    );
                  }}
                  className={`h-10 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    adminMode === "add_schedule"
                      ? "bg-teal-brand text-white"
                      : "bg-slate-100 text-slate-800 dark:bg-zinc-900 dark:text-zinc-200"
                  }`}
                >
                  <Calendar size={14} /> {t("+ Jadwal", "+ Class")}
                </button>
              </div>
            )}

            {/* Admin Form: Add / Edit Announcement */}
            {adminMode === "add_announcement" && (
              <form
                onSubmit={handleAdminAddAnnouncement}
                className="rounded-xl border border-slate-200 dark:border-zinc-800 p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <p className={`text-xs font-bold ${accent}`}>
                    {editingAnnId
                      ? t("Edit Pengumuman Kelas", "Edit Class Announcement")
                      : t(
                          "Kirim Pengumuman ke Anggota Kelas",
                          "Post Announcement to Class Members"
                        )}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingAnnId(null);
                      setAdminMode("overview");
                    }}
                    className={`text-xs font-semibold ${muted} cursor-pointer`}
                  >
                    {t("Batal", "Cancel")}
                  </button>
                </div>
                <input
                  type="text"
                  required
                  value={admAnnTitle}
                  onChange={(e) => setAdmAnnTitle(e.target.value)}
                  placeholder={t(
                    "Judul pengumuman (mis. Pindah Ruang Kuliah)",
                    "Announcement title (e.g. Room Change)"
                  )}
                  className={inputCls}
                />
                <textarea
                  rows={3}
                  required
                  value={admAnnMsg}
                  onChange={(e) => setAdmAnnMsg(e.target.value)}
                  placeholder={t(
                    "Tulis detail pengumuman untuk anggota kelas...",
                    "Write announcement details for class members..."
                  )}
                  className="w-full rounded-xl bg-slate-100 p-3 text-sm outline-none ring-teal-brand focus:ring-2 dark:bg-zinc-900 dark:ring-teal-400"
                />
                <div className="flex rounded-xl bg-slate-100 p-1 dark:bg-zinc-900">
                  <button
                    type="button"
                    onClick={() => setAdmAnnPriority("penting")}
                    className={`min-h-9 flex-1 rounded-lg text-xs font-semibold cursor-pointer ${
                      admAnnPriority === "penting"
                        ? "bg-red-600 text-white"
                        : "text-slate-600 dark:text-zinc-300"
                    }`}
                  >
                    {t("Penting", "Important")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdmAnnPriority("info")}
                    className={`min-h-9 flex-1 rounded-lg text-xs font-semibold cursor-pointer ${
                      admAnnPriority === "info"
                        ? "bg-teal-brand text-white"
                        : "text-slate-600 dark:text-zinc-300"
                    }`}
                  >
                    {t("Info Biasa", "General Info")}
                  </button>
                </div>
                <button
                  type="submit"
                  className="h-11 w-full rounded-xl bg-teal-brand hover:bg-[#0D655E] text-white text-sm font-semibold cursor-pointer"
                >
                  {editingAnnId
                    ? t("Simpan Perubahan", "Save Changes")
                    : t("Kirim Pengumuman", "Send Announcement")}
                </button>
              </form>
            )}

            {/* Admin Form: Add / Edit Task */}
            {adminMode === "add_task" && (
              <form
                onSubmit={handleAdminAddTask}
                className="rounded-xl border border-slate-200 dark:border-zinc-800 p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <p className={`text-xs font-bold ${accent}`}>
                    {editingTaskId
                      ? t(
                          "Edit Tugas Kelas (Sinkron Semua Anggota)",
                          "Edit Class Task (Syncs to All Members)"
                        )
                      : t(
                          "Publikasikan Tugas ke Semua Anggota",
                          "Publish Task to All Members"
                        )}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTaskId(null);
                      setAdminMode("overview");
                    }}
                    className={`text-xs font-semibold ${muted} cursor-pointer`}
                  >
                    {t("Batal", "Cancel")}
                  </button>
                </div>
                <input
                  type="text"
                  required
                  value={admTaskTitle}
                  onChange={(e) => setAdmTaskTitle(e.target.value)}
                  placeholder={t(
                    "Judul tugas (mis. Studi Kasus Bab 4)",
                    "Task title (e.g. Chapter 4 Case Study)"
                  )}
                  className={inputCls}
                />
                <input
                  type="text"
                  required
                  value={admTaskCourse}
                  onChange={(e) => setAdmTaskCourse(e.target.value)}
                  placeholder={t("Mata kuliah", "Course")}
                  className={inputCls}
                />
                <input
                  type="datetime-local"
                  required
                  value={admTaskDeadline}
                  onChange={(e) => setAdmTaskDeadline(e.target.value)}
                  className={inputCls}
                />
                <textarea
                  rows={3}
                  value={admDescription}
                  onChange={(event) => setAdmDescription(event.target.value)}
                  aria-label={t("Deskripsi tugas", "Task description")}
                  placeholder={t(
                    "Instruksi untuk seluruh anggota kelas (opsional)",
                    "Instructions for all class members (optional)"
                  )}
                  className="w-full rounded-xl bg-slate-100 p-3 text-sm outline-none ring-teal-brand focus:ring-2 dark:bg-zinc-900 dark:ring-teal-400"
                />
                <button
                  type="submit"
                  className="h-11 w-full rounded-xl bg-teal-brand hover:bg-[#0D655E] text-white text-sm font-semibold cursor-pointer"
                >
                  {editingTaskId
                    ? t("Simpan Perubahan Tugas", "Save Task Changes")
                    : t("Simpan & Sinkronkan Tugas", "Save & Sync Task")}
                </button>
              </form>
            )}

            {/* Admin Form: Add / Edit Schedule */}
            {adminMode === "add_schedule" && (
              <form
                onSubmit={handleAdminAddSchedule}
                className="rounded-xl border border-slate-200 dark:border-zinc-800 p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <p className={`text-xs font-bold ${accent}`}>
                    {editingSchId
                      ? t(
                          "Edit Jadwal Kelas (Sinkron Semua Anggota)",
                          "Edit Class Schedule (Syncs to All Members)"
                        )
                      : t(
                          "Publikasikan Jadwal ke Semua Anggota",
                          "Publish Schedule to All Members"
                        )}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingSchId(null);
                      setAdminMode("overview");
                    }}
                    className={`text-xs font-semibold ${muted} cursor-pointer`}
                  >
                    {t("Batal", "Cancel")}
                  </button>
                </div>
                <input
                  type="text"
                  required
                  value={admSchCourse}
                  onChange={(e) => setAdmSchCourse(e.target.value)}
                  placeholder={t("Nama mata kuliah", "Course name")}
                  className={inputCls}
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={admSchDay}
                    onChange={(e) => setAdmSchDay(e.target.value as DayName)}
                    className={inputCls}
                  >
                    {WEEKDAYS.map((d) => (
                      <option key={d} value={d}>
                        {getDayLabel(d, language)}
                      </option>
                    ))}
                  </select>
                  <select
                    value={admSchType}
                    onChange={(e) =>
                      setAdmSchType(e.target.value as ScheduleItem["type"])
                    }
                    className={inputCls}
                  >
                    <option value="Kuliah">
                      {getScheduleTypeLabel("Kuliah", language)}
                    </option>
                    <option value="Praktikum">
                      {getScheduleTypeLabel("Praktikum", language)}
                    </option>
                    <option value="Kegiatan">
                      {getScheduleTypeLabel("Kegiatan", language)}
                    </option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="time"
                    value={admSchStart}
                    onChange={(e) => {
                      setAdmSchStart(e.target.value);
                      setAdmSchErr(null);
                    }}
                    className={inputCls}
                  />
                  <input
                    type="time"
                    value={admSchEnd}
                    onChange={(e) => {
                      setAdmSchEnd(e.target.value);
                      setAdmSchErr(null);
                    }}
                    className={inputCls}
                  />
                </div>
                {admSchErr && (
                  <p className="text-xs font-semibold text-red-600 dark:text-red-400">
                    {admSchErr}
                  </p>
                )}
                <input
                  type="text"
                  value={admSchRoom}
                  onChange={(e) => setAdmSchRoom(e.target.value)}
                  placeholder={t("Ruangan (mis. Ruang B-101)", "Room (e.g. Room B-101)")}
                  className={inputCls}
                />
                <button
                  type="submit"
                  className="h-11 w-full rounded-xl bg-teal-brand hover:bg-[#0D655E] text-white text-sm font-semibold cursor-pointer"
                >
                  {editingSchId
                    ? t("Simpan Perubahan Jadwal", "Save Schedule Changes")
                    : t("Simpan & Sinkronkan Jadwal", "Save & Sync Schedule")}
                </button>
              </form>
            )}

            {/* Admin 2-Step Item Deletion Confirmation */}
            {confirmAdminDelete && selectedClass.role === "admin" && (
              <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-3 space-y-2">
                <p className="text-xs font-semibold text-red-700 dark:text-red-300">
                  {t(
                    `Hapus "${confirmAdminDelete.label}" untuk seluruh anggota kelas ini?`,
                    `Delete "${confirmAdminDelete.label}" for all members of this class?`
                  )}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmAdminDelete(null)}
                    className="h-9 flex-1 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-xs font-semibold cursor-pointer"
                  >
                    {t("Batal", "Cancel")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (confirmAdminDelete.kind === "ann") {
                        deleteClassAnnouncementAsAdmin(
                          selectedClass.code,
                          confirmAdminDelete.id
                        );
                      } else if (confirmAdminDelete.kind === "task") {
                        deleteClassTaskAsAdmin(
                          selectedClass.code,
                          confirmAdminDelete.id
                        );
                      } else {
                        deleteClassScheduleAsAdmin(
                          selectedClass.code,
                          confirmAdminDelete.id
                        );
                      }
                      setConfirmAdminDelete(null);
                    }}
                    className="h-9 flex-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    {t("Ya, Hapus", "Yes, Delete")}
                  </button>
                </div>
              </div>
            )}

            {/* Synced Summary */}
            <div className="space-y-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-2">
                  {t("Pengumuman Kelas", "Announcements")} ({classAnnouncements.length})
                </p>
                {classAnnouncements.length === 0 ? (
                  <p className={`text-xs ${muted}`}>
                    {t(
                      "Belum ada pengumuman dari Admin kelas.",
                      "No announcements from the class admin yet."
                    )}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {classAnnouncements.map((ann) => (
                      <div
                        key={ann.id}
                        className="rounded-xl bg-slate-100 dark:bg-zinc-900 px-3.5 py-2.5 text-xs space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-bold text-slate-900 dark:text-zinc-100">
                            {ann.title}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                ann.priority === "penting"
                                  ? "bg-red-500/15 text-red-600 dark:text-red-400"
                                  : "bg-teal-brand/10 text-teal-brand dark:text-teal-400"
                              }`}
                            >
                              {ann.priority === "penting"
                                ? t("Penting", "Important")
                                : t("Info", "Info")}
                            </span>
                            {selectedClass.role === "admin" && (
                              <>
                                <button
                                  type="button"
                                  aria-label={t("Edit pengumuman", "Edit announcement")}
                                  onClick={() => {
                                    setEditingAnnId(ann.id);
                                    setAdmAnnTitle(ann.title);
                                    setAdmAnnMsg(ann.message);
                                    setAdmAnnPriority(ann.priority);
                                    setAdminMode("add_announcement");
                                  }}
                                  className="grid size-6 place-items-center rounded-md hover:bg-slate-200 dark:hover:bg-zinc-800 text-slate-500 cursor-pointer"
                                >
                                  <Pencil size={12} />
                                </button>
                                <button
                                  type="button"
                                  aria-label={t("Hapus pengumuman", "Delete announcement")}
                                  onClick={() =>
                                    setConfirmAdminDelete({
                                      kind: "ann",
                                      id: ann.id,
                                      label: ann.title,
                                    })
                                  }
                                  className="grid size-6 place-items-center rounded-md hover:bg-red-500/15 text-red-600 dark:text-red-400 cursor-pointer"
                                >
                                  <Trash2 size={12} />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                        <p className={`text-xs leading-relaxed ${muted}`}>
                          {ann.message}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-1.5">
                  {t("Tugas Tersinkron", "Synced Tasks")} ({classTasks.length})
                </p>
                {classTasks.length === 0 ? (
                  <p className={`text-xs ${muted}`}>
                    {t("Belum ada tugas di kelas ini.", "No tasks in this class yet.")}
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-zinc-800">
                    {classTasks.map((task) => (
                      <div
                        key={task.id}
                        className="flex min-h-11 items-center gap-1.5 py-1.5"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedClassCode(null);
                            resetAdminFormStates();
                            onOpenTask(task.id);
                          }}
                          className="flex flex-1 min-w-0 items-center justify-between gap-2 py-1 text-left text-xs cursor-pointer group"
                        >
                          <span className="font-semibold text-sm group-hover:underline truncate">
                            {task.title}
                          </span>
                          <span className={`shrink-0 text-xs font-medium ${muted}`}>
                            {
                              formatDeadlineRelative(
                                task.deadline,
                                timeFormat,
                                language
                              ).label
                            }
                          </span>
                        </button>
                        {selectedClass.role === "admin" && (
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              aria-label={t("Edit tugas kelas", "Edit class task")}
                              onClick={() => {
                                setEditingTaskId(task.id);
                                setAdmTaskTitle(task.title);
                                setAdmTaskCourse(task.course);
                                setAdmTaskDeadline(
                                  toLocalDatetimeInput(task.deadline)
                                );
                                setAdmDescription(task.description || "");
                                setAdminMode("add_task");
                              }}
                              className="grid size-8 place-items-center rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-500 cursor-pointer"
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              type="button"
                              aria-label={t("Hapus tugas kelas", "Delete class task")}
                              onClick={() =>
                                setConfirmAdminDelete({
                                  kind: "task",
                                  id: task.id,
                                  label: task.title,
                                })
                              }
                              className="grid size-8 place-items-center rounded-lg hover:bg-red-500/15 text-red-600 dark:text-red-400 cursor-pointer"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-1.5">
                  {t("Jadwal Tersinkron", "Synced Schedules")} ({classSchedules.length})
                </p>
                {classSchedules.length === 0 ? (
                  <p className={`text-xs ${muted}`}>
                    {t("Belum ada jadwal di kelas ini.", "No schedules in this class yet.")}
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-zinc-800">
                    {classSchedules.map((s) => (
                      <div
                        key={s.id}
                        className="flex min-h-11 items-center gap-1.5 py-1.5"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            const targetDate =
                              nextDate(s, localDate()) || localDate();
                            setSelectedClassCode(null);
                            resetAdminFormStates();
                            onSchedule?.("classes", targetDate);
                          }}
                          className="group flex flex-1 min-w-0 items-center justify-between gap-2 py-1 text-left text-xs cursor-pointer"
                        >
                          <span className="font-semibold text-sm group-hover:underline truncate">
                            {s.course}
                          </span>
                          <span className={`shrink-0 inline-flex items-center gap-1 text-xs tabular-nums ${muted}`}>
                            {getDayLabel(s.day, language)},{" "}
                            {formatClockTime(s.startTime, timeFormat)}
                            <ChevronRight size={14} />
                          </span>
                        </button>
                        {selectedClass.role === "admin" && (
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              aria-label={t("Edit jadwal kelas", "Edit class schedule")}
                              onClick={() => {
                                setEditingSchId(s.id);
                                setAdmSchCourse(s.course);
                                setAdmSchDay(s.day);
                                setAdmSchStart(s.startTime);
                                setAdmSchEnd(s.endTime);
                                setAdmSchRoom(s.room);
                                setAdmSchType(s.type);
                                setAdmSchErr(null);
                                setAdminMode("add_schedule");
                              }}
                              className="grid size-8 place-items-center rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-500 cursor-pointer"
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              type="button"
                              aria-label={t("Hapus jadwal kelas", "Delete class schedule")}
                              onClick={() =>
                                setConfirmAdminDelete({
                                  kind: "sch",
                                  id: s.id,
                                  label: s.course,
                                })
                              }
                              className="grid size-8 place-items-center rounded-lg hover:bg-red-500/15 text-red-600 dark:text-red-400 cursor-pointer"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Class Members List & Admin Management */}
            <MembersSection
              variant="class"
              members={classMembers}
              loading={loadingClassMembers}
              totalCount={selectedClassMemberCount}
              currentUserId={currentUser?.id}
              canManage={selectedClass.role === "admin"}
              language={language}
              onToggleRole={async (member) => {
                const nextRole = member.role === "admin" ? "member" : "admin";
                const res = await setClassMemberRoleAsAdmin(
                  selectedClass.code,
                  member.userId,
                  nextRole
                );
                if (res.ok) {
                  setClassMembers((prev) =>
                    prev.map((m) =>
                      m.userId === member.userId ? { ...m, role: nextRole } : m
                    )
                  );
                }
                return res;
              }}
              onRemoveMember={async (member) => {
                const res = await removeClassMemberAsAdmin(
                  selectedClass.code,
                  member.userId
                );
                if (res.ok) {
                  setClassMembers((prev) =>
                    prev.filter((m) => m.userId !== member.userId)
                  );
                }
                return res;
              }}
            />

            <p className={`text-xs leading-relaxed ${muted}`}>
              {t(
                "Status pengerjaan tugas tetap personal di akun masing-masing anggota.",
                "Task completion status remains private to each member's account."
              )}
            </p>

            {/* 2-Step Confirmation before Leaving Class */}
            {confirmLeaveClass ? (
              <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-3.5 space-y-2.5">
                <p className="text-xs font-semibold leading-relaxed text-red-700 dark:text-red-300">
                  {selectedClass.role === "admin"
                    ? (classRegistry[selectedClass.code]?.memberCount ??
                        selectedClass.memberCount) <= 1
                      ? t(
                          `Kamu adalah satu-satunya anggota & Admin di ${selectedClass.name}. Keluar dari kelas ini akan menghapus kelas serta jadwal/tugas tersinkron dari akunmu.`,
                          `You are the sole member & Admin of ${selectedClass.name}. Leaving will delete this class and remove its synced schedules/tasks from your account.`
                        )
                      : t(
                          `Kamu adalah Admin ${selectedClass.name}. Jika keluar, jadwal & tugas kelas ini akan dihapus dari akunmu (kamu tetap bisa bergabung kembali lewat kode ${selectedClass.code}).`,
                          `You are the Admin of ${selectedClass.name}. Leaving removes synced schedules & tasks from your account (you can rejoin anytime with code ${selectedClass.code}).`
                        )
                    : t(
                        `Yakin ingin keluar dari ${selectedClass.name}? Jadwal dan tugas yang tersinkron dari kelas ini juga akan dihapus dari akunmu.`,
                        `Leave ${selectedClass.name}? Schedules and tasks synced from this class will also be removed from your account.`
                      )}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmLeaveClass(false)}
                    className="h-10 flex-1 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-xs font-semibold cursor-pointer"
                  >
                    {t("Batal", "Cancel")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      leaveClassRoom(selectedClass.code);
                      setSelectedClassCode(null);
                      setConfirmLeaveClass(false);
                    }}
                    className="h-10 flex-1 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    {t("Ya, Keluar", "Yes, Leave")}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmLeaveClass(true)}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-red-500/10 text-sm font-semibold text-red-600 hover:bg-red-500/15 dark:text-red-400 cursor-pointer"
              >
                <LogOut size={16} />
                {t("Keluar dari Kelas", "Leave Class")}
              </button>
            )}
          </div>
        )}
      </BottomSheet>

      {/* ---------- MODAL: BUAT KELAS (ADMIN) ---------- */}
      <BottomSheet
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title={t("Buat Kelas Baru", "Create New Class")}
        badge={t("Kamu Menjadi Admin Kelas", "You Become Class Admin")}
      >
        <form onSubmit={handleCreateClass} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              {t("Nama Kelas", "Class Name")}
            </label>
            <input
              type="text"
              required
              value={newClassName}
              onChange={(e) => setNewClassName(e.target.value)}
              placeholder={t(
                "Mis. Sistem Informasi 2026 A",
                "e.g. Information Systems 2026 A"
              )}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              {t("Kode Unik Kelas", "Unique Class Code")}
            </label>
            <input
              type="text"
              required
              value={newClassCode}
              onChange={(e) => setNewClassCode(e.target.value.toUpperCase())}
              placeholder={t("Mis. SI-26A", "e.g. SI-26A")}
              className={`${inputCls} font-mono uppercase`}
            />
          </div>
          {createErr && (
            <p className="text-xs font-semibold text-red-600 dark:text-red-400">
              {createErr}
            </p>
          )}
          <button
            type="submit"
            className="h-11 w-full rounded-xl bg-teal-brand hover:bg-[#0D655E] text-white font-semibold text-sm cursor-pointer"
          >
            {t("Buat Kelas & Jadi Admin", "Create Class as Admin")}
          </button>
        </form>
      </BottomSheet>

      {/* ---------- MODAL: GABUNG KODE KELAS ---------- */}
      <BottomSheet
        open={showJoinModal}
        onClose={() => setShowJoinModal(false)}
        origin="top-right"
        title={t("Gabung Kelas via Kode", "Join Class by Code")}
        badge={t(
          "Sinkron Jadwal & Tugas Otomatis",
          "Auto-Sync Schedules & Tasks"
        )}
      >
        <form onSubmit={handleJoinClass} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              {t("Masukkan Kode Kelas", "Enter Class Code")}
            </label>
            <input
              type="text"
              required
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder={t("Contoh: BISDIG-26A", "Example: BISDIG-26A")}
              className={`${inputCls} font-mono uppercase tracking-wider`}
            />
          </div>

          {joinMsg && (
            <div
              className={`rounded-xl p-3 text-xs font-semibold space-y-2.5 ${
                joinMsg.type === "ok"
                  ? "bg-teal-50 dark:bg-teal-400/10 text-teal-brand dark:text-teal-400"
                  : "bg-red-500/10 text-red-600 dark:text-red-400"
              }`}
            >
              <div className="flex items-center gap-2">
                {joinMsg.type === "ok" && (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                )}
                <span>{joinMsg.text}</span>
              </div>
              {joinMsg.type === "ok" && joinMsg.joinedCode && (
                <button
                  type="button"
                  onClick={() => {
                    const code = joinMsg.joinedCode!;
                    setShowJoinModal(false);
                    openClassDetail(code);
                  }}
                  className="h-9 w-full rounded-lg bg-teal-brand text-white text-xs font-semibold cursor-pointer"
                >
                  {t("Buka Kelas Sekarang →", "Open Class Now →")}
                </button>
              )}
            </div>
          )}

          <button
            type="submit"
            className="h-11 w-full rounded-xl bg-teal-brand hover:bg-[#0D655E] text-white font-semibold text-sm cursor-pointer"
          >
            {t("Gabung Kelas", "Join Class")}
          </button>
        </form>
      </BottomSheet>

      {/* ---------- MODAL: TAMBAH KELOMPOK TUGAS ---------- */}
      <BottomSheet
        open={showAddGroupModal}
        onClose={() => setShowAddGroupModal(false)}
        title={t("Buat Kelompok Tugas", "Create Study Group")}
        badge={t("Kode Otomatis & Checklist Sub-tugas", "Auto Code & Subtask Checklist")}
      >
        <form onSubmit={handleAddGroup} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              {t("Nama Kelompok", "Group Name")}
            </label>
            <input
              type="text"
              required
              value={grpName}
              onChange={(e) => setGrpName(e.target.value)}
              placeholder={t(
                "Mis. Kelompok 3 · Presentasi Riset",
                "e.g. Group 3 · Research Presentation"
              )}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              {t("Mata Kuliah", "Course")}
            </label>
            <input
              type="text"
              required
              value={grpCourse}
              onChange={(e) => setGrpCourse(e.target.value)}
              placeholder={t(
                "Mis. Metodologi Penelitian",
                "e.g. Research Methodology"
              )}
              className={inputCls}
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {t("Jumlah Anggota", "Member Count")}
              </label>
              <input
                type="number"
                min={2}
                max={15}
                value={grpMembers}
                onChange={(e) => setGrpMembers(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {t("Kode (opsional)", "Code (optional)")}
              </label>
              <input
                type="text"
                value={grpCodeInput}
                onChange={(e) => setGrpCodeInput(e.target.value.toUpperCase())}
                placeholder={t("Otomatis", "Auto")}
                className={`${inputCls} font-mono uppercase`}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              {t(
                "Tautan Dokumen Kerja (opsional)",
                "Workspace Link (optional)"
              )}
            </label>
            <input
              type="url"
              value={grpUrlInput}
              onChange={(e) => setGrpUrlInput(e.target.value)}
              placeholder="https://docs.google.com / figma.com"
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              {t("Catatan Kelompok (opsional)", "Group Notes (optional)")}
            </label>
            <textarea
              rows={2}
              value={grpNotesInput}
              onChange={(e) => setGrpNotesInput(e.target.value)}
              placeholder={t(
                "Target pengumpulan atau pembagian peran singkat",
                "Submission target or brief role notes"
              )}
              className="w-full rounded-xl bg-slate-100 p-3 text-sm outline-none ring-teal-brand focus:ring-2 dark:bg-zinc-900 dark:ring-teal-400"
            />
          </div>
          {grpCreateErr && (
            <p className="text-xs font-semibold text-red-600 dark:text-red-400">
              {grpCreateErr}
            </p>
          )}
          <button
            type="submit"
            className="h-11 w-full rounded-xl bg-teal-brand hover:bg-[#0D655E] text-white font-semibold text-sm cursor-pointer"
          >
            {t("Buat Kelompok", "Create Group")}
          </button>
        </form>
      </BottomSheet>

      {/* ---------- MODAL: GABUNG KODE KELOMPOK ---------- */}
      <BottomSheet
        open={showJoinGroupModal}
        onClose={() => setShowJoinGroupModal(false)}
        title={t("Gabung Kelompok via Kode", "Join Group by Code")}
        badge={t("Sinkron Sub-tugas & Progres", "Sync Subtasks & Progress")}
      >
        <form onSubmit={handleJoinGroup} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              {t("Masukkan Kode Kelompok", "Enter Group Code")}
            </label>
            <input
              type="text"
              required
              value={joinGroupCode}
              onChange={(e) => setJoinGroupCode(e.target.value.toUpperCase())}
              placeholder={t("Contoh: GRP-BMC4", "Example: GRP-BMC4")}
              className={`${inputCls} font-mono uppercase tracking-wider`}
            />
          </div>

          {joinGroupMsg && (
            <div
              className={`rounded-xl p-3 text-xs font-semibold space-y-2.5 ${
                joinGroupMsg.type === "ok"
                  ? "bg-teal-50 dark:bg-teal-400/10 text-teal-brand dark:text-teal-400"
                  : "bg-red-500/10 text-red-600 dark:text-red-400"
              }`}
            >
              <div className="flex items-center gap-2">
                {joinGroupMsg.type === "ok" && (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                )}
                <span>{joinGroupMsg.text}</span>
              </div>
              {joinGroupMsg.type === "ok" && joinGroupMsg.joinedGroupId && (
                <button
                  type="button"
                  onClick={() => {
                    const gid = joinGroupMsg.joinedGroupId!;
                    setShowJoinGroupModal(false);
                    openGroupDetail(gid);
                  }}
                  className="h-9 w-full rounded-lg bg-teal-brand text-white text-xs font-semibold cursor-pointer"
                >
                  {t("Buka Kelompok Sekarang →", "Open Group Now →")}
                </button>
              )}
            </div>
          )}

          <button
            type="submit"
            className="h-11 w-full rounded-xl bg-teal-brand hover:bg-[#0D655E] text-white font-semibold text-sm cursor-pointer"
          >
            {t("Gabung Kelompok", "Join Group")}
          </button>
        </form>
      </BottomSheet>

      {/* ---------- MODAL: DETAIL & PROGRES KELOMPOK ---------- */}
      <BottomSheet
        open={Boolean(selectedGroup)}
        onClose={() => {
          setSelectedGroupId(null);
          setEditingGroup(false);
          setConfirmDeleteGroup(false);
        }}
        title={selectedGroup?.name || t("Detail Kelompok", "Group Detail")}
        badge={
          selectedGroup
            ? `${selectedGroup.course} · ${
                (selectedGroup.code &&
                  groupRegistry[selectedGroup.code]?.memberCount) ||
                selectedGroup.memberCount
              } ${t("anggota", "members")}`
            : undefined
        }
      >
        {selectedGroup && (
          <div className="space-y-4">
            {/* Group Code + Edit Button Strip */}
            <div className="rounded-xl bg-slate-100 dark:bg-zinc-900 p-3.5 flex items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  {t("Kode Kelompok", "Group Code")}
                </p>
                <p className={`text-base font-mono font-extrabold ${accent}`}>
                  {selectedGroup.code || "—"}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    if (!editingGroup) {
                      setEditGrpName(selectedGroup.name);
                      setEditGrpCourse(selectedGroup.course);
                      setEditGrpMembers(String(selectedGroup.memberCount));
                      setEditGrpUrl(selectedGroup.workspaceUrl || "");
                      setEditGrpNotes(selectedGroup.notes || "");
                    }
                    setEditingGroup((v) => !v);
                  }}
                  aria-label={t("Edit kelompok", "Edit group")}
                  title={t("Edit kelompok", "Edit group")}
                  className="grid size-9 place-items-center rounded-full bg-white dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 shadow-2xs cursor-pointer"
                >
                  <Pencil size={14} />
                </button>
                {selectedGroup.code && (
                  <button
                    type="button"
                    onClick={() => handleCopyGroupCode(selectedGroup.code!)}
                    className="h-9 px-3.5 rounded-full bg-white dark:bg-zinc-800 text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
                  >
                    {copiedGroupCode ? (
                      <>
                        <Check size={14} className={accent} />{" "}
                        {t("Tersalin", "Copied")}
                      </>
                    ) : (
                      <>
                        <Copy size={14} /> {t("Salin", "Copy")}
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

            {/* Inline Edit Group Form */}
            {editingGroup && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  updateStudyGroup(selectedGroup.id, {
                    name: editGrpName,
                    course: editGrpCourse,
                    memberCount: Number(editGrpMembers) || selectedGroup.memberCount,
                    workspaceUrl: editGrpUrl,
                    notes: editGrpNotes,
                  });
                  setEditingGroup(false);
                }}
                className="rounded-xl border border-slate-200 dark:border-zinc-800 p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <p className={`text-xs font-bold ${accent}`}>
                    {t("Edit Detail Kelompok", "Edit Group Details")}
                  </p>
                  <button
                    type="button"
                    onClick={() => setEditingGroup(false)}
                    className={`text-xs font-semibold ${muted} cursor-pointer`}
                  >
                    {t("Batal", "Cancel")}
                  </button>
                </div>
                <input
                  type="text"
                  required
                  value={editGrpName}
                  onChange={(e) => setEditGrpName(e.target.value)}
                  placeholder={t("Nama kelompok", "Group name")}
                  className={inputCls}
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    required
                    value={editGrpCourse}
                    onChange={(e) => setEditGrpCourse(e.target.value)}
                    placeholder={t("Mata kuliah", "Course")}
                    className={`${inputCls} col-span-2`}
                  />
                  <input
                    type="number"
                    min={2}
                    max={15}
                    value={editGrpMembers}
                    onChange={(e) => setEditGrpMembers(e.target.value)}
                    aria-label={t("Jumlah anggota", "Member count")}
                    className={inputCls}
                  />
                </div>
                <input
                  type="url"
                  value={editGrpUrl}
                  onChange={(e) => setEditGrpUrl(e.target.value)}
                  placeholder={t(
                    "Tautan kerja (Google Docs / Figma / Canva)",
                    "Workspace link (Google Docs / Figma / Canva)"
                  )}
                  className={inputCls}
                />
                <textarea
                  rows={2}
                  value={editGrpNotes}
                  onChange={(e) => setEditGrpNotes(e.target.value)}
                  placeholder={t("Catatan kelompok", "Group notes")}
                  className="w-full rounded-xl bg-slate-100 p-3 text-sm outline-none ring-teal-brand focus:ring-2 dark:bg-zinc-900 dark:ring-teal-400"
                />
                <button
                  type="submit"
                  className="h-10 w-full rounded-xl bg-teal-brand hover:bg-[#0D655E] text-white text-xs font-semibold cursor-pointer"
                >
                  {t("Simpan Perubahan", "Save Changes")}
                </button>
              </form>
            )}

            {/* Workspace Link & Notes */}
            {!editingGroup &&
              (selectedGroup.workspaceUrl || selectedGroup.notes) && (
                <div className="space-y-2">
                  {selectedGroup.notes && (
                    <p className={`text-xs leading-relaxed whitespace-pre-wrap ${muted}`}>
                      {selectedGroup.notes}
                    </p>
                  )}
                  {selectedGroup.workspaceUrl &&
                    /^https?:\/\//i.test(selectedGroup.workspaceUrl) && (
                      <a
                        href={selectedGroup.workspaceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-teal-50 hover:bg-teal-100 dark:bg-teal-400/10 dark:hover:bg-teal-400/15 text-xs font-semibold text-teal-brand dark:text-teal-400 transition-colors"
                      >
                        <ExternalLink size={14} />
                        {t("Buka Dokumen Kerja Kelompok", "Open Group Workspace")}
                      </a>
                    )}
                </div>
              )}

            {/* Subtasks Checklist */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  {t("Pembagian Tugas", "Subtask Checklist")} (
                  {selectedGroup.subtasks?.filter((s) => s.done).length || 0}/
                  {selectedGroup.subtasks?.length || 0})
                </p>
              </div>

              {(selectedGroup.subtasks?.length || 0) === 0 ? (
                <p className={`text-xs ${muted}`}>
                  {t(
                    "Tambahkan rincian sub-tugas anggota agar progres terhitung otomatis.",
                    "Add member subtasks so progress calculates automatically."
                  )}
                </p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-zinc-800 rounded-xl border border-slate-200 dark:border-zinc-800 px-3">
                  {(selectedGroup.subtasks || []).map((sub) => (
                    <div
                      key={sub.id}
                      className="flex items-center gap-2.5 py-2.5 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          toggleStudyGroupSubtask(selectedGroup.id, sub.id)
                        }
                        aria-label={sub.title}
                        className="shrink-0 cursor-pointer"
                      >
                        {sub.done ? (
                          <span className="grid size-5 place-items-center rounded-full bg-teal-brand text-white">
                            <Check size={12} strokeWidth={3} />
                          </span>
                        ) : (
                          <span className="block size-5 rounded-full border-2 border-slate-300 dark:border-zinc-600" />
                        )}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p
                          className={`font-semibold leading-snug ${
                            sub.done
                              ? `line-through ${muted}`
                              : "text-slate-900 dark:text-zinc-100"
                          }`}
                        >
                          {sub.title}
                        </p>
                        {sub.assignee && (
                          <p className={`text-[11px] ${muted}`}>
                            PIC: {sub.assignee}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          deleteStudyGroupSubtask(selectedGroup.id, sub.id)
                        }
                        aria-label={t("Hapus sub-tugas", "Remove subtask")}
                        className="grid size-7 shrink-0 place-items-center rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!subTitleInput.trim()) return;
                  addStudyGroupSubtask(selectedGroup.id, {
                    title: subTitleInput,
                    assignee: subAssigneeInput,
                  });
                  setSubTitleInput("");
                  setSubAssigneeInput("");
                }}
                className="flex gap-1.5"
              >
                <input
                  type="text"
                  value={subTitleInput}
                  onChange={(e) => setSubTitleInput(e.target.value)}
                  placeholder={t("Tambah sub-tugas...", "Add subtask...")}
                  className="h-10 flex-1 min-w-0 rounded-xl bg-slate-100 dark:bg-zinc-900 px-3 text-xs outline-none ring-teal-brand focus:ring-2"
                />
                <input
                  type="text"
                  value={subAssigneeInput}
                  onChange={(e) => setSubAssigneeInput(e.target.value)}
                  placeholder={t("PIC", "Assignee")}
                  className="h-10 w-24 shrink-0 rounded-xl bg-slate-100 dark:bg-zinc-900 px-2.5 text-xs outline-none ring-teal-brand focus:ring-2"
                />
                <button
                  type="submit"
                  aria-label={t("Tambah sub-tugas", "Add subtask")}
                  className="press-icon grid size-10 shrink-0 place-items-center rounded-xl bg-teal-brand text-white cursor-pointer"
                >
                  <Plus size={16} />
                </button>
              </form>

              {/* Quick PIC chips from real joined group members */}
              {groupMembers.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
                  <span className={`shrink-0 text-[10px] font-semibold ${muted}`}>
                    {t("Pilih PIC:", "Pick PIC:")}
                  </span>
                  {groupMembers.map((m) => {
                    const firstName = m.fullName.split(" ")[0] || m.fullName;
                    const active = subAssigneeInput.trim() === firstName;
                    return (
                      <button
                        key={m.userId}
                        type="button"
                        onClick={() => {
                          playSound("tap");
                          setSubAssigneeInput(active ? "" : firstName);
                        }}
                        className={`press-btn shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                          active
                            ? "bg-teal-brand text-white"
                            : "bg-slate-100 dark:bg-zinc-900 text-slate-600 dark:text-zinc-300"
                        }`}
                      >
                        {firstName}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Study Group Members List & Leader Management */}
            <MembersSection
              variant="group"
              members={groupMembers}
              loading={loadingGroupMembers}
              totalCount={selectedGroupMemberCount}
              currentUserId={currentUser?.id}
              canManage={isSelectedGroupLeader}
              language={language}
              onToggleRole={async (member) => {
                const nextRole = member.role === "leader" ? "member" : "leader";
                const res = await setStudyGroupMemberRoleAsLeader(
                  selectedGroup.id,
                  member.userId,
                  nextRole
                );
                if (res.ok) {
                  setGroupMembers((prev) =>
                    prev.map((m) =>
                      m.userId === member.userId ? { ...m, role: nextRole } : m
                    )
                  );
                }
                return res;
              }}
              onRemoveMember={async (member) => {
                const res = await removeStudyGroupMemberAsLeader(
                  selectedGroup.id,
                  member.userId
                );
                if (res.ok) {
                  setGroupMembers((prev) =>
                    prev.filter((m) => m.userId !== member.userId)
                  );
                }
                return res;
              }}
            />

            {/* Progress Bar / Manual Slider */}
            <div>
              <div className="flex items-center justify-between text-xs font-semibold mb-2">
                <span>{t("Progres Pengerjaan", "Work Progress")}</span>
                <span className={`font-bold tabular-nums ${accent}`}>
                  {selectedGroup.progress}%
                </span>
              </div>
              {(selectedGroup.subtasks?.length || 0) > 0 ? (
                <>
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-teal-brand dark:bg-teal-400 transition-all"
                      style={{ width: `${selectedGroup.progress}%` }}
                    />
                  </div>
                  <p className={`mt-1.5 text-[11px] ${muted}`}>
                    {t(
                      "Otomatis dihitung dari checklist pembagian tugas di atas.",
                      "Automatically calculated from the subtask checklist above."
                    )}
                  </p>
                </>
              ) : (
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={selectedGroup.progress}
                  onChange={(e) => {
                    updateStudyGroupProgress(
                      selectedGroup.id,
                      Number(e.target.value)
                    );
                  }}
                  className="w-full accent-[#0F766E]"
                />
              )}
            </div>

            {confirmDeleteGroup ? (
              <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-3.5 space-y-2.5">
                <p className="text-xs font-semibold text-red-700 dark:text-red-300">
                  {t(
                    `Yakin ingin menghapus kelompok "${selectedGroup.name}" dari akunmu?`,
                    `Are you sure you want to remove "${selectedGroup.name}" from your account?`
                  )}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteGroup(false)}
                    className="h-10 flex-1 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-xs font-semibold cursor-pointer"
                  >
                    {t("Batal", "Cancel")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      deleteStudyGroup(selectedGroup.id);
                      setSelectedGroupId(null);
                      setConfirmDeleteGroup(false);
                    }}
                    className="h-10 flex-1 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    {t("Ya, Hapus", "Yes, Delete")}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDeleteGroup(true)}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-red-500/10 text-sm font-semibold text-red-600 hover:bg-red-500/15 dark:text-red-400 cursor-pointer"
              >
                <Trash2 size={16} />
                {t("Hapus Kelompok", "Delete Group")}
              </button>
            )}
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
