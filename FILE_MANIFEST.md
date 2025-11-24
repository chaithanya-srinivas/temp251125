# File Manifest - Downto.net Context Repository

This repository contains 19 files (436KB) from the downto.net MVP implementation.

## Repository Location
**Path**: `/tmp/downto-context`

## Files Included

### Documentation (2 files)
- `README.md` - Complete project overview with design system, API endpoints, and test accounts
- `backend/ML_RANKING_SYSTEM.md` - ML system architecture and phased implementation plan

### Frontend Pages (4 files)
1. `frontend/app/dashboard/page.tsx` (260 lines)
   - Brand Dashboard with search functionality
   - Stats cards and campaign display
   - Protected route for brands only

2. `frontend/app/dashboard/creator/page.tsx` (260 lines)
   - Creator Dashboard with campaign request management
   - Accept/Decline functionality
   - Protected route for creators only

3. `frontend/app/search/results/page.tsx` (260 lines)
   - AI-powered search results page
   - Creator cards sorted by fit score
   - Filter display and search insights

4. `frontend/app/creator/[id]/page.tsx` (260 lines)
   - Dynamic creator profile page
   - Contact reveal functionality (1 credit)
   - Campaign brief sending
   - Fit score breakdown visualization

### UI Components (6 files)
1. `frontend/components/LoadingSpinner.tsx`
   - Reusable loading indicator
   - Size options: sm, md, lg
   - Purple animated spinner

2. `frontend/components/StatCard.tsx`
   - Dashboard statistics cards
   - Icon integration (lucide-react)
   - Trend indicators (up/down/neutral)

3. `frontend/components/CreatorCard.tsx`
   - Search result cards
   - Fit score display
   - Verification badges
   - Hover effects with purple glow

4. `frontend/components/CampaignCard.tsx`
   - Campaign brief cards
   - Status badges (pending, accepted, declined, etc.)
   - Budget and deadline display

5. `frontend/components/ErrorMessage.tsx`
   - Error/warning message display
   - Dismissible with onDismiss callback
   - Type options: error, warning

6. `frontend/components/FitScoreBreakdown.tsx`
   - Multi-factor fit score visualization
   - Progress bars with color coding
   - Overall match calculation

### TypeScript & API (2 files)
1. `frontend/types/index.ts`
   - Complete TypeScript interface definitions
   - User, Creator, Brand, Campaign types
   - Search, Contact, Dashboard types
   - Strict typing (no `any` types)

2. `frontend/lib/api/client.ts`
   - Axios API client configuration
   - Response interceptor with 401 handling
   - Fixed infinite redirect bug

### Backend API (2 files)
1. `backend/app/api/search.py`
   - POST `/api/search` - AI-powered creator search
   - POST `/api/track/profile-view` - Track profile views
   - POST `/api/track/contact` - Track contacts
   - SearchEvent and CreatorImpression logging

2. `backend/app/api/contact.py`
   - POST `/api/contact/reveal` - Reveal creator contact
   - POST `/api/contact/send-brief` - Send campaign brief
   - POST `/api/campaigns/{id}/respond` - Accept/decline campaigns
   - POST `/api/campaigns/{id}/complete` - Mark completed
   - ML tracking integration

### Backend Models & Services (3 files)
1. `backend/app/models/ml_data.py`
   - SearchEvent model - Search tracking
   - CreatorImpression model - Impression tracking
   - CampaignOutcome model - Campaign performance

2. `backend/app/models/__init__.py`
   - Model exports and imports
   - Relationships between models

3. `backend/app/services/ml_tracking.py`
   - MLTrackingService class
   - Data collection methods
   - Campaign tracking utilities

## How to Use with Claude Opus

### Option 1: Upload Files Directly
Navigate to the directory and zip it:
```bash
cd /tmp/downto-context
zip -r downto-context.zip .
```

Then upload `downto-context.zip` to Claude Opus.

### Option 2: Share Individual Files
Key files to share for maximum context:
1. `README.md` - Project overview
2. `frontend/types/index.ts` - All TypeScript types
3. `frontend/app/dashboard/page.tsx` - Brand Dashboard
4. `frontend/app/creator/[id]/page.tsx` - Creator Profile
5. `backend/ML_RANKING_SYSTEM.md` - ML architecture

### Option 3: Clone and Push to GitHub
```bash
cd /tmp/downto-context

# Create a new GitHub repo (via web interface)
# Then push:
git remote add origin https://github.com/YOUR_USERNAME/downto-context.git
git branch -M main
git push -u origin main
```

## File Statistics
- Total Files: 19
- Total Size: 436KB
- Frontend Files: 12 (TypeScript/TSX)
- Backend Files: 5 (Python)
- Documentation: 2 (Markdown)
- Total Lines: ~3,700

## Design Patterns Used
- TypeScript strict mode (no `any` types)
- Protected routes with auth checks
- Loading states with LoadingSpinner
- Error handling with ErrorMessage
- Responsive design (mobile, tablet, desktop)
- Dark mode theme (#0A0A0A with purple/blue gradients)

## Tech Stack Summary
- **Frontend**: Next.js 14, TypeScript, Tailwind CSS, React Hooks
- **Backend**: FastAPI, SQLAlchemy, PostgreSQL
- **ML**: LightGBM (Phase 1 data collection)
- **Auth**: JWT tokens with httpOnly cookies
- **API**: Axios with interceptors
