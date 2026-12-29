import { NextRequest, NextResponse } from "next/server";
import { DayName } from "@/types/jadwalin";

interface HistoryTurn {
  role: "user" | "model";
  text: string;
}

interface AlinRequestBody {
  message?: string;
  imageBase64?: string;
  imageMimeType?: string;
  nowIso?: string;
  language?: "id" | "en";
  history?: HistoryTurn[];
  context?: {
    userName?: string;
    tasks?: { title: string; course: string; deadline: string; status: string }[];
    schedules?: {
      day: string;
      course: string;
      startTime: string;
      endTime: string;
      room: string;
    }[];
    classes?: { code: string; name: string; role: string }[];
  };
}

interface AlinParsedResponse {
  intent: "CHAT" | "ADD_TASK" | "ADD_SCHEDULE";
  reply: string;
  mode: "gemini" | "local_fallback";
  task?: {
    title: string;
    course: string;
    deadline: string;
    notes?: string;
    elenaUrl?: string;
  };
  schedules?: {
    day: DayName;
    course: string;
    startTime: string;
    endTime: string;
    room: string;
    type: "Kuliah" | "Praktikum" | "Kegiatan";
  }[];
}

const VALID_DAYS: DayName[] = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat"];

function runLocalFallback(body: AlinRequestBody): AlinParsedResponse {
  const text = (body.message || "").trim();
  const lower = text.toLowerCase();
  const now = body.nowIso ? new Date(body.nowIso) : new Date();
  const tasks = body.context?.tasks || [];
  const schedules = body.context?.schedules || [];
  const userName = body.context?.userName || "kamu";

  // Explicit task creation keywords
  const wantsAddTask =
    Boolean(body.imageBase64) ||
    /(catat|tambah|buat|simpan|kumpulin|kumpulkan|ingatkan|deadline|tugas baru)/i.test(
      lower
    );

  // Explicit schedule creation keywords
  const matchedDay = VALID_DAYS.find((d) => lower.includes(d.toLowerCase()));
  const wantsAddSchedule =
    Boolean(matchedDay) &&
    /(setiap|ruang|lab|tambah jadwal|catat jadwal|masukkan jadwal)/i.test(lower);

  if (wantsAddSchedule && matchedDay) {
    const timeMatch = text.match(/(\d{1,2})[:.](\d{2})/);
    const startH = timeMatch ? Number(timeMatch[1]) : 9;
    const startM = timeMatch ? Number(timeMatch[2]) : 0;
    const startTime = `${String(startH).padStart(2, "0")}:${String(startM).padStart(2, "0")}`;
    const endH = Math.min(22, startH + 2);
    const endTime = `${String(endH).padStart(2, "0")}:${String(startM).padStart(2, "0")}`;

    const roomMatch = text.match(/(?:di\s+)?((?:ruang|lab)\s+[a-z0-9.-]+)/i);
    const room = roomMatch ? roomMatch[1].trim() : "Ruang Kuliah";

    const courseGuess =
      text
        .replace(/setiap|hari|senin|selasa|rabu|kamis|jumat|jam|pukul|ada|kuliah|jadwal|tambah|catat/gi, "")
        .replace(/\d{1,2}[:.]\d{2}/g, "")
        .replace(/(?:di\s+)?(?:ruang|lab)\s+[a-z0-9.-]+/gi, "")
        .replace(/\s+/g, " ")
        .trim() || "Mata Kuliah Baru";

    return {
      intent: "ADD_SCHEDULE",
      mode: "local_fallback",
      reply: "Siap, ini draf jadwal kuliah yang saya tangkap. Cek dulu ya sebelum disimpan.",
      schedules: [
        {
          day: matchedDay,
          course: courseGuess,
          startTime,
          endTime,
          room,
          type: lower.includes("lab") || lower.includes("praktikum") ? "Praktikum" : "Kuliah",
        },
      ],
    };
  }

  if (wantsAddTask && !lower.includes("?")) {
    const targetDate = new Date(now);
    if (lower.includes("besok")) {
      targetDate.setDate(now.getDate() + 1);
    } else if (lower.includes("lusa")) {
      targetDate.setDate(now.getDate() + 2);
    } else if (matchedDay) {
      const targetIdx = VALID_DAYS.indexOf(matchedDay) + 1;
      let diff = targetIdx - now.getDay();
      if (diff <= 0) diff += 7;
      targetDate.setDate(now.getDate() + diff);
    } else {
      targetDate.setDate(now.getDate() + 2);
    }

    const timeMatch = text.match(/(\d{1,2})[:.](\d{2})/);
    if (timeMatch) {
      targetDate.setHours(Number(timeMatch[1]), Number(timeMatch[2]), 0, 0);
    } else {
      targetDate.setHours(23, 59, 0, 0);
    }

    const cleanTitle = text
      ? text
          .replace(/kumpulin|kumpulkan|tolong|catat|tambah|tugas|deadline|besok|lusa|jam\s+\d{1,2}[:.]\d{2}|pukul\s+\d{1,2}[:.]\d{2}/gi, "")
          .replace(/\s+/g, " ")
          .trim()
      : "Tugas dari Screenshot";

    return {
      intent: "ADD_TASK",
      mode: "local_fallback",
      reply: body.imageBase64
        ? "Screenshot diterima (mode cadangan lokal). Lengkapi detail di bawah lalu simpan."
        : "Siap! Saya sudah siapkan draf tugasnya. Cek atau edit dulu sebelum disimpan ya.",
      task: {
        title: cleanTitle ? cleanTitle.slice(0, 60) : "Tugas Baru",
        course: "Mata Kuliah Umum",
        deadline: targetDate.toISOString(),
        elenaUrl: "https://elena.nurulfikri.ac.id",
        notes: text || "Diekstrak oleh Alin",
      },
    };
  }

  // Academic context questions in fallback mode
  if (lower.includes("tugas") || lower.includes("mepet")) {
    const active = tasks
      .filter((t) => t.status !== "selesai")
      .sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime());
    if (active.length === 0) {
      return {
        intent: "CHAT",
        mode: "local_fallback",
        reply: `Semua tugas ${userName} sudah selesai atau belum ada tugas aktif saat ini.`,
      };
    }
    const top = active[0];
    const dl = new Intl.DateTimeFormat("id-ID", {
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(top.deadline));
    return {
      intent: "CHAT",
      mode: "local_fallback",
      reply: `Ada ${active.length} tugas aktif. Yang paling dekat adalah "${top.title}" (${top.course}) dengan deadline ${dl}.`,
    };
  }

  if (lower.includes("jadwal") || lower.includes("kuliah")) {
    const targetDay =
      VALID_DAYS.find((d) => lower.includes(d.toLowerCase())) ||
      VALID_DAYS[Math.max(0, Math.min(4, now.getDay() - 1))];
    const dayItems = schedules.filter((s) => s.day === targetDay);
    if (dayItems.length === 0) {
      return {
        intent: "CHAT",
        mode: "local_fallback",
        reply: `Tidak ada jadwal kuliah tercatat pada hari ${targetDay}.`,
      };
    }
    const list = dayItems
      .map((s) => `${s.startTime} ${s.course} (${s.room})`)
      .join(", ");
    return {
      intent: "CHAT",
      mode: "local_fallback",
      reply: `Jadwal hari ${targetDay}: ${list}.`,
    };
  }

  return {
    intent: "CHAT",
    mode: "local_fallback",
    reply: `Halo ${userName}! Saat ini saya sedang di mode cadangan lokal (tanpa koneksi Gemini). Coba lagi sebentar atau pastikan GEMINI_API_KEY aktif agar saya bisa menjawab pertanyaan umum juga.`,
  };
}

export async function POST(req: NextRequest) {
  let body: AlinRequestBody;
  try {
    body = (await req.json()) as AlinRequestBody;
  } catch {
    return NextResponse.json({ error: "Payload tidak valid." }, { status: 400 });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(runLocalFallback(body));
  }

  const nowIso = body.nowIso || new Date().toISOString();
  const contextSummary = JSON.stringify({
    nowIso,
    userName: body.context?.userName || "Mahasiswa",
    tasks: (body.context?.tasks || []).slice(0, 20),
    schedules: (body.context?.schedules || []).slice(0, 25),
    classes: (body.context?.classes || []).slice(0, 10),
  });

  const isEnglish = body.language === "en";
  const systemInstructionText = `Kamu adalah Alin, asisten AI yang cerdas, ramah, luwes, dan natural di aplikasi mahasiswa bernama Jadwalin.
${
  isEnglish
    ? "WAJIB balas pengguna dalam bahasa Inggris (English) yang santai, jelas, dan natural."
    : "Gunakan bahasa Indonesia yang santai tapi rapi dan jelas (tanpa emoji berlebihan)."
}

Kamu BISA menjawab SEGALA jenis pertanyaan — baik pengetahuan umum (mis. sains, teknologi, pertanyaan santai seperti "apakah kucing bisa terbang?"), membantu menjelaskan materi kuliah, brainstorming ide tugas, tips belajar, MAUPUN pertanyaan spesifik tentang jadwal, tugas, dan kelas milik pengguna.

Konteks akademik pengguna saat ini (JSON):
${contextSummary}

Aturan output — WAJIB kembalikan HANYA JSON valid dengan salah satu dari 3 intent berikut:
1. "CHAT" (DEFAULT untuk semua obrolan, sapaan, pertanyaan umum, tanya materi kuliah, atau tanya info jadwal/tugas):
   { "intent": "CHAT", "reply": "jawaban natural, jelas, dan membantu" }
2. "ADD_TASK" (HANYA jika pengguna secara eksplisit meminta mencatat/menambahkan tugas, atau mengirim screenshot tugas/pengumuman deadline):
   { "intent": "ADD_TASK", "reply": "kalimat konfirmasi singkat & ramah", "task": { "title": "...", "course": "...", "deadline": "ISO-8601 datetime", "notes": "opsional", "elenaUrl": "https://elena.nurulfikri.ac.id" } }
3. "ADD_SCHEDULE" (HANYA jika pengguna secara eksplisit meminta mencatat jadwal kuliah, atau mengirim screenshot tabel KRS/jadwal):
   { "intent": "ADD_SCHEDULE", "reply": "kalimat konfirmasi singkat & ramah", "schedules": [{ "day": "Senin|Selasa|Rabu|Kamis|Jumat", "course": "...", "startTime": "HH:MM", "endTime": "HH:MM", "room": "...", "type": "Kuliah|Praktikum|Kegiatan" }] }`;

  try {
    const historyTurns = (body.history || []).slice(-10).map((turn) => ({
      role: turn.role,
      parts: [{ text: turn.text }],
    }));

    const currentParts: Record<string, unknown>[] = [
      { text: body.message || "(Lihat gambar terlampir)" },
    ];

    if (body.imageBase64) {
      currentParts.push({
        inlineData: {
          mimeType: body.imageMimeType || "image/png",
          data: body.imageBase64,
        },
      });
    }

    const payload = JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemInstructionText }],
      },
      contents: [
        ...historyTurns,
        { role: "user", parts: currentParts },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.5,
      },
    });

    const endpoints = [
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent?key=${apiKey}`,
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`,
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${apiKey}`,
    ];

    let rawText: string | undefined;
    for (const url of endpoints) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 12000);
      try {
        const geminiRes = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
          signal: controller.signal,
        });
        if (geminiRes.ok) {
          const json = await geminiRes.json();
          rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (rawText) break;
        }
      } catch {
        // Timeout or network error on this model endpoint; try next fallback model
      } finally {
        clearTimeout(timeoutId);
      }
    }

    if (!rawText) {
      return NextResponse.json(runLocalFallback(body));
    }

    const cleanedJson = rawText
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    const parsed = JSON.parse(cleanedJson) as Omit<AlinParsedResponse, "mode">;
    const normalizedIntent =
      parsed.intent === "ADD_TASK" || parsed.intent === "ADD_SCHEDULE"
        ? parsed.intent
        : "CHAT";

    return NextResponse.json({
      ...parsed,
      intent: normalizedIntent,
      mode: "gemini",
    });
  } catch {
    return NextResponse.json(runLocalFallback(body));
  }
}
