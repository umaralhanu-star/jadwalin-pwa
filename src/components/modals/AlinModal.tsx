"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ImagePlus,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { useBackHandler } from "@/lib/backNavigation";
import { localDate, nextDate } from "@/lib/schedule";
import { ScheduleReview, type ScheduleDraft } from "../schedule/ScheduleReview";
import { toLocalDatetimeInput } from "@/lib/dateUtils";
import { tr } from "@/lib/i18n";
import { EASE_OUT, TAP_BUTTON } from "@/lib/motion";
import { playSound } from "@/lib/sound";
import { safeReadJSON, safeWriteJSON, STORAGE_KEYS } from "@/lib/storage";
import {
  createClient as createSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import { generateUuid } from "@/lib/supabase/mappers";
import {
  clearCloudAlinHistory,
  fetchCloudAlinHistory,
  upsertCloudAlinMessage,
} from "@/lib/supabase/repository";


interface AlinModalProps {
  open: boolean;
  onClose: () => void;
  onNavigateToTasks?: () => void;
  onNavigateToSchedule?: (date?: string) => void;
}

interface ExtractedTaskDraft {
  title: string;
  course: string;
  deadline: string;
  description: string;
  elenaUrl: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "model";
  text: string;
  imagePreview?: string;
  taskDraft?: ExtractedTaskDraft;
  scheduleDrafts?: ScheduleDraft[];
  savedLabel?: string;
  savedAction?: { type: "tugas" } | { type: "jadwal"; date?: string };
}

const STARTER_PROMPTS_ID = [
  "Tugas apa yang paling mepet?",
  "Kumpulin makalah UI/UX besok jam 20.00",
  "Bantu jelaskan regresi linear secara singkat",
  "Jadwal kuliah hari ini apa saja?",
];

const STARTER_PROMPTS_EN = [
  "Which assignment is due soonest?",
  "Submit UI/UX paper tomorrow at 20:00",
  "Briefly explain linear regression",
  "What classes do I have today?",
];

function compressImageForAlin(
  file: File
): Promise<{ dataUrl: string; base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const originalDataUrl = String(reader.result || "");
      const img = new Image();
      img.onload = () => {
        const maxSide = 1280;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          if (width >= height) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          const fallbackBase64 = originalDataUrl.split(",")[1] || "";
          return resolve({
            dataUrl: originalDataUrl,
            base64: fallbackBase64,
            mimeType: file.type || "image/jpeg",
          });
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressedUrl = canvas.toDataURL("image/jpeg", 0.8);
        resolve({
          dataUrl: compressedUrl,
          base64: compressedUrl.split(",")[1] || "",
          mimeType: "image/jpeg",
        });
      };
      img.onerror = reject;
      img.src = originalDataUrl;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function AlinModal({
  open,
  onClose,
  onNavigateToTasks,
  onNavigateToSchedule,
}: AlinModalProps) {
  useBackHandler(open, onClose, 100);
  const { currentUser, isCloudAccount, academicData, language, addTask } =
    useApp();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMime, setImageMime] = useState<string>("image/png");
  const [loading, setLoading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);
  const hydratedUserRef = useRef<string | null>(null);

  useEffect(() => {
    if (!currentUser?.id) {
      hydratedUserRef.current = null;
      setMessages([]);
      return;
    }
    const uid = currentUser.id;
    const chatKey = `${STORAGE_KEYS.ALIN_CHAT_PREFIX}${uid}`;
    const stored = safeReadJSON<ChatMessage[]>(chatKey, []);
    hydratedUserRef.current = uid;
    setMessages(stored);

    if (isCloudAccount && isSupabaseConfigured()) {
      let active = true;
      const supabase = createSupabaseBrowserClient();
      void fetchCloudAlinHistory(supabase, uid).then((cloudMsgs) => {
        if (!active || hydratedUserRef.current !== uid) return;
        if (cloudMsgs.length > 0) {
          setMessages(cloudMsgs);
          safeWriteJSON(chatKey, cloudMsgs);
        }
      });
      return () => {
        active = false;
      };
    }
  }, [currentUser?.id, isCloudAccount]);

  useEffect(() => {
    if (!currentUser?.id || hydratedUserRef.current !== currentUser.id) return;
    const chatKey = `${STORAGE_KEYS.ALIN_CHAT_PREFIX}${currentUser.id}`;
    const compact: ChatMessage[] = messages.slice(-40).map((m) => ({
      id: m.id,
      role: m.role,
      text: m.text,
      savedLabel: m.savedLabel,
      savedAction: m.savedAction,
    }));
    safeWriteJSON(chatKey, compact);
  }, [messages, currentUser?.id]);

  useEffect(() => {
    const handleExternalReset = () => setMessages([]);
    window.addEventListener("jadwalin:alin-reset", handleExternalReset);
    return () =>
      window.removeEventListener("jadwalin:alin-reset", handleExternalReset);
  }, []);

  useEffect(() => {
    if (open) {
      setTimeout(() => {
        scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
      }, 80);
    }
  }, [open, messages.length, loading]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageForAlin(file);
      setImagePreview(compressed.dataUrl);
      setImageBase64(compressed.base64);
      setImageMime(compressed.mimeType);
    } catch {
      // Ignore unreadable image file
    }
    e.target.value = "";
  };

  const clearImage = () => {
    setImagePreview(null);
    setImageBase64(null);
  };

  const handleResetChat = () => {
    setMessages([]);
    setInput("");
    clearImage();
    if (currentUser?.id && typeof window !== "undefined") {
      window.localStorage.removeItem(
        `${STORAGE_KEYS.ALIN_CHAT_PREFIX}${currentUser.id}`
      );
      if (isCloudAccount && isSupabaseConfigured()) {
        const supabase = createSupabaseBrowserClient();
        void clearCloudAlinHistory(supabase, currentUser.id);
      }
    }
  };

  const handleSend = async (customText?: string) => {
    const textToSend = (customText ?? input).trim();
    if ((!textToSend && !imageBase64) || loading) return;

    const currentPreview = imagePreview;
    const currentBase64 = imageBase64;
    const currentMime = imageMime;

    const userMsg: ChatMessage = {
      id: generateUuid(),
      role: "user",
      text:
        textToSend ||
        tr(
          language,
          "Tolong ekstrak info dari gambar ini.",
          "Please extract the information from this image."
        ),
      imagePreview: currentPreview || undefined,
    };

    const historyPayload = messages.slice(-10).map((m) => ({
      role: m.role,
      text: m.text,
    }));

    playSound("message");
    setMessages((prev) => [...prev, userMsg]);
    if (currentUser?.id && isCloudAccount && isSupabaseConfigured()) {
      const supabase = createSupabaseBrowserClient();
      void upsertCloudAlinMessage(supabase, currentUser.id, {
        id: userMsg.id,
        role: "user",
        text: userMsg.text,
      });
    }
    setInput("");
    clearImage();
    setLoading(true);

    try {
      const res = await fetch("/api/alin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: userMsg.text,
          imageBase64: currentBase64 || undefined,
          imageMimeType: currentMime,
          nowIso: new Date().toISOString(),
          language,
          history: historyPayload,
          today: localDate(),
          context: {
            userName: currentUser?.name || "Mahasiswa",
            tasks: academicData.tasks.map((t) => ({
              title: t.title,
              course: t.course,
              deadline: t.deadline,
              status: t.status,
            })),
            schedules: academicData.schedules.map((s) => ({
              day: s.day, exam:s.exam, date:s.date, classCode:s.classCode, from:s.from, until:s.until, exceptions:s.exceptions,
              course: s.course,
              startTime: s.startTime,
              endTime: s.endTime,
              room: s.room,
            })),
            classes: academicData.classes.map((c) => ({
              code: c.code,
              name: c.name,
              role: c.role,
            })),
            events: academicData.events.map((e) => ({
              title: e.title,
              startDate: e.startDate,
              endDate: e.endDate,
              category: e.category,
              suspendClasses: e.suspendClasses,
            })),
          },
        }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok || !data) {
        const errText =
          (language === "en" ? data?.errorEn || data?.error : data?.error) ||
          tr(
            language,
            "Permintaan belum dapat diproses saat ini. Coba lagi sebentar ya.",
            "Unable to process your request right now. Please try again in a moment."
          );
        setMessages((prev) => [
          ...prev,
          {
            id: `err_${Date.now()}`,
            role: "model",
            text: errText,
          },
        ]);
        return;
      }

      const aiMsg: ChatMessage = {
        id: generateUuid(),
        role: "model",
        text:
          data.reply ||
          tr(
            language,
            "Maaf, saya belum bisa memproses pesan itu.",
            "Sorry, I couldn't process that message yet."
          ),
      };

      if (data.intent === "ADD_TASK" && data.task) {
        aiMsg.taskDraft = {
          title: data.task.title || tr(language, "Tugas Baru", "New Task"),
          course:
            data.task.course ||
            tr(language, "Mata Kuliah Umum", "General Course"),
          deadline: toLocalDatetimeInput(data.task.deadline),
          description: data.task.description || data.task.notes || "",
          elenaUrl: data.task.elenaUrl || "https://elena.nurulfikri.ac.id",
        };
      } else if (
        data.intent === "ADD_SCHEDULE" &&
        Array.isArray(data.schedules) &&
        data.schedules.length > 0
      ) {
        aiMsg.scheduleDrafts = data.schedules;
      }

      playSound("message");
      setMessages((prev) => [...prev, aiMsg]);
      if (currentUser?.id && isCloudAccount && isSupabaseConfigured()) {
        const supabase = createSupabaseBrowserClient();
        void upsertCloudAlinMessage(supabase, currentUser.id, {
          id: aiMsg.id,
          role: "model",
          text: aiMsg.text,
        });
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          role: "model",
          text: tr(
            language,
            "Koneksi sedang bermasalah. Coba kirim ulang sebentar lagi ya.",
            "Connection issue. Please try sending again in a moment."
          ),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const updateMsgTaskDraft = (
    msgId: string,
    patch: Partial<ExtractedTaskDraft>
  ) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId && m.taskDraft
          ? { ...m, taskDraft: { ...m.taskDraft, ...patch } }
          : m
      )
    );
  };

  const saveMsgTask = (msgId: string, draft: ExtractedTaskDraft) => {
    addTask({
      title: draft.title.trim() || tr(language, "Tugas Baru", "New Task"),
      course:
        draft.course.trim() ||
        tr(language, "Mata Kuliah Umum", "General Course"),
      deadline: new Date(draft.deadline).toISOString(),
      status: "belum_mulai",
      elenaUrl: draft.elenaUrl.trim() || "https://elena.nurulfikri.ac.id",
      description: draft.description.trim() || undefined,
    });
    const savedLabel = tr(
      language,
      `Tugas "${draft.title}" tersimpan ke tab Tugas.`,
      `Task "${draft.title}" saved to Tasks.`
    );
    const savedAction = { type: "tugas" as const };
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== msgId) return m;
        if (currentUser?.id && isCloudAccount && isSupabaseConfigured()) {
          const supabase = createSupabaseBrowserClient();
          void upsertCloudAlinMessage(supabase, currentUser.id, {
            id: m.id,
            role: m.role,
            text: m.text,
            savedLabel,
            savedAction,
          });
        }
        return {
          ...m,
          taskDraft: undefined,
          savedLabel,
          savedAction,
        };
      })
    );
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="fixed inset-0 z-50 mx-auto w-full max-w-[430px] h-dvh flex flex-col bg-[#F8FAFC] dark:bg-[#09090B] text-slate-900 dark:text-zinc-100"
        >
          {/* Full-Screen Top Header */}
          <header className="shrink-0 px-4 pt-[max(0.875rem,env(safe-area-inset-top))] pb-3.5 bg-white/95 dark:bg-[#0F1115]/95 backdrop-blur-md border-b border-slate-200/80 dark:border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                aria-label={tr(language, "Kembali", "Back")}
                className="h-9 w-9 rounded-xl bg-slate-100 dark:bg-[#18181B] border border-transparent dark:border-white/[0.08] flex items-center justify-center text-slate-700 dark:text-zinc-200 cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <div>
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
                  <h1 className="text-sm font-bold tracking-tight">Alin</h1>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400 flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#14B8A6]" />
                  {tr(language, "Asisten Akademik", "Academic Assistant")}
                </p>
              </div>
            </div>

            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleResetChat}
                title={tr(language, "Obrolan baru", "New chat")}
                className="h-9 px-3 rounded-xl bg-slate-100 dark:bg-[#18181B] border border-transparent dark:border-white/[0.08] text-xs font-semibold text-slate-600 dark:text-zinc-300 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> {tr(language, "Baru", "New")}
              </button>
            )}
          </header>

          {/* Scrollable Chat Thread */}
          <div className="flex-1 overflow-y-auto px-4 py-5 space-y-4">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col justify-center items-center text-center px-2">
                <div className="h-12 w-12 rounded-2xl bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 flex items-center justify-center text-[#0F766E] dark:text-[#14B8A6] mb-3.5">
                  <Sparkles className="w-6 h-6" />
                </div>
                <h2 className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-zinc-50">
                  {tr(language, "Halo", "Hello")},{" "}
                  {currentUser?.name || tr(language, "Mahasiswa", "Student")}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-zinc-400 max-w-[290px]">
                  {tr(
                    language,
                    "Aku Alin. Kamu bisa tanya apa saja, belajar materi kuliah, cek deadline, atau kirim screenshot tugas, jadwal ujian, KRS, atau kalender akademik untuk kamu periksa sebelum disimpan.",
                    "I'm Alin. Ask me anything, study course materials, check deadlines, or send assignment, exam or calendar screenshots to review before saving."
                  )}
                </p>

                <div className="mt-6 w-full grid grid-cols-1 gap-2">
                  {(language === "en" ? STARTER_PROMPTS_EN : STARTER_PROMPTS_ID).map((q, idx) => (
                    <motion.button
                      key={q}
                      whileTap={TAP_BUTTON}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.24, ease: EASE_OUT, delay: idx * 0.04 }}
                      type="button"
                      onClick={() => handleSend(q)}
                      className="press-card w-full text-left px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#18181B] border border-slate-200/80 dark:border-white/[0.08] hover:border-[#0F766E]/40 dark:hover:border-[#14B8A6]/40 text-xs font-medium text-slate-700 dark:text-zinc-200 transition-colors cursor-pointer"
                    >
                      {q}
                    </motion.button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {messages.map((msg) => (
                  <motion.div
                    key={msg.id}
                    initial={{
                      opacity: 0,
                      scale: 0.94,
                      y: 8,
                      x: msg.role === "user" ? 6 : -6,
                    }}
                    animate={{ opacity: 1, scale: 1, y: 0, x: 0 }}
                    transition={{ duration: 0.22, ease: EASE_OUT }}
                    className={`flex flex-col ${
                      msg.role === "user"
                        ? "items-end origin-bottom-right"
                        : "items-start origin-bottom-left"
                    }`}
                  >
                    {msg.role === "user" ? (
                      <div className="max-w-[85%] rounded-2xl rounded-br-md bg-[#0F766E] text-white px-3.5 py-2.5 text-sm leading-relaxed space-y-2">
                        {msg.imagePreview && (
                          <img
                            src={msg.imagePreview}
                            alt="Lampiran"
                            className="max-h-44 rounded-lg object-cover border border-white/20"
                          />
                        )}
                        <p className="whitespace-pre-wrap">{msg.text}</p>
                      </div>
                    ) : (
                      <div className="max-w-[92%] space-y-2.5">
                        <div className="rounded-2xl rounded-bl-md bg-white dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08] px-3.5 py-3 text-sm leading-relaxed text-slate-800 dark:text-zinc-100 whitespace-pre-wrap">
                          {msg.text}
                        </div>

                        {msg.savedLabel && (
                          <div className="rounded-xl bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 px-3 py-2.5 text-xs font-semibold text-[#0F766E] dark:text-[#14B8A6] flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-2 min-w-0">
                              <CheckCircle2 className="w-4 h-4 shrink-0" />
                              <span>{msg.savedLabel}</span>
                            </span>
                            {msg.savedAction?.type === "tugas" && onNavigateToTasks && (
                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  onNavigateToTasks();
                                }}
                                className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-[#0F766E] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#0D655E] cursor-pointer"
                              >
                                {tr(language, "Lihat di Tugas", "View in Tasks")}
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            )}
                            {msg.savedAction?.type === "jadwal" && onNavigateToSchedule && (
                              <button
                                type="button"
                                onClick={() => {
                                  const targetDate =
                                    msg.savedAction?.type === "jadwal"
                                      ? msg.savedAction.date
                                      : undefined;
                                  onClose();
                                  onNavigateToSchedule(targetDate);
                                }}
                                className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-[#0F766E] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#0D655E] cursor-pointer"
                              >
                                {tr(language, "Buka di Jadwal", "Open in Schedule")}
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        )}

                        {/* Inline Editable Task Confirmation Card */}
                        {msg.taskDraft && (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (msg.taskDraft)
                                saveMsgTask(msg.id, msg.taskDraft);
                            }}
                            className="rounded-xl bg-white dark:bg-[#18181B] border border-[#0F766E]/40 dark:border-[#14B8A6]/40 p-3.5 space-y-2.5"
                          >
                            <p className="text-[11px] font-bold text-[#0F766E] dark:text-[#14B8A6]">
                              {tr(language, "Konfirmasi Tugas", "Confirm Task")}
                            </p>
                            <input
                              type="text"
                              required
                              value={msg.taskDraft.title}
                              onChange={(e) =>
                                updateMsgTaskDraft(msg.id, {
                                  title: e.target.value,
                                })
                              }
                              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-zinc-900 text-xs font-semibold"
                            />
                            <input
                              type="text"
                              required
                              value={msg.taskDraft.course}
                              onChange={(e) =>
                                updateMsgTaskDraft(msg.id, {
                                  course: e.target.value,
                                })
                              }
                              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-zinc-900 text-xs"
                            />
                            <input
                              type="datetime-local"
                              required
                              value={msg.taskDraft.deadline}
                              onChange={(e) =>
                                updateMsgTaskDraft(msg.id, {
                                  deadline: e.target.value,
                                })
                              }
                              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-zinc-900 text-xs"
                            />
                            <textarea
                              rows={3}
                              value={msg.taskDraft.description}
                              aria-label={tr(language, "Deskripsi tugas", "Task description")}
                              placeholder={tr(language, "Deskripsi tugas", "Task description")}
                              onChange={e => updateMsgTaskDraft(msg.id, { description: e.target.value })}
                              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-white/10 dark:bg-zinc-900"
                            />
                            <button
                              type="submit"
                              className="w-full py-2.5 rounded-lg bg-[#0F766E] hover:bg-[#0D655E] text-white text-xs font-bold cursor-pointer"
                            >
                              {tr(language, "Simpan ke Tugas", "Save to Tasks")}
                            </button>
                          </form>
                        )}

                        {msg.scheduleDrafts && (
                          <ScheduleReview
                            rows={msg.scheduleDrafts}
                            done={(n) => {
                              const firstDraft = msg.scheduleDrafts?.[0];
                              const targetDate =
                                firstDraft?.date ||
                                (firstDraft?.day
                                  ? nextDate(
                                      {
                                        id: "",
                                        day: firstDraft.day,
                                        course: "",
                                        startTime: "08:00",
                                        endTime: "09:00",
                                        room: "",
                                        type: "Kuliah",
                                      },
                                      localDate()
                                    ) || undefined
                                  : undefined);
                              const savedLabel = n
                                ? tr(
                                    language,
                                    n + " agenda disimpan.",
                                    n + " entries saved."
                                  )
                                : tr(
                                    language,
                                    "Draf dibatalkan.",
                                    "Draft discarded."
                                  );
                              const savedAction = n
                                ? { type: "jadwal" as const, date: targetDate }
                                : undefined;
                              setMessages((prev) =>
                                prev.map((m) => {
                                  if (m.id !== msg.id) return m;
                                  if (
                                    currentUser?.id &&
                                    isCloudAccount &&
                                    isSupabaseConfigured()
                                  ) {
                                    const supabase =
                                      createSupabaseBrowserClient();
                                    void upsertCloudAlinMessage(
                                      supabase,
                                      currentUser.id,
                                      {
                                        id: m.id,
                                        role: m.role,
                                        text: m.text,
                                        savedLabel,
                                        savedAction,
                                      }
                                    );
                                  }
                                  return {
                                    ...m,
                                    scheduleDrafts: undefined,
                                    savedLabel,
                                    savedAction,
                                  };
                                })
                              );
                            }}
                          />
                        )}
                      </div>
                    )}
                  </motion.div>
                ))}

                {loading && (
                  <div className="flex items-start">
                    <div className="rounded-2xl rounded-bl-md bg-white dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08] px-3.5 py-2.5 text-xs text-slate-500 dark:text-zinc-400 inline-flex items-center gap-2">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0F766E] dark:text-[#14B8A6]" />
                      {tr(language, "Alin sedang mengetik...", "Alin is typing...")}
                    </div>
                  </div>
                )}
              </>
            )}
            <div ref={scrollEndRef} />
          </div>

          {/* Sticky Bottom Composer */}
          <div className="shrink-0 px-4 pt-2.5 pb-safe bg-white/95 dark:bg-[#0F1115]/95 backdrop-blur-md border-t border-slate-200/80 dark:border-white/10">
            {imagePreview && (
              <div className="mb-2 relative inline-block">
                <img
                  src={imagePreview}
                  alt="Lampiran"
                  className="h-16 w-auto rounded-lg object-cover border border-slate-200 dark:border-white/15"
                />
                <button
                  type="button"
                  onClick={clearImage}
                  aria-label={tr(language, "Hapus gambar", "Remove image")}
                  className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-zinc-900 text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}

            <div className="flex items-end gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                aria-label={tr(language, "Lampirkan gambar", "Attach image")}
                className="h-11 w-11 rounded-xl bg-slate-100 dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08] text-slate-600 dark:text-zinc-300 hover:text-[#0F766E] dark:hover:text-[#14B8A6] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <ImagePlus className="w-5 h-5" />
              </button>

              <textarea
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder={tr(
                  language,
                  "Tanya apa saja ke Alin...",
                  "Ask Alin anything..."
                )}
                className="flex-1 max-h-28 px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08] text-sm placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-[#0F766E] dark:focus:border-[#14B8A6] resize-none"
              />

              <button
                type="button"
                disabled={loading || (!input.trim() && !imageBase64)}
                onClick={() => handleSend()}
                aria-label={tr(language, "Kirim pesan", "Send message")}
                className="h-11 w-11 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] disabled:opacity-40 text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
