from fastapi import APIRouter, Depends, Query
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from api.core.db import get_db
from api.models.db_models import EvacuationPoint
from api.models.schemas import EvacuationPointOut
from api.services.geo import format_krb_label

router = APIRouter(prefix="/api/v1", tags=["evacuation-points"])


@router.get("/evacuation-points", response_model=list[EvacuationPointOut])
def list_evacuation_points(
    jenis: str | None = Query(default=None, pattern="^(gedung_pengungsian|titik_kumpul|lainnya)$"),
    q: str | None = Query(default=None, max_length=100),
    db: Session = Depends(get_db),
) -> list[EvacuationPointOut]:
    stmt = select(EvacuationPoint).order_by(EvacuationPoint.nama.asc())
    if jenis:
        stmt = stmt.where(EvacuationPoint.jenis == jenis)
    if q:
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                EvacuationPoint.nama.ilike(pattern),
                EvacuationPoint.alamat.ilike(pattern),
                EvacuationPoint.sumber.ilike(pattern),
            )
        )

    rows = db.scalars(stmt).all()
    return [
        EvacuationPointOut(
            id=str(row.id),
            nama=row.nama,
            jenis=row.jenis,
            lintang=row.lintang,
            bujur=row.bujur,
            lokasi_perkiraan=row.lokasi_perkiraan,
            alamat=row.alamat,
            kapasitas=row.kapasitas,
            sumber=row.sumber,
            sumber_url=row.sumber_url,
            lisensi=row.lisensi,
            krb_level=row.krb_level,
            krb_gunung=row.krb_gunung,
            krb_label=format_krb_label(row.krb_level, row.krb_gunung),
        )
        for row in rows
    ]
