"""
Brand search routes (creator discovery with ranking)
"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
import uuid

from app.database import get_db
from app.models.user import User, UserTypeEnum
from app.models.search import BrandSearch, SearchResult
from app.models.social import SocialAccount
from app.models.ml_data import SearchEvent, CreatorImpression
from app.utils.auth import get_current_user
from app.services.openrouter_service import openrouter_service
from app.services.ranking import get_ranking_service
from app.schemas.search import SearchRequest, SearchResponse, CreatorSearchResult

router = APIRouter()


@router.post("/", response_model=SearchResponse)
async def search_creators(
    search_request: SearchRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Search for creators using natural language query

    Example: "fitness creator in Mumbai with 50K+ followers, budget Rs.5000"

    Returns ranked list of creators with fit scores and reasons
    """

    # Only brands can search
    if current_user.user_type != UserTypeEnum.BRAND:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only brands can search for creators"
        )

    # Step 1: Parse query using OpenRouter
    filters = await openrouter_service.parse_search_query(search_request.query)

    if not filters:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not parse search query. Please try rephrasing."
        )

    # Step 2: Search and rank creators
    ranking_service = get_ranking_service(db)
    ranked_creators = ranking_service.search_and_rank(filters, limit=20)

    # Step 3: Save search to database (for analytics)
    session_id = uuid.uuid4()

    brand_search = BrandSearch(
        brand_id=current_user.user_id,
        query_text=search_request.query,
        parsed_filters=filters,
        total_results=len(ranked_creators),
        results_shown=[r["creator"].user_id for r in ranked_creators],
        session_id=session_id
    )

    db.add(brand_search)
    db.commit()
    db.refresh(brand_search)

    # Step 4: Save individual search results
    for rank, result in enumerate(ranked_creators, start=1):
        search_result = SearchResult(
            search_id=brand_search.search_id,
            creator_id=result["creator"].user_id,
            rank_position=rank,
            overall_fit_score=result["overall_score"],
            fit_reasons=result["fit_reasons"]
        )
        db.add(search_result)

    db.commit()

    # Step 5: Log ML data for training (SearchEvent + CreatorImpressions)
    # This tracks every search for future ML model training
    search_event = SearchEvent(
        brand_id=current_user.user_id,
        search_query=search_request.query,
        parsed_params=filters,
        results_count=len(ranked_creators),
        model_version="rule_based",  # Currently using rule-based ranking
        model_variant="control",
        brand_search_id=brand_search.search_id
    )
    db.add(search_event)
    db.commit()
    db.refresh(search_event)

    # Log each creator impression (what was shown and their scores)
    for rank, result in enumerate(ranked_creators, start=1):
        impression = CreatorImpression(
            search_event_id=search_event.event_id,
            creator_id=result["creator"].user_id,
            rank_position=rank,
            fit_score=result["overall_score"],
            score_breakdown=result["factor_scores"],  # Individual scores (location, engagement, etc.)
            fit_reasons=result["fit_reasons"],
            was_viewed=False,  # Will be updated when brand clicks on profile
            was_clicked=False,
            was_contacted=False  # Will be updated when brand sends brief
        )
        db.add(impression)

    db.commit()

    # Step 6: Format response
    creator_results = []

    for result in ranked_creators:
        creator = result["creator"]

        # Get total followers across platforms
        social_accounts = db.query(SocialAccount).filter(
            SocialAccount.user_id == creator.user_id
        ).all()

        total_followers = sum(acc.follower_count or 0 for acc in social_accounts)

        creator_results.append(CreatorSearchResult(
            user_id=creator.user_id,
            username=creator.username,
            display_name=creator.display_name,
            bio=creator.bio,
            profile_image_url=creator.profile_image_url,
            location_city=creator.location_city,
            verification_status=creator.verification_status,
            overall_fit_score=result["overall_score"],
            fit_reasons=result["fit_reasons"],
            total_followers=total_followers,
            platform_count=len(social_accounts)
        ))

    return SearchResponse(
        query=search_request.query,
        parsed_filters=filters,
        total_results=len(creator_results),
        results=creator_results
    )


@router.get("/history")
def get_search_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Get brand's search history
    """

    if current_user.user_type != UserTypeEnum.BRAND:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only brands can view search history"
        )

    searches = db.query(BrandSearch).filter(
        BrandSearch.brand_id == current_user.user_id
    ).order_by(BrandSearch.created_at.desc()).limit(20).all()

    return {
        "total": len(searches),
        "searches": [
            {
                "search_id": str(s.search_id),
                "query": s.query_text,
                "total_results": s.total_results,
                "created_at": s.created_at
            }
            for s in searches
        ]
    }


@router.post("/parse")
async def parse_search_query(
    search_request: SearchRequest,
    current_user: User = Depends(get_current_user)
):
    """
    Parse natural language search query using OpenRouter (for testing)

    Example: "fitness creator in Mumbai with 50K+ followers, budget Rs.5000"
    Returns: {"niche": "fitness", "location": "Mumbai", "followers_min": 50000, "budget": 5000}
    """

    # Only brands can search
    if current_user.user_type != UserTypeEnum.BRAND:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only brands can search for creators"
        )

    # Parse query using OpenRouter
    filters = await openrouter_service.parse_search_query(search_request.query)

    if not filters:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not parse search query. Please try rephrasing."
        )

    return {
        "original_query": search_request.query,
        "parsed_filters": filters,
        "message": "Query parsed successfully. Use POST /api/search/ to get ranked results."
    }


@router.post("/track/profile-view")
def track_profile_view(
    data: dict,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Track when a brand views a creator profile from search results

    Request body:
    {
        "search_event_id": "uuid",
        "creator_id": "uuid",
        "view_duration_seconds": 45
    }
    """

    if current_user.user_type != UserTypeEnum.BRAND:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only brands can track profile views"
        )

    search_event_id = data.get("search_event_id")
    creator_id = data.get("creator_id")
    view_duration = data.get("view_duration_seconds")

    if not search_event_id or not creator_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="search_event_id and creator_id are required"
        )

    # Find the impression record
    impression = db.query(CreatorImpression).filter(
        CreatorImpression.search_event_id == search_event_id,
        CreatorImpression.creator_id == creator_id
    ).first()

    if impression:
        impression.was_viewed = True
        impression.was_clicked = True
        if view_duration:
            impression.view_duration_seconds = view_duration
        db.commit()

        return {"message": "Profile view tracked successfully"}
    else:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Impression record not found for this search event and creator"
        )


@router.post("/track/contact")
def track_contact(
    data: dict,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Track when a brand contacts a creator (sends campaign brief)

    Request body:
    {
        "search_event_id": "uuid",
        "creator_id": "uuid"
    }
    """

    if current_user.user_type != UserTypeEnum.BRAND:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only brands can track contacts"
        )

    search_event_id = data.get("search_event_id")
    creator_id = data.get("creator_id")

    if not search_event_id or not creator_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="search_event_id and creator_id are required"
        )

    # Find the impression record
    impression = db.query(CreatorImpression).filter(
        CreatorImpression.search_event_id == search_event_id,
        CreatorImpression.creator_id == creator_id
    ).first()

    if impression:
        impression.was_contacted = True
        db.commit()

        return {"message": "Contact tracked successfully"}
    else:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Impression record not found for this search event and creator"
        )
