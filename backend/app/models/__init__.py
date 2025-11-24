"""
SQLAlchemy models for downto.net
"""
from app.models.user import User, BrandProfile, VerificationStatusEnum, UserTypeEnum
from app.models.social import SocialAccount, CreatorCategory, UserSkill, UserInterest, CreatorPricing, PortfolioPost
from app.models.analytics import PortfolioPostAnalytics, UserReputation
from app.models.search import BrandSearch, SearchResult, CreatorProfileView, ContactReveal
from app.models.campaign import CampaignBrief, CampaignMessage, CampaignReview
from app.models.notification import Notification
from app.models.ml_data import SearchEvent, CreatorImpression, CampaignOutcome

__all__ = [
    # User models
    "User",
    "BrandProfile",
    "VerificationStatusEnum",
    "UserTypeEnum",

    # Social models
    "SocialAccount",
    "CreatorCategory",
    "UserSkill",
    "UserInterest",
    "CreatorPricing",
    "PortfolioPost",

    # Analytics models
    "PortfolioPostAnalytics",
    "UserReputation",

    # Search models
    "BrandSearch",
    "SearchResult",
    "CreatorProfileView",
    "ContactReveal",

    # Campaign models
    "CampaignBrief",
    "CampaignMessage",
    "CampaignReview",

    # Notification model
    "Notification",

    # ML data models
    "SearchEvent",
    "CreatorImpression",
    "CampaignOutcome",
]
