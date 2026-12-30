export type IssueCategory =
  | 'snatching'
  | 'theft'
  | 'broken_road'
  | 'streetlight'
  | 'open_manhole'
  | 'garbage'
  | 'water_sewage'
  | 'other';

export type IssueStatus =
  | 'pending'
  | 'confirmed'
  | 'in_progress'
  | 'fixed'
  | 'rejected';

export type UserRole = 'citizen' | 'councilor' | 'authority' | 'admin';

export type Department =
  | 'police'
  | 'roads'
  | 'power'
  | 'water_sewerage'
  | 'sanitation';

export type TriageState = 'pending_triage' | 'triaged' | 'invalid';

export type ProfileRow = {
  id: string;
  role: UserRole;
  department: string | null;
  /** Assigned neighborhood for councilors (matches issues.area). */
  area: string | null;
  display_name: string | null;
};

export type IssueRow = {
  id: string;
  category: IssueCategory;
  title: string;
  summary: string;
  urgency: number;
  department: string;
  status: IssueStatus;
  area: string;
  lat: number;
  lng: number;
  location: unknown;
  report_count: number;
  is_demo: boolean;
  created_at: string;
  resolved_at: string | null;
};

export type ReportRow = {
  id: string;
  user_id: string;
  issue_id: string | null;
  raw_text: string;
  lat: number;
  lng: number;
  photo_path: string | null;
  triage_state: TriageState;
  created_at: string;
};

export type ConfirmationRow = {
  issue_id: string;
  user_id: string;
  created_at: string;
};

export type StatusHistoryRow = {
  id: number;
  issue_id: string;
  status: IssueStatus;
  note: string | null;
  changed_by: string | null;
  created_at: string;
};

export type AreaScorecardRow = {
  area: string;
  total_count: number;
  open_count: number;
  fixed_count: number;
  rejected_count: number;
  avg_fix_hours: number | null;
  fixed_last_7_days: number;
};

export type HotspotPairRow = {
  crime_issue_id: string;
  streetlight_issue_id: string;
  distance_meters: number;
};

export type ConfirmIssueResult = {
  issue_id: string;
  status: IssueStatus;
  report_count: number;
  already_confirmed: boolean;
};

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: '12';
  };
  public: {
    Tables: {
      profiles: {
        Row: ProfileRow;
        Insert: {
          id: string;
          role?: UserRole;
          department?: string | null;
          area?: string | null;
          display_name?: string | null;
        };
        Update: {
          id?: string;
          role?: UserRole;
          department?: string | null;
          area?: string | null;
          display_name?: string | null;
        };
        Relationships: [];
      };
      issues: {
        Row: IssueRow;
        Insert: {
          id?: string;
          category: IssueCategory;
          title: string;
          summary: string;
          urgency: number;
          department: string;
          status?: IssueStatus;
          area: string;
          lat: number;
          lng: number;
          location: unknown;
          report_count?: number;
          is_demo?: boolean;
          created_at?: string;
          resolved_at?: string | null;
        };
        Update: {
          id?: string;
          category?: IssueCategory;
          title?: string;
          summary?: string;
          urgency?: number;
          department?: string;
          status?: IssueStatus;
          area?: string;
          lat?: number;
          lng?: number;
          location?: unknown;
          report_count?: number;
          is_demo?: boolean;
          created_at?: string;
          resolved_at?: string | null;
        };
        Relationships: [];
      };
      reports: {
        Row: ReportRow;
        Insert: {
          id?: string;
          user_id: string;
          issue_id?: string | null;
          raw_text: string;
          lat: number;
          lng: number;
          photo_path?: string | null;
          triage_state?: TriageState;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          issue_id?: string | null;
          raw_text?: string;
          lat?: number;
          lng?: number;
          photo_path?: string | null;
          triage_state?: TriageState;
          created_at?: string;
        };
        Relationships: [];
      };
      confirmations: {
        Row: ConfirmationRow;
        Insert: {
          issue_id: string;
          user_id: string;
          created_at?: string;
        };
        Update: {
          issue_id?: string;
          user_id?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      status_history: {
        Row: StatusHistoryRow;
        Insert: {
          issue_id: string;
          status: IssueStatus;
          note?: string | null;
          changed_by?: string | null;
          created_at?: string;
        };
        Update: {
          issue_id?: string;
          status?: IssueStatus;
          note?: string | null;
          changed_by?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      find_nearby_issues: {
        Args: {
          p_lat: number;
          p_lng: number;
          p_category: IssueCategory;
          p_radius?: number;
        };
        Returns: IssueRow[];
      };
      confirm_issue: {
        Args: {
          p_issue_id: string;
          p_user_id: string;
        };
        Returns: ConfirmIssueResult[];
      };
      get_area_scorecard: {
        Args: Record<PropertyKey, never>;
        Returns: AreaScorecardRow[];
      };
      get_hotspot_pairs: {
        Args: Record<PropertyKey, never>;
        Returns: HotspotPairRow[];
      };
    };
    Enums: {
      issue_category: IssueCategory;
      issue_status: IssueStatus;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
