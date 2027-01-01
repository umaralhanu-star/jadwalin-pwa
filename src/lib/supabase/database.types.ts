export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      academic_events: {
        Row: {
          category: string
          created_at: string
          end_date: string
          external_uid: string | null
          id: string
          notes: string | null
          original_range: string | null
          review_note: string | null
          source: string
          start_date: string
          suspend_classes: boolean
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          end_date: string
          external_uid?: string | null
          id?: string
          notes?: string | null
          original_range?: string | null
          review_note?: string | null
          source?: string
          start_date: string
          suspend_classes?: boolean
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string
          created_at?: string
          end_date?: string
          external_uid?: string | null
          id?: string
          notes?: string | null
          original_range?: string | null
          review_note?: string | null
          source?: string
          start_date?: string
          suspend_classes?: boolean
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      admin_logs: {
        Row: {
          action: string
          admin_user_id: string | null
          created_at: string
          details: NonNullable<Json>
          id: string
          target_id: string | null
          target_type: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_user_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          target_id?: string | null
          target_type?: string | null
        }
        Update: {
          action?: string
          admin_user_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          target_id?: string | null
          target_type?: string | null
        }
        Relationships: []
      }
      alin_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          metadata: NonNullable<Json>
          role: string
          session_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          role: string
          session_id?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          role?: string
          session_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "alin_messages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      app_settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      class_announcements: {
        Row: {
          author_id: string
          author_name: string
          body: string
          class_id: string
          created_at: string
          id: string
          priority: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          author_name?: string
          body: string
          class_id: string
          created_at?: string
          id?: string
          priority?: string
          title: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          author_name?: string
          body?: string
          class_id?: string
          created_at?: string
          id?: string
          priority?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_announcements_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_announcements_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      class_members: {
        Row: {
          class_id: string
          id: string
          joined_at: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          id?: string
          joined_at?: string
          role?: string
          user_id: string
        }
        Update: {
          class_id?: string
          id?: string
          joined_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_members_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      classes: {
        Row: {
          code: string
          color: string
          course_code: string | null
          created_at: string
          created_by: string
          description: string | null
          id: string
          lecturer: string | null
          name: string
          room: string | null
          semester_label: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          color?: string
          course_code?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          lecturer?: string | null
          name: string
          room?: string | null
          semester_label?: string | null
          updated_at?: string
        }
        Update: {
          code?: string
          color?: string
          course_code?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          lecturer?: string | null
          name?: string
          room?: string | null
          semester_label?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "classes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback: {
        Row: {
          attachment_name: string | null
          category: string
          created_at: string
          id: string
          message: string
          rating: number | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          attachment_name?: string | null
          category?: string
          created_at?: string
          id?: string
          message: string
          rating?: number | null
          user_id?: string | null
        }
        Update: {
          attachment_name?: string | null
          category?: string
          created_at?: string
          id?: string
          message?: string
          rating?: number | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "feedback_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string
          category: string
          created_at: string
          id: string
          is_read: boolean
          priority: string
          read_at: string | null
          related_announcement_id: string | null
          related_class_id: string | null
          related_task_id: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          category: string
          created_at?: string
          id?: string
          is_read?: boolean
          priority?: string
          read_at?: string | null
          related_announcement_id?: string | null
          related_class_id?: string | null
          related_task_id?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string
          category?: string
          created_at?: string
          id?: string
          is_read?: boolean
          priority?: string
          read_at?: string | null
          related_announcement_id?: string | null
          related_class_id?: string | null
          related_task_id?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_related_announcement_id_fkey"
            columns: ["related_announcement_id"]
            isOneToOne: false
            referencedRelation: "class_announcements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_related_class_id_fkey"
            columns: ["related_class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_related_task_id_fkey"
            columns: ["related_task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string
          full_name: string
          id: string
          language: string
          major: string | null
          nim: string | null
          notifs_last_read_at: string | null
          onboarding_completed: boolean
          privacy_accepted: boolean
          privacy_accepted_at: string | null
          semester: number | null
          snow_mode: string
          theme: string
          time_format: string
          university: string | null
          updated_at: string
          wa_reminder_days_before: number
          wa_reminder_enabled: boolean
          wa_reminder_hours_before: number
          wa_reminder_time: string
          whatsapp_number: string | null
          whatsapp_verified: boolean
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email: string
          full_name?: string
          id: string
          language?: string
          major?: string | null
          nim?: string | null
          notifs_last_read_at?: string | null
          onboarding_completed?: boolean
          privacy_accepted?: boolean
          privacy_accepted_at?: string | null
          semester?: number | null
          snow_mode?: string
          theme?: string
          time_format?: string
          university?: string | null
          updated_at?: string
          wa_reminder_days_before?: number
          wa_reminder_enabled?: boolean
          wa_reminder_hours_before?: number
          wa_reminder_time?: string
          whatsapp_number?: string | null
          whatsapp_verified?: boolean
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          language?: string
          major?: string | null
          nim?: string | null
          notifs_last_read_at?: string | null
          onboarding_completed?: boolean
          privacy_accepted?: boolean
          privacy_accepted_at?: string | null
          semester?: number | null
          snow_mode?: string
          theme?: string
          time_format?: string
          university?: string | null
          updated_at?: string
          wa_reminder_days_before?: number
          wa_reminder_enabled?: boolean
          wa_reminder_hours_before?: number
          wa_reminder_time?: string
          whatsapp_number?: string | null
          whatsapp_verified?: boolean
        }
        Relationships: []
      }
      push_delivery_logs: {
        Row: {
          error_message: string | null
          event_key: string
          id: string
          sent_at: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          error_message?: string | null
          event_key: string
          id?: string
          sent_at?: string
          status?: string
          user_id: string
        }
        Update: {
          error_message?: string | null
          event_key?: string
          id?: string
          sent_at?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          updated_at: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          updated_at?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          updated_at?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      schedules: {
        Row: {
          class_code: string | null
          class_id: string | null
          course_name: string
          created_at: string
          day_of_week: number
          effective_from: string | null
          effective_until: string | null
          end_time: string
          event_date: string | null
          exam_type: string | null
          exceptions: string[]
          external_uid: string | null
          id: string
          lecturer: string | null
          link: string | null
          notes: string | null
          room: string | null
          schedule_type: string
          source: string
          start_time: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          class_code?: string | null
          class_id?: string | null
          course_name: string
          created_at?: string
          day_of_week: number
          effective_from?: string | null
          effective_until?: string | null
          end_time: string
          event_date?: string | null
          exam_type?: string | null
          exceptions?: string[]
          external_uid?: string | null
          id?: string
          lecturer?: string | null
          link?: string | null
          notes?: string | null
          room?: string | null
          schedule_type?: string
          source?: string
          start_time: string
          updated_at?: string
          user_id: string
        }
        Update: {
          class_code?: string | null
          class_id?: string | null
          course_name?: string
          created_at?: string
          day_of_week?: number
          effective_from?: string | null
          effective_until?: string | null
          end_time?: string
          event_date?: string | null
          exam_type?: string | null
          exceptions?: string[]
          external_uid?: string | null
          id?: string
          lecturer?: string | null
          link?: string | null
          notes?: string | null
          room?: string | null
          schedule_type?: string
          source?: string
          start_time?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "schedules_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedules_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      study_group_members: {
        Row: {
          group_id: string
          id: string
          joined_at: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          group_id: string
          id?: string
          joined_at?: string
          role?: string
          user_id: string
        }
        Update: {
          group_id?: string
          id?: string
          joined_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "study_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "study_group_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      study_groups: {
        Row: {
          class_id: string | null
          course_name: string
          created_at: string
          created_by: string
          description: string | null
          due_at: string | null
          id: string
          invite_code: string | null
          member_count_target: number | null
          name: string
          progress: number
          subtasks: NonNullable<Json>
          task_title: string | null
          updated_at: string
          workspace_url: string | null
        }
        ComputedFields: never
        Insert: {
          class_id?: string | null
          course_name?: string
          created_at?: string
          created_by: string
          description?: string | null
          due_at?: string | null
          id?: string
          invite_code?: string | null
          member_count_target?: number | null
          name: string
          progress?: number
          subtasks?: NonNullable<Json>
          task_title?: string | null
          updated_at?: string
          workspace_url?: string | null
        }
        Update: {
          class_id?: string | null
          course_name?: string
          created_at?: string
          created_by?: string
          description?: string | null
          due_at?: string | null
          id?: string
          invite_code?: string | null
          member_count_target?: number | null
          name?: string
          progress?: number
          subtasks?: NonNullable<Json>
          task_title?: string | null
          updated_at?: string
          workspace_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "study_groups_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "study_groups_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      task_user_status: {
        Row: {
          completed_at: string | null
          id: string
          private_notes: string | null
          status: string
          task_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          id?: string
          private_notes?: string | null
          status?: string
          task_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          id?: string
          private_notes?: string | null
          status?: string
          task_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_user_status_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_user_status_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          class_id: string | null
          course_name: string
          created_at: string
          description: string | null
          due_at: string
          elena_url: string | null
          external_uid: string | null
          id: string
          priority: string
          private_notes: string | null
          source: string
          status: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          class_id?: string | null
          course_name?: string
          created_at?: string
          description?: string | null
          due_at: string
          elena_url?: string | null
          external_uid?: string | null
          id?: string
          priority?: string
          private_notes?: string | null
          source?: string
          status?: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          class_id?: string | null
          course_name?: string
          created_at?: string
          description?: string | null
          due_at?: string
          elena_url?: string | null
          external_uid?: string | null
          id?: string
          priority?: string
          private_notes?: string | null
          source?: string
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_controls: {
        Row: {
          alin_daily_limit: number | null
          banned_at: string | null
          banned_reason: string | null
          dev_notes: string | null
          force_logout_at: string | null
          is_banned: boolean
          push_disabled: boolean
          updated_at: string
          user_id: string
          wa_disabled: boolean
        }
        ComputedFields: never
        Insert: {
          alin_daily_limit?: number | null
          banned_at?: string | null
          banned_reason?: string | null
          dev_notes?: string | null
          force_logout_at?: string | null
          is_banned?: boolean
          push_disabled?: boolean
          updated_at?: string
          user_id: string
          wa_disabled?: boolean
        }
        Update: {
          alin_daily_limit?: number | null
          banned_at?: string | null
          banned_reason?: string | null
          dev_notes?: string | null
          force_logout_at?: string | null
          is_banned?: boolean
          push_disabled?: boolean
          updated_at?: string
          user_id?: string
          wa_disabled?: boolean
        }
        Relationships: []
      }
      wa_reminder_logs: {
        Row: {
          error_message: string | null
          id: string
          phone_number: string
          provider: string
          provider_message_id: string | null
          reminder_type: string
          sent_at: string
          status: string
          task_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          error_message?: string | null
          id?: string
          phone_number: string
          provider?: string
          provider_message_id?: string | null
          reminder_type?: string
          sent_at?: string
          status?: string
          task_id?: string | null
          user_id: string
        }
        Update: {
          error_message?: string | null
          id?: string
          phone_number?: string
          provider?: string
          provider_message_id?: string | null
          reminder_type?: string
          sent_at?: string
          status?: string
          task_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wa_reminder_logs_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wa_reminder_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_class_members: {
        Args: { p_class_id: string }
        Returns: {
          avatar_url: string
          full_name: string
          joined_at: string
          role: string
          user_id: string
        }[]
      }
      get_study_group_members: {
        Args: { p_group_id: string }
        Returns: {
          avatar_url: string
          full_name: string
          joined_at: string
          role: string
          user_id: string
        }[]
      }
      join_class_by_code: {
        Args: { p_code: string }
        Returns: {
          code: string
          color: string
          course_code: string | null
          created_at: string
          created_by: string
          description: string | null
          id: string
          lecturer: string | null
          name: string
          room: string | null
          semester_label: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "classes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      join_study_group_by_code: {
        Args: { p_code: string }
        Returns: {
          class_id: string | null
          course_name: string
          created_at: string
          created_by: string
          description: string | null
          due_at: string | null
          id: string
          invite_code: string | null
          member_count_target: number | null
          name: string
          progress: number
          subtasks: NonNullable<Json>
          task_title: string | null
          updated_at: string
          workspace_url: string | null
        }
        SetofOptions: {
          from: "*"
          to: "study_groups"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
