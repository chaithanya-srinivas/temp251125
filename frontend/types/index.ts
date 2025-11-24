export interface User {
  user_id: string;
  email: string;
  username: string;
  display_name?: string;
  user_type: 'brand' | 'creator';
  bio?: string;
  location_city?: string;
  location_state?: string;
  verification_status: 'basic' | 'trusted' | 'premium';
  is_email_verified: boolean;
  onboarding_completed: boolean;
  created_at: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface SignupRequest {
  email: string;
  username: string;
  password: string;
  user_type: 'brand' | 'creator';
  display_name?: string;
}

export interface AuthResponse {
  user: User;
  access_token: string;
  token_type: string;
}

export interface Creator {
  user_id: string;
  username: string;
  display_name?: string;
  bio?: string;
  location_city?: string;
  location_state?: string;
  verification_status: string;
  total_followers: number;
  platform_count: number;
  overall_fit_score?: number;
  fit_reasons?: string[];
}

export interface SearchFilters {
  niche?: string;
  location?: string;
  followers_min?: number;
  followers_max?: number;
  engagement_min?: number;
  budget_min?: number;
  budget_max?: number;
  platform?: string;
}

export interface SearchResponse {
  query: string;
  parsed_filters: SearchFilters;
  total_results: number;
  results: Creator[];
}

// Campaign Types
export interface CampaignBrief {
  brief_id: string;
  brand_id: string;
  creator_id: string;
  campaign_title: string;
  description: string;
  budget: number;
  deadline: string;
  deliverables: string;
  additional_notes?: string;
  status: 'pending' | 'accepted' | 'declined' | 'discussing' | 'completed' | 'cancelled';
  sent_at: string;
  responded_at?: string;
  accepted_at?: string;
  brand_name?: string;
  creator_name?: string;
  creator_username?: string;
}

export interface CampaignBriefRequest {
  creator_id: string;
  campaign_title: string;
  description: string;
  budget: number;
  deadline: string;
  deliverables: string;
  additional_notes?: string;
}

export interface CampaignResponseRequest {
  action: 'accept' | 'decline' | 'discuss';
  message?: string;
  selected_meeting_time?: string;
}

// Contact Reveal Types
export interface ContactRevealRequest {
  creator_id: string;
}

export interface ContactRevealResponse {
  creator_id: string;
  email: string;
  phone?: string;
  instagram_handle?: string;
  credits_used: number;
  credits_remaining: number;
}

// Dashboard Stats
export interface DashboardStats {
  total_searches?: number;
  active_campaigns?: number;
  credits_remaining?: number;
  contacts_revealed?: number;
  campaigns_received?: number;
  campaigns_completed?: number;
  success_rate?: number;
  average_response_time?: number;
}

// Fit Score Breakdown
export interface FitFactor {
  factor: string;
  score: number;
  reason: string;
}
