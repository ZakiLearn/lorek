from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from api.core.db import get_db
from api.models.db_models import EvacuationPoint, Village
from api.models.schemas import (
    EvacuationPointNearby,
    NearbyAnalysisResponse,
    NearbyQuery,
    VillageNearby,
)
from api.services.geo import bounding_box, format_krb_label, haversine_km, is_in_coverage_area

router = APIRouter(prefix="/api/v1/analysis", tags=["analysis"])


@router.get("/nearby", response_model=NearbyAnalysisResponse)
def nearby_analysis(
    lat: float = Query(..., ge=-90.0, le=90.0),
    lon: float = Query(..., ge=-180.0, le=180.0),
    radius_km: float = Query(default=10.0, gt=0.0, le=50.0),
    evac_limit: int = Query(default=15, ge=1, le=50),
    db: Session = Depends(get_db),
) -> NearbyAnalysisResponse:
    in_cov = is_in_coverage_area(lat, lon)
    query_meta = NearbyQuery(lat=lat, lon=lon, radius_km=radius_km)

    if not in_cov:
        return NearbyAnalysisResponse(
            query=query_meta,
            in_coverage_area=False,
            villages=[],
            evacuation_points=[],
        )

    min_lat, max_lat, min_lon, max_lon = bounding_box(lat, lon, radius_km)
    village_rows = db.scalars(
        select(Village).where(
            Village.centroid_lat.between(min_lat, max_lat),
            Village.centroid_lon.between(min_lon, max_lon),
        )
    ).all()

    villages: list[VillageNearby] = []
    for v in village_rows:
        dist = haversine_km(lat, lon, v.centroid_lat, v.centroid_lon)
        if dist <= radius_km:
            villages.append(
                VillageNearby(
                    kode=v.kode,
                    nama=v.nama,
                    kecamatan=v.kecamatan,
                    kabupaten=v.kabupaten,
                    provinsi=v.provinsi,
                    centroid_lat=v.centroid_lat,
                    centroid_lon=v.centroid_lon,
                    distance_km=round(dist, 2),
                    krb_level=v.krb_level,
                    krb_gunung=v.krb_gunung,
                    krb_label=format_krb_label(v.krb_level, v.krb_gunung),
                )
            )
    villages.sort(key=lambda item: item.distance_km)

    # Evacuation points can be slightly outside the chosen radius, so rank nearest across Jateng+DIY.
    evac_rows = db.scalars(select(EvacuationPoint)).all()
    evac_ranked: list[EvacuationPointNearby] = []
    for ep in evac_rows:
        dist = haversine_km(lat, lon, ep.lintang, ep.bujur)
        evac_ranked.append(
            EvacuationPointNearby(
                id=str(ep.id),
                nama=ep.nama,
                jenis=ep.jenis,
                lintang=ep.lintang,
                bujur=ep.bujur,
                lokasi_perkiraan=ep.lokasi_perkiraan,
                desa_kode=ep.desa_kode,
                alamat=ep.alamat,
                kapasitas=ep.kapasitas,
                sumber=ep.sumber,
                sumber_url=ep.sumber_url,
                lisensi=ep.lisensi,
                krb_level=ep.krb_level,
                krb_gunung=ep.krb_gunung,
                krb_label=format_krb_label(ep.krb_level, ep.krb_gunung),
                updated_at=ep.updated_at.isoformat() if ep.updated_at else None,
                distance_km=round(dist, 2),
            )
        )
    evac_ranked.sort(key=lambda item: item.distance_km)

    return NearbyAnalysisResponse(
        query=query_meta,
        in_coverage_area=True,
        villages=villages,
        evacuation_points=evac_ranked[:evac_limit],
    )
