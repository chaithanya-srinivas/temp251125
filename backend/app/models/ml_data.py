"""
Machine Learning Data Collection Models

These models support the LightGBM ranking system by tracking:
- Search events and queries
- Creator impressions and interactions
- Campaign outcomes and success metrics

This data feeds the ML training pipeline for improved creator-brand matching.
"""

from sqlalchemy import (
    Column, Integer, String, Text, Boolean, Float,
    DateTime, ForeignKey, CheckConstraint, Index
)
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from datetime import datetime
import uuid

from app.database import Base


class SearchEvent(Base):
    """
    Tracks every search query made by brands.

    This is the core table for ML training - each search represents a learning
    opportunity where we can observe which creators were shown and which were
    ultimately contacted/converted.
    """
    __tablename__ = "search_events"

    event_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    brand_id = Column(UUID(as_uuid=True), ForeignKey("users.user_id", ondelete="CASCADE"), nullable=False, index=True)

    # Search query and parsed parameters
    search_query = Column(Text, nullable=False)  # Original natural language query
    parsed_params = Column(JSONB, nullable=True)  # Structured filters from OpenRouter

    # Metadata
    timestamp = Column(DateTime, server_default=func.now(), nullable=False, index=True)
    results_count = Column(Integer, nullable=False)  # Number of creators returned

    # Model versioning for A/B testing
    model_version = Column(String(50), nullable=True)  # e.g., "rule_based", "ml_v1", "ml_v2"
    model_variant = Column(String(20), nullable=True)  # "control" or "treatment"

    # Session tracking (links to BrandSearch for backward compatibility)
    brand_search_id = Column(UUID(as_uuid=True), ForeignKey("brand_searches.search_id", ondelete="SET NULL"), nullable=True)

    # Relationships
    brand = relationship("User", back_populates="search_events", foreign_keys=[brand_id])
    brand_search = relationship("BrandSearch", backref="ml_search_event")
    creator_impressions = relationship("CreatorImpression", back_populates="search_event", cascade="all, delete-orphan")
    campaign_outcomes = relationship("CampaignOutcome", back_populates="search_event")

    def __repr__(self):
        return f"<SearchEvent(id={self.event_id}, brand_id={self.brand_id}, query='{self.search_query[:50]}...')>"


class CreatorImpression(Base):
    """
    Tracks every creator shown in search results.

    Each impression records:
    - Where the creator ranked
    - What their fit score was
    - Score breakdown (location, engagement, budget, etc.)
    - Whether the brand viewed/clicked the creator
    - How long they viewed the profile

    This is critical for training - it tells us which creators attracted attention
    and engagement, even if they didn't convert to a contact.
    """
    __tablename__ = "creator_impressions"

    impression_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    search_event_id = Column(UUID(as_uuid=True), ForeignKey("search_events.event_id", ondelete="CASCADE"), nullable=False, index=True)
    creator_id = Column(UUID(as_uuid=True), ForeignKey("users.user_id", ondelete="CASCADE"), nullable=False, index=True)

    # Ranking information
    rank_position = Column(Integer, nullable=False)  # 1 = top result
    fit_score = Column(Float, nullable=False)  # Overall score (0-100)
    score_breakdown = Column(JSONB, nullable=True)  # Individual scores: {"location": 95, "engagement": 80, ...}
    fit_reasons = Column(JSONB, nullable=True)  # Array of human-readable reasons

    # Interaction tracking
    was_viewed = Column(Boolean, default=False, nullable=False)  # Did brand click to view profile?
    was_clicked = Column(Boolean, default=False, nullable=False)  # Alias for was_viewed (for clarity)
    view_duration_seconds = Column(Integer, nullable=True)  # How long did they view the profile?
    was_contacted = Column(Boolean, default=False, nullable=False)  # Did brand reveal contact/send brief?

    # Metadata
    timestamp = Column(DateTime, server_default=func.now(), nullable=False)

    # Relationships
    search_event = relationship("SearchEvent", back_populates="creator_impressions")
    creator = relationship("User", back_populates="creator_impressions", foreign_keys=[creator_id])

    # Indexes for analytics queries
    __table_args__ = (
        Index('idx_creator_impressions_rank', 'search_event_id', 'rank_position'),
        Index('idx_creator_impressions_contacted', 'was_contacted'),
        Index('idx_creator_impressions_viewed', 'was_viewed'),
    )

    def __repr__(self):
        return f"<CreatorImpression(id={self.impression_id}, rank={self.rank_position}, score={self.fit_score:.1f}, viewed={self.was_viewed})>"


class CampaignOutcome(Base):
    """
    Tracks campaign results and success metrics.

    This is the ground truth for training - did the match actually work?
    - Was the creator contacted?
    - Did they accept the campaign?
    - Was it completed successfully?
    - How satisfied were both parties?

    This table connects search events to real-world outcomes, enabling
    the ML model to learn what makes a successful match.
    """
    __tablename__ = "campaign_outcomes"

    outcome_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)

    # Core relationships
    brand_id = Column(UUID(as_uuid=True), ForeignKey("users.user_id", ondelete="CASCADE"), nullable=False, index=True)
    creator_id = Column(UUID(as_uuid=True), ForeignKey("users.user_id", ondelete="CASCADE"), nullable=False, index=True)
    search_event_id = Column(UUID(as_uuid=True), ForeignKey("search_events.event_id", ondelete="SET NULL"), nullable=True, index=True)
    campaign_brief_id = Column(UUID(as_uuid=True), ForeignKey("campaign_briefs.brief_id", ondelete="SET NULL"), nullable=True)

    # Outcome tracking
    brief_sent = Column(Boolean, default=False, nullable=False)  # Did brand send a brief?
    brief_sent_at = Column(DateTime, nullable=True)

    creator_responded = Column(Boolean, default=False, nullable=False)  # Did creator respond?
    creator_accepted = Column(Boolean, nullable=True)  # True = accepted, False = rejected, None = no response yet
    response_time_hours = Column(Float, nullable=True)  # Time to first response

    campaign_started = Column(Boolean, default=False, nullable=False)
    campaign_completed = Column(Boolean, nullable=True)  # True = completed, False = cancelled, None = in progress

    # Satisfaction ratings (1-5 stars)
    brand_satisfaction = Column(Integer, nullable=True)
    creator_satisfaction = Column(Integer, nullable=True)

    # Success metrics
    successful = Column(Boolean, nullable=True)  # Overall success flag (derived or manually set)
    success_score = Column(Float, nullable=True)  # Composite score (0-100) for ML training

    # Metadata
    created_at = Column(DateTime, server_default=func.now(), nullable=False)
    updated_at = Column(DateTime, onupdate=func.now())

    # Relationships
    brand = relationship("User", foreign_keys=[brand_id], backref="campaign_outcomes_as_brand")
    creator = relationship("User", foreign_keys=[creator_id], backref="campaign_outcomes_as_creator")
    search_event = relationship("SearchEvent", back_populates="campaign_outcomes")
    campaign_brief = relationship("CampaignBrief", backref="ml_outcome")

    # Constraints
    __table_args__ = (
        CheckConstraint('brand_satisfaction >= 1 AND brand_satisfaction <= 5', name='check_brand_satisfaction_range'),
        CheckConstraint('creator_satisfaction >= 1 AND creator_satisfaction <= 5', name='check_creator_satisfaction_range'),
        CheckConstraint('success_score >= 0 AND success_score <= 100', name='check_success_score_range'),
        Index('idx_campaign_outcomes_success', 'successful'),
        Index('idx_campaign_outcomes_completed', 'campaign_completed'),
        Index('idx_campaign_outcomes_search', 'search_event_id'),
    )

    def __repr__(self):
        return f"<CampaignOutcome(id={self.outcome_id}, brand_id={self.brand_id}, creator_id={self.creator_id}, successful={self.successful})>"

    def calculate_success_score(self):
        """
        Calculate a composite success score (0-100) based on available metrics.

        This score is used as the target variable for ML training:
        - 0-20: Contact only (no response)
        - 21-40: Response but rejected
        - 41-60: Accepted but not completed
        - 61-80: Completed (satisfaction weighted)
        - 81-100: Highly successful (high satisfaction from both parties)
        """
        if not self.brief_sent:
            return 0.0

        score = 20.0  # Base score for contact

        if self.creator_responded:
            score += 20.0

            if self.creator_accepted:
                score += 20.0

                if self.campaign_completed:
                    score += 20.0

                    # Add satisfaction bonus (up to 20 points)
                    if self.brand_satisfaction and self.creator_satisfaction:
                        avg_satisfaction = (self.brand_satisfaction + self.creator_satisfaction) / 2
                        satisfaction_bonus = (avg_satisfaction / 5.0) * 20.0
                        score += satisfaction_bonus
                    elif self.brand_satisfaction:
                        satisfaction_bonus = (self.brand_satisfaction / 5.0) * 20.0
                        score += satisfaction_bonus

        return min(score, 100.0)
