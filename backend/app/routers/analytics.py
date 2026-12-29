from fastapi import APIRouter

from app.core.security import CurrentUser, DbSession
from app.schemas.analytics import AnalyticsOverview
from app.services import analytics_service

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/overview")
def overview(user: CurrentUser, db: DbSession) -> AnalyticsOverview:
    return analytics_service.get_overview(db, user)
