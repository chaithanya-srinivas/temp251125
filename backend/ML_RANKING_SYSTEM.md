# LightGBM Ranking System for Downto.net

This document describes the Machine Learning ranking system for downto.net - a creator-brand matching platform. The system uses a phased approach: start with rule-based ranking while collecting data, then gradually introduce LightGBM for improved matching.

---

## Table of Contents
1. [Overview](#overview)
2. [Phase 1: Data Collection Infrastructure ✅](#phase-1-data-collection-infrastructure-)
3. [Phase 2: LightGBM Service](#phase-2-lightgbm-service)
4. [Phase 3: A/B Testing](#phase-3-ab-testing)
5. [Phase 4: API Integration](#phase-4-api-integration)
6. [Phase 5: Monitoring & Retraining](#phase-5-monitoring--retraining)

---

## Overview

### Current State
- **Backend**: FastAPI + PostgreSQL (Supabase) + SQLAlchemy
- **Current Ranking**: Rule-based algorithm in `backend/app/services/ranking.py`
- **Scoring Factors**: Location (25%), Engagement (30%), Budget (15%), Niche (15%), Sentiment (15%)

### ML Strategy
1. **Phase 1** (COMPLETE): Build data collection infrastructure
2. **Phase 2**: Develop LightGBM training pipeline
3. **Phase 3**: Implement A/B testing framework
4. **Phase 4**: Gradually roll out ML ranking
5. **Phase 5**: Automated retraining and monitoring

---

## Phase 1: Data Collection Infrastructure ✅

**Status**: ✅ **COMPLETE**

Phase 1 implements comprehensive data logging for ML training. Every search, impression, interaction, and campaign outcome is tracked.

### Database Schema

#### 1. `search_events` Table
Tracks every search query made by brands.

```sql
CREATE TABLE search_events (
    event_id UUID PRIMARY KEY,
    brand_id UUID REFERENCES users(user_id),
    search_query TEXT NOT NULL,              -- Original natural language query
    parsed_params JSONB,                     -- Structured filters from OpenRouter
    timestamp TIMESTAMP DEFAULT NOW(),
    results_count INTEGER NOT NULL,
    model_version VARCHAR(50),               -- "rule_based", "ml_v1", "ml_v2", etc.
    model_variant VARCHAR(20),               -- "control" or "treatment" for A/B testing
    brand_search_id UUID REFERENCES brand_searches(search_id)
);

CREATE INDEX idx_search_events_brand ON search_events(brand_id);
CREATE INDEX idx_search_events_timestamp ON search_events(timestamp);
```

**Purpose**: Each search is a learning opportunity. We log the query, filters, and which model was used.

---

#### 2. `creator_impressions` Table
Tracks every creator shown in search results and how users interact with them.

```sql
CREATE TABLE creator_impressions (
    impression_id UUID PRIMARY KEY,
    search_event_id UUID REFERENCES search_events(event_id),
    creator_id UUID REFERENCES users(user_id),

    -- Ranking information
    rank_position INTEGER NOT NULL,          -- 1 = top result
    fit_score FLOAT NOT NULL,                -- Overall score (0-100)
    score_breakdown JSONB,                   -- {"location": 95, "engagement": 80, ...}
    fit_reasons JSONB,                       -- Array of human-readable reasons

    -- Interaction tracking
    was_viewed BOOLEAN DEFAULT FALSE,        -- Did brand click to view profile?
    was_clicked BOOLEAN DEFAULT FALSE,       -- Alias for was_viewed
    view_duration_seconds INTEGER,           -- How long did they view?
    was_contacted BOOLEAN DEFAULT FALSE,     -- Did brand send campaign brief?

    timestamp TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_creator_impressions_search_event ON creator_impressions(search_event_id);
CREATE INDEX idx_creator_impressions_creator ON creator_impressions(creator_id);
CREATE INDEX idx_creator_impressions_rank ON creator_impressions(search_event_id, rank_position);
CREATE INDEX idx_creator_impressions_contacted ON creator_impressions(was_contacted);
CREATE INDEX idx_creator_impressions_viewed ON creator_impressions(was_viewed);
```

**Purpose**: This is critical for learning which creators attract attention. Even if they don't convert, high engagement signals a good match.

---

#### 3. `campaign_outcomes` Table
Tracks campaign results and success metrics - the ground truth for training.

```sql
CREATE TABLE campaign_outcomes (
    outcome_id UUID PRIMARY KEY,
    brand_id UUID REFERENCES users(user_id),
    creator_id UUID REFERENCES users(user_id),
    search_event_id UUID REFERENCES search_events(event_id),
    campaign_brief_id UUID REFERENCES campaign_briefs(brief_id),

    -- Outcome tracking
    brief_sent BOOLEAN DEFAULT FALSE,
    brief_sent_at TIMESTAMP,
    creator_responded BOOLEAN DEFAULT FALSE,
    creator_accepted BOOLEAN,                -- True = accepted, False = declined, NULL = no response
    response_time_hours FLOAT,
    campaign_started BOOLEAN DEFAULT FALSE,
    campaign_completed BOOLEAN,              -- True = completed, False = cancelled, NULL = in progress

    -- Satisfaction ratings (1-5 stars)
    brand_satisfaction INTEGER CHECK (brand_satisfaction >= 1 AND brand_satisfaction <= 5),
    creator_satisfaction INTEGER CHECK (creator_satisfaction >= 1 AND creator_satisfaction <= 5),

    -- Success metrics
    successful BOOLEAN,                      -- Overall success flag
    success_score FLOAT CHECK (success_score >= 0 AND success_score <= 100),  -- Composite score for ML

    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP
);

CREATE INDEX idx_campaign_outcomes_success ON campaign_outcomes(successful);
CREATE INDEX idx_campaign_outcomes_completed ON campaign_outcomes(campaign_completed);
CREATE INDEX idx_campaign_outcomes_search ON campaign_outcomes(search_event_id);
```

**Purpose**: This connects search events to real-world outcomes. Did the match actually work? This is what the ML model learns from.

---

### API Endpoints

#### Search Endpoints

**POST `/api/search/`**
- Creates search and logs all data automatically
- Logs: SearchEvent + CreatorImpression for each result
- Returns: Ranked creators with fit scores

**POST `/api/search/track/profile-view`**
- Tracks when brand views a creator profile
- Updates: `was_viewed`, `was_clicked`, `view_duration_seconds`
- Request body:
  ```json
  {
    "search_event_id": "uuid",
    "creator_id": "uuid",
    "view_duration_seconds": 45
  }
  ```

**POST `/api/search/track/contact`**
- Tracks when brand contacts a creator
- Updates: `was_contacted = true`
- Request body:
  ```json
  {
    "search_event_id": "uuid",
    "creator_id": "uuid"
  }
  ```

#### Campaign Endpoints

**POST `/api/contact/campaigns`**
- Sends campaign brief to creator
- Creates: CampaignOutcome record
- Links: Search event → Campaign outcome
- Marks: Impression as contacted

**POST `/api/contact/campaigns/{brief_id}/respond`**
- Creator responds (accept/decline/discuss)
- Updates: CampaignOutcome with response data
- Tracks: Response time, acceptance status

**POST `/api/contact/campaigns/{brief_id}/complete`**
- Marks campaign as completed/cancelled
- Records: Satisfaction ratings
- Calculates: Success score for ML training
- Request body:
  ```json
  {
    "completed": true,
    "satisfaction": 4
  }
  ```

---

### Data Flow

```
1. Brand searches → SearchEvent created
                  ↓
2. Creators ranked → CreatorImpressions created (one per result)
                  ↓
3. Brand views profile → Impression updated (was_viewed=true, duration)
                  ↓
4. Brand sends brief → CampaignOutcome created, Impression updated (was_contacted=true)
                  ↓
5. Creator responds → CampaignOutcome updated (accepted, response_time)
                  ↓
6. Campaign completes → CampaignOutcome updated (satisfaction, success_score)
```

---

### ML Tracking Service

Location: `backend/app/services/ml_tracking.py`

**Purpose**: Centralized service for logging ML data across the application.

**Key Methods**:

```python
class MLTrackingService:
    def create_campaign_outcome(brand_id, creator_id, campaign_brief_id, search_event_id)
        # Creates outcome record when brief is sent

    def update_campaign_response(campaign_brief_id, accepted, response_time_hours)
        # Updates outcome when creator responds

    def update_campaign_completion(campaign_brief_id, completed, brand_satisfaction, creator_satisfaction)
        # Updates outcome when campaign finishes

    def get_search_event_for_campaign(brand_id, creator_id)
        # Finds the search event that led to this campaign

    def mark_impression_contacted(search_event_id, creator_id)
        # Marks impression as contacted
```

**Success Score Calculation**:
The `CampaignOutcome` model includes a `calculate_success_score()` method that computes a 0-100 score:
- **0-20**: Contact only (no response)
- **21-40**: Response but rejected
- **41-60**: Accepted but not completed
- **61-80**: Completed (satisfaction weighted)
- **81-100**: Highly successful (high satisfaction from both parties)

This score will be used as the target variable for ML training.

---

### Database Migration

Location: `backend/alembic/versions/2025_11_19_0000-abc123def456_add_ml_data_collection_tables.py`

**To apply migration**:
```bash
cd backend
alembic upgrade head
```

**To rollback**:
```bash
alembic downgrade -1
```

---

### SQLAlchemy Models

Location: `backend/app/models/ml_data.py`

**Models**:
- `SearchEvent`: Search tracking
- `CreatorImpression`: Impression tracking
- `CampaignOutcome`: Campaign outcome tracking

**Relationships**:
- `User.search_events`: All searches made by this brand
- `User.creator_impressions`: All impressions of this creator
- `SearchEvent.creator_impressions`: All impressions in this search
- `SearchEvent.campaign_outcomes`: All campaigns resulting from this search

---

## Phase 2: LightGBM Service

**Status**: 🔄 **PLANNED** (Build after 3-6 months of data collection)

### Implementation Plan

#### 1. Feature Engineering Service
Location: `backend/app/services/feature_engineering.py`

**Features to extract**:
- Current rule-based scores (location, engagement, budget, niche, sentiment)
- Creator metrics: follower_count (log scale), engagement_rate, response_rate, past_success_rate
- Creator activity: days_since_last_campaign, active_status, total_campaigns
- Search context: query complexity, budget range, location specificity
- Temporal features: day_of_week, hour_of_day, time_since_creator_joined

**Normalization**: All features scaled to 0-100 for consistency

---

#### 2. ML Ranking Service
Location: `backend/app/services/ml_ranking.py`

**Components**:
```python
class LightGBMRankingService:
    def extract_features(creator, search_filters) -> np.array
        # Convert creator + search to feature vector

    def train_model(training_data) -> LightGBMModel
        # Train model on historical data

    def predict_scores(creators, search_filters) -> List[float]
        # Predict match probability for ranking

    def save_model(model, version) -> str
        # Save model with version number

    def load_model(version) -> LightGBMModel
        # Load trained model
```

---

#### 3. Training Pipeline
Location: `backend/app/tasks/ml_training.py`

**Process**:
1. Query historical data (search_events + creator_impressions + campaign_outcomes)
2. Build feature matrix X and labels y (using success_score)
3. Train/test split (80/20)
4. Train LightGBM ranker
5. Evaluate: NDCG, accuracy, precision, recall, ROC-AUC
6. Save model with version number and metadata

**Target Variable**:
- Option 1: Binary classification (contacted = 1, not contacted = 0)
- Option 2: Multi-class (not_contacted = 0, contacted = 1, accepted = 2, successful = 3)
- Option 3: Regression (success_score 0-100)

**Recommended**: Start with binary (contacted vs not), later upgrade to regression on success_score.

---

#### 4. Evaluation Metrics

**Ranking Metrics**:
- **NDCG@10**: Normalized Discounted Cumulative Gain at top 10
- **MRR**: Mean Reciprocal Rank (position of first contacted creator)
- **CTR@10**: Click-through rate in top 10 results

**Business Metrics**:
- Contact rate (% of searches leading to contact)
- Acceptance rate (% of briefs accepted)
- Success rate (% of campaigns completed successfully)
- Average satisfaction score

---

## Phase 3: A/B Testing

**Status**: 🔄 **PLANNED**

### Implementation

**Environment Variable**:
```bash
ML_TRAFFIC_PERCENT=20  # 20% of traffic gets ML ranking
```

**Search Endpoint Logic**:
```python
if ml_model_exists() and random() < ML_TRAFFIC_PERCENT:
    # Use ML ranking
    model_version = "ml_v1"
    model_variant = "treatment"
    scores = ml_service.predict(creators, filters)
else:
    # Use rule-based ranking
    model_version = "rule_based"
    model_variant = "control"
    scores = ranking_service.score(creators, filters)

# Log which model was used
search_event.model_version = model_version
search_event.model_variant = model_variant
```

---

### Admin Comparison Endpoint

**GET `/api/admin/ml/compare`**

Returns comparison of rule-based vs ML:
```json
{
  "control": {
    "model": "rule_based",
    "searches": 5000,
    "avg_contact_rate": 0.12,
    "avg_acceptance_rate": 0.45,
    "avg_success_rate": 0.78,
    "avg_satisfaction": 4.2
  },
  "treatment": {
    "model": "ml_v1",
    "searches": 1250,
    "avg_contact_rate": 0.15,
    "avg_acceptance_rate": 0.52,
    "avg_success_rate": 0.82,
    "avg_satisfaction": 4.4
  },
  "lift": {
    "contact_rate": "+25%",
    "acceptance_rate": "+15.6%",
    "success_rate": "+5.1%",
    "satisfaction": "+4.8%"
  }
}
```

---

## Phase 4: API Integration

**Status**: 🔄 **PLANNED**

### Admin Endpoints

**POST `/api/admin/ml/train`**
- Triggers model training job
- Requires: Minimum data threshold (100+ outcomes)
- Returns: Training metrics and model version

**GET `/api/admin/ml/status`**
- Shows current model info
- Returns: Version, training date, metrics, feature importance

**POST `/api/admin/ml/toggle`**
- Enable/disable ML ranking
- Request body: `{"enabled": true, "traffic_percent": 20}`

**GET `/api/admin/ml/feature-importance`**
- Shows which features matter most
- Useful for understanding the model

---

## Phase 5: Monitoring & Retraining

**Status**: 🔄 **PLANNED**

### Automated Retraining

**Schedule**: Weekly background job

**Process**:
1. Check if enough new data collected (min 100 new outcomes)
2. If yes, retrain model automatically
3. Evaluate new model vs current model
4. If new model better (based on validation metrics), deploy it
5. Send alert with performance comparison

**Implementation**: Use background task scheduler (Celery or APScheduler)

---

### Monitoring Dashboard

**Metrics to track**:
- Data collection rate (searches/day, outcomes/day)
- Model performance over time (NDCG, CTR, conversion rate)
- Feature drift (are feature distributions changing?)
- Prediction latency
- A/B test results

**Alerts**:
- Model performance degradation
- Insufficient training data
- High prediction latency
- A/B test shows significant difference

---

## File Structure

```
backend/
├── app/
│   ├── models/
│   │   └── ml_data.py                    ✅ ML data models
│   ├── services/
│   │   ├── ranking.py                    ✅ Current rule-based ranking
│   │   ├── ml_tracking.py                ✅ ML tracking service
│   │   ├── ml_ranking.py                 🔄 LightGBM ranking (Phase 2)
│   │   └── feature_engineering.py        🔄 Feature extraction (Phase 2)
│   ├── api/
│   │   ├── search.py                     ✅ Updated with ML tracking
│   │   ├── contact.py                    ✅ Updated with outcome tracking
│   │   └── ml_admin.py                   🔄 Admin endpoints (Phase 4)
│   └── tasks/
│       └── ml_training.py                🔄 Training pipeline (Phase 2)
├── alembic/
│   └── versions/
│       └── 2025_11_19_*_add_ml_data_collection_tables.py  ✅ Migration
├── tests/
│   └── test_ml_ranking.py                🔄 Tests (Phase 2)
├── requirements.txt                       ✅ Updated with ML dependencies
└── ML_RANKING_SYSTEM.md                  ✅ This document
```

---

## Next Steps

### Immediate (Production Deployment)
1. ✅ Apply database migration: `alembic upgrade head`
2. ✅ Deploy updated backend code
3. ✅ Verify data is being logged (check tables in database)
4. ✅ Monitor for any errors in ML tracking

### Data Collection Phase (3-6 months)
1. Let the system run and collect data
2. Monitor data quality and completeness
3. Aim for at least 1,000 searches and 100 campaign outcomes
4. Periodically check data distributions

### ML Development Phase (After data collection)
1. Build feature engineering pipeline
2. Train initial LightGBM model
3. Evaluate model performance
4. Set up A/B testing infrastructure
5. Deploy ML ranking to 10-20% of traffic
6. Monitor and compare performance
7. Gradually increase ML traffic if successful

---

## Important Notes

- **Graceful Fallback**: System works seamlessly with or without ML model
- **Data Privacy**: Ensure compliance with data protection regulations
- **Model Versioning**: All models saved with version numbers (ml_model_v1.pkl, ml_model_v2.pkl)
- **Logging**: All predictions logged for future retraining
- **A/B Testing**: Always run control (rule-based) vs treatment (ML) for comparison
- **Incremental Rollout**: Start with 10-20% ML traffic, increase gradually based on results

---

## Questions?

Contact the ML team or refer to:
- Phase 1 Implementation: This document
- LightGBM Documentation: https://lightgbm.readthedocs.io/
- Ranking Models: https://scikit-learn.org/stable/modules/ensemble.html#gradient-boosting
