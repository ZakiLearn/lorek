import uuid

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from api.core.auth import current_active_admin
from api.core.db import get_db
from api.models.db_models import EvacuationPoint, User
from api.models.schemas import (
    EvacuationPointCreate,
    EvacuationPointOut,
    EvacuationPointUpdate,
)
from api.services.geo import format_krb_label

router = APIRouter(prefix="/api/v1/admin/evacuation-points", tags=["admin-evacuation"])


def _to_out(row: EvacuationPoint) -> EvacuationPointOut:
    return EvacuationPointOut(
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


@router.post("", response_model=EvacuationPointOut, status_code=status.HTTP_201_CREATED)
def create_evacuation_point(
    payload: EvacuationPointCreate,
    _admin: User = Depends(current_active_admin),
    db: Session = Depends(get_db),
) -> EvacuationPointOut:
    row = EvacuationPoint(
        nama=payload.nama.strip(),
        jenis=payload.jenis,
        lintang=payload.lintang,
        bujur=payload.bujur,
        lokasi_perkiraan=payload.lokasi_perkiraan,
        desa_kode=payload.desa_kode,
        alamat=payload.alamat.strip() if payload.alamat else None,
        kapasitas=payload.kapasitas,
        sumber=payload.sumber.strip(),
        sumber_url=payload.sumber_url.strip() if payload.sumber_url else None,
        lisensi=payload.lisensi.strip(),
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return _to_out(row)


@router.patch("/{point_id}", response_model=EvacuationPointOut)
def update_evacuation_point(
    point_id: uuid.UUID,
    payload: EvacuationPointUpdate,
    _admin: User = Depends(current_active_admin),
    db: Session = Depends(get_db),
) -> EvacuationPointOut:
    row = db.get(EvacuationPoint, point_id)
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Titik evakuasi tidak ditemukan.")

    updates = payload.model_dump(exclude_unset=True)
    for field, val in updates.items():
        if isinstance(val, str):
            val = val.strip()
        setattr(row, field, val)
    db.commit()
    db.refresh(row)
    return _to_out(row)


@router.delete("/{point_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_evacuation_point(
    point_id: uuid.UUID,
    _admin: User = Depends(current_active_admin),
    db: Session = Depends(get_db),
) -> Response:
    row = db.get(EvacuationPoint, point_id)
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Titik evakuasi tidak ditemukan.")
    db.delete(row)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
