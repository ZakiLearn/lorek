"""PostgreSQL-backed MAGMA cache with TTL and stale fallback (KTK §8.4)."""

from datetime import datetime, timedelta, timezone
import logging

from sqlalchemy.orm import Session

from api.adapters.magma_adapter import MagmaAdapterError, fetch_all_events
from api.core.config import settings
from api.models.db_models import MagmaCache
from api.models.schemas import EventsResponse

logger = logging.getLogger("lorek.cache_service")

EVENTS_CACHE_KEY = "events_bundle"


def get_events_cached(db: Session) -> EventsResponse:
    now = datetime.now(timezone.utc)
    if settings.USE_MOCK_MAGMA:
        bundle = fetch_all_events(db)
        return EventsResponse(fetched_at=now.isoformat(), is_stale=False, **bundle)

    cached = db.get(MagmaCache, EVENTS_CACHE_KEY)
    if cached and cached.kedaluwarsa_pada > now:
        return EventsResponse(
            fetched_at=cached.diambil_pada.isoformat(),
            is_stale=False,
            **cached.payload,
        )

    try:
        bundle = fetch_all_events(db)
    except MagmaAdapterError as exc:
        logger.warning("MAGMA fetch gagal: %s", exc)
        if cached:
            return EventsResponse(
                fetched_at=cached.diambil_pada.isoformat(),
                is_stale=True,
                **cached.payload,
            )
        raise

    expires_at = now + timedelta(seconds=settings.MAGMA_CACHE_TTL_SECONDS)
    if cached is None:
        cached = MagmaCache(
            kunci=EVENTS_CACHE_KEY,
            payload=bundle,
            diambil_pada=now,
            kedaluwarsa_pada=expires_at,
        )
        db.add(cached)
    else:
        cached.payload = bundle
        cached.diambil_pada = now
        cached.kedaluwarsa_pada = expires_at
    db.commit()

    return EventsResponse(fetched_at=now.isoformat(), is_stale=False, **bundle)
