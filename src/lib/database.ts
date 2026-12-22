export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      chores: {
        Row: {
          assignee: string;
          completed_at: string | null;
          completed_by: string | null;
          created_at: string;
          created_by: string;
          done: boolean;
          due_date: string;
          id: string;
          space_id: string;
          title: string;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          assignee: string;
          completed_at?: string | null;
          completed_by?: string | null;
          created_at?: string;
          created_by?: string;
          done?: boolean;
          due_date: string;
          id?: string;
          space_id: string;
          title: string;
          version?: number;
        };
        Update: {
          assignee?: string;
          completed_at?: string | null;
          completed_by?: string | null;
          created_at?: string;
          created_by?: string;
          done?: boolean;
          due_date?: string;
          id?: string;
          space_id?: string;
          title?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "chores_space_id_assignee_fkey";
            columns: ["space_id", "assignee"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["space_id", "user_id"];
          },
          {
            foreignKeyName: "chores_space_id_completed_by_fkey";
            columns: ["space_id", "completed_by"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["space_id", "user_id"];
          },
          {
            foreignKeyName: "chores_space_id_created_by_fkey";
            columns: ["space_id", "created_by"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["space_id", "user_id"];
          },
          {
            foreignKeyName: "chores_space_id_fkey";
            columns: ["space_id"];
            isOneToOne: false;
            referencedRelation: "spaces";
            referencedColumns: ["id"];
          },
        ];
      };
      expense_shares: {
        Row: {
          created_at: string;
          expense_id: string;
          id: string;
          member: string;
          share_paise: number;
          space_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          expense_id: string;
          id?: string;
          member: string;
          share_paise: number;
          space_id: string;
        };
        Update: {
          created_at?: string;
          expense_id?: string;
          id?: string;
          member?: string;
          share_paise?: number;
          space_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "expense_shares_space_id_expense_id_fkey";
            columns: ["space_id", "expense_id"];
            isOneToOne: false;
            referencedRelation: "expenses";
            referencedColumns: ["space_id", "id"];
          },
          {
            foreignKeyName: "expense_shares_space_id_fkey";
            columns: ["space_id"];
            isOneToOne: false;
            referencedRelation: "spaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "expense_shares_space_id_member_fkey";
            columns: ["space_id", "member"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["space_id", "user_id"];
          },
        ];
      };
      expenses: {
        Row: {
          amount_paise: number;
          created_at: string;
          created_by: string;
          description: string;
          id: string;
          incurred: string;
          payer: string;
          request_id: string;
          space_id: string;
          split_mode: string;
        };
        ComputedFields: never;
        Insert: {
          amount_paise: number;
          created_at?: string;
          created_by?: string;
          description: string;
          id?: string;
          incurred: string;
          payer: string;
          request_id: string;
          space_id: string;
          split_mode: string;
        };
        Update: {
          amount_paise?: number;
          created_at?: string;
          created_by?: string;
          description?: string;
          id?: string;
          incurred?: string;
          payer?: string;
          request_id?: string;
          space_id?: string;
          split_mode?: string;
        };
        Relationships: [
          {
            foreignKeyName: "expenses_space_id_created_by_fkey";
            columns: ["space_id", "created_by"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["space_id", "user_id"];
          },
          {
            foreignKeyName: "expenses_space_id_fkey";
            columns: ["space_id"];
            isOneToOne: false;
            referencedRelation: "spaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "expenses_space_id_payer_fkey";
            columns: ["space_id", "payer"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["space_id", "user_id"];
          },
        ];
      };
      grocery_items: {
        Row: {
          assignee: string | null;
          created_at: string;
          created_by: string;
          done: boolean;
          id: string;
          name: string;
          purchased_at: string | null;
          purchased_by: string | null;
          quantity: string | null;
          space_id: string;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          assignee?: string | null;
          created_at?: string;
          created_by?: string;
          done?: boolean;
          id?: string;
          name: string;
          purchased_at?: string | null;
          purchased_by?: string | null;
          quantity?: string | null;
          space_id: string;
          version?: number;
        };
        Update: {
          assignee?: string | null;
          created_at?: string;
          created_by?: string;
          done?: boolean;
          id?: string;
          name?: string;
          purchased_at?: string | null;
          purchased_by?: string | null;
          quantity?: string | null;
          space_id?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "grocery_items_space_id_assignee_fkey";
            columns: ["space_id", "assignee"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["space_id", "user_id"];
          },
          {
            foreignKeyName: "grocery_items_space_id_created_by_fkey";
            columns: ["space_id", "created_by"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["space_id", "user_id"];
          },
          {
            foreignKeyName: "grocery_items_space_id_fkey";
            columns: ["space_id"];
            isOneToOne: false;
            referencedRelation: "spaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "grocery_items_space_id_purchased_by_fkey";
            columns: ["space_id", "purchased_by"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["space_id", "user_id"];
          },
        ];
      };
      invitations: {
        Row: {
          created_at: string;
          digest: string;
          expires_at: string;
          id: string;
          redeemed_at: string | null;
          revoked_at: string | null;
          space_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          digest: string;
          expires_at?: string;
          id?: string;
          redeemed_at?: string | null;
          revoked_at?: string | null;
          space_id: string;
        };
        Update: {
          created_at?: string;
          digest?: string;
          expires_at?: string;
          id?: string;
          redeemed_at?: string | null;
          revoked_at?: string | null;
          space_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "invitations_space_id_fkey";
            columns: ["space_id"];
            isOneToOne: false;
            referencedRelation: "spaces";
            referencedColumns: ["id"];
          },
        ];
      };
      memberships: {
        Row: {
          created_at: string;
          id: string;
          joined_at: string;
          role: string;
          space_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          joined_at?: string;
          role?: string;
          space_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          joined_at?: string;
          role?: string;
          space_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "memberships_space_id_fkey";
            columns: ["space_id"];
            isOneToOne: false;
            referencedRelation: "spaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "memberships_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar: string | null;
          created_at: string;
          display_name: string;
          id: string;
        };
        ComputedFields: never;
        Insert: {
          avatar?: string | null;
          created_at?: string;
          display_name: string;
          id: string;
        };
        Update: {
          avatar?: string | null;
          created_at?: string;
          display_name?: string;
          id?: string;
        };
        Relationships: [];
      };
      settlements: {
        Row: {
          amount_paise: number;
          created_at: string;
          created_by: string;
          id: string;
          recipient: string;
          request_id: string;
          sender: string;
          space_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount_paise: number;
          created_at?: string;
          created_by?: string;
          id?: string;
          recipient: string;
          request_id: string;
          sender: string;
          space_id: string;
        };
        Update: {
          amount_paise?: number;
          created_at?: string;
          created_by?: string;
          id?: string;
          recipient?: string;
          request_id?: string;
          sender?: string;
          space_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "settlements_space_id_created_by_fkey";
            columns: ["space_id", "created_by"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["space_id", "user_id"];
          },
          {
            foreignKeyName: "settlements_space_id_fkey";
            columns: ["space_id"];
            isOneToOne: false;
            referencedRelation: "spaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "settlements_space_id_recipient_fkey";
            columns: ["space_id", "recipient"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["space_id", "user_id"];
          },
          {
            foreignKeyName: "settlements_space_id_sender_fkey";
            columns: ["space_id", "sender"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["space_id", "user_id"];
          },
        ];
      };
      spaces: {
        Row: {
          created_at: string;
          creator: string;
          id: string;
          name: string;
          timezone: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          creator: string;
          id?: string;
          name: string;
          timezone?: string;
        };
        Update: {
          created_at?: string;
          creator?: string;
          id?: string;
          name?: string;
          timezone?: string;
        };
        Relationships: [
          {
            foreignKeyName: "spaces_creator_fkey";
            columns: ["creator"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      create_space: { Args: { label: string }; Returns: string };
      household_ledger: {
        Args: { s: string };
        Returns: {
          expenses: Database["public"]["Tables"]["expenses"]["Row"][];
          payments: Database["public"]["Tables"]["settlements"]["Row"][];
          shares: Database["public"]["Tables"]["expense_shares"]["Row"][];
        }[];
      };
      issue_invite: { Args: { s: string }; Returns: string };
      join_space: { Args: { code: string }; Returns: string };
      post_expense: {
        Args: {
          day: string;
          label: string;
          mode: string;
          paid_by: string;
          parts: Json;
          req: string;
          s: string;
          total: number;
        };
        Returns: string;
      };
      record_payment: {
        Args: { payee: string; req: string; s: string; total: number };
        Returns: string;
      };
      revoke_invite: { Args: { s: string }; Returns: undefined };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const;
