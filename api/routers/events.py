from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from api.adapters.magma_adapter import MagmaAdapterError
from api.core.db import get_db
from api.models.schemas import EventsResponse
from api.services.cache_service import get_events_cached

router = APIRouter(prefix="/api/v1", tags=["events"])


@router.get("/events", response_model=EventsResponse)
def list_events(db: Session = Depends(get_db)) -> EventsResponse:
    try:
        return get_events_cached(db)
    except MagmaAdapterError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from None
