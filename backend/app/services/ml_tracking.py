"""
ML Data Tracking Service

Helper functions for logging ML training data throughout the application.
This service makes it easy to track campaign outcomes and other ML events
without cluttering the main business logic.
"""

from sqlalchemy.orm import Session
from datetime import datetime
from typing import Optional
from uuid import UUID

from app.models.ml_data import CampaignOutcome, SearchEvent, CreatorImpression


class MLTrackingService:
    """
    Service for tracking ML training data across the application.
    """

    def __init__(self, db: Session):
        self.db = db

    def create_campaign_outcome(
        self,
        brand_id: UUID,
        creator_id: UUID,
        campaign_brief_id: Optional[UUID] = None,
        search_event_id: Optional[UUID] = None
    ) -> CampaignOutcome:
        """
        Create a new campaign outcome record when a brand contacts a creator.

        This is called when a campaign brief is sent.
        """
        outcome = CampaignOutcome(
            brand_id=brand_id,
            creator_id=creator_id,
            campaign_brief_id=campaign_brief_id,
            search_event_id=search_event_id,
            brief_sent=True,
            brief_sent_at=datetime.utcnow()
        )

        self.db.add(outcome)
        self.db.commit()
        self.db.refresh(outcome)

        return outcome

    def update_campaign_response(
        self,
        campaign_brief_id: UUID,
        accepted: bool,
        response_time_hours: Optional[float] = None
    ):
        """
        Update campaign outcome when creator responds (accept/decline).

        Args:
            campaign_brief_id: The campaign brief ID
            accepted: True if accepted, False if declined
            response_time_hours: Time taken to respond in hours
        """
        outcome = self.db.query(CampaignOutcome).filter(
            CampaignOutcome.campaign_brief_id == campaign_brief_id
        ).first()

        if outcome:
            outcome.creator_responded = True
            outcome.creator_accepted = accepted
            if response_time_hours is not None:
                outcome.response_time_hours = response_time_hours

            if accepted:
                outcome.campaign_started = True

            # Update success score
            outcome.success_score = outcome.calculate_success_score()

            self.db.commit()

    def update_campaign_completion(
        self,
        campaign_brief_id: UUID,
        completed: bool,
        brand_satisfaction: Optional[int] = None,
        creator_satisfaction: Optional[int] = None
    ):
        """
        Update campaign outcome when campaign is completed or cancelled.

        Args:
            campaign_brief_id: The campaign brief ID
            completed: True if completed successfully, False if cancelled
            brand_satisfaction: Brand rating (1-5)
            creator_satisfaction: Creator rating (1-5)
        """
        outcome = self.db.query(CampaignOutcome).filter(
            CampaignOutcome.campaign_brief_id == campaign_brief_id
        ).first()

        if outcome:
            outcome.campaign_completed = completed

            if brand_satisfaction:
                outcome.brand_satisfaction = brand_satisfaction

            if creator_satisfaction:
                outcome.creator_satisfaction = creator_satisfaction

            # Calculate overall success
            if completed and brand_satisfaction and brand_satisfaction >= 4:
                outcome.successful = True
            elif not completed:
                outcome.successful = False

            # Update success score
            outcome.success_score = outcome.calculate_success_score()

            self.db.commit()

    def get_search_event_for_campaign(
        self,
        brand_id: UUID,
        creator_id: UUID
    ) -> Optional[UUID]:
        """
        Find the most recent search event where this creator was shown to this brand.

        This helps link campaign outcomes back to the original search.
        """
        # Find the most recent impression of this creator to this brand
        impression = self.db.query(CreatorImpression).join(
            SearchEvent,
            SearchEvent.event_id == CreatorImpression.search_event_id
        ).filter(
            SearchEvent.brand_id == brand_id,
            CreatorImpression.creator_id == creator_id
        ).order_by(
            SearchEvent.timestamp.desc()
        ).first()

        if impression:
            return impression.search_event_id

        return None

    def mark_impression_contacted(
        self,
        search_event_id: Optional[UUID],
        creator_id: UUID
    ):
        """
        Mark a creator impression as contacted.

        This is called when a campaign brief is sent.
        """
        if not search_event_id:
            return

        impression = self.db.query(CreatorImpression).filter(
            CreatorImpression.search_event_id == search_event_id,
            CreatorImpression.creator_id == creator_id
        ).first()

        if impression:
            impression.was_contacted = True
            self.db.commit()


def get_ml_tracking_service(db: Session) -> MLTrackingService:
    """
    Dependency injection helper for ML tracking service.
    """
    return MLTrackingService(db)
