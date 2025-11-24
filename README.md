# Downto.net - Context Repository

This temporary repository contains the core files from the downto.net creator-brand matching platform MVP.

## Project Overview

**downto.net** is an AI-powered platform connecting brands with content creators through intelligent matching algorithms.

### Tech Stack
- **Frontend**: Next.js 14, TypeScript, Tailwind CSS
- **Backend**: FastAPI (Python), PostgreSQL/Supabase
- **ML**: LightGBM (Phase 1: Data Collection)

## Recent Changes

### Frontend Pages Built
1. **Brand Dashboard** (`frontend/app/dashboard/page.tsx`)
   - Prominent search functionality
   - Stats cards (searches, campaigns, credits, contacts)
   - Active campaigns display

2. **Creator Dashboard** (`frontend/app/dashboard/creator/page.tsx`)
   - Campaign request management
   - Accept/Decline functionality
   - Stats tracking (requests, completed, success rate)

3. **Search Results** (`frontend/app/search/results/page.tsx`)
   - AI-powered creator search
   - Fit score display (sorted by relevance)
   - Filter badges and search insights

4. **Creator Profile** (`frontend/app/creator/[id]/page.tsx`)
   - Detailed creator information
   - Fit score breakdown visualization
   - Contact reveal (1 credit)
   - Send campaign brief functionality

### UI Components (`frontend/components/`)
- **LoadingSpinner.tsx** - Purple animated loading indicator
- **StatCard.tsx** - Dashboard stat cards with icons
- **CreatorCard.tsx** - Search result cards with fit scores
- **CampaignCard.tsx** - Campaign brief cards with status
- **ErrorMessage.tsx** - Error/warning messages
- **FitScoreBreakdown.tsx** - Multi-factor fit score visualization

### Backend ML System (Phase 1 - Data Collection)
- **SearchEvent** tracking - Logs all creator searches
- **CreatorImpression** tracking - Tracks what creators were shown and interactions
- **CampaignOutcome** tracking - Records campaign performance for ML training
- **ML Tracking Service** (`backend/app/services/ml_tracking.py`) - Centralized data collection

## Design System

### Colors
- Background: Pure black (#0A0A0A), Gray-950
- Text: White, Gray-300, Gray-400
- Primary: Purple gradients (#9333EA to #A855F7)
- Secondary: Blue gradients (#3B82F6 to #60A5FA)
- Cards: bg-gray-900 with gray-800 borders
- Buttons: Purple-blue gradients with glow effects
- Inputs: bg-gray-900, border-gray-700, purple focus rings

### Key Features
- Dark mode optimized
- Responsive design (mobile, tablet, desktop)
- TypeScript strict mode (no `any` types)
- Protected routes with authentication
- Loading states and error handling

## File Structure

```
frontend/
├── components/           # Reusable UI components
├── app/
│   ├── dashboard/       # Brand & Creator dashboards
│   ├── search/results/  # Search results page
│   └── creator/[id]/    # Creator profile page
├── types/               # TypeScript interfaces
└── lib/api/            # API client with interceptors

backend/
├── app/
│   ├── api/            # API endpoints (search, contact)
│   ├── models/         # Database models (ml_data)
│   └── services/       # Business logic (ml_tracking)
└── ML_RANKING_SYSTEM.md # ML system documentation
```

## API Endpoints

### Search
- `POST /api/search` - AI-powered creator search with fit scoring

### Contact & Campaigns
- `POST /api/contact/reveal` - Reveal creator contact (costs 1 credit)
- `POST /api/contact/send-brief` - Send campaign brief to creator
- `POST /api/creators/campaigns/{id}/respond` - Accept/decline campaign

### ML Tracking
- `POST /api/track/profile-view` - Track profile views
- `POST /api/track/contact` - Track contact interactions

## Key Fixes

### Infinite Login Redirect Bug
**Problem**: Login page was stuck in infinite reload loop
**Root Cause**: API interceptor redirected to `/login` on 401 errors, even when already on `/login`
**Solution**: Check current path before redirecting
```typescript
if (error.response?.status === 401) {
  if (typeof window !== 'undefined') {
    const currentPath = window.location.pathname;
    if (currentPath !== '/login' && currentPath !== '/signup') {
      window.location.href = '/login';
    }
  }
}
```

## Test Accounts

**Brand Account:**
- Email: brand@test.com
- Password: Test123!

**Creator Account:**
- Email: creator@test.com
- Password: Test123!

## Next Steps

Remaining pages to build:
- Campaign Brief creation page
- Campaigns list page
- Messaging page
- Settings page

ML System progression:
- Phase 1: ✅ Data collection (implemented)
- Phase 2: Initial model training
- Phase 3: A/B testing and optimization
- Phase 4: Advanced personalization
