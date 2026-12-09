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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      account_verifications: {
        Row: {
          account_name: string | null
          account_number_last4: string
          bank_code: string
          bank_name: string | null
          created_at: string
          error_message: string | null
          id: string
          success: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_name?: string | null
          account_number_last4: string
          bank_code: string
          bank_name?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          success?: boolean
          user_id: string
        }
        Update: {
          account_name?: string | null
          account_number_last4?: string
          bank_code?: string
          bank_name?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          success?: boolean
          user_id?: string
        }
        Relationships: []
      }
      admin_notification_prefs: {
        Row: {
          admin_user_id: string
          created_at: string
          id: string
          new_payment: boolean
          new_registration: boolean
          new_withdrawal: boolean
          system_alert: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_user_id: string
          created_at?: string
          id?: string
          new_payment?: boolean
          new_registration?: boolean
          new_withdrawal?: boolean
          system_alert?: boolean
          updated_at?: string
        }
        Update: {
          admin_user_id?: string
          created_at?: string
          id?: string
          new_payment?: boolean
          new_registration?: boolean
          new_withdrawal?: boolean
          system_alert?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      admin_push_subscriptions: {
        Row: {
          active: boolean
          admin_user_id: string
          auth: string
          created_at: string
          device_name: string | null
          endpoint: string
          id: string
          last_used_at: string | null
          p256dh: string
          platform: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          admin_user_id: string
          auth: string
          created_at?: string
          device_name?: string | null
          endpoint: string
          id?: string
          last_used_at?: string | null
          p256dh: string
          platform?: string | null
        }
        Update: {
          active?: boolean
          admin_user_id?: string
          auth?: string
          created_at?: string
          device_name?: string | null
          endpoint?: string
          id?: string
          last_used_at?: string | null
          p256dh?: string
          platform?: string | null
        }
        Relationships: []
      }
      admin_users: {
        Row: {
          access_level: Database["public"]["Enums"]["app_role"]
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_level?: Database["public"]["Enums"]["app_role"]
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          access_level?: Database["public"]["Enums"]["app_role"]
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          action: string
          admin_id: string | null
          created_at: string
          id: string
          new_value: Json | null
          previous_value: Json | null
          reason: string | null
          target: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_id?: string | null
          created_at?: string
          id?: string
          new_value?: Json | null
          previous_value?: Json | null
          reason?: string | null
          target?: string | null
        }
        Update: {
          action?: string
          admin_id?: string | null
          created_at?: string
          id?: string
          new_value?: Json | null
          previous_value?: Json | null
          reason?: string | null
          target?: string | null
        }
        Relationships: []
      }
      balance_adjustments: {
        Row: {
          admin_id: string
          amount: number
          created_at: string
          id: string
          new_balance: number
          previous_balance: number
          reason: string
          reference: string
          seen_at: string | null
          transaction_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          amount: number
          created_at?: string
          id?: string
          new_balance: number
          previous_balance: number
          reason?: string
          reference: string
          seen_at?: string | null
          transaction_id?: string | null
          user_id: string
        }
        Update: {
          admin_id?: string
          amount?: number
          created_at?: string
          id?: string
          new_balance?: number
          previous_balance?: number
          reason?: string
          reference?: string
          seen_at?: string | null
          transaction_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "balance_adjustments_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      car_plans: {
        Row: {
          active: boolean
          brand: string | null
          category: string
          collection: string | null
          created_at: string
          description: string | null
          duration: string | null
          eligibility: string
          id: string
          image_key: string
          image_url: string | null
          is_featured: boolean
          is_new: boolean
          is_premium: boolean
          name: string
          price: number
          reward_amount: number
          sort_order: number
          terms: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          brand?: string | null
          category?: string
          collection?: string | null
          created_at?: string
          description?: string | null
          duration?: string | null
          eligibility?: string
          id?: string
          image_key?: string
          image_url?: string | null
          is_featured?: boolean
          is_new?: boolean
          is_premium?: boolean
          name: string
          price: number
          reward_amount: number
          sort_order?: number
          terms?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          brand?: string | null
          category?: string
          collection?: string | null
          created_at?: string
          description?: string | null
          duration?: string | null
          eligibility?: string
          id?: string
          image_key?: string
          image_url?: string | null
          is_featured?: boolean
          is_new?: boolean
          is_premium?: boolean
          name?: string
          price?: number
          reward_amount?: number
          sort_order?: number
          terms?: string
          updated_at?: string
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          admin_id: string | null
          audio_path: string | null
          body: string
          created_at: string
          delivered_at: string | null
          file_name: string | null
          file_size: number | null
          id: string
          image_path: string | null
          is_auto: boolean
          read_at: string | null
          sender: string
          user_id: string
          voice: string | null
        }
        ComputedFields: never
        Insert: {
          admin_id?: string | null
          audio_path?: string | null
          body: string
          created_at?: string
          delivered_at?: string | null
          file_name?: string | null
          file_size?: number | null
          id?: string
          image_path?: string | null
          is_auto?: boolean
          read_at?: string | null
          sender: string
          user_id: string
          voice?: string | null
        }
        Update: {
          admin_id?: string | null
          audio_path?: string | null
          body?: string
          created_at?: string
          delivered_at?: string | null
          file_name?: string | null
          file_size?: number | null
          id?: string
          image_path?: string | null
          is_auto?: boolean
          read_at?: string | null
          sender?: string
          user_id?: string
          voice?: string | null
        }
        Relationships: []
      }
      deposits: {
        Row: {
          amount: number
          created_at: string
          fee: number
          id: string
          payment_date: string | null
          payment_method_id: string | null
          payment_reference: string
          receipt_path: string | null
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          total: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          fee?: number
          id?: string
          payment_date?: string | null
          payment_method_id?: string | null
          payment_reference: string
          receipt_path?: string | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          total: number
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          fee?: number
          id?: string
          payment_date?: string | null
          payment_method_id?: string | null
          payment_reference?: string
          receipt_path?: string | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          total?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "deposits_payment_method_id_fkey"
            columns: ["payment_method_id"]
            isOneToOne: false
            referencedRelation: "payment_methods"
            referencedColumns: ["id"]
          },
        ]
      }
      email_notifications: {
        Row: {
          audience: string
          created_at: string
          email: string
          error_message: string | null
          id: string
          notification_type: string
          related_id: string | null
          related_type: string | null
          status: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          audience?: string
          created_at?: string
          email: string
          error_message?: string | null
          id?: string
          notification_type: string
          related_id?: string | null
          related_type?: string | null
          status?: string
          user_id?: string | null
        }
        Update: {
          audience?: string
          created_at?: string
          email?: string
          error_message?: string | null
          id?: string
          notification_type?: string
          related_id?: string | null
          related_type?: string | null
          status?: string
          user_id?: string | null
        }
        Relationships: []
      }
      nexora_codes: {
        Row: {
          active: boolean
          created_at: string
          description: string
          expires_at: string | null
          id: string
          maximum_uses: number | null
          name: string
          price: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          description?: string
          expires_at?: string | null
          id?: string
          maximum_uses?: number | null
          name?: string
          price?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          description?: string
          expires_at?: string | null
          id?: string
          maximum_uses?: number | null
          name?: string
          price?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          message: string
          read_at: string | null
          title: string
          type: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          read_at?: string | null
          title: string
          type?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          read_at?: string | null
          title?: string
          type?: string
          user_id?: string | null
        }
        Relationships: []
      }
      payment_methods: {
        Row: {
          account_name: string | null
          account_number: string | null
          active: boolean
          bank_name: string | null
          created_at: string
          currency: string
          fee: number
          id: string
          instructions: string | null
          maximum_deposit: number
          minimum_deposit: number
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_name?: string | null
          account_number?: string | null
          active?: boolean
          bank_name?: string | null
          created_at?: string
          currency?: string
          fee?: number
          id?: string
          instructions?: string | null
          maximum_deposit?: number
          minimum_deposit?: number
          name: string
          updated_at?: string
        }
        Update: {
          account_name?: string | null
          account_number?: string | null
          active?: boolean
          bank_name?: string | null
          created_at?: string
          currency?: string
          fee?: number
          id?: string
          instructions?: string | null
          maximum_deposit?: number
          minimum_deposit?: number
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount: number
          approval_seen_at: string | null
          car_plan_id: string | null
          created_at: string
          id: string
          kind: string
          payment_method_id: string | null
          reference: string
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          reward_amount: number
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          approval_seen_at?: string | null
          car_plan_id?: string | null
          created_at?: string
          id?: string
          kind?: string
          payment_method_id?: string | null
          reference: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          reward_amount?: number
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          approval_seen_at?: string | null
          car_plan_id?: string | null
          created_at?: string
          id?: string
          kind?: string
          payment_method_id?: string | null
          reference?: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          reward_amount?: number
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_car_plan_id_fkey"
            columns: ["car_plan_id"]
            isOneToOne: false
            referencedRelation: "car_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_payment_method_id_fkey"
            columns: ["payment_method_id"]
            isOneToOne: false
            referencedRelation: "payment_methods"
            referencedColumns: ["id"]
          },
        ]
      }
      pin_packages: {
        Row: {
          active: boolean
          id: number
          instructions: string
          name: string
          price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          id?: number
          instructions: string
          name: string
          price: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          id?: number
          instructions?: string
          name?: string
          price?: number
          updated_at?: string
        }
        Relationships: []
      }
      pin_purchases: {
        Row: {
          amount: number
          created_at: string
          id: string
          package_name: string
          payment_method_id: string
          receipt_path: string
          reference: string
          rejection_reason: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id: string
          package_name: string
          payment_method_id: string
          receipt_path: string
          reference: string
          rejection_reason?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          package_name?: string
          payment_method_id?: string
          receipt_path?: string
          reference?: string
          rejection_reason?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pin_purchases_payment_method_id_fkey"
            columns: ["payment_method_id"]
            isOneToOne: false
            referencedRelation: "payment_methods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pin_purchases_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_collections: {
        Row: {
          created_at: string
          id: string
          label: string
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          label: string
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          id?: string
          label?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      plan_reviews: {
        Row: {
          avatar_url: string | null
          car_plan_id: string | null
          created_at: string
          display_name: string
          hidden: boolean
          id: string
          message: string
          payment_id: string
          rating: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          car_plan_id?: string | null
          created_at?: string
          display_name: string
          hidden?: boolean
          id?: string
          message?: string
          payment_id: string
          rating: number
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          car_plan_id?: string | null
          created_at?: string
          display_name?: string
          hidden?: boolean
          id?: string
          message?: string
          payment_id?: string
          rating?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_reviews_car_plan_id_fkey"
            columns: ["car_plan_id"]
            isOneToOne: false
            referencedRelation: "car_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plan_reviews_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: true
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          account_status: string
          avatar_url: string | null
          country: string | null
          created_at: string
          currency: string
          dial_code: string | null
          email_verified: boolean
          first_name: string
          id: string
          last_name: string
          last_seen_at: string | null
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_status?: string
          avatar_url?: string | null
          country?: string | null
          created_at?: string
          currency?: string
          dial_code?: string | null
          email_verified?: boolean
          first_name?: string
          id: string
          last_name?: string
          last_seen_at?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          account_status?: string
          avatar_url?: string | null
          country?: string | null
          created_at?: string
          currency?: string
          dial_code?: string | null
          email_verified?: boolean
          first_name?: string
          id?: string
          last_name?: string
          last_seen_at?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      purchase_pins: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          id: string
          issued_at: string | null
          purchase_id: string | null
          status: string
          updated_at: string
          used_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by?: string | null
          id?: string
          issued_at?: string | null
          purchase_id?: string | null
          status?: string
          updated_at?: string
          used_at?: string | null
          user_id?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          id?: string
          issued_at?: string | null
          purchase_id?: string | null
          status?: string
          updated_at?: string
          used_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "purchase_pins_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: true
            referencedRelation: "pin_purchases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_pins_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      receipts: {
        Row: {
          created_at: string
          file_path: string
          id: string
          note: string | null
          payment_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_path: string
          id?: string
          note?: string | null
          payment_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          file_path?: string
          id?: string
          note?: string | null
          payment_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "receipts_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      reward_spins: {
        Row: {
          accepted_at: string | null
          credited_transaction_id: string | null
          id: string
          idempotency_key: string
          reward_amount: number
          spun_at: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          credited_transaction_id?: string | null
          id?: string
          idempotency_key: string
          reward_amount?: number
          spun_at?: string
          status?: string
          user_id: string
        }
        Update: {
          accepted_at?: string | null
          credited_transaction_id?: string | null
          id?: string
          idempotency_key?: string
          reward_amount?: number
          spun_at?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reward_spins_credited_transaction_id_fkey"
            columns: ["credited_transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      reward_transactions: {
        Row: {
          amount: number
          created_at: string
          id: string
          reward_spin_id: string
          transaction_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          reward_spin_id: string
          transaction_id: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          reward_spin_id?: string
          transaction_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reward_transactions_reward_spin_id_fkey"
            columns: ["reward_spin_id"]
            isOneToOne: true
            referencedRelation: "reward_spins"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reward_transactions_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: true
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      settings: {
        Row: {
          created_at: string
          description: string | null
          id: string
          key: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          key: string
          updated_at?: string
          updated_by?: string | null
          value: NonNullable<Json>
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      support_tickets: {
        Row: {
          admin_reply: string | null
          created_at: string
          id: string
          message: string
          status: string
          subject: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_reply?: string | null
          created_at?: string
          id?: string
          message: string
          status?: string
          subject: string
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_reply?: string | null
          created_at?: string
          id?: string
          message?: string
          status?: string
          subject?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      transactions: {
        Row: {
          amount: number
          created_at: string
          currency: string
          description: string
          fee: number
          id: string
          metadata: NonNullable<Json>
          provider_reference: string | null
          reference: string
          status: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          description: string
          fee?: number
          id?: string
          metadata?: NonNullable<Json>
          provider_reference?: string | null
          reference: string
          status?: string
          type: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          description?: string
          fee?: number
          id?: string
          metadata?: NonNullable<Json>
          provider_reference?: string | null
          reference?: string
          status?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      video_tutorials: {
        Row: {
          created_at: string
          created_by: string
          description: string
          id: string
          published: boolean
          sort_order: number
          thumbnail_path: string | null
          title: string
          updated_at: string
          video_path: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          description?: string
          id?: string
          published?: boolean
          sort_order?: number
          thumbnail_path?: string | null
          title: string
          updated_at?: string
          video_path: string
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string
          id?: string
          published?: boolean
          sort_order?: number
          thumbnail_path?: string | null
          title?: string
          updated_at?: string
          video_path?: string
        }
        Relationships: []
      }
      wallets: {
        Row: {
          available_balance: number
          created_at: string
          currency: string
          id: string
          pending_balance: number
          promotional_balance: number
          updated_at: string
          user_id: string
          withdrawable_balance: number
        }
        ComputedFields: never
        Insert: {
          available_balance?: number
          created_at?: string
          currency?: string
          id?: string
          pending_balance?: number
          promotional_balance?: number
          updated_at?: string
          user_id: string
          withdrawable_balance?: number
        }
        Update: {
          available_balance?: number
          created_at?: string
          currency?: string
          id?: string
          pending_balance?: number
          promotional_balance?: number
          updated_at?: string
          user_id?: string
          withdrawable_balance?: number
        }
        Relationships: []
      }
      withdrawal_codes: {
        Row: {
          active: boolean
          assigned_user_id: string | null
          code: string
          created_at: string
          created_by: string | null
          description: string
          expires_at: string | null
          id: string
          label: string
          maximum_uses: number | null
          notes: string | null
          price: number
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          assigned_user_id?: string | null
          code: string
          created_at?: string
          created_by?: string | null
          description?: string
          expires_at?: string | null
          id?: string
          label?: string
          maximum_uses?: number | null
          notes?: string | null
          price?: number
          status?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          assigned_user_id?: string | null
          code?: string
          created_at?: string
          created_by?: string | null
          description?: string
          expires_at?: string | null
          id?: string
          label?: string
          maximum_uses?: number | null
          notes?: string | null
          price?: number
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      withdrawals: {
        Row: {
          account_name: string
          account_number_last4: string
          account_verified: boolean
          admin_note: string | null
          amount: number
          bank_code: string | null
          bank_name: string
          created_at: string
          currency: string
          fee: number
          id: string
          method: string
          net_amount: number
          provider_reference: string | null
          reference: string
          reviewed_by: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_name: string
          account_number_last4: string
          account_verified?: boolean
          admin_note?: string | null
          amount: number
          bank_code?: string | null
          bank_name: string
          created_at?: string
          currency?: string
          fee?: number
          id?: string
          method?: string
          net_amount: number
          provider_reference?: string | null
          reference: string
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          account_name?: string
          account_number_last4?: string
          account_verified?: boolean
          admin_note?: string | null
          amount?: number
          bank_code?: string | null
          bank_name?: string
          created_at?: string
          currency?: string
          fee?: number
          id?: string
          method?: string
          net_amount?: number
          provider_reference?: string | null
          reference?: string
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      account_status_for_email: { Args: { _email: string }; Returns: string }
      adjust_member_balance_atomically: {
        Args: {
          _admin_id: string
          _amount: number
          _reason: string
          _user_id: string
        }
        Returns: Json
      }
      admin_chat_user_emails: {
        Args: { _ids: string[] }
        Returns: {
          email: string
          id: string
        }[]
      }
      admin_find_user_by_email: {
        Args: { _email: string }
        Returns: {
          created_at: string
          email: string
          id: string
        }[]
      }
      credit_pin_purchase: {
        Args: { _purchase_id: string }
        Returns: undefined
      }
      currency_for_dial_code: { Args: { _dial: string }; Returns: string }
      debit_wallet_for_withdrawal: {
        Args: { _amount: number; _user_id: string }
        Returns: number
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_account_active: { Args: { _user_id: string }; Returns: boolean }
      plan_review_stats: {
        Args: Record<PropertyKey, never>
        Returns: {
          average: number
          total: number
        }[]
      }
      refund_wallet_withdrawal: {
        Args: { _amount: number; _user_id: string }
        Returns: undefined
      }
      request_pin_withdrawal: {
        Args: {
          _account_name: string
          _amount: number
          _bank_name: string
          _last4: string
          _pin_id: string
          _user_id: string
        }
        Returns: Json
      }
      reverse_payment_approval: {
        Args: { _admin_id: string; _payment_id: string; _reason: string }
        Returns: Json
      }
      reverse_withdrawal_approval: {
        Args: {
          _admin_id: string
          _paid_externally: boolean
          _reason: string
          _withdrawal_id: string
        }
        Returns: Json
      }
      review_payment_atomically: {
        Args: {
          _admin_id: string
          _decision: string
          _payment_id: string
          _reason: string
        }
        Returns: Json
      }
      review_pin_purchase: {
        Args: {
          _admin_id: string
          _decision: string
          _id: string
          _reason: string
        }
        Returns: Json
      }
      submit_order_payment_atomically: {
        Args: {
          _expected_amount: number
          _kind: string
          _method_id: string
          _plan_id: string
          _receipt_path: string
          _reference: string
          _user_id: string
        }
        Returns: Json
      }
      submit_pin_purchase: {
        Args: {
          _expected_price: number
          _id: string
          _method_id: string
          _receipt_path: string
          _user_id: string
        }
        Returns: Json
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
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
    Enums: {
      app_role: ["admin", "moderator", "user"],
    },
  },
} as const
