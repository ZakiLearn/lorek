from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session

from api.adapters.magma_adapter import MagmaAdapterError
from api.core.db import get_db
from api.models.schemas import EventsResponse
from api.services.cache_service import get_events_cached

router = APIRouter(prefix="/api/v1", tags=["events"])


@router.get("/events", response_model=EventsResponse)
def list_events(response: Response, db: Session = Depends(get_db)) -> EventsResponse:
    try:
        data = get_events_cached(db)
        # Allow Vercel Edge CDN to serve fresh cached responses in <100ms while respecting 1-2m TTL.
        response.headers["Cache-Control"] = "public, s-maxage=60, stale-while-revalidate=120"
        return data
    except MagmaAdapterError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from None
