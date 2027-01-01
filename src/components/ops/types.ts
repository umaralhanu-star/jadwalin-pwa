export interface OpsOverviewResponse {
  ok: boolean;
  operator: {
    id: string;
    email: string;
  };
  metrics: {
    totalUsers: number;
    bannedUsers: number;
    limitedUsers: number;
    totalClasses: number;
    totalStudyGroups: number;
    totalTasks: number;
    totalAlinMessages: number;
    totalPushDevices: number;
    totalWaLogs: number;
    totalFeedback: number;
  };
  health: {
    supabaseAdmin: boolean;
    geminiConfigured: boolean;
    fonnteConfigured: boolean;
    webPushConfigured: boolean;
    cronSecretConfigured: boolean;
    adminPinConfigured: boolean;
  };
  settings: OpsAppSettings;
  serverTime: string;
}

export interface OpsAppSettings {
  maintenance_mode: boolean;
  maintenance_message: string;
  ai_global_enabled: boolean;
  wa_global_enabled: boolean;
  push_global_enabled: boolean;
}

export interface OpsUserItem {
  id: string;
  email: string;
  fullName: string;
  major: string;
  semester: number;
  avatarUrl: string | null;
  whatsappNumber: string | null;
  waReminderEnabled: boolean;
  language: string;
  createdAt: string;
  isSelfAdmin: boolean;
  stats: {
    classes: number;
    tasks: number;
    alinTotal: number;
    alinToday: number;
    pushDevices: number;
  };
  controls: {
    isBanned: boolean;
    bannedReason: string | null;
    bannedAt: string | null;
    forceLogoutAt: string | null;
    alinDailyLimit: number | null;
    waDisabled: boolean;
    pushDisabled: boolean;
    devNotes: string | null;
  };
}

export interface OpsClassItem {
  id: string;
  code: string;
  name: string;
  creatorName: string;
  createdAt: string;
  memberCount: number;
  adminCount: number;
  taskCount: number;
  announcementCount: number;
}

export interface OpsFeedbackItem {
  id: string;
  userId: string | null;
  userName: string;
  userEmail: string;
  rating: number;
  category: string;
  message: string;
  attachmentName: string | null;
  appVersion: string | null;
  createdAt: string;
}

export interface OpsAdminLogItem {
  id: string;
  admin_user_id: string | null;
  action: string;
  target_type: string | null;
  target_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
}
