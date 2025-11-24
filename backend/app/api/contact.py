"""
Contact reveal and campaign brief routes
"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from uuid import UUID
import uuid

from app.database import get_db
from app.models.user import User, UserTypeEnum, BrandProfile
from app.models.search import ContactReveal, BrandSearch
from app.models.campaign import CampaignBrief, CampaignMessage
from app.utils.auth import get_current_user
from app.services.ml_tracking import get_ml_tracking_service
from app.schemas.contact import (
    ContactRevealRequest, ContactRevealResponse,
    CampaignBriefCreate, CampaignBriefResponse, CampaignBriefDetail,
    CampaignResponseAction, CampaignMessageCreate
)

router = APIRouter()


# ============================================================================
# CONTACT REVEAL
# ============================================================================

@router.post("/reveal/{creator_id}", response_model=ContactRevealResponse)
def reveal_creator_contact(
    creator_id: UUID,
    reveal_request: ContactRevealRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Reveal creator's contact information

    This is the conversion event - brand pays or commits to contact
    Only brands can reveal contacts
    """

    # Only brands can reveal contacts
    if current_user.user_type != UserTypeEnum.BRAND:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only brands can reveal creator contacts"
        )

    # Get creator
    creator = db.query(User).filter(
        User.user_id == creator_id,
        User.user_type == UserTypeEnum.CREATOR,
        User.account_status == "active"
    ).first()

    if not creator:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Creator not found"
        )

    # Check if already revealed
    existing_reveal = db.query(ContactReveal).filter(
        ContactReveal.brand_id == current_user.user_id,
        ContactReveal.creator_id == creator_id
    ).first()

    if existing_reveal:
        # Already revealed - just return the contact again
        return ContactRevealResponse(
            creator_id=creator.user_id,
            creator_username=creator.username,
            creator_email=creator.email,
            creator_phone=None,  # TODO: Add phone to user model if needed
            reveal_id=existing_reveal.reveal_id,
            revealed_at=existing_reveal.created_at,
            message="Contact already revealed. You can send a campaign brief."
        )

    # Create new contact reveal
    new_reveal = ContactReveal(
        brand_id=current_user.user_id,
        creator_id=creator_id,
        search_id=reveal_request.search_id,
        contact_method="email"
    )

    db.add(new_reveal)
    db.commit()
    db.refresh(new_reveal)

    # TODO: Track this as conversion event for analytics
    # TODO: In paid version, this is where payment would be processed

    return ContactRevealResponse(
        creator_id=creator.user_id,
        creator_username=creator.username,
        creator_email=creator.email,
        creator_phone=None,
        reveal_id=new_reveal.reveal_id,
        revealed_at=new_reveal.created_at,
        message="Contact information revealed successfully! You can now send a campaign brief."
    )


@router.get("/revealed", response_model=List[dict])
def get_revealed_contacts(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Get list of creators whose contact has been revealed

    For brands to see their revealed contacts
    """

    if current_user.user_type != UserTypeEnum.BRAND:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only brands can view revealed contacts"
        )

    reveals = db.query(ContactReveal).filter(
        ContactReveal.brand_id == current_user.user_id
    ).order_by(ContactReveal.created_at.desc()).all()

    result = []
    for reveal in reveals:
        creator = db.query(User).filter(User.user_id == reveal.creator_id).first()
        if creator:
            result.append({
                "reveal_id": str(reveal.reveal_id),
                "creator_id": str(creator.user_id),
                "creator_username": creator.username,
                "creator_display_name": creator.display_name,
                "creator_email": creator.email,
                "revealed_at": reveal.created_at,
                "campaign_sent": reveal.campaign_sent,
                "campaign_accepted": reveal.campaign_accepted
            })

    return result


# ============================================================================
# CAMPAIGN BRIEF MANAGEMENT
# ============================================================================

@router.post("/campaigns", response_model=CampaignBriefResponse, status_code=status.HTTP_201_CREATED)
async def send_campaign_brief(
    brief_data: CampaignBriefCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Send campaign brief to creator

    This creates the campaign and sends email notification
    Only brands can send campaign briefs
    """

    if current_user.user_type != UserTypeEnum.BRAND:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only brands can send campaign briefs"
        )

    # Verify creator exists
    creator = db.query(User).filter(
        User.user_id == brief_data.creator_id,
        User.user_type == UserTypeEnum.CREATOR
    ).first()

    if not creator:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Creator not found"
        )

    # Check if contact was revealed
    reveal = db.query(ContactReveal).filter(
        ContactReveal.brand_id == current_user.user_id,
        ContactReveal.creator_id == brief_data.creator_id
    ).first()

    if not reveal:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You must reveal contact information before sending a campaign brief"
        )

    # Create campaign brief
    new_brief = CampaignBrief(
        brand_id=current_user.user_id,
        creator_id=brief_data.creator_id,
        campaign_name=brief_data.campaign_name,
        campaign_objective=brief_data.campaign_objective,
        description=brief_data.description,
        deliverables=brief_data.deliverables,
        budget=brief_data.budget,
        start_date=brief_data.start_date,
        deadline=brief_data.deadline,
        key_messages=brief_data.key_messages,
        hashtags=brief_data.hashtags,
        creative_freedom=brief_data.creative_freedom,
        meeting_requested=brief_data.meeting_requested,
        suggested_meeting_times=brief_data.suggested_meeting_times,
        status="pending"
    )

    db.add(new_brief)
    db.commit()
    db.refresh(new_brief)

    # Update contact reveal
    reveal.campaign_sent = True
    db.commit()

    # ML Tracking: Create campaign outcome record
    ml_service = get_ml_tracking_service(db)

    # Find the search event that led to this contact (if any)
    search_event_id = ml_service.get_search_event_for_campaign(
        brand_id=current_user.user_id,
        creator_id=brief_data.creator_id
    )

    # Create campaign outcome for ML training
    ml_service.create_campaign_outcome(
        brand_id=current_user.user_id,
        creator_id=brief_data.creator_id,
        campaign_brief_id=new_brief.brief_id,
        search_event_id=search_event_id
    )

    # Mark impression as contacted
    ml_service.mark_impression_contacted(
        search_event_id=search_event_id,
        creator_id=brief_data.creator_id
    )

    # TODO: Send email to creator using Mailgun
    # TODO: Generate .ics calendar file if meeting requested
    # For now, we'll just create a placeholder

    # Send email notification (placeholder)
    try:
        from app.services.email_service import send_campaign_brief_email
        await send_campaign_brief_email(db, new_brief)
    except Exception as e:
        print(f"Email sending failed: {e}")
        # Don't fail the request if email fails

    return CampaignBriefResponse.from_orm(new_brief)


@router.get("/campaigns", response_model=List[CampaignBriefResponse])
def get_my_campaigns(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    status_filter: str = None
):
    """
    Get campaigns (sent or received)

    For brands: campaigns they sent
    For creators: campaigns they received
    """

    if current_user.user_type == UserTypeEnum.BRAND:
        query = db.query(CampaignBrief).filter(
            CampaignBrief.brand_id == current_user.user_id
        )
    else:
        query = db.query(CampaignBrief).filter(
            CampaignBrief.creator_id == current_user.user_id
        )

    if status_filter:
        query = query.filter(CampaignBrief.status == status_filter)

    campaigns = query.order_by(CampaignBrief.created_at.desc()).all()

    return [CampaignBriefResponse.from_orm(c) for c in campaigns]


@router.get("/campaigns/{brief_id}", response_model=CampaignBriefDetail)
def get_campaign_detail(
    brief_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Get detailed campaign information

    Only accessible to brand or creator involved
    """

    brief = db.query(CampaignBrief).filter(
        CampaignBrief.brief_id == brief_id
    ).first()

    if not brief:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Campaign not found"
        )

    # Check access permission
    if brief.brand_id != current_user.user_id and brief.creator_id != current_user.user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You don't have access to this campaign"
        )

    # Get brand and creator details
    brand = db.query(User).filter(User.user_id == brief.brand_id).first()
    creator = db.query(User).filter(User.user_id == brief.creator_id).first()

    brand_profile = db.query(BrandProfile).filter(
        BrandProfile.brand_id == brief.brand_id
    ).first()

    return CampaignBriefDetail(
        brief_id=brief.brief_id,
        campaign_name=brief.campaign_name,
        campaign_objective=brief.campaign_objective,
        description=brief.description,
        deliverables=brief.deliverables,
        budget=brief.budget,
        start_date=brief.start_date,
        deadline=brief.deadline,
        key_messages=brief.key_messages,
        hashtags=brief.hashtags,
        creative_freedom=brief.creative_freedom,
        meeting_requested=brief.meeting_requested,
        suggested_meeting_times=brief.suggested_meeting_times,
        scheduled_meeting_time=brief.scheduled_meeting_time,
        meeting_calendar_ics_url=brief.meeting_calendar_ics_url,
        status=brief.status,
        brand_username=brand.username,
        brand_company_name=brand_profile.company_name if brand_profile else None,
        creator_username=creator.username,
        creator_display_name=creator.display_name,
        sent_at=brief.sent_at,
        responded_at=brief.responded_at
    )


@router.post("/campaigns/{brief_id}/respond", response_model=CampaignBriefResponse)
def respond_to_campaign(
    brief_id: UUID,
    response: CampaignResponseAction,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Respond to campaign brief (accept/decline/discuss)

    Only creators can respond
    """

    if current_user.user_type != UserTypeEnum.CREATOR:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only creators can respond to campaigns"
        )

    brief = db.query(CampaignBrief).filter(
        CampaignBrief.brief_id == brief_id,
        CampaignBrief.creator_id == current_user.user_id
    ).first()

    if not brief:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Campaign not found or not addressed to you"
        )

    # Import datetime at the top if not already imported
    from datetime import datetime

    # Calculate response time
    response_time_hours = None
    if brief.sent_at:
        time_diff = datetime.utcnow() - brief.sent_at
        response_time_hours = time_diff.total_seconds() / 3600  # Convert to hours

    # Update status based on action
    if response.action == "accept":
        brief.status = "accepted"
        brief.accepted_at = datetime.utcnow()

        # Update contact reveal
        reveal = db.query(ContactReveal).filter(
            ContactReveal.brand_id == brief.brand_id,
            ContactReveal.creator_id == brief.creator_id
        ).first()
        if reveal:
            reveal.campaign_accepted = True

        # Set meeting time if provided
        if response.selected_meeting_time:
            brief.scheduled_meeting_time = response.selected_meeting_time
            # TODO: Generate and send calendar invite

        # ML Tracking: Update campaign outcome - accepted
        ml_service = get_ml_tracking_service(db)
        ml_service.update_campaign_response(
            campaign_brief_id=brief.brief_id,
            accepted=True,
            response_time_hours=response_time_hours
        )

    elif response.action == "decline":
        brief.status = "declined"

        # ML Tracking: Update campaign outcome - declined
        ml_service = get_ml_tracking_service(db)
        ml_service.update_campaign_response(
            campaign_brief_id=brief.brief_id,
            accepted=False,
            response_time_hours=response_time_hours
        )

    elif response.action == "discuss":
        brief.status = "discussing"

    brief.responded_at = datetime.utcnow()

    # Add message if provided
    if response.message:
        message = CampaignMessage(
            brief_id=brief_id,
            sender_id=current_user.user_id,
            message_text=response.message
        )
        db.add(message)

    db.commit()
    db.refresh(brief)

    # TODO: Send email notification to brand

    return CampaignBriefResponse.from_orm(brief)


@router.post("/campaigns/{brief_id}/messages", status_code=status.HTTP_201_CREATED)
def send_campaign_message(
    brief_id: UUID,
    message_data: CampaignMessageCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Send message about campaign

    Both brand and creator can send messages
    """

    brief = db.query(CampaignBrief).filter(
        CampaignBrief.brief_id == brief_id
    ).first()

    if not brief:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Campaign not found"
        )

    # Check access
    if brief.brand_id != current_user.user_id and brief.creator_id != current_user.user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You don't have access to this campaign"
        )

    message = CampaignMessage(
        brief_id=brief_id,
        sender_id=current_user.user_id,
        message_text=message_data.message_text,
        attachments=message_data.attachments
    )

    db.add(message)
    db.commit()
    db.refresh(message)

    # TODO: Send email notification to other party

    return {
        "message_id": str(message.message_id),
        "created_at": message.created_at,
        "message": "Message sent successfully"
    }


@router.get("/campaigns/{brief_id}/messages")
def get_campaign_messages(
    brief_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Get all messages for a campaign
    """

    brief = db.query(CampaignBrief).filter(
        CampaignBrief.brief_id == brief_id
    ).first()

    if not brief:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Campaign not found"
        )

    # Check access
    if brief.brand_id != current_user.user_id and brief.creator_id != current_user.user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You don't have access to this campaign"
        )

    messages = db.query(CampaignMessage).filter(
        CampaignMessage.brief_id == brief_id
    ).order_by(CampaignMessage.created_at).all()

    result = []
    for msg in messages:
        sender = db.query(User).filter(User.user_id == msg.sender_id).first()
        result.append({
            "message_id": str(msg.message_id),
            "sender_id": str(msg.sender_id),
            "sender_username": sender.username if sender else "Unknown",
            "message_text": msg.message_text,
            "attachments": msg.attachments,
            "created_at": msg.created_at,
            "is_read": msg.is_read
        })

    return {"messages": result}


@router.post("/campaigns/{brief_id}/complete")
def complete_campaign(
    brief_id: UUID,
    data: dict,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Mark campaign as completed and optionally provide satisfaction rating.

    Both brand and creator can mark as complete and provide their rating.

    Request body:
    {
        "completed": true,  # or false for cancelled
        "satisfaction": 4   # 1-5 rating (optional)
    }
    """

    brief = db.query(CampaignBrief).filter(
        CampaignBrief.brief_id == brief_id
    ).first()

    if not brief:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Campaign not found"
        )

    # Check access
    if brief.brand_id != current_user.user_id and brief.creator_id != current_user.user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You don't have access to this campaign"
        )

    completed = data.get("completed", True)
    satisfaction = data.get("satisfaction")

    # Validate satisfaction rating
    if satisfaction is not None and (satisfaction < 1 or satisfaction > 5):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Satisfaction rating must be between 1 and 5"
        )

    # Update brief status
    if completed:
        brief.status = "completed"
    else:
        brief.status = "cancelled"

    db.commit()

    # ML Tracking: Update campaign outcome
    ml_service = get_ml_tracking_service(db)

    # Determine who is providing the rating
    is_brand = current_user.user_id == brief.brand_id
    brand_satisfaction = satisfaction if is_brand else None
    creator_satisfaction = satisfaction if not is_brand else None

    ml_service.update_campaign_completion(
        campaign_brief_id=brief.brief_id,
        completed=completed,
        brand_satisfaction=brand_satisfaction,
        creator_satisfaction=creator_satisfaction
    )

    return {
        "message": f"Campaign marked as {'completed' if completed else 'cancelled'}",
        "brief_id": str(brief.brief_id),
        "status": brief.status
    }
