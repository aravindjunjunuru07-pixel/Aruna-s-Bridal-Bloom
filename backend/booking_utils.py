"""Shared booking, single-artist overlap, pricing breakdown, and UPI QR helpers."""

import io
import re
from typing import Any, Dict, Optional
from urllib.parse import quote

try:
    import segno
except ImportError:  # pragma: no cover - graceful fallback if segno is absent
    segno = None


ALLOWED_BOOKING_STATUSES = {
    "pending_verification",
    "processing",
    "confirmed",
    "completed",
    "failed",
    "cancelled",
}

LOCKING_BOOKING_STATUSES = {
    "pending_verification",
    "processing",
    "confirmed",
    "completed",
    "requested",
}

RELEASED_BOOKING_STATUSES = {"failed", "cancelled"}

ALLOWED_ADVANCE_STATUSES = {"submitted", "processing", "verified", "failed"}
ALLOWED_BALANCE_STATUSES = {"pending_offline", "paid_offline"}
UPI_ID_REGEX = re.compile(r"^[A-Za-z0-9.\-_]{2,64}@[A-Za-z0-9]{2,64}$")


def is_valid_upi_id(upi_id: Any) -> bool:
    """Return True when value looks like a valid NPCI UPI VPA handle (e.g., name@ybl)."""
    return bool(UPI_ID_REGEX.match(str(upi_id or "").strip()))


def sanitize_upi_text(text: Any, fallback: str = "", max_len: int = 50) -> str:
    """Sanitize payee name or transaction note to NPCI-safe ASCII characters (no apostrophes/symbols)."""
    raw = str(text or "").replace("'", "").replace('"', "")
    cleaned = re.sub(r"[^A-Za-z0-9 .\-]", " ", raw)
    collapsed = re.sub(r"\s+", " ", cleaned).strip()
    if not collapsed:
        collapsed = fallback
    return collapsed[:max_len].strip()


def parse_price_rupees(price_value: Any) -> int:
    """Extract integer rupee amount from a price string or number (e.g. '₹18,500' -> 18500)."""
    if isinstance(price_value, (int, float)) and not isinstance(price_value, bool):
        return max(0, int(round(price_value)))
    raw = str(price_value or "").strip()
    if not raw:
        return 0
    cleaned = raw.replace(",", "")
    match = re.search(r"(\d+(?:\.\d+)?)", cleaned)
    if not match:
        return 0
    return max(0, int(round(float(match.group(1)))))


def format_rupees(amount: Any) -> str:
    """Format integer rupee amount in crisp Indian-style comma notation (e.g. 18500 -> '₹18,500')."""
    val = parse_price_rupees(amount)
    s = str(val)
    if len(s) <= 3:
        return f"₹{s}"
    last3 = s[-3:]
    rest = s[:-3]
    groups = []
    while len(rest) > 2:
        groups.append(rest[-2:])
        rest = rest[:-2]
    if rest:
        groups.append(rest)
    formatted_rest = ",".join(reversed(groups))
    return f"₹{formatted_rest},{last3}"


def compute_payment_breakdown(
    price_value: Any,
    advance_percent: int = 20,
    override_advance_amount: int = 0,
) -> Dict[str, Any]:
    """Compute server-authoritative total, online advance, and remaining offline balance."""
    pct = max(1, min(100, int(advance_percent or 20)))
    total = parse_price_rupees(price_value)
    try:
        test_amt = max(0, int(override_advance_amount or 0))
    except (TypeError, ValueError):
        test_amt = 0
    if test_amt > 0:
        advance = min(total, test_amt) if total > 0 else test_amt
        is_test_override = True
    else:
        advance = int(round((total * pct) / 100.0)) if total > 0 else 0
        is_test_override = False
    balance = max(0, total - advance)
    return {
        "total_amount": total,
        "advance_amount": advance,
        "balance_amount": balance,
        "advance_percent": pct,
        "balance_percent": max(0, 100 - pct),
        "is_test_override": is_test_override,
    }


def parse_duration_minutes(meta: Any = "", explicit_duration: Any = None, title: str = "") -> int:
    """Resolve makeup session duration in minutes from explicit field or metadata string."""
    if explicit_duration not in (None, "", 0, "0"):
        try:
            val = int(explicit_duration)
            if 15 <= val <= 720:
                return val
        except (TypeError, ValueError):
            pass

    combined = f"{meta or ''} {title or ''}".lower()
    hr_match = re.search(r"(\d+(?:\.\d+)?)\s*(?:hrs?|hours?)", combined)
    if hr_match:
        return max(30, min(720, int(round(float(hr_match.group(1)) * 60))))

    min_match = re.search(r"(\d+)\s*(?:mins?|minutes?)", combined)
    if min_match:
        return max(30, min(720, int(min_match.group(1))))

    if "full day" in combined:
        return 480
    if "bundle" in combined or "trial" in combined:
        return 210
    return 180


def parse_time_slot_minutes(time_slot: str) -> Optional[int]:
    """Parse 12-hour ('06:30 AM') or 24-hour ('15:30') time string into minutes from midnight."""
    raw = str(time_slot or "").strip().upper()
    if not raw:
        return None

    m12 = re.match(r"^(\d{1,2}):(\d{2})\s*(AM|PM)$", raw)
    if m12:
        hour = int(m12.group(1))
        minute = int(m12.group(2))
        ampm = m12.group(3)
        if not (1 <= hour <= 12 and 0 <= minute <= 59):
            return None
        if ampm == "AM":
            hour = 0 if hour == 12 else hour
        else:
            hour = 12 if hour == 12 else hour + 12
        return hour * 60 + minute

    m24 = re.match(r"^(\d{1,2}):(\d{2})$", raw)
    if m24:
        hour = int(m24.group(1))
        minute = int(m24.group(2))
        if 0 <= hour <= 23 and 0 <= minute <= 59:
            return hour * 60 + minute
    return None


def format_minutes_to_12h(minutes_val: int) -> str:
    """Format minutes-from-midnight integer to clean 12-hour label like '06:30 AM'."""
    mins = int(minutes_val) % 1440
    hour24 = mins // 60
    minute = mins % 60
    ampm = "AM" if hour24 < 12 else "PM"
    hour12 = hour24 % 12
    if hour12 == 0:
        hour12 = 12
    return f"{hour12:02d}:{minute:02d} {ampm}"


def intervals_overlap(
    start_a: int,
    end_a: int,
    start_b: int,
    end_b: int,
    buffer_minutes: int = 10,
) -> bool:
    """Check whether two intervals collide when padded by single-artist buffer minutes."""
    buf = max(0, int(buffer_minutes or 0))
    return start_a < (end_b + buf) and end_a > (start_b - buf)


def build_upi_intent_url(
    upi_id: str,
    payee_name: str,
    amount: Any = 0,
    note: str = "",
) -> str:
    """Construct NPCI-compliant UPI deep-link URI with pre-filled amount (2 decimal places, %20 spaces)."""
    pa = str(upi_id or "").strip()
    if not is_valid_upi_id(pa):
        return ""
    pn_clean = sanitize_upi_text(payee_name, fallback="Arunas Bridal Bloom", max_len=50)
    pn = quote(pn_clean, safe="")
    params = [
        f"pa={quote(pa, safe='@._-')}",
        f"pn={pn}",
        "cu=INR",
    ]
    try:
        amt_val = float(amount or 0)
    except (TypeError, ValueError):
        amt_val = 0.0
    if amt_val > 0:
        params.append(f"am={amt_val:.2f}")
    tn_clean = sanitize_upi_text(note, fallback="", max_len=50)
    if tn_clean:
        params.append(f"tn={quote(tn_clean, safe='')}")
    return "upi://pay?" + "&".join(params)


def is_valid_media_url(url: Any) -> bool:
    """Return True only when value is a valid image URL/data URI (rejects UPI IDs or arbitrary text)."""
    s = str(url or "").strip()
    if not s:
        return False
    return s.startswith(("https://", "http://", "/assets/", "../assets/", "data:image/"))


def render_qr_svg(data: str) -> str:
    """Generate a high-contrast ISO quiet-zone (border=4) monochrome SVG QR usable inside <img> tags."""
    payload = str(data or "").strip()
    if not payload:
        payload = "https://arunasbridalbloom.local"
    if segno is not None:
        qr = segno.make(payload, error="M")
        buf = io.BytesIO()
        qr.save(
            buf,
            kind="svg",
            xmldecl=True,
            scale=6,
            border=4,
            dark="#000000",
            light="#ffffff",
        )
        return buf.getvalue().decode("utf-8")

    return (
        '<?xml version="1.0" encoding="utf-8"?>'
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 220" width="220" height="220">'
        '<rect width="220" height="220" fill="#ffffff" stroke="#000000" stroke-width="2"/>'
        '<text x="110" y="108" text-anchor="middle" font-family="sans-serif" font-size="13" fill="#000000">UPI QR CODE</text>'
        '<text x="110" y="128" text-anchor="middle" font-family="sans-serif" font-size="11" fill="#555555">Use UPI ID Below</text>'
        "</svg>"
    )
