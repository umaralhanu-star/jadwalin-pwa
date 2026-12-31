import { ClassAnnouncement, ScheduleItem, TaskItem } from "@/types/jadwalin";

export interface SharedClassRecord {
  code: string;
  name: string;
  adminUserId: string;
  memberCount: number;
  createdAt: string;
  tasks: Omit<TaskItem, "id" | "status">[];
  schedules: Omit<ScheduleItem, "id">[];
  announcements?: ClassAnnouncement[];
}

export function normalizeClassCode(code: string): string {
  return code
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "");
}
