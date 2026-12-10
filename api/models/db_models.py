from datetime import datetime
import uuid

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    Double,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from api.core.db import Base


class Village(Base):
    __tablename__ = "villages"
    __table_args__ = (
        Index("ix_villages_provinsi", "provinsi"),
        Index("ix_villages_centroid", "centroid_lat", "centroid_lon"),
    )

    kode: Mapped[str] = mapped_column(Text, primary_key=True)
    nama: Mapped[str] = mapped_column(Text, nullable=False)
    kecamatan: Mapped[str] = mapped_column(Text, nullable=False)
    kabupaten: Mapped[str] = mapped_column(Text, nullable=False)
    provinsi: Mapped[str] = mapped_column(Text, nullable=False)
    centroid_lat: Mapped[float] = mapped_column(Double, nullable=False)
    centroid_lon: Mapped[float] = mapped_column(Double, nullable=False)
    krb_level: Mapped[int | None] = mapped_column(Integer, nullable=True)
    krb_gunung: Mapped[str | None] = mapped_column(Text, nullable=True)


class EvacuationPoint(Base):
    __tablename__ = "evacuation_points"
    __table_args__ = (
        CheckConstraint(
            "jenis IN ('gedung_pengungsian', 'titik_kumpul', 'lainnya')",
            name="ck_evac_jenis",
        ),
        CheckConstraint("lintang >= -90 AND lintang <= 90", name="ck_evac_lintang"),
        CheckConstraint("bujur >= -180 AND bujur <= 180", name="ck_evac_bujur"),
        Index("ix_evacuation_points_coords", "lintang", "bujur"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    nama: Mapped[str] = mapped_column(String(200), nullable=False)
    jenis: Mapped[str] = mapped_column(String(32), nullable=False)
    lintang: Mapped[float] = mapped_column(Double, nullable=False)
    bujur: Mapped[float] = mapped_column(Double, nullable=False)
    lokasi_perkiraan: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    desa_kode: Mapped[str | None] = mapped_column(
        Text, ForeignKey("villages.kode", ondelete="SET NULL"), nullable=True
    )
    alamat: Mapped[str | None] = mapped_column(Text, nullable=True)
    kapasitas: Mapped[int | None] = mapped_column(Integer, nullable=True)
    sumber: Mapped[str] = mapped_column(Text, nullable=False)
    sumber_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    lisensi: Mapped[str] = mapped_column(Text, nullable=False)
    krb_level: Mapped[int | None] = mapped_column(Integer, nullable=True)
    krb_gunung: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )


class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email: Mapped[str] = mapped_column(String(320), unique=True, index=True, nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(1024), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    is_superuser: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_verified: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )


class MagmaCache(Base):
    __tablename__ = "magma_cache"

    kunci: Mapped[str] = mapped_column(Text, primary_key=True)
    payload: Mapped[dict | list] = mapped_column(JSONB, nullable=False)
    diambil_pada: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    kedaluwarsa_pada: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class MagmaToken(Base):
    __tablename__ = "magma_token"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, default=1)
    token: Mapped[str] = mapped_column(Text, nullable=False)
    diperoleh_pada: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    expired_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
