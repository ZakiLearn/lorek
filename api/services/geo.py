import math

EARTH_RADIUS_KM = 6371.0088

# Bounding box covering Jawa Tengah + Daerah Istimewa Yogyakarta (Jateng + DIY)
JATENG_DIY_MIN_LAT = -8.25
JATENG_DIY_MAX_LAT = -6.40
JATENG_DIY_MIN_LON = 108.55
JATENG_DIY_MAX_LON = 111.70


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Great-circle distance between two WGS84 points in kilometers."""
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlam = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlam / 2) ** 2
    return 2 * EARTH_RADIUS_KM * math.asin(min(1.0, math.sqrt(a)))


def bounding_box(lat: float, lon: float, radius_km: float) -> tuple[float, float, float, float]:
    """Return (min_lat, max_lat, min_lon, max_lon) for fast SQL pre-filtering."""
    lat_delta = radius_km / 111.32
    cos_lat = max(math.cos(math.radians(lat)), 1e-6)
    lon_delta = radius_km / (111.32 * cos_lat)
    return (lat - lat_delta, lat + lat_delta, lon - lon_delta, lon + lon_delta)


def is_in_coverage_area(lat: float | None, lon: float | None, provinsi: str | None = None) -> bool:
    """Check whether coordinates (or province name fallback) fall in Jateng + DIY."""
    if lat is not None and lon is not None:
        return (
            JATENG_DIY_MIN_LAT <= lat <= JATENG_DIY_MAX_LAT
            and JATENG_DIY_MIN_LON <= lon <= JATENG_DIY_MAX_LON
        )
    if provinsi:
        p = provinsi.strip().lower()
        return "jawa tengah" in p or "yogyakarta" in p or p == "diy"
    return False


def format_krb_label(krb_level: int | None, krb_gunung: str | None) -> str:
    """Neutral KRB label compliant with PRD F-16 (never 'aman' / 'tidak aman')."""
    if krb_level is not None and krb_gunung:
        return f"Berada di KRB {krb_level} Gunung {krb_gunung}"
    return "Di luar KRB gunung api"
