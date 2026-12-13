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
    PostgrestVersion: "17.1"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      artist_follows: {
        Row: {
          artist_id: string
          created_at: string
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          artist_id: string
          created_at?: string
          profile_id: string
        }
        Update: {
          artist_id?: string
          created_at?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "artist_follows_artist_id_fkey"
            columns: ["artist_id"]
            isOneToOne: false
            referencedRelation: "artists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "artist_follows_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "fan_points"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "artist_follows_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      artist_members: {
        Row: {
          artist_id: string
          created_at: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          artist_id: string
          created_at?: string
          role?: string
          user_id: string
        }
        Update: {
          artist_id?: string
          created_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "artist_members_artist_id_fkey"
            columns: ["artist_id"]
            isOneToOne: false
            referencedRelation: "artists"
            referencedColumns: ["id"]
          },
        ]
      }
      artists: {
        Row: {
          bio: string | null
          created_at: string
          genre: string | null
          handle: string
          id: string
          name: string
          photo_credit: string | null
          photo_path: string | null
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          created_at?: string
          genre?: string | null
          handle: string
          id?: string
          name: string
          photo_credit?: string | null
          photo_path?: string | null
        }
        Update: {
          bio?: string | null
          created_at?: string
          genre?: string | null
          handle?: string
          id?: string
          name?: string
          photo_credit?: string | null
          photo_path?: string | null
        }
        Relationships: []
      }
      drop_clips: {
        Row: {
          ai_score: number | null
          created_at: string
          drop_id: string
          duration_ms: number | null
          id: string
          profile_id: string
          squad_id: string | null
          storage_path: string
          used_in_edit: boolean
        }
        ComputedFields: never
        Insert: {
          ai_score?: number | null
          created_at?: string
          drop_id: string
          duration_ms?: number | null
          id?: string
          profile_id: string
          squad_id?: string | null
          storage_path: string
          used_in_edit?: boolean
        }
        Update: {
          ai_score?: number | null
          created_at?: string
          drop_id?: string
          duration_ms?: number | null
          id?: string
          profile_id?: string
          squad_id?: string | null
          storage_path?: string
          used_in_edit?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "drop_clips_drop_id_fkey"
            columns: ["drop_id"]
            isOneToOne: false
            referencedRelation: "drop_stats"
            referencedColumns: ["drop_id"]
          },
          {
            foreignKeyName: "drop_clips_drop_id_fkey"
            columns: ["drop_id"]
            isOneToOne: false
            referencedRelation: "drops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "drop_clips_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "fan_points"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "drop_clips_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "drop_clips_squad_id_fkey"
            columns: ["squad_id"]
            isOneToOne: false
            referencedRelation: "squad_points"
            referencedColumns: ["squad_id"]
          },
          {
            foreignKeyName: "drop_clips_squad_id_fkey"
            columns: ["squad_id"]
            isOneToOne: false
            referencedRelation: "squads"
            referencedColumns: ["id"]
          },
        ]
      }
      drop_edits: {
        Row: {
          caption: string | null
          created_at: string
          drop_id: string
          hashtags: string[]
          id: string
          poster_path: string | null
          ready_at: string | null
          status: string
          updated_at: string
          video_path: string | null
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          created_at?: string
          drop_id: string
          hashtags?: string[]
          id?: string
          poster_path?: string | null
          ready_at?: string | null
          status?: string
          updated_at?: string
          video_path?: string | null
        }
        Update: {
          caption?: string | null
          created_at?: string
          drop_id?: string
          hashtags?: string[]
          id?: string
          poster_path?: string | null
          ready_at?: string | null
          status?: string
          updated_at?: string
          video_path?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "drop_edits_drop_id_fkey"
            columns: ["drop_id"]
            isOneToOne: true
            referencedRelation: "drop_stats"
            referencedColumns: ["drop_id"]
          },
          {
            foreignKeyName: "drop_edits_drop_id_fkey"
            columns: ["drop_id"]
            isOneToOne: true
            referencedRelation: "drops"
            referencedColumns: ["id"]
          },
        ]
      }
      drops: {
        Row: {
          artist_id: string
          created_at: string
          event_id: string
          id: string
          starts_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          artist_id: string
          created_at?: string
          event_id: string
          id?: string
          starts_at?: string | null
          status?: string
        }
        Update: {
          artist_id?: string
          created_at?: string
          event_id?: string
          id?: string
          starts_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "drops_artist_id_fkey"
            columns: ["artist_id"]
            isOneToOne: false
            referencedRelation: "artists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "drops_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_artists: {
        Row: {
          artist_id: string
          billing: number
          event_id: string
        }
        ComputedFields: never
        Insert: {
          artist_id: string
          billing?: number
          event_id: string
        }
        Update: {
          artist_id?: string
          billing?: number
          event_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_artists_artist_id_fkey"
            columns: ["artist_id"]
            isOneToOne: false
            referencedRelation: "artists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_artists_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_fans: {
        Row: {
          event_id: string
          joined_at: string
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          event_id: string
          joined_at?: string
          profile_id: string
        }
        Update: {
          event_id?: string
          joined_at?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_fans_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_fans_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "fan_points"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "event_fans_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          blurb: string | null
          city: string
          cover_credit: string | null
          cover_path: string | null
          created_at: string
          created_by: string | null
          ends_at: string
          featured: boolean
          genres: string[]
          id: string
          kind: string
          lat: number | null
          lng: number | null
          name: string
          starts_at: string
          venue: string
        }
        ComputedFields: never
        Insert: {
          blurb?: string | null
          city: string
          cover_credit?: string | null
          cover_path?: string | null
          created_at?: string
          created_by?: string | null
          ends_at: string
          featured?: boolean
          genres?: string[]
          id?: string
          kind?: string
          lat?: number | null
          lng?: number | null
          name: string
          starts_at: string
          venue: string
        }
        Update: {
          blurb?: string | null
          city?: string
          cover_credit?: string | null
          cover_path?: string | null
          created_at?: string
          created_by?: string | null
          ends_at?: string
          featured?: boolean
          genres?: string[]
          id?: string
          kind?: string
          lat?: number | null
          lng?: number | null
          name?: string
          starts_at?: string
          venue?: string
        }
        Relationships: []
      }
      friend_snaps: {
        Row: {
          back_path: string
          caption: string | null
          created_at: string
          front_path: string | null
          id: string
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          back_path: string
          caption?: string | null
          created_at?: string
          front_path?: string | null
          id: string
          profile_id: string
        }
        Update: {
          back_path?: string
          caption?: string | null
          created_at?: string
          front_path?: string | null
          id?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "friend_snaps_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "fan_points"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "friend_snaps_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      friendships: {
        Row: {
          accepted_at: string | null
          addressee_id: string
          created_at: string
          id: string
          requester_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          addressee_id: string
          created_at?: string
          id?: string
          requester_id: string
          status?: string
        }
        Update: {
          accepted_at?: string | null
          addressee_id?: string
          created_at?: string
          id?: string
          requester_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "friendships_addressee_id_fkey"
            columns: ["addressee_id"]
            isOneToOne: false
            referencedRelation: "fan_points"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "friendships_addressee_id_fkey"
            columns: ["addressee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "friendships_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "fan_points"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "friendships_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      memories: {
        Row: {
          clip_id: string
          created_at: string
          drop_id: string
          event_id: string
          id: string
          profile_id: string
          seen_at: string | null
          unlock_at: string
        }
        ComputedFields: never
        Insert: {
          clip_id: string
          created_at?: string
          drop_id: string
          event_id: string
          id?: string
          profile_id: string
          seen_at?: string | null
          unlock_at: string
        }
        Update: {
          clip_id?: string
          created_at?: string
          drop_id?: string
          event_id?: string
          id?: string
          profile_id?: string
          seen_at?: string | null
          unlock_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "memories_clip_id_fkey"
            columns: ["clip_id"]
            isOneToOne: true
            referencedRelation: "drop_clips"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memories_drop_id_fkey"
            columns: ["drop_id"]
            isOneToOne: false
            referencedRelation: "drop_stats"
            referencedColumns: ["drop_id"]
          },
          {
            foreignKeyName: "memories_drop_id_fkey"
            columns: ["drop_id"]
            isOneToOne: false
            referencedRelation: "drops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memories_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memories_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "fan_points"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "memories_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string
          created_at: string
          id: string
          profile_id: string
          squad_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          profile_id: string
          squad_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          profile_id?: string
          squad_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "fan_points"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "messages_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_squad_id_fkey"
            columns: ["squad_id"]
            isOneToOne: false
            referencedRelation: "squad_points"
            referencedColumns: ["squad_id"]
          },
          {
            foreignKeyName: "messages_squad_id_fkey"
            columns: ["squad_id"]
            isOneToOne: false
            referencedRelation: "squads"
            referencedColumns: ["id"]
          },
        ]
      }
      point_redemptions: {
        Row: {
          code: string
          cost: number
          created_at: string
          id: string
          profile_id: string
          reward_id: string
          status: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          cost: number
          created_at?: string
          id?: string
          profile_id: string
          reward_id: string
          status?: string
          used_at?: string | null
        }
        Update: {
          code?: string
          cost?: number
          created_at?: string
          id?: string
          profile_id?: string
          reward_id?: string
          status?: string
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "point_redemptions_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "fan_points"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "point_redemptions_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "point_redemptions_reward_id_fkey"
            columns: ["reward_id"]
            isOneToOne: false
            referencedRelation: "point_rewards"
            referencedColumns: ["id"]
          },
        ]
      }
      point_rewards: {
        Row: {
          active: boolean
          cost: number
          created_at: string
          description: string | null
          id: string
          kind: string
          sort: number
          stock: number | null
          title: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          cost: number
          created_at?: string
          description?: string | null
          id?: string
          kind: string
          sort?: number
          stock?: number | null
          title: string
        }
        Update: {
          active?: boolean
          cost?: number
          created_at?: string
          description?: string | null
          id?: string
          kind?: string
          sort?: number
          stock?: number | null
          title?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          age_confirmed_at: string | null
          avatar_color: string | null
          avatar_path: string | null
          city: string | null
          consent_at: string | null
          created_at: string
          demo_points: number
          display_name: string | null
          full_name: string | null
          handle: string
          id: string
          parental_consent_at: string | null
        }
        ComputedFields: never
        Insert: {
          age_confirmed_at?: string | null
          avatar_color?: string | null
          avatar_path?: string | null
          city?: string | null
          consent_at?: string | null
          created_at?: string
          demo_points?: number
          display_name?: string | null
          full_name?: string | null
          handle: string
          id: string
          parental_consent_at?: string | null
        }
        Update: {
          age_confirmed_at?: string | null
          avatar_color?: string | null
          avatar_path?: string | null
          city?: string | null
          consent_at?: string | null
          created_at?: string
          demo_points?: number
          display_name?: string | null
          full_name?: string | null
          handle?: string
          id?: string
          parental_consent_at?: string | null
        }
        Relationships: []
      }
      rewards: {
        Row: {
          created_at: string
          event_id: string
          id: string
          kind: string
          rank: number
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          kind: string
          rank: number
          title: string
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          kind?: string
          rank?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "rewards_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      squad_meetups: {
        Row: {
          label: string | null
          lat: number | null
          lng: number | null
          meet_at: string | null
          set_by: string | null
          squad_id: string
          updated_at: string
          zone: string | null
        }
        ComputedFields: never
        Insert: {
          label?: string | null
          lat?: number | null
          lng?: number | null
          meet_at?: string | null
          set_by?: string | null
          squad_id: string
          updated_at?: string
          zone?: string | null
        }
        Update: {
          label?: string | null
          lat?: number | null
          lng?: number | null
          meet_at?: string | null
          set_by?: string | null
          squad_id?: string
          updated_at?: string
          zone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "squad_meetups_set_by_fkey"
            columns: ["set_by"]
            isOneToOne: false
            referencedRelation: "fan_points"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "squad_meetups_set_by_fkey"
            columns: ["set_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "squad_meetups_squad_id_fkey"
            columns: ["squad_id"]
            isOneToOne: true
            referencedRelation: "squad_points"
            referencedColumns: ["squad_id"]
          },
          {
            foreignKeyName: "squad_meetups_squad_id_fkey"
            columns: ["squad_id"]
            isOneToOne: true
            referencedRelation: "squads"
            referencedColumns: ["id"]
          },
        ]
      }
      squad_members: {
        Row: {
          joined_at: string
          profile_id: string
          squad_id: string
        }
        ComputedFields: never
        Insert: {
          joined_at?: string
          profile_id: string
          squad_id: string
        }
        Update: {
          joined_at?: string
          profile_id?: string
          squad_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "squad_members_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "fan_points"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "squad_members_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "squad_members_squad_id_fkey"
            columns: ["squad_id"]
            isOneToOne: false
            referencedRelation: "squad_points"
            referencedColumns: ["squad_id"]
          },
          {
            foreignKeyName: "squad_members_squad_id_fkey"
            columns: ["squad_id"]
            isOneToOne: false
            referencedRelation: "squads"
            referencedColumns: ["id"]
          },
        ]
      }
      squad_snaps: {
        Row: {
          back_path: string
          caption: string | null
          created_at: string
          front_path: string | null
          id: string
          profile_id: string
          squad_id: string
        }
        ComputedFields: never
        Insert: {
          back_path: string
          caption?: string | null
          created_at?: string
          front_path?: string | null
          id: string
          profile_id: string
          squad_id: string
        }
        Update: {
          back_path?: string
          caption?: string | null
          created_at?: string
          front_path?: string | null
          id?: string
          profile_id?: string
          squad_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "squad_snaps_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "fan_points"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "squad_snaps_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "squad_snaps_squad_id_fkey"
            columns: ["squad_id"]
            isOneToOne: false
            referencedRelation: "squad_points"
            referencedColumns: ["squad_id"]
          },
          {
            foreignKeyName: "squad_snaps_squad_id_fkey"
            columns: ["squad_id"]
            isOneToOne: false
            referencedRelation: "squads"
            referencedColumns: ["id"]
          },
        ]
      }
      squads: {
        Row: {
          artist_id: string | null
          created_at: string
          created_by: string | null
          event_id: string
          id: string
          max_members: number
          name: string
          vibe_tags: string[]
        }
        ComputedFields: never
        Insert: {
          artist_id?: string | null
          created_at?: string
          created_by?: string | null
          event_id: string
          id?: string
          max_members?: number
          name: string
          vibe_tags?: string[]
        }
        Update: {
          artist_id?: string | null
          created_at?: string
          created_by?: string | null
          event_id?: string
          id?: string
          max_members?: number
          name?: string
          vibe_tags?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "squads_artist_id_fkey"
            columns: ["artist_id"]
            isOneToOne: false
            referencedRelation: "artists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "squads_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "fan_points"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "squads_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "squads_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      drop_stats: {
        Row: {
          cities: number | null
          clips: number | null
          drop_id: string | null
          edit_status: string | null
          event_id: string | null
          fans: number | null
          ready_at: string | null
          seconds_to_ready: number | null
          solo_fans: number | null
          squads: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "drops_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      fan_points: {
        Row: {
          clip_points: number | null
          points: number | null
          profile_id: string | null
          win_points: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      solo_points: {
        Row: {
          avatar_color: string | null
          event_id: string | null
          handle: string | null
          points: number | null
          profile_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      squad_points: {
        Row: {
          event_id: string | null
          points: number | null
          squad_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "squads_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      artist_name_problem: {
        Args: { p_handle: string; p_name: string }
        Returns: string
      }
      create_artist: {
        Args: {
          p_genre: string
          p_handle: string
          p_name: string
          p_user_id: string
        }
        Returns: string
      }
      create_artist_event: {
        Args: {
          p_artist_id: string
          p_blurb: string
          p_city: string
          p_ends_at: string
          p_genres: string[]
          p_kind: string
          p_lat: number
          p_lng: number
          p_name: string
          p_starts_at: string
          p_user_id: string
          p_venue: string
        }
        Returns: string
      }
      create_memories: { Args: { p_drop_id: string }; Returns: number }
      email_taken: { Args: { p_email: string }; Returns: boolean }
      fan_wallet: {
        Args: { p_profile_id: string }
        Returns: {
          balance: number
          earned: number
          spent: number
          welcome: number
        }[]
      }
      handle_available: { Args: { p_handle: string }; Returns: boolean }
      jwt_is_account: { Args: Record<PropertyKey, never>; Returns: boolean }
      kru_fold: { Args: { p: string }; Returns: string }
      kru_name_key: { Args: { p: string }; Returns: string }
      kru_skeleton: { Args: { p: string }; Returns: string }
      redeem_reward: {
        Args: { p_profile_id: string; p_reward_id: string }
        Returns: {
          points_left: number
          redemption_code: string
          redemption_id: string
        }[]
      }
      text_mentions_other_artist: {
        Args: { p_artist_id: string; p_text: string }
        Returns: boolean
      }
      use_redemption: {
        Args: { p_code: string }
        Returns: {
          redemption_code: string
          reward_title: string
          used_at: string
        }[]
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
