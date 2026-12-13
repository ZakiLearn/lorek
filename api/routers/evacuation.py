from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from api.core.db import get_db
from api.models.db_models import EvacuationPoint, Village
from api.models.schemas import EvacuationPointOut, VillageRef
from api.services.geo import format_krb_label

router = APIRouter(prefix="/api/v1", tags=["evacuation-points"])


@router.get("/evacuation-points", response_model=list[EvacuationPointOut])
def list_evacuation_points(
    response: Response,
    jenis: str | None = Query(default=None, pattern="^(gedung_pengungsian|titik_kumpul|lainnya)$"),
    q: str | None = Query(default=None, max_length=100),
    db: Session = Depends(get_db),
) -> list[EvacuationPointOut]:
    response.headers["Cache-Control"] = "public, s-maxage=60, stale-while-revalidate=120"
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
            desa_kode=row.desa_kode,
            alamat=row.alamat,
            kapasitas=row.kapasitas,
            sumber=row.sumber,
            sumber_url=row.sumber_url,
            lisensi=row.lisensi,
            krb_level=row.krb_level,
            krb_gunung=row.krb_gunung,
            krb_label=format_krb_label(row.krb_level, row.krb_gunung),
            updated_at=row.updated_at.isoformat() if row.updated_at else None,
        )
        for row in rows
    ]


@router.get("/villages", response_model=list[VillageRef])
def list_villages(
    q: str | None = Query(default=None, max_length=100),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
) -> list[VillageRef]:
    stmt = select(Village).order_by(Village.nama.asc()).limit(limit)
    if q and q.strip():
        pattern = f"%{q.strip()}%"
        stmt = (
            select(Village)
            .where(
                or_(
                    Village.nama.ilike(pattern),
                    Village.kecamatan.ilike(pattern),
                    Village.kabupaten.ilike(pattern),
                    Village.kode.ilike(pattern),
                )
            )
            .order_by(Village.nama.asc())
            .limit(limit)
        )
    rows = db.scalars(stmt).all()
    return [
        VillageRef(
            kode=v.kode,
            nama=v.nama,
            kecamatan=v.kecamatan,
            kabupaten=v.kabupaten,
            provinsi=v.provinsi,
        )
        for v in rows
    ]
