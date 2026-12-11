"""Flask backend for Aruna's Bridal Bloom — Auth, Dynamic Content CMS, Cloudinary & Static Serving."""

from datetime import datetime, timezone
import hashlib
import hmac
import os
import re
import secrets
import time
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import quote_plus
import uuid

from dotenv import load_dotenv
from flask import Flask, jsonify, make_response, redirect, request, send_from_directory
from flask_cors import CORS
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer
import requests
from werkzeug.security import check_password_hash

from cloudinary_service import CloudinaryError, CloudinaryMediaService
from booking_utils import (
    ALLOWED_ADVANCE_STATUSES,
    ALLOWED_BALANCE_STATUSES,
    ALLOWED_BOOKING_STATUSES,
    LOCKING_BOOKING_STATUSES,
    RELEASED_BOOKING_STATUSES,
    build_upi_intent_url,
    compute_payment_breakdown,
    format_minutes_to_12h,
    intervals_overlap,
    is_valid_media_url,
    is_valid_upi_id,
    parse_duration_minutes,
    parse_time_slot_minutes,
    render_qr_svg,
)
from default_content import get_default_reviews_for_package, get_default_site_content
from firebase_db import FirebaseError, FirebaseRTDB, email_to_key

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
load_dotenv(os.path.join(BASE_DIR, ".env"), override=False)

TOKEN_MAX_AGE_SECONDS = 60 * 60 * 24 * 7  # 7 days
CONTENT_CACHE_TTL_SECONDS = 60  # Free-tier optimization: reduce Firebase RTDB reads

EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
MOBILE_REGEX = re.compile(r"^\+?[0-9\s\-]{8,15}$")
TXN_ID_REGEX = re.compile(r"^[A-Za-z0-9\-_]{6,40}$")
DATE_ISO_REGEX = re.compile(r"^\d{4}-\d{2}-\d{2}$")

ALLOWED_GENDERS = {"female", "male", "non-binary", "prefer-not-to-say"}
ALLOWED_SKIN_TONES = {
    "fair",
    "light",
    "light-medium",
    "medium",
    "olive",
    "tan",
    "deep",
    "rich-deep",
}
ALLOWED_AVAILABILITY = {"available", "limited", "unavailable"}

SECTION_PREFIXES = {
    "hero_slides": "hero",
    "categories": "cat",
    "packages": "pkg",
    "lookbook_hotspots": "hs",
    "split_showcase": "split",
    "testimonials": "test",
    "journal": "jour",
    "inspired_gallery": "gal",
    "marquee": "marq",
    "package_tabs": "tab",
}

IMAGE_FIELD_NAMES = (
    "image",
    "mobile_image",
    "img_main",
    "img_alt",
    "main_image",
    "thumb_image",
    "portrait_image",
    "linked_thumb",
)

ALLOWED_FOCAL_POINTS = {"center center", "center top", "70% center", "30% center"}


def create_app(
    db_client: Optional[Any] = None,
    media_service: Optional[Any] = None,
    session_secret: Optional[str] = None,
) -> Flask:
    """Application factory so tests can inject mock RTDB and Cloudinary services."""
    app = Flask(__name__, static_folder=None)
    raw_origins = os.environ.get("ALLOWED_ORIGINS", "*").strip()
    allowed_origins: Any = (
        "*"
        if (not raw_origins or raw_origins == "*")
        else [o.strip().rstrip("/") for o in raw_origins.split(",") if o.strip()]
    )
    CORS(
        app,
        resources={r"/api/*": {"origins": allowed_origins}},
        methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "Authorization"],
        max_age=3600,
    )

    rtdb = db_client if db_client is not None else FirebaseRTDB()
    media = media_service if media_service is not None else CloudinaryMediaService()

    resolved_secret = (
        session_secret
        if session_secret is not None
        else os.environ.get("APP_SESSION_SECRET", "").strip()
    )
    if not resolved_secret:
        rtdb_secret = str(getattr(rtdb, "secret", "") or "").strip()
        if rtdb_secret:
            resolved_secret = hashlib.sha256(f"abb-session-v1::{rtdb_secret}".encode("utf-8")).hexdigest()
        else:
            # Ephemeral fallback ensures zero hardcoded secrets in source code
            resolved_secret = secrets.token_urlsafe(32)

    serializer = URLSafeTimedSerializer(resolved_secret)
    ADMIN_TOKEN_SALT = "abb-admin-session-v1"
    content_cache: Dict[str, Any] = {"data": None, "ts": 0.0}
    reviews_cache: Dict[str, Dict[str, Any]] = {}
    bookings_cache: Dict[str, Any] = {"data": None, "ts": 0.0}

    def _now_iso() -> str:
        return datetime.now(timezone.utc).isoformat()

    def _invalidate_cache() -> None:
        content_cache["data"] = None
        content_cache["ts"] = 0.0

    def _invalidate_bookings_cache() -> None:
        bookings_cache["data"] = None
        bookings_cache["ts"] = 0.0

    def _parse_coord(val: Any, min_v: float, max_v: float) -> Optional[float]:
        if val is None or val == "":
            return None
        try:
            num = float(val)
        except (TypeError, ValueError):
            return None
        if not (min_v <= num <= max_v):
            return None
        return round(num, 6)

    def _build_maps_links(
        full_address: str,
        latitude: Optional[float],
        longitude: Optional[float],
    ) -> Tuple[str, str]:
        if latitude is not None and longitude is not None:
            coords = f"{latitude},{longitude}"
            return (
                f"https://www.google.com/maps/search/?api=1&query={coords}",
                f"https://www.google.com/maps/dir/?api=1&destination={coords}",
            )
        if full_address:
            q = quote_plus(full_address)
            return (
                f"https://www.google.com/maps/search/?api=1&query={q}",
                f"https://www.google.com/maps/dir/?api=1&destination={q}",
            )
        return "", ""

    def _normalize_location_data(
        payload: Dict[str, Any],
        require_address: bool = False,
    ) -> Tuple[Optional[Dict[str, Any]], Optional[str]]:
        address_line = str(payload.get("address_line", "")).strip()[:240]
        landmark = str(payload.get("landmark", "")).strip()[:160]
        city = str(payload.get("city", "")).strip()[:80]
        state = str(payload.get("state", "")).strip()[:80]
        pincode = re.sub(r"\s+", "", str(payload.get("pincode", "")).strip())[:16]

        lat = _parse_coord(payload.get("latitude"), -90.0, 90.0)
        lng = _parse_coord(payload.get("longitude"), -180.0, 180.0)
        if lat is None or lng is None:
            lat, lng = None, None
            acc = None
        else:
            raw_acc = payload.get("location_accuracy_m")
            try:
                acc_val = float(raw_acc) if raw_acc not in (None, "") else None
                acc = max(1, min(50000, int(round(acc_val)))) if acc_val is not None else None
            except (TypeError, ValueError):
                acc = None

        if require_address:
            if len(address_line) < 5:
                return None, "Please enter your complete house / street address (at least 5 characters) for doorstep makeup visits."
            if len(city) < 2:
                return None, "Please enter your city / town."
            if not re.match(r"^[A-Za-z0-9\-]{4,12}$", pincode):
                return None, "Please enter a valid pincode / postal code (4–12 characters)."

        full_parts = [p for p in (address_line, landmark, city, state, pincode) if p]
        full_address = ", ".join(full_parts)
        maps_url, directions_url = _build_maps_links(full_address, lat, lng)
        loc_source = "gps" if (lat is not None and lng is not None) else ("manual" if full_address else "")

        return {
            "address_line": address_line,
            "landmark": landmark,
            "city": city,
            "state": state,
            "pincode": pincode,
            "full_address": full_address,
            "latitude": lat,
            "longitude": lng,
            "location_accuracy_m": acc,
            "location_source": loc_source,
            "maps_url": maps_url,
            "directions_url": directions_url,
        }, None

    def _sanitize_user(user_data: Dict[str, Any]) -> Dict[str, Any]:
        loc, _ = _normalize_location_data(user_data, require_address=False)
        loc_data = loc or {}
        return {
            "user_id": user_data.get("user_id"),
            "first_name": user_data.get("first_name"),
            "last_name": user_data.get("last_name"),
            "date_of_birth": user_data.get("date_of_birth", ""),
            "age": user_data.get("age"),
            "gender": user_data.get("gender"),
            "mobile": user_data.get("mobile"),
            "email": user_data.get("email"),
            "skin_tone": user_data.get("skin_tone"),
            "skin_undertone": user_data.get("skin_undertone", ""),
            "address_line": loc_data.get("address_line", ""),
            "landmark": loc_data.get("landmark", ""),
            "city": loc_data.get("city", ""),
            "state": loc_data.get("state", ""),
            "pincode": loc_data.get("pincode", ""),
            "full_address": loc_data.get("full_address", ""),
            "latitude": loc_data.get("latitude"),
            "longitude": loc_data.get("longitude"),
            "location_accuracy_m": loc_data.get("location_accuracy_m"),
            "location_source": loc_data.get("location_source", ""),
            "maps_url": loc_data.get("maps_url", ""),
            "directions_url": loc_data.get("directions_url", ""),
            "created_at": user_data.get("created_at"),
        }

    def _normalize_mobile(mobile: str) -> str:
        return re.sub(r"[\s\-().]", "", str(mobile or "").strip())

    def _is_valid_mobile(mobile: str) -> bool:
        return bool(re.match(r"^\+?\d{8,15}$", _normalize_mobile(mobile)))

    def _compute_age_from_dob(dob_str: str) -> Tuple[Optional[int], Optional[str]]:
        dob_clean = str(dob_str or "").strip()
        if not DATE_ISO_REGEX.match(dob_clean):
            return None, "Please enter a valid date of birth (YYYY-MM-DD)."
        try:
            dob = datetime.strptime(dob_clean, "%Y-%m-%d").date()
        except ValueError:
            return None, "Please enter a valid calendar date of birth."
        today = datetime.now().date()
        if dob > today:
            return None, "Date of birth cannot be in the future."
        age = today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))
        if age < 13 or age > 100:
            return None, "You must be between 13 and 100 years old to register."
        return age, None

    def _verify_user_password(user_record: Dict[str, Any], candidate: str) -> bool:
        stored_plain = user_record.get("password")
        if stored_plain is not None:
            return hmac.compare_digest(str(stored_plain), candidate)
        # Legacy fallback for any pre-existing hashed accounts
        stored_hash = user_record.get("password_hash", "")
        return bool(stored_hash and check_password_hash(stored_hash, candidate))

    def _validate_registration(payload: Dict[str, Any]) -> Tuple[Optional[Dict[str, Any]], Optional[str]]:
        first_name = str(payload.get("first_name", "")).strip()
        last_name = str(payload.get("last_name", "")).strip()
        email = str(payload.get("email", "")).strip().lower()
        mobile = str(payload.get("mobile", "")).strip()
        dob_str = str(payload.get("date_of_birth", "")).strip()
        gender = str(payload.get("gender", "")).strip().lower()
        skin_tone = str(payload.get("skin_tone", "")).strip().lower()
        skin_undertone = str(payload.get("skin_undertone", "")).strip().lower()
        password = str(payload.get("password", ""))
        confirm_password = str(payload.get("confirm_password", ""))

        if not first_name or len(first_name) < 2:
            return None, "First name must be at least 2 characters."
        if not last_name or len(last_name) < 1:
            return None, "Last name is required."

        age, dob_err = _compute_age_from_dob(dob_str)
        if dob_err or age is None:
            return None, dob_err or "Please enter a valid date of birth."

        if gender not in ALLOWED_GENDERS:
            return None, "Please select a valid gender option."
        if not _is_valid_mobile(mobile):
            return None, "Please enter a valid mobile number (8–15 digits)."
        if not EMAIL_REGEX.match(email):
            return None, "Please enter a valid email address."
        if skin_tone not in ALLOWED_SKIN_TONES:
            return None, "Please select your skin tone."
        if len(password) < 6:
            return None, "Password must be at least 6 characters long."
        if password != confirm_password:
            return None, "Password and confirm password do not match."

        loc_cleaned, loc_err = _normalize_location_data(payload, require_address=True)
        if loc_err or loc_cleaned is None:
            return None, loc_err or "Please provide your full home address."

        cleaned = {
            "first_name": first_name,
            "last_name": last_name,
            "date_of_birth": dob_str,
            "age": age,
            "gender": gender,
            "mobile": _normalize_mobile(mobile),
            "email": email,
            "skin_tone": skin_tone,
            "skin_undertone": skin_undertone,
            "password": password,
            **loc_cleaned,
        }
        return cleaned, None

    # ------------------------------------------------------------------
    # Site Content Helpers (Cached Single-Read RTDB Strategy)
    # ------------------------------------------------------------------
    def _normalize_image_obj(value: Any, fallback_url: str = "") -> Dict[str, str]:
        if isinstance(value, dict):
            url = str(value.get("url", "") or fallback_url).strip()
            pid = str(value.get("public_id", "")).strip() if url else ""
            return {"url": url, "public_id": pid}
        if isinstance(value, str):
            url = value.strip() or fallback_url
            return {"url": url, "public_id": ""}
        return {"url": fallback_url, "public_id": ""}

    def _validate_image_obj(value: Any, field_label: str) -> Dict[str, str]:
        norm = _normalize_image_obj(value)
        if norm["url"] and not is_valid_media_url(norm["url"]):
            raise ValueError(
                f"Invalid image URL for '{field_label}'. Please upload via Cloudinary or enter a valid https:// image URL."
            )
        return norm

    def _ensure_site_content() -> Dict[str, Any]:
        now = time.monotonic()
        if content_cache["data"] is not None and (now - content_cache["ts"]) < CONTENT_CACHE_TTL_SECONDS:
            return content_cache["data"]

        defaults = get_default_site_content()
        raw = rtdb.get("site_content")

        if not raw or not isinstance(raw, dict):
            rtdb.put("site_content", defaults)
            content_cache["data"] = defaults
            content_cache["ts"] = now
            return defaults

        merged = dict(raw)
        missing_sections = {}
        for section_key, default_val in defaults.items():
            if section_key not in merged or merged[section_key] is None:
                merged[section_key] = default_val
                missing_sections[section_key] = default_val

        if missing_sections:
            rtdb.patch("site_content", missing_sections)

        # Backfill detail fields on existing packages in memory without extra DB writes
        default_pkgs = defaults.get("packages") or {}
        if isinstance(merged.get("packages"), dict):
            hydrated_pkgs = {}
            for pid, pkg in merged["packages"].items():
                if isinstance(pkg, dict):
                    p = dict(pkg)
                    dp = default_pkgs.get(pid, {})
                    for detail_key in ("description", "finish_notes", "ideal_for", "inclusions", "gallery_images"):
                        if detail_key not in p and detail_key in dp:
                            p[detail_key] = dp[detail_key]
                    hydrated_pkgs[pid] = p
                else:
                    hydrated_pkgs[pid] = pkg
            merged["packages"] = hydrated_pkgs

        content_cache["data"] = merged
        content_cache["ts"] = now
        return merged

    def _sorted_section_list(section_data: Any, include_hidden: bool) -> List[Dict[str, Any]]:
        if not isinstance(section_data, dict):
            return []
        items: List[Dict[str, Any]] = []
        for item_id, item in section_data.items():
            if not isinstance(item, dict):
                continue
            record = dict(item)
            record.setdefault("id", item_id)
            visible = bool(record.get("visible", True))
            if not include_hidden and not visible:
                continue
            items.append(record)
        items.sort(key=lambda x: (int(x.get("order", 9999) or 9999), str(x.get("id", ""))))
        return items

    def _normalize_marriage_pack(raw_mp: Any, default_mp: Dict[str, Any]) -> Dict[str, Any]:
        mp = dict(default_mp)
        if isinstance(raw_mp, dict):
            mp.update(raw_mp)

        mp["id"] = "marriage-pack"
        mp["visible"] = bool(mp.get("visible", True))
        avail = str(mp.get("availability", "available") or "available").strip().lower()
        mp["availability"] = avail if avail in ALLOWED_AVAILABILITY else "available"
        mp["central_image"] = _normalize_image_obj(mp.get("central_image"))
        mp["duration_minutes"] = parse_duration_minutes(
            mp.get("subtitle", ""),
            mp.get("duration_minutes"),
            mp.get("title", "Wedding Pack"),
        )
        if not isinstance(mp.get("slots"), list) or not mp["slots"]:
            mp["slots"] = list(default_mp.get("slots") or ["06:30 AM", "10:00 AM", "03:30 PM"])

        raw_events = mp.get("events")
        if isinstance(raw_events, dict):
            raw_events = [raw_events[k] for k in sorted(raw_events.keys()) if isinstance(raw_events[k], dict)]
        elif not isinstance(raw_events, list):
            raw_events = list(default_mp.get("events") or [])

        cleaned_events: List[Dict[str, Any]] = []
        for idx, ev in enumerate(raw_events):
            if not isinstance(ev, dict):
                continue
            ev_id = str(ev.get("id") or f"event-{idx + 1}").strip()
            cleaned_events.append(
                {
                    "id": ev_id,
                    "name": str(ev.get("name", "")).strip() or f"Ceremony {idx + 1}",
                    "details": str(ev.get("details", "")).strip(),
                    "rate": str(ev.get("rate", "")).strip(),
                    "image": _normalize_image_obj(ev.get("image")),
                }
            )
        if not cleaned_events:
            cleaned_events = [dict(e) for e in (default_mp.get("events") or [])]
        mp["events"] = cleaned_events
        return mp

    def _build_content_payload(include_hidden: bool) -> Dict[str, Any]:
        raw = _ensure_site_content()
        defaults = get_default_site_content()
        booking_defaults = defaults["booking_settings"]
        raw_bs = raw.get("booking_settings") if isinstance(raw.get("booking_settings"), dict) else {}
        booking_settings = dict(booking_defaults)
        booking_settings.update(raw_bs)
        qr_obj = booking_settings.get("qr_image")
        if isinstance(qr_obj, dict) and qr_obj.get("url") and not is_valid_media_url(qr_obj.get("url")):
            booking_settings["qr_image"] = {"url": "", "public_id": ""}

        payload: Dict[str, Any] = {
            "cloudinary_configured": media.is_configured(),
            "lookbook_meta": raw.get("lookbook_meta") or defaults["lookbook_meta"],
            "detail_page_meta": raw.get("detail_page_meta") or defaults["detail_page_meta"],
            "marriage_pack": _normalize_marriage_pack(raw.get("marriage_pack"), defaults["marriage_pack"]),
            "booking_settings": booking_settings,
        }
        for section in SECTION_PREFIXES:
            items = _sorted_section_list(raw.get(section), include_hidden=include_hidden)
            if section in {"packages", "split_showcase"}:
                for item in items:
                    item["duration_minutes"] = parse_duration_minutes(
                        item.get("meta", ""),
                        item.get("duration_minutes"),
                        item.get("title", ""),
                    )
            payload[section] = items
        return payload

    def _collect_public_ids(item: Dict[str, Any]) -> List[str]:
        ids: List[str] = []
        for field in IMAGE_FIELD_NAMES:
            val = item.get(field)
            if isinstance(val, dict):
                pid = str(val.get("public_id", "")).strip()
                if pid:
                    ids.append(pid)
        gallery = item.get("gallery_images")
        if isinstance(gallery, list):
            for entry in gallery:
                if isinstance(entry, dict):
                    pid = str(entry.get("public_id", "")).strip()
                    if pid:
                        ids.append(pid)
        return ids

    def _clean_item_payload(section: str, body: Dict[str, Any], existing: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        base = dict(existing) if existing else {}
        is_new = existing is None

        if "order" in body:
            try:
                base["order"] = int(body["order"])
            except (TypeError, ValueError):
                pass
        elif is_new:
            base["order"] = int(body.get("order", 99) or 99)

        if "visible" in body:
            base["visible"] = bool(body["visible"])
        elif is_new:
            base["visible"] = True

        if "availability" in body:
            avail = str(body["availability"]).strip().lower()
            base["availability"] = avail if avail in ALLOWED_AVAILABILITY else "available"
        elif is_new and section in {"categories", "packages", "lookbook_hotspots", "split_showcase", "testimonials"}:
            base["availability"] = "available"

        text_fields = {
            "hero_slides": [
                "eyebrow",
                "title",
                "subtitle",
                "cta_label",
                "cta_type",
                "cta_target",
                "cta_price",
                "cta_secondary_label",
                "cta_secondary_target",
                "focal_point",
            ],
            "categories": [
                "title",
                "cta_label",
                "action_type",
                "target",
                "price",
                "description",
                "finish_notes",
                "ideal_for",
            ],
            "packages": [
                "tab",
                "title",
                "meta",
                "price",
                "original_price",
                "badge",
                "ticker",
                "description",
                "finish_notes",
                "ideal_for",
            ],
            "lookbook_hotspots": ["tag", "title", "duration", "price"],
            "split_showcase": [
                "title",
                "subtitle",
                "price",
                "description",
                "finish_notes",
                "ideal_for",
            ],
            "testimonials": ["headline", "quote", "author", "location", "linked_package", "price", "original_price"],
            "journal": ["title", "date"],
            "inspired_gallery": ["caption", "linked_package", "linked_price"],
            "marquee": ["text"],
            "package_tabs": ["key", "label"],
        }.get(section, [])

        for field in text_fields:
            if field in body:
                base[field] = str(body[field]).strip()

        if section in {"packages", "split_showcase", "categories"}:
            if "duration_minutes" in body:
                try:
                    dur_val = int(body["duration_minutes"])
                    if 15 <= dur_val <= 720:
                        base["duration_minutes"] = dur_val
                except (TypeError, ValueError):
                    pass
            if section == "packages" and not base.get("tab"):
                base["tab"] = "bridal"
            for list_field, default_vals in (
                ("slots", ["06:30 AM", "10:00 AM", "03:30 PM"]),
                ("inclusions", []),
            ):
                if list_field in body:
                    raw_vals = body[list_field]
                    if isinstance(raw_vals, str):
                        base[list_field] = [s.strip() for s in raw_vals.split(",") if s.strip()]
                    elif isinstance(raw_vals, list):
                        base[list_field] = [str(s).strip() for s in raw_vals if str(s).strip()]
                elif is_new and list_field not in base:
                    base[list_field] = list(default_vals)

            if "gallery_images" in body:
                raw_gal = body["gallery_images"]
                cleaned_gal: List[Dict[str, str]] = []
                if isinstance(raw_gal, list):
                    for entry in raw_gal:
                        norm = _validate_image_obj(entry, "gallery_images")
                        if norm["url"]:
                            cleaned_gal.append(norm)
                base["gallery_images"] = cleaned_gal
            elif is_new and "gallery_images" not in base:
                base["gallery_images"] = []

        if section == "lookbook_hotspots":
            for coord in ("x_percent", "y_percent"):
                if coord in body:
                    try:
                        val = float(body[coord])
                        base[coord] = max(5.0, min(95.0, val))
                    except (TypeError, ValueError):
                        pass
                elif is_new and coord not in base:
                    base[coord] = 50.0

        if section == "testimonials" and "stars" in body:
            try:
                base["stars"] = max(1, min(5, int(body["stars"])))
            except (TypeError, ValueError):
                base["stars"] = 5

        for img_field in IMAGE_FIELD_NAMES:
            if img_field in body:
                base[img_field] = _validate_image_obj(body[img_field], img_field)

        if "focal_point" in base and base["focal_point"] not in ALLOWED_FOCAL_POINTS:
            base["focal_point"] = "center center"

        base["updated_at"] = _now_iso()
        if is_new:
            base.setdefault("created_at", base["updated_at"])
        return base

    # ------------------------------------------------------------------
    # Static Page Routes
    # ------------------------------------------------------------------
    def _no_store(resp: Any) -> Any:
        resp.headers["Cache-Control"] = "no-store, max-age=0"
        return resp

    @app.route("/")
    def index_redirect():
        return redirect("/home/index.html")

    @app.route("/home/")
    def home_index():
        return _no_store(make_response(send_from_directory(os.path.join(BASE_DIR, "home"), "index.html")))

    @app.route("/home/<path:filename>")
    def serve_home(filename: str):
        return _no_store(make_response(send_from_directory(os.path.join(BASE_DIR, "home"), filename)))

    @app.route("/package/")
    def package_index():
        return _no_store(make_response(send_from_directory(os.path.join(BASE_DIR, "package"), "index.html")))

    @app.route("/package/<path:filename>")
    def serve_package(filename: str):
        return _no_store(make_response(send_from_directory(os.path.join(BASE_DIR, "package"), filename)))

    @app.route("/admin/")
    def admin_index():
        return _no_store(make_response(send_from_directory(os.path.join(BASE_DIR, "admin"), "index.html")))

    @app.route("/admin/<path:filename>")
    def serve_admin(filename: str):
        return _no_store(make_response(send_from_directory(os.path.join(BASE_DIR, "admin"), filename)))

    @app.route("/authentication/")
    def auth_index():
        return _no_store(make_response(send_from_directory(os.path.join(BASE_DIR, "authentication"), "login.html")))

    @app.route("/authentication/<path:filename>")
    def serve_auth(filename: str):
        return _no_store(make_response(send_from_directory(os.path.join(BASE_DIR, "authentication"), filename)))

    @app.route("/profile/")
    def profile_index():
        return _no_store(make_response(send_from_directory(os.path.join(BASE_DIR, "profile"), "index.html")))

    @app.route("/profile/<path:filename>")
    def serve_profile(filename: str):
        return _no_store(make_response(send_from_directory(os.path.join(BASE_DIR, "profile"), filename)))

    @app.route("/favicon.ico")
    def favicon():
        return send_from_directory(os.path.join(BASE_DIR, "assets", "images"), "icon-192.jpg", mimetype="image/jpeg")

    @app.route("/manifest.webmanifest")
    def serve_manifest():
        return send_from_directory(BASE_DIR, "manifest.webmanifest", mimetype="application/manifest+json")

    @app.route("/sw.js")
    def serve_service_worker():
        resp = make_response(send_from_directory(BASE_DIR, "sw.js", mimetype="application/javascript"))
        resp.headers["Service-Worker-Allowed"] = "/"
        return _no_store(resp)

    def _iter_admin_records(admin_node: Any) -> List[Tuple[str, str]]:
        """Extract configured (username, password) pairs from Firebase RTDB /admin node."""
        pairs: List[Tuple[str, str]] = []
        if not isinstance(admin_node, dict):
            return pairs
        if "username" in admin_node or "password" in admin_node:
            uname = str(admin_node.get("username") or "").strip()
            pwd = str(admin_node.get("password") or "")
            if uname and pwd:
                pairs.append((uname, pwd))
        for val in admin_node.values():
            if isinstance(val, dict) and ("username" in val or "password" in val):
                uname = str(val.get("username") or "").strip()
                pwd = str(val.get("password") or "")
                if uname and pwd:
                    pairs.append((uname, pwd))
        return pairs

    def _admin_cred_fingerprint(username: str, password: str) -> str:
        return hmac.new(
            resolved_secret.encode("utf-8"),
            f"{username}\n{password}".encode("utf-8"),
            hashlib.sha256,
        ).hexdigest()[:16]

    def _get_authenticated_admin(verify_rtdb: bool = False) -> Tuple[Optional[Dict[str, Any]], Optional[Tuple[Any, int]]]:
        """Validate Admin Bearer token (separate salt) and optionally re-verify RTDB /admin credentials."""
        auth_header = request.headers.get("Authorization", "")
        if not auth_header.startswith("Bearer "):
            return None, (jsonify({"ok": False, "error": "Admin authentication required. Please sign in."}), 401)

        token = auth_header.split(" ", 1)[1].strip()
        try:
            data = serializer.loads(token, salt=ADMIN_TOKEN_SALT, max_age=TOKEN_MAX_AGE_SECONDS)
        except SignatureExpired:
            return None, (jsonify({"ok": False, "error": "Admin session expired. Please sign in again."}), 401)
        except BadSignature:
            return None, (jsonify({"ok": False, "error": "Invalid admin session token. Please sign in again."}), 401)

        if not isinstance(data, dict) or data.get("role") != "admin" or not data.get("username"):
            return None, (jsonify({"ok": False, "error": "Invalid admin session claims."}), 401)

        if verify_rtdb:
            try:
                admin_node = rtdb.get("admin")
            except FirebaseError as exc:
                return None, (jsonify({"ok": False, "error": f"Database error: {exc}"}), 502)

            pairs = _iter_admin_records(admin_node)
            if not pairs:
                return None, (
                    jsonify({"ok": False, "error": "Admin credentials are not configured in Firebase RTDB (/admin/username & /admin/password)."}),
                    503,
                )
            token_user = str(data.get("username", ""))
            token_fp = str(data.get("fp", ""))
            matched = any(
                hmac.compare_digest(u, token_user)
                and hmac.compare_digest(_admin_cred_fingerprint(u, p), token_fp)
                for u, p in pairs
            )
            if not matched:
                return None, (jsonify({"ok": False, "error": "Admin credentials changed or revoked. Please sign in again."}), 401)

        return {"username": str(data["username"]), "role": "admin"}, None

    @app.before_request
    def protect_admin_api():
        if request.method == "OPTIONS":
            return None
        path = request.path or ""
        if path in ("/api/admin/auth/login", "/api/admin/auth/me"):
            return None
        if path == "/api/admin" or path.startswith("/api/admin/"):
            _, auth_err = _get_authenticated_admin(verify_rtdb=False)
            if auth_err is not None:
                return auth_err
        return None

    @app.route("/api/admin/auth/login", methods=["POST"])
    def admin_login():
        payload = request.get_json(silent=True) or {}
        username = str(payload.get("username", "")).strip()
        password = str(payload.get("password", ""))
        if not username or not password:
            return jsonify({"ok": False, "error": "Please enter both admin username and password."}), 400

        try:
            admin_node = rtdb.get("admin")
        except FirebaseError as exc:
            return jsonify({"ok": False, "error": f"Database error: {exc}"}), 502

        pairs = _iter_admin_records(admin_node)
        if not pairs:
            return (
                jsonify({
                    "ok": False,
                    "error": "Admin credentials are not configured in Firebase RTDB under /admin (username & password).",
                }),
                503,
            )

        matched_username: Optional[str] = None
        matched_password: Optional[str] = None
        for cfg_user, cfg_pass in pairs:
            user_ok = hmac.compare_digest(cfg_user, username)
            pass_ok = hmac.compare_digest(cfg_pass, password)
            if user_ok and pass_ok and matched_username is None:
                matched_username = cfg_user
                matched_password = cfg_pass

        if matched_username is None or matched_password is None:
            return jsonify({"ok": False, "error": "Invalid admin username or password."}), 401

        token = serializer.dumps(
            {
                "role": "admin",
                "username": matched_username,
                "fp": _admin_cred_fingerprint(matched_username, matched_password),
            },
            salt=ADMIN_TOKEN_SALT,
        )
        return (
            jsonify({
                "ok": True,
                "message": "Admin authenticated.",
                "token": token,
                "admin": {"username": matched_username, "role": "admin"},
            }),
            200,
        )

    @app.route("/api/admin/auth/me", methods=["GET"])
    def admin_me():
        admin_info, auth_err = _get_authenticated_admin(verify_rtdb=True)
        if auth_err or admin_info is None:
            return auth_err  # type: ignore[return-value]
        return jsonify({"ok": True, "admin": admin_info}), 200

    @app.route("/assets/<path:filename>")
    def serve_assets(filename: str):
        resp = make_response(send_from_directory(os.path.join(BASE_DIR, "assets"), filename))
        if filename.endswith((".js", ".css")):
            return _no_store(resp)
        return resp

    # ------------------------------------------------------------------
    # Public API Routes (Health, Dynamic Content, Bookings, Newsletter)
    # ------------------------------------------------------------------
    @app.route("/api/health", methods=["GET"])
    def health():
        return (
            jsonify(
                {
                    "status": "ok",
                    "service": "Aruna's Bridal Bloom API",
                    "firebase_configured": rtdb.is_configured() if hasattr(rtdb, "is_configured") else True,
                    "cloudinary_configured": media.is_configured(),
                }
            ),
            200,
        )

    @app.route("/api/content", methods=["GET"])
    def get_public_content():
        try:
            payload = _build_content_payload(include_hidden=False)
        except FirebaseError as exc:
            return jsonify({"ok": False, "error": f"Database error: {exc}"}), 502

        resp = make_response(jsonify({"ok": True, "content": payload}), 200)
        resp.headers["Cache-Control"] = "no-store, max-age=0"
        return resp

    def _build_all_package_images(pkg: Dict[str, Any]) -> List[Dict[str, str]]:
        seen = set()
        gallery: List[Dict[str, str]] = []
        candidates = [pkg.get("img_main"), pkg.get("img_alt"), pkg.get("image"), pkg.get("main_image")]
        if isinstance(pkg.get("gallery_images"), list):
            candidates.extend(pkg["gallery_images"])
        candidates.extend([pkg.get("thumb_image"), pkg.get("linked_thumb")])

        for entry in candidates:
            norm = _normalize_image_obj(entry)
            url = norm["url"]
            if url and url not in seen:
                seen.add(url)
                gallery.append(norm)
        return gallery

    def _get_package_reviews(pkg_id: str, pkg_title: str = "") -> List[Dict[str, Any]]:
        now = time.monotonic()
        cached = reviews_cache.get(pkg_id)
        if cached and (now - cached["ts"]) < CONTENT_CACHE_TTL_SECONDS:
            raw_reviews = cached["items"]
        else:
            raw_reviews = rtdb.get(f"package_reviews/{pkg_id}")
            if raw_reviews is None:
                raw_reviews = get_default_reviews_for_package(pkg_id, pkg_title)
                rtdb.put(f"package_reviews/{pkg_id}", raw_reviews)
            elif not isinstance(raw_reviews, dict):
                raw_reviews = {}
            reviews_cache[pkg_id] = {"ts": now, "items": raw_reviews}

        reviews_list: List[Dict[str, Any]] = []
        for rev_id, rev in raw_reviews.items():
            if not isinstance(rev, dict):
                continue
            item = dict(rev)
            item.setdefault("id", rev_id)
            reviews_list.append(item)
        reviews_list.sort(key=lambda r: str(r.get("created_at", "")), reverse=True)
        return reviews_list

    def _compute_rating_summary(reviews: List[Dict[str, Any]]) -> Dict[str, Any]:
        breakdown = {"5": 0, "4": 0, "3": 0, "2": 0, "1": 0}
        total = 0
        for r in reviews:
            stars = max(1, min(5, int(r.get("stars", 5) or 5)))
            breakdown[str(stars)] += 1
            total += stars
        count = len(reviews)
        avg = round(total / count, 1) if count else 5.0
        return {"average": avg, "count": count, "breakdown": breakdown}

    def _resolve_package_record(pkg_ref: str) -> Optional[Dict[str, Any]]:
        content = _build_content_payload(include_hidden=False)
        packages = content.get("packages") or []
        ref_clean = pkg_ref.strip()
        ref_lower = ref_clean.lower()

        for p in packages:
            if p.get("id") == ref_clean or str(p.get("title", "")).strip().lower() == ref_lower:
                return p

        # Fallback: match Split Showcase, Categories, Hotspots, or Hero Slides (both title and cta_target)
        for section_name in ("split_showcase", "categories", "lookbook_hotspots", "hero_slides"):
            for item in content.get(section_name) or []:
                candidates = [
                    str(item.get("title") or "").strip(),
                    str(item.get("cta_target") or "").strip(),
                ]
                if item.get("id") == ref_clean or any(c.lower() == ref_lower for c in candidates if c):
                    title = str(item.get("cta_target") or item.get("title") or "").strip() if (
                        section_name == "hero_slides" and str(item.get("cta_target") or "").strip().lower() == ref_lower
                    ) else str(item.get("title") or item.get("cta_target") or "").strip()
                    # Check if title maps to a real package first
                    for p in packages:
                        if str(p.get("title", "")).strip().lower() == title.lower():
                            return p
                    return {
                        "id": item.get("id", ref_clean),
                        "tab": item.get("target") if item.get("action_type") == "tab" else "bridal",
                        "title": title or ref_clean,
                        "meta": item.get("subtitle") or item.get("duration") or "Doorstep Home or Venue Slot",
                        "price": item.get("cta_price") or item.get("price") or "On Consultation",
                        "original_price": "",
                        "badge": "FEATURED EDIT",
                        "ticker": "",
                        "availability": item.get("availability", "available"),
                        "slots": item.get("slots") or ["06:30 AM", "10:00 AM", "03:30 PM"],
                        "description": (
                            item.get("description")
                            or item.get("subtitle")
                            or "Bespoke bridal and occasion makeup tailored to your skin tone, outfit palette, and lighting."
                        ),
                        "finish_notes": item.get("finish_notes") or "Skin-first luxury prep · Long-wear HD finish",
                        "ideal_for": item.get("ideal_for") or "Doorstep home or venue appointments",
                        "inclusions": item.get("inclusions") or [
                            "Custom undertone & skin-prep consultation",
                            "HD / editorial complexion & eye artistry",
                            "Hairstyling & draping assistance",
                        ],
                        "img_main": _normalize_image_obj(item.get("main_image") or item.get("image")),
                        "img_alt": _normalize_image_obj(item.get("thumb_image")),
                        "gallery_images": item.get("gallery_images") or [],
                    }

        mp = content.get("marriage_pack")
        if isinstance(mp, dict) and mp.get("visible", True):
            mp_title = str(mp.get("title") or "Wedding Pack").strip()
            mp_aliases = {"marriage-pack", "marriage pack", "wedding pack", mp_title.lower()}
            if ref_lower in mp_aliases:
                events = mp.get("events") or []
                inclusions = [
                    f"{ev.get('name', '')}" + (f" ({ev.get('rate')})" if ev.get("rate") else "") + (f" — {ev.get('details')}" if ev.get("details") else "")
                    for ev in events
                    if ev.get("name")
                ]
                gallery_imgs = [ev.get("image") for ev in events if isinstance(ev.get("image"), dict) and ev["image"].get("url")]
                return {
                    "id": "marriage-pack",
                    "tab": "bridal",
                    "title": mp_title,
                    "meta": mp.get("subtitle") or "5-Ceremony Complete Marriage Pack",
                    "price": mp.get("price") or "On Consultation",
                    "original_price": mp.get("original_price") or "",
                    "badge": mp.get("badge") or "MARRIAGE PACK",
                    "ticker": "",
                    "availability": mp.get("availability", "available"),
                    "duration_minutes": mp.get("duration_minutes", 240),
                    "slots": mp.get("slots") or ["06:30 AM", "10:00 AM", "03:30 PM"],
                    "description": mp.get("description") or "Complete Marriage Pack including Pre-Wedding Shoot, Haldi, Engagement, Main Wedding Bridal & Reception.",
                    "finish_notes": "Tailored bridal artistry across all 5 ceremonies",
                    "ideal_for": "Complete Wedding Journey · Pre-Wedding Shoot through Reception",
                    "inclusions": inclusions,
                    "img_main": _normalize_image_obj(mp.get("central_image")),
                    "img_alt": gallery_imgs[0] if gallery_imgs else _normalize_image_obj(mp.get("central_image")),
                    "gallery_images": gallery_imgs,
                }
        return None

    @app.route("/api/packages/<path:pkg_ref>", methods=["GET"])
    def get_package_detail(pkg_ref: str):
        try:
            pkg = _resolve_package_record(pkg_ref)
            if not pkg:
                return jsonify({"ok": False, "error": "Makeup look or package not found."}), 404

            enriched = dict(pkg)
            enriched["all_images"] = _build_all_package_images(pkg)
            reviews = _get_package_reviews(enriched["id"], enriched.get("title", ""))
            rating_summary = _compute_rating_summary(reviews)

            all_content = _build_content_payload(include_hidden=False)
            all_pkgs = all_content.get("packages") or []
            detail_page_meta = all_content.get("detail_page_meta") or get_default_site_content()["detail_page_meta"]
            booking_settings = all_content.get("booking_settings") or get_default_site_content()["booking_settings"]
            enriched["duration_minutes"] = parse_duration_minutes(
                enriched.get("meta", ""),
                enriched.get("duration_minutes"),
                enriched.get("title", ""),
            )
            related = [p for p in all_pkgs if p.get("id") != enriched["id"]]
            same_tab = [p for p in related if p.get("tab") == enriched.get("tab")]
            other_tab = [p for p in related if p.get("tab") != enriched.get("tab")]
            related_list = (same_tab + other_tab)[:4]
        except FirebaseError as exc:
            return jsonify({"ok": False, "error": f"Database error: {exc}"}), 502

        resp = make_response(
            jsonify(
                {
                    "ok": True,
                    "package": enriched,
                    "reviews": reviews,
                    "rating_summary": rating_summary,
                    "related": related_list,
                    "detail_page_meta": detail_page_meta,
                    "booking_settings": booking_settings,
                }
            ),
            200,
        )
        resp.headers["Cache-Control"] = "no-store, max-age=0"
        return resp

    @app.route("/api/packages/<pkg_id>/reviews", methods=["POST"])
    def create_package_review(pkg_id: str):
        payload = request.get_json(silent=True) or {}
        author = str(payload.get("author", "")).strip()
        location = str(payload.get("location", "Verified Client")).strip()
        skin_tone = str(payload.get("skin_tone", "")).strip()
        headline = str(payload.get("headline", "")).strip()
        quote = str(payload.get("quote", "")).strip()

        try:
            stars = int(payload.get("stars", 5))
        except (TypeError, ValueError):
            stars = 5
        stars = max(1, min(5, stars))

        if len(author) < 2:
            return jsonify({"ok": False, "error": "Please enter your name."}), 400
        if len(headline) < 3 or len(quote) < 8:
            return jsonify({"ok": False, "error": "Please enter a review headline and your experience."}), 400

        rev_author_user, _ = _get_optional_authenticated_user()
        rev_id = f"rev-{uuid.uuid4().hex[:8]}"
        record = {
            "id": rev_id,
            "user_id": rev_author_user.get("user_id", "") if rev_author_user else "",
            "user_email": rev_author_user.get("email", "") if rev_author_user else "",
            "author": author[:80],
            "location": location[:80] or "Verified Client",
            "skin_tone": skin_tone[:50],
            "stars": stars,
            "headline": headline[:140],
            "quote": quote[:800],
            "created_at": _now_iso(),
        }

        try:
            # Ensure default starter reviews exist before appending so starter reviews aren't wiped
            existing_reviews = _get_package_reviews(pkg_id)
            rtdb.put(f"package_reviews/{pkg_id}/{rev_id}", record)
            reviews_cache.pop(pkg_id, None)
            updated_reviews = _get_package_reviews(pkg_id)
            summary = _compute_rating_summary(updated_reviews)
        except FirebaseError as exc:
            return jsonify({"ok": False, "error": f"Database error: {exc}"}), 502

        return (
            jsonify(
                {
                    "ok": True,
                    "review": record,
                    "reviews": updated_reviews,
                    "rating_summary": summary,
                    "previous_count": len(existing_reviews),
                }
            ),
            201,
        )

    @app.route("/api/admin/packages/<pkg_id>/reviews/<review_id>", methods=["DELETE"])
    def admin_delete_package_review(pkg_id: str, review_id: str):
        try:
            rtdb.delete(f"package_reviews/{pkg_id}/{review_id}")
            reviews_cache.pop(pkg_id, None)
            updated = _get_package_reviews(pkg_id)
            summary = _compute_rating_summary(updated)
        except FirebaseError as exc:
            return jsonify({"ok": False, "error": f"Database error: {exc}"}), 502

        return jsonify({"ok": True, "reviews": updated, "rating_summary": summary}), 200

    # ------------------------------------------------------------------
    # Single-Artist Booking, Slot Availability, QR & Admin Booking Control
    # ------------------------------------------------------------------
    def _get_authenticated_user() -> Tuple[Optional[Dict[str, Any]], Optional[Tuple[Any, int]]]:
        """Validate Bearer session token and fetch user record from Firebase RTDB."""
        auth_header = request.headers.get("Authorization", "")
        if not auth_header.startswith("Bearer "):
            return None, (jsonify({"ok": False, "error": "Please sign in to continue."}), 401)

        token = auth_header.split(" ", 1)[1].strip()
        try:
            data = serializer.loads(token, max_age=TOKEN_MAX_AGE_SECONDS)
        except SignatureExpired:
            return None, (jsonify({"ok": False, "error": "Session expired. Please sign in again."}), 401)
        except BadSignature:
            return None, (jsonify({"ok": False, "error": "Invalid session token. Please sign in again."}), 401)

        try:
            user_record = rtdb.get(f"users/{data['user_id']}")
        except FirebaseError as exc:
            return None, (jsonify({"ok": False, "error": f"Database error: {exc}"}), 502)

        if not user_record or not isinstance(user_record, dict):
            return None, (jsonify({"ok": False, "error": "User account not found. Please register again."}), 404)

        return user_record, None

    def _get_optional_authenticated_user() -> Tuple[Optional[Dict[str, Any]], bool]:
        """Return sanitized user record if valid Bearer token was sent, otherwise (None, False)."""
        auth_header = request.headers.get("Authorization", "")
        if not auth_header.startswith("Bearer "):
            return None, False
        user_record, err = _get_authenticated_user()
        if err or user_record is None:
            return None, False
        return user_record, True

    def _build_user_profiles_map() -> Tuple[Dict[str, Dict[str, Any]], Dict[str, Dict[str, Any]]]:
        """Fetch and index sanitized user profiles by user_id and lower-case email."""
        raw_users = rtdb.get("users")
        by_uid: Dict[str, Dict[str, Any]] = {}
        by_email: Dict[str, Dict[str, Any]] = {}
        if isinstance(raw_users, dict):
            for uid, raw_u in raw_users.items():
                if not isinstance(raw_u, dict):
                    continue
                clean_u = _sanitize_user(raw_u)
                clean_u.setdefault("user_id", uid)
                by_uid[clean_u["user_id"]] = clean_u
                em = str(clean_u.get("email", "")).strip().lower()
                if em:
                    by_email[em] = clean_u
        return by_uid, by_email

    def _attach_user_profiles(
        bookings_list: List[Dict[str, Any]],
        by_uid: Dict[str, Dict[str, Any]],
        by_email: Dict[str, Dict[str, Any]],
    ) -> List[Dict[str, Any]]:
        """Attach complete sanitized user profile details to each booking entry."""
        enriched: List[Dict[str, Any]] = []
        for bk in bookings_list:
            rec = dict(bk)
            uid = str(rec.get("user_id", "")).strip()
            em = str(rec.get("client_email", "")).strip().lower()
            rec["user_profile"] = by_uid.get(uid) or by_email.get(em) or None
            enriched.append(rec)
        return enriched

    def _get_all_bookings() -> List[Dict[str, Any]]:
        """Read all bookings once (cached in memory for 60s to preserve Firebase free-tier quota)."""
        now = time.monotonic()
        if bookings_cache["data"] is not None and (now - bookings_cache["ts"]) < CONTENT_CACHE_TTL_SECONDS:
            return bookings_cache["data"]

        raw = rtdb.get("bookings")
        records: List[Dict[str, Any]] = []
        if isinstance(raw, dict):
            for bk_id, bk in raw.items():
                if not isinstance(bk, dict):
                    continue
                rec = dict(bk)
                rec.setdefault("id", bk_id)
                records.append(rec)
        records.sort(key=lambda r: str(r.get("created_at", "")), reverse=True)
        bookings_cache["data"] = records
        bookings_cache["ts"] = now
        return records

    def _booking_interval(bk: Dict[str, Any]) -> Optional[Tuple[int, int]]:
        start = bk.get("start_minutes")
        end = bk.get("end_minutes")
        if isinstance(start, (int, float)) and isinstance(end, (int, float)) and end > start:
            return int(start), int(end)
        parsed_start = parse_time_slot_minutes(str(bk.get("time_slot", "")))
        if parsed_start is None:
            return None
        dur = parse_duration_minutes(bk.get("meta", ""), bk.get("duration_minutes"), bk.get("package_name", ""))
        return parsed_start, parsed_start + dur

    def _find_slot_conflict(
        slot_date: str,
        req_start: int,
        req_end: int,
        buffer_minutes: int,
        exclude_booking_id: Optional[str] = None,
    ) -> Optional[Dict[str, Any]]:
        for bk in _get_all_bookings():
            if exclude_booking_id and bk.get("id") == exclude_booking_id:
                continue
            if str(bk.get("date", "")).strip() != slot_date:
                continue
            status = str(bk.get("status", "requested")).strip().lower()
            if status not in LOCKING_BOOKING_STATUSES:
                continue
            interval = _booking_interval(bk)
            if not interval:
                continue
            if intervals_overlap(req_start, req_end, interval[0], interval[1], buffer_minutes):
                return bk
        return None

    def _get_booking_settings() -> Dict[str, Any]:
        payload = _build_content_payload(include_hidden=False)
        return payload["booking_settings"]

    @app.route("/api/bookings/availability", methods=["GET"])
    def get_booking_availability():
        slot_date = str(request.args.get("date", "")).strip()
        pkg_ref = str(request.args.get("package_id") or request.args.get("package_name") or "").strip()
        explicit_dur = request.args.get("duration_minutes")

        if not DATE_ISO_REGEX.match(slot_date):
            return jsonify({"ok": False, "error": "Please pass date in YYYY-MM-DD format."}), 400

        try:
            settings = _get_booking_settings()
            buffer_minutes = int(settings.get("buffer_minutes", 10) or 10)
            pkg = _resolve_package_record(pkg_ref) if pkg_ref else None
            duration_minutes = parse_duration_minutes(
                pkg.get("meta", "") if pkg else "",
                explicit_dur or (pkg.get("duration_minutes") if pkg else None),
                pkg.get("title", "") if pkg else pkg_ref,
            )
            candidate_slots = (pkg.get("slots") if pkg else None) or ["06:30 AM", "10:00 AM", "03:30 PM"]
            all_bookings = _get_all_bookings()
        except FirebaseError as exc:
            return jsonify({"ok": False, "error": f"Database error: {exc}"}), 502

        booked_intervals: List[Dict[str, Any]] = []
        for bk in all_bookings:
            if str(bk.get("date", "")).strip() != slot_date:
                continue
            status = str(bk.get("status", "requested")).strip().lower()
            if status not in LOCKING_BOOKING_STATUSES:
                continue
            interval = _booking_interval(bk)
            if not interval:
                continue
            booked_intervals.append(
                {
                    "start_minutes": interval[0],
                    "end_minutes": interval[1],
                    "start_time": format_minutes_to_12h(interval[0]),
                    "end_time": format_minutes_to_12h(interval[1]),
                    "status": status,
                }
            )

        slot_states: Dict[str, Dict[str, Any]] = {}
        for slot in candidate_slots:
            start_min = parse_time_slot_minutes(slot)
            if start_min is None:
                slot_states[slot] = {"available": True, "end_time": "", "reason": ""}
                continue
            end_min = start_min + duration_minutes
            conflict = None
            for b in booked_intervals:
                if intervals_overlap(start_min, end_min, b["start_minutes"], b["end_minutes"], buffer_minutes):
                    conflict = b
                    break
            if conflict:
                reason = "Pending Verification" if conflict["status"] in {"pending_verification", "processing"} else "Booked"
                slot_states[slot] = {
                    "available": False,
                    "start_time": format_minutes_to_12h(start_min),
                    "end_time": format_minutes_to_12h(end_min),
                    "reason": reason,
                    "blocked_by": f"{conflict['start_time']} – {conflict['end_time']}",
                }
            else:
                slot_states[slot] = {
                    "available": True,
                    "start_time": format_minutes_to_12h(start_min),
                    "end_time": format_minutes_to_12h(end_min),
                    "reason": "",
                }

        resp = make_response(
            jsonify(
                {
                    "ok": True,
                    "date": slot_date,
                    "duration_minutes": duration_minutes,
                    "buffer_minutes": buffer_minutes,
                    "booked_intervals": booked_intervals,
                    "slot_states": slot_states,
                }
            ),
            200,
        )
        resp.headers["Cache-Control"] = "no-store, max-age=0"
        return resp

    @app.route("/api/bookings/qr.svg", methods=["GET"])
    def booking_upi_qr_svg():
        try:
            settings = _get_booking_settings()
        except FirebaseError:
            settings = get_default_site_content()["booking_settings"]

        is_admin_preview = str(request.args.get("preview", "")).strip() == "1"

        # Checkout QRs are strictly server-authoritative on VPA & name; only Admin preview allows testing unsaved drafts.
        stored_upi = str(settings.get("upi_id") or "arunabloom@upi").strip()
        stored_name = str(settings.get("upi_name") or "Arunas Bridal Bloom").strip()
        if is_admin_preview:
            cand_upi = str(request.args.get("upi_id") or stored_upi).strip()
            if not is_valid_upi_id(cand_upi):
                return jsonify({"ok": False, "error": "Invalid UPI ID format (expected format like name@bank)."}), 400
            upi_id = cand_upi
            upi_name = str(request.args.get("upi_name") or request.args.get("name") or stored_name).strip()
        else:
            upi_id = stored_upi
            upi_name = stored_name
            if not is_valid_upi_id(upi_id):
                upi_id = "arunabloom@upi"

        note = str(request.args.get("note") or "Advance Bridal Makeup Slot").strip()
        pkg_ref = str(request.args.get("package_id") or request.args.get("package_name") or "").strip()

        if not is_admin_preview and pkg_ref:
            pkg = _resolve_package_record(pkg_ref)
            if not pkg:
                return jsonify({"ok": False, "error": "Unrecognized package for QR generation."}), 400
            bd = compute_payment_breakdown(
                pkg.get("price") or "₹0",
                advance_percent=int(settings.get("advance_percent", 20) or 20),
                override_advance_amount=int(settings.get("test_qr_amount", 0) or 0),
            )
            amount = bd["advance_amount"]
        else:
            try:
                amount = max(0, int(round(float(request.args.get("amount", 0) or 0))))
            except (TypeError, ValueError):
                amount = 0

        upi_uri = build_upi_intent_url(upi_id=upi_id, payee_name=upi_name, amount=amount, note=note)
        svg_markup = render_qr_svg(upi_uri)
        resp = make_response(svg_markup, 200)
        resp.headers["Content-Type"] = "image/svg+xml; charset=utf-8"
        resp.headers["Cache-Control"] = "no-store, max-age=0"
        return resp

    def _create_validated_booking_record(
        pkg_id: str,
        raw_pkg_name: str,
        slot_date: str,
        start_min: int,
        venue: str,
        user_id: str,
        client_name: str,
        client_email: str,
        client_phone: str,
        transaction_id: str,
        status: str,
        advance_payment_status: str,
        payment_method: str,
        client_notes: str = "",
        admin_note: str = "",
        location_data: Optional[Dict[str, Any]] = None,
        fallback_price: Any = "₹0",
        fallback_duration: Any = None,
        allow_unavailable_pkg: bool = False,
    ) -> Tuple[Optional[Dict[str, Any]], Optional[Tuple[Any, int]]]:
        """Validate package resolution, single-artist overlap (+buffer), and build a booking record."""
        settings = _get_booking_settings()
        pkg = _resolve_package_record(pkg_id or raw_pkg_name)
        if not pkg and raw_pkg_name:
            base_title = re.sub(r"\s*\([^)]*\)\s*$", "", raw_pkg_name).strip()
            if base_title:
                pkg = _resolve_package_record(base_title)

        resolved_pkg_id = (pkg.get("id") if pkg else pkg_id) or "custom-slot"
        resolved_title = (pkg.get("title") if pkg else raw_pkg_name).strip()
        if not resolved_title:
            return None, (jsonify({"ok": False, "error": "Please select a makeup package."}), 400)

        if not allow_unavailable_pkg and pkg is None:
            return None, (jsonify({"ok": False, "error": "Selected makeup package was not found in the studio catalog."}), 400)

        if not allow_unavailable_pkg and pkg and pkg.get("availability") == "unavailable":
            return None, (jsonify({"ok": False, "error": "This package is currently marked booked out by Admin."}), 409)

        price_display = (pkg.get("price") if pkg else fallback_price) or "₹0"
        duration_min = parse_duration_minutes(
            pkg.get("meta", "") if pkg else "",
            (pkg.get("duration_minutes") if pkg else fallback_duration),
            resolved_title,
        )
        buffer_min = int(settings.get("buffer_minutes", 10) or 10)
        advance_pct = int(settings.get("advance_percent", 20) or 20)
        test_override = int(settings.get("test_qr_amount", 0) or 0)
        breakdown = compute_payment_breakdown(
            price_display,
            advance_percent=advance_pct,
            override_advance_amount=test_override,
        )

        normalized_txn = transaction_id.strip().upper()
        if normalized_txn:
            for existing_bk in _get_all_bookings():
                ex_status = str(existing_bk.get("status", "")).lower()
                ex_txn = str(existing_bk.get("transaction_id", "")).strip().upper()
                if ex_status in LOCKING_BOOKING_STATUSES and ex_txn and ex_txn == normalized_txn:
                    return (
                        None,
                        (
                            jsonify(
                                {
                                    "ok": False,
                                    "error": "This Transaction ID / UTR is already linked to an active booking.",
                                }
                            ),
                            409,
                        ),
                    )

        end_min = start_min + duration_min
        conflict = _find_slot_conflict(slot_date, start_min, end_min, buffer_min)
        if conflict:
            c_int = _booking_interval(conflict)
            c_range = (
                f"{format_minutes_to_12h(c_int[0])} – {format_minutes_to_12h(c_int[1])}"
                if c_int
                else conflict.get("time_slot", "")
            )
            return (
                None,
                (
                    jsonify(
                        {
                            "ok": False,
                            "error": (
                                f"Slot unavailable — our artist already has a booking ({c_range}) on {slot_date} "
                                f"including the {buffer_min}-min turnaround buffer. Please choose another time or date."
                            ),
                        }
                    ),
                    409,
                ),
            )

        booking_id = f"bk-{uuid.uuid4().hex[:10]}"
        booking_ref = f"ABB-{slot_date.replace('-', '')[-6:]}-{uuid.uuid4().hex[:4].upper()}"
        now = _now_iso()

        loc = location_data or {}

        return (
            {
                "id": booking_id,
                "booking_ref": booking_ref,
                "user_id": user_id,
                "client_name": client_name,
                "client_email": client_email,
                "client_phone": _normalize_mobile(client_phone) if client_phone else "",
                "service_address": loc.get("full_address", ""),
                "address_line": loc.get("address_line", ""),
                "landmark": loc.get("landmark", ""),
                "city": loc.get("city", ""),
                "state": loc.get("state", ""),
                "pincode": loc.get("pincode", ""),
                "latitude": loc.get("latitude"),
                "longitude": loc.get("longitude"),
                "location_accuracy_m": loc.get("location_accuracy_m"),
                "location_source": loc.get("location_source", ""),
                "maps_url": loc.get("maps_url", ""),
                "directions_url": loc.get("directions_url", ""),
                "package_id": resolved_pkg_id,
                "package_name": resolved_title,
                "venue": venue,
                "date": slot_date,
                "time_slot": format_minutes_to_12h(start_min),
                "end_time": format_minutes_to_12h(end_min),
                "start_minutes": start_min,
                "end_minutes": end_min,
                "duration_minutes": duration_min,
                "buffer_minutes": buffer_min,
                "price_display": str(price_display),
                "total_amount": breakdown["total_amount"],
                "advance_percent": breakdown["advance_percent"],
                "advance_amount": breakdown["advance_amount"],
                "balance_amount": breakdown["balance_amount"],
                "transaction_id": transaction_id.strip(),
                "payment_method": payment_method,
                "advance_payment_status": advance_payment_status,
                "balance_payment_status": "pending_offline",
                "non_refundable_accepted": True,
                "status": status,
                "admin_note": admin_note.strip()[:500],
                "client_notes": client_notes.strip()[:400],
                "created_at": now,
                "updated_at": now,
            },
            None,
        )

    @app.route("/api/bookings", methods=["POST"])
    def create_booking():
        user_record, auth_err = _get_authenticated_user()
        if auth_err or user_record is None:
            return auth_err  # type: ignore[return-value]

        payload = request.get_json(silent=True) or {}
        pkg_id = str(payload.get("package_id", "")).strip()
        raw_pkg_name = str(payload.get("package_name", "")).strip()
        slot_date = str(payload.get("date", "")).strip()
        slot_time = str(payload.get("time_slot", "")).strip()
        venue = str(payload.get("venue", "At Your Home / Doorstep")).strip()[:120] or "At Your Home / Doorstep"
        client_phone = str(payload.get("client_phone") or user_record.get("mobile") or "").strip()
        transaction_id = str(payload.get("transaction_id", "")).strip()
        client_notes = str(payload.get("client_notes", "")).strip()[:400]
        accepted_non_ref = bool(payload.get("accepted_non_refundable", False))

        if not DATE_ISO_REGEX.match(slot_date):
            return jsonify({"ok": False, "error": "Please select a valid booking date."}), 400
        local_today = datetime.now().date().isoformat()
        if slot_date < local_today:
            return jsonify({"ok": False, "error": "Booking date cannot be in the past."}), 400

        start_min = parse_time_slot_minutes(slot_time)
        if start_min is None:
            return jsonify({"ok": False, "error": "Please choose a valid time slot."}), 400

        if not _is_valid_mobile(client_phone):
            return jsonify({"ok": False, "error": "Please enter a valid 8–15 digit phone number."}), 400

        if not accepted_non_ref:
            return jsonify({"ok": False, "error": "Please confirm that the 20% advance payment is non-refundable."}), 400

        if not TXN_ID_REGEX.match(transaction_id):
            return (
                jsonify(
                    {
                        "ok": False,
                        "error": "Please enter a valid UPI Transaction ID / UTR (6–40 letters or digits, no spaces).",
                    }
                ),
                400,
            )

        full_name = (
            f"{user_record.get('first_name', '')} {user_record.get('last_name', '')}".strip()
            or user_record.get("email", "")
        )
        merged_loc_input = {
            "address_line": payload.get("address_line") if "address_line" in payload else user_record.get("address_line", ""),
            "landmark": payload.get("landmark") if "landmark" in payload else user_record.get("landmark", ""),
            "city": payload.get("city") if "city" in payload else user_record.get("city", ""),
            "state": payload.get("state") if "state" in payload else user_record.get("state", ""),
            "pincode": payload.get("pincode") if "pincode" in payload else user_record.get("pincode", ""),
            "latitude": payload.get("latitude") if "latitude" in payload else user_record.get("latitude"),
            "longitude": payload.get("longitude") if "longitude" in payload else user_record.get("longitude"),
            "location_accuracy_m": payload.get("location_accuracy_m") if "location_accuracy_m" in payload else user_record.get("location_accuracy_m"),
        }
        loc_data, _ = _normalize_location_data(merged_loc_input, require_address=False)
        try:
            booking_record, build_err = _create_validated_booking_record(
                pkg_id=pkg_id,
                raw_pkg_name=raw_pkg_name,
                slot_date=slot_date,
                start_min=start_min,
                venue=venue,
                user_id=user_record["user_id"],
                client_name=full_name,
                client_email=user_record.get("email", ""),
                client_phone=client_phone,
                transaction_id=transaction_id,
                status="pending_verification",
                advance_payment_status="submitted",
                payment_method="UPI QR / App",
                client_notes=client_notes,
                location_data=loc_data,
                fallback_price=payload.get("price"),
                fallback_duration=payload.get("duration_minutes"),
            )
            if build_err or booking_record is None:
                return build_err  # type: ignore[return-value]

            rtdb.put(f"bookings/{booking_record['id']}", booking_record)
            _invalidate_bookings_cache()
        except FirebaseError as exc:
            return jsonify({"ok": False, "error": f"Database error: {exc}"}), 502

        return (
            jsonify(
                {
                    "ok": True,
                    "booking_id": booking_record["id"],
                    "booking_ref": booking_record["booking_ref"],
                    "booking": booking_record,
                    "message": (
                        f"Booking {booking_record['booking_ref']} & Transaction ID sent to Admin! "
                        f"Slot {slot_date} at {booking_record['time_slot']} is held pending 20% advance verification."
                    ),
                }
            ),
            201,
        )

    @app.route("/api/my-bookings", methods=["GET"])
    def get_my_bookings():
        user_record, auth_err = _get_authenticated_user()
        if auth_err or user_record is None:
            return auth_err  # type: ignore[return-value]

        uid = user_record.get("user_id", "")
        email = str(user_record.get("email", "")).lower()
        try:
            all_bks = _get_all_bookings()
        except FirebaseError as exc:
            return jsonify({"ok": False, "error": f"Database error: {exc}"}), 502

        mine = [
            bk
            for bk in all_bks
            if bk.get("user_id") == uid or (email and str(bk.get("client_email", "")).lower() == email)
        ]
        active_count = sum(1 for bk in mine if str(bk.get("status", "")).lower() in LOCKING_BOOKING_STATUSES)
        resp = make_response(jsonify({"ok": True, "bookings": mine, "active_count": active_count}), 200)
        resp.headers["Cache-Control"] = "no-store, max-age=0"
        return resp

    @app.route("/api/admin/bookings", methods=["GET"])
    def admin_list_bookings():
        status_filter = str(request.args.get("status", "all")).strip().lower()
        date_filter = str(request.args.get("date", "")).strip()

        try:
            all_bks = _get_all_bookings()
            settings = _get_booking_settings()
            by_uid, by_email = _build_user_profiles_map()
        except FirebaseError as exc:
            return jsonify({"ok": False, "error": f"Database error: {exc}"}), 502

        stats = {
            "total": len(all_bks),
            "pending_verification": 0,
            "processing": 0,
            "confirmed": 0,
            "completed": 0,
            "failed": 0,
            "cancelled": 0,
            "advance_verified_rupees": 0,
            "offline_pending_rupees": 0,
        }
        filtered: List[Dict[str, Any]] = []
        for bk in all_bks:
            st = str(bk.get("status", "pending_verification")).strip().lower()
            if st in stats:
                stats[st] += 1
            elif st == "requested":
                stats["pending_verification"] += 1

            adv_amt = int(bk.get("advance_amount", 0) or 0)
            bal_amt = int(bk.get("balance_amount", 0) or 0)
            if bk.get("advance_payment_status") == "verified" or st in {"confirmed", "completed"}:
                stats["advance_verified_rupees"] += adv_amt
            if st in {"confirmed", "pending_verification", "processing"} and bk.get("balance_payment_status") != "paid_offline":
                stats["offline_pending_rupees"] += bal_amt

            if status_filter and status_filter != "all":
                if status_filter == "closed" and st not in RELEASED_BOOKING_STATUSES:
                    continue
                elif status_filter != "closed" and st != status_filter:
                    continue
            if date_filter and str(bk.get("date", "")).strip() != date_filter:
                continue
            filtered.append(bk)

        filtered = _attach_user_profiles(filtered, by_uid, by_email)
        resp = make_response(
            jsonify({"ok": True, "bookings": filtered, "stats": stats, "booking_settings": settings}),
            200,
        )
        resp.headers["Cache-Control"] = "no-store, max-age=0"
        return resp

    @app.route("/api/admin/bookings/<booking_id>", methods=["PATCH"])
    def admin_update_booking(booking_id: str):
        body = request.get_json(silent=True) or {}
        try:
            existing = rtdb.get(f"bookings/{booking_id}")
            if not existing or not isinstance(existing, dict):
                return jsonify({"ok": False, "error": "Booking not found."}), 404

            updated = dict(existing)
            old_status = str(existing.get("status", "pending_verification")).lower()
            new_status = str(body.get("status", old_status)).strip().lower()

            if new_status not in ALLOWED_BOOKING_STATUSES:
                return jsonify({"ok": False, "error": f"Invalid booking status: {new_status}"}), 400

            # If transitioning from a released state back to a locking state, guard against double booking
            if old_status in RELEASED_BOOKING_STATUSES and new_status in LOCKING_BOOKING_STATUSES:
                interval = _booking_interval(updated)
                settings = _get_booking_settings()
                buf = int(settings.get("buffer_minutes", updated.get("buffer_minutes", 10)) or 10)
                if interval:
                    conflict = _find_slot_conflict(
                        str(updated.get("date", "")),
                        interval[0],
                        interval[1],
                        buf,
                        exclude_booking_id=booking_id,
                    )
                    if conflict:
                        return (
                            jsonify(
                                {
                                    "ok": False,
                                    "error": "Cannot re-activate: another booking now occupies this time slot.",
                                }
                            ),
                            409,
                        )

            updated["status"] = new_status
            if "admin_note" in body:
                updated["admin_note"] = str(body["admin_note"]).strip()[:500]

            # Synchronize payment fields cleanly when status changes
            if new_status == "confirmed":
                updated["advance_payment_status"] = "verified"
                updated.setdefault("balance_payment_status", "pending_offline")
            elif new_status == "completed":
                updated["advance_payment_status"] = "verified"
                updated["balance_payment_status"] = "paid_offline"
            elif new_status == "processing":
                updated["advance_payment_status"] = "processing"
            elif new_status == "failed":
                updated["advance_payment_status"] = "failed"
            elif new_status == "pending_verification":
                updated["advance_payment_status"] = "submitted"

            if "advance_payment_status" in body:
                adv_st = str(body["advance_payment_status"]).strip().lower()
                if adv_st in ALLOWED_ADVANCE_STATUSES:
                    updated["advance_payment_status"] = adv_st

            if "balance_payment_status" in body:
                bal_st = str(body["balance_payment_status"]).strip().lower()
                if bal_st in ALLOWED_BALANCE_STATUSES:
                    updated["balance_payment_status"] = bal_st

            updated["id"] = booking_id
            updated["updated_at"] = _now_iso()
            rtdb.put(f"bookings/{booking_id}", updated)
            _invalidate_bookings_cache()
        except FirebaseError as exc:
            return jsonify({"ok": False, "error": f"Database error: {exc}"}), 502

        return jsonify({"ok": True, "booking": updated}), 200

    @app.route("/api/admin/bookings/<booking_id>", methods=["DELETE"])
    def admin_delete_booking(booking_id: str):
        try:
            existing = rtdb.get(f"bookings/{booking_id}")
            if not existing or not isinstance(existing, dict):
                return jsonify({"ok": False, "error": "Booking not found."}), 404
            rtdb.delete(f"bookings/{booking_id}")
            _invalidate_bookings_cache()
        except FirebaseError as exc:
            return jsonify({"ok": False, "error": f"Database error: {exc}"}), 502
        return jsonify({"ok": True, "deleted_id": booking_id}), 200

    @app.route("/api/admin/booking-settings", methods=["PATCH"])
    def admin_update_booking_settings():
        body = request.get_json(silent=True) or {}
        try:
            defaults = get_default_site_content()["booking_settings"]
            existing = rtdb.get("site_content/booking_settings") or defaults
            updated = dict(defaults)
            updated.update(existing if isinstance(existing, dict) else {})

            if "advance_percent" in body:
                try:
                    updated["advance_percent"] = max(1, min(100, int(body["advance_percent"])))
                except (TypeError, ValueError):
                    pass

            if "buffer_minutes" in body:
                try:
                    updated["buffer_minutes"] = max(0, min(180, int(body["buffer_minutes"])))
                except (TypeError, ValueError):
                    pass

            if "test_qr_amount" in body:
                try:
                    updated["test_qr_amount"] = max(0, min(100000, int(body["test_qr_amount"] or 0)))
                except (TypeError, ValueError):
                    updated["test_qr_amount"] = 0

            if "upi_id" in body:
                vpa = str(body["upi_id"]).strip()
                if not is_valid_upi_id(vpa):
                    return (
                        jsonify(
                            {
                                "ok": False,
                                "error": "Invalid UPI ID (VPA). Expected format like arunabloom@ybl or name@okicici (no spaces).",
                            }
                        ),
                        400,
                    )
                updated["upi_id"] = vpa

            for field in ("upi_name", "non_refundable_note", "booking_instructions"):
                if field in body:
                    updated[field] = str(body[field]).strip()

            if "qr_image" in body:
                old_qr = existing.get("qr_image") if isinstance(existing, dict) else None
                old_pid = old_qr.get("public_id", "").strip() if isinstance(old_qr, dict) else ""
                new_qr = _normalize_image_obj(body["qr_image"])
                if new_qr["url"] and not is_valid_media_url(new_qr["url"]):
                    return (
                        jsonify(
                            {
                                "ok": False,
                                "error": "Please upload a QR image using Upload QR (do not enter a UPI ID inside the QR Image URL field).",
                            }
                        ),
                        400,
                    )
                updated["qr_image"] = new_qr
                new_pid = new_qr.get("public_id", "").strip()
                if old_pid and old_pid != new_pid:
                    media.delete_image(old_pid)

            rtdb.put("site_content/booking_settings", updated)
            _invalidate_cache()
        except FirebaseError as exc:
            return jsonify({"ok": False, "error": f"Database error: {exc}"}), 502

        return jsonify({"ok": True, "booking_settings": updated}), 200

    @app.route("/api/admin/users", methods=["GET"])
    def admin_list_users():
        """List sanitized registered customers alongside their booked slots and reviews (never returns passwords)."""
        try:
            raw_users = rtdb.get("users")
            all_bks = _get_all_bookings()
            raw_revs = rtdb.get("package_reviews") or {}
        except FirebaseError as exc:
            return jsonify({"ok": False, "error": f"Database error: {exc}"}), 502

        bookings_by_uid: Dict[str, List[Dict[str, Any]]] = {}
        bookings_by_email: Dict[str, List[Dict[str, Any]]] = {}
        for bk in all_bks:
            uid = str(bk.get("user_id", "")).strip()
            em = str(bk.get("client_email", "")).strip().lower()
            if uid:
                bookings_by_uid.setdefault(uid, []).append(bk)
            if em:
                bookings_by_email.setdefault(em, []).append(bk)

        reviews_by_uid: Dict[str, List[Dict[str, Any]]] = {}
        reviews_by_email: Dict[str, List[Dict[str, Any]]] = {}
        if isinstance(raw_revs, dict):
            for pkg_id, rev_map in raw_revs.items():
                if not isinstance(rev_map, dict):
                    continue
                for rid, rev in rev_map.items():
                    if not isinstance(rev, dict):
                        continue
                    r_item = dict(rev)
                    r_item.setdefault("id", rid)
                    r_item["package_id"] = pkg_id
                    ruid = str(r_item.get("user_id", "")).strip()
                    rem = str(r_item.get("user_email", "")).strip().lower()
                    if ruid:
                        reviews_by_uid.setdefault(ruid, []).append(r_item)
                    if rem:
                        reviews_by_email.setdefault(rem, []).append(r_item)

        users_list: List[Dict[str, Any]] = []
        if isinstance(raw_users, dict):
            for uid, raw_u in raw_users.items():
                if not isinstance(raw_u, dict):
                    continue
                clean_u = _sanitize_user(raw_u)
                clean_u.setdefault("user_id", uid)
                email = str(clean_u.get("email", "")).strip().lower()

                seen_bk = set()
                user_bks: List[Dict[str, Any]] = []
                for bk in bookings_by_uid.get(clean_u["user_id"], []) + bookings_by_email.get(email, []):
                    bid = bk.get("id")
                    if bid not in seen_bk:
                        seen_bk.add(bid)
                        user_bks.append(bk)

                seen_rev = set()
                user_revs: List[Dict[str, Any]] = []
                for rv in reviews_by_uid.get(clean_u["user_id"], []) + reviews_by_email.get(email, []):
                    key = f"{rv.get('package_id')}::{rv.get('id')}"
                    if key not in seen_rev:
                        seen_rev.add(key)
                        user_revs.append(rv)

                active_bks = [b for b in user_bks if str(b.get("status", "")).lower() in LOCKING_BOOKING_STATUSES]
                confirmed_bks = [b for b in user_bks if str(b.get("status", "")).lower() in {"confirmed", "completed"}]
                adv_paid = sum(int(b.get("advance_amount", 0) or 0) for b in confirmed_bks)

                clean_u["bookings_count"] = len(user_bks)
                clean_u["active_bookings_count"] = len(active_bks)
                clean_u["confirmed_bookings_count"] = len(confirmed_bks)
                clean_u["advance_verified_rupees"] = adv_paid
                clean_u["bookings"] = user_bks
                clean_u["reviews_count"] = len(user_revs)
                clean_u["reviews"] = user_revs
                users_list.append(clean_u)

        users_list.sort(key=lambda u: str(u.get("created_at", "")), reverse=True)
        resp = make_response(jsonify({"ok": True, "users": users_list, "total": len(users_list)}), 200)
        resp.headers["Cache-Control"] = "no-store, max-age=0"
        return resp

    @app.route("/api/admin/schedule", methods=["GET"])
    def admin_slot_schedule():
        """Return chronological single-artist slot schedule with booked users and package slot availability matrix."""
        requested_date = str(request.args.get("date", "")).strip()
        try:
            all_bks = _get_all_bookings()
            content = _build_content_payload(include_hidden=True)
            settings = content["booking_settings"]
            buffer_min = int(settings.get("buffer_minutes", 10) or 10)
            packages = content.get("packages") or []
            by_uid, by_email = _build_user_profiles_map()
        except FirebaseError as exc:
            return jsonify({"ok": False, "error": f"Database error: {exc}"}), 502

        date_map: Dict[str, Dict[str, Any]] = {}
        for bk in all_bks:
            d = str(bk.get("date", "")).strip()
            if not DATE_ISO_REGEX.match(d):
                continue
            st = str(bk.get("status", "pending_verification")).strip().lower()
            entry = date_map.setdefault(d, {"date": d, "total": 0, "confirmed": 0, "pending": 0, "active": 0})
            entry["total"] += 1
            if st in LOCKING_BOOKING_STATUSES:
                entry["active"] += 1
            if st in {"confirmed", "completed"}:
                entry["confirmed"] += 1
            elif st in {"pending_verification", "processing", "requested"}:
                entry["pending"] += 1

        dates_summary = sorted(date_map.values(), key=lambda x: x["date"])

        if not DATE_ISO_REGEX.match(requested_date):
            active_dates = [d["date"] for d in dates_summary if d["active"] > 0]
            today_str = datetime.now().date().isoformat()
            upcoming = [d for d in active_dates if d >= today_str]
            requested_date = upcoming[0] if upcoming else (active_dates[0] if active_dates else today_str)

        day_bookings: List[Dict[str, Any]] = []
        active_day_intervals: List[Tuple[int, int, Dict[str, Any]]] = []
        for bk in all_bks:
            if str(bk.get("date", "")).strip() != requested_date:
                continue
            item = dict(bk)
            interval = _booking_interval(item)
            if interval:
                item["start_minutes"] = interval[0]
                item["end_minutes"] = interval[1]
                item.setdefault("time_slot", format_minutes_to_12h(interval[0]))
                item.setdefault("end_time", format_minutes_to_12h(interval[1]))
            day_bookings.append(item)
            if interval and str(item.get("status", "requested")).lower() in LOCKING_BOOKING_STATUSES:
                active_day_intervals.append((interval[0], interval[1], item))

        day_bookings.sort(key=lambda b: (int(b.get("start_minutes", 9999) or 9999), str(b.get("created_at", ""))))
        day_bookings = _attach_user_profiles(day_bookings, by_uid, by_email)

        package_matrix: List[Dict[str, Any]] = []
        for pkg in packages:
            dur = parse_duration_minutes(pkg.get("meta", ""), pkg.get("duration_minutes"), pkg.get("title", ""))
            slots_info: List[Dict[str, Any]] = []
            for slot in pkg.get("slots") or ["06:30 AM", "10:00 AM", "03:30 PM"]:
                s_min = parse_time_slot_minutes(slot)
                conflict_bk = None
                if s_min is not None:
                    e_min = s_min + dur
                    for ex_s, ex_e, ex_bk in active_day_intervals:
                        if intervals_overlap(s_min, e_min, ex_s, ex_e, buffer_min):
                            conflict_bk = ex_bk
                            break
                slots_info.append(
                    {
                        "time_slot": slot,
                        "end_time": format_minutes_to_12h(s_min + dur) if s_min is not None else "",
                        "available": conflict_bk is None,
                        "occupied_by": {
                            "booking_id": conflict_bk.get("id"),
                            "booking_ref": conflict_bk.get("booking_ref"),
                            "client_name": conflict_bk.get("client_name"),
                            "client_phone": conflict_bk.get("client_phone"),
                            "package_name": conflict_bk.get("package_name"),
                            "time_slot": conflict_bk.get("time_slot"),
                            "end_time": conflict_bk.get("end_time"),
                            "status": conflict_bk.get("status"),
                        }
                        if conflict_bk
                        else None,
                    }
                )
            package_matrix.append(
                {
                    "id": pkg.get("id"),
                    "title": pkg.get("title"),
                    "tab": pkg.get("tab"),
                    "price": pkg.get("price"),
                    "duration_minutes": dur,
                    "availability": pkg.get("availability", "available"),
                    "slots": slots_info,
                }
            )

        resp = make_response(
            jsonify(
                {
                    "ok": True,
                    "date": requested_date,
                    "buffer_minutes": buffer_min,
                    "dates_summary": dates_summary,
                    "timeline_bookings": day_bookings,
                    "package_matrix": package_matrix,
                }
            ),
            200,
        )
        resp.headers["Cache-Control"] = "no-store, max-age=0"
        return resp

    @app.route("/api/admin/bookings/manual", methods=["POST"])
    def admin_create_manual_booking():
        """Create a walk-in or manually assigned slot booking for a registered or guest client."""
        payload = request.get_json(silent=True) or {}
        pkg_id = str(payload.get("package_id", "")).strip()
        raw_pkg_name = str(payload.get("package_name", "")).strip()
        slot_date = str(payload.get("date", "")).strip()
        slot_time = str(payload.get("time_slot", "")).strip()
        venue = str(payload.get("venue", "At Your Home / Doorstep")).strip()[:120] or "At Your Home / Doorstep"
        selected_uid = str(payload.get("user_id", "")).strip()
        client_name = str(payload.get("client_name", "")).strip()
        client_email = str(payload.get("client_email", "")).strip().lower()
        client_phone = str(payload.get("client_phone", "")).strip()
        transaction_id = str(payload.get("transaction_id", "")).strip()
        status = str(payload.get("status", "confirmed")).strip().lower()
        admin_note = str(payload.get("admin_note", "Manual studio assignment")).strip()

        if not DATE_ISO_REGEX.match(slot_date):
            return jsonify({"ok": False, "error": "Please enter date in YYYY-MM-DD format."}), 400
        start_min = parse_time_slot_minutes(slot_time)
        if start_min is None:
            return jsonify({"ok": False, "error": "Please select a valid time slot (e.g. 10:00 AM)."}), 400
        if status not in {"pending_verification", "confirmed", "completed"}:
            status = "confirmed"

        selected_user_record: Optional[Dict[str, Any]] = None
        try:
            if selected_uid:
                u_rec = rtdb.get(f"users/{selected_uid}")
                if isinstance(u_rec, dict):
                    selected_user_record = u_rec
                    if not client_name:
                        client_name = f"{u_rec.get('first_name', '')} {u_rec.get('last_name', '')}".strip()
                    if not client_email:
                        client_email = str(u_rec.get("email", "")).strip().lower()
                    if not client_phone:
                        client_phone = str(u_rec.get("mobile", "")).strip()

            if not client_name:
                return jsonify({"ok": False, "error": "Please select a user or enter a client name."}), 400

            manual_loc_input = {
                "address_line": payload.get("address_line") or (selected_user_record.get("address_line", "") if selected_user_record else ""),
                "landmark": payload.get("landmark") or (selected_user_record.get("landmark", "") if selected_user_record else ""),
                "city": payload.get("city") or (selected_user_record.get("city", "") if selected_user_record else ""),
                "state": payload.get("state") or (selected_user_record.get("state", "") if selected_user_record else ""),
                "pincode": payload.get("pincode") or (selected_user_record.get("pincode", "") if selected_user_record else ""),
                "latitude": payload.get("latitude") if "latitude" in payload else (selected_user_record.get("latitude") if selected_user_record else None),
                "longitude": payload.get("longitude") if "longitude" in payload else (selected_user_record.get("longitude") if selected_user_record else None),
                "location_accuracy_m": payload.get("location_accuracy_m") if "location_accuracy_m" in payload else (selected_user_record.get("location_accuracy_m") if selected_user_record else None),
            }
            manual_loc, _ = _normalize_location_data(manual_loc_input, require_address=False)

            adv_status = "verified" if status in {"confirmed", "completed"} else "submitted"
            booking_record, build_err = _create_validated_booking_record(
                pkg_id=pkg_id,
                raw_pkg_name=raw_pkg_name,
                slot_date=slot_date,
                start_min=start_min,
                venue=venue,
                user_id=selected_uid,
                client_name=client_name,
                client_email=client_email,
                client_phone=client_phone,
                transaction_id=transaction_id or f"MANUAL-{uuid.uuid4().hex[:6].upper()}",
                status=status,
                advance_payment_status=adv_status,
                payment_method="Manual Admin Entry",
                admin_note=admin_note,
                location_data=manual_loc,
                allow_unavailable_pkg=True,
            )
            if build_err or booking_record is None:
                return build_err  # type: ignore[return-value]

            if status == "completed":
                booking_record["balance_payment_status"] = "paid_offline"

            rtdb.put(f"bookings/{booking_record['id']}", booking_record)
            _invalidate_bookings_cache()
        except FirebaseError as exc:
            return jsonify({"ok": False, "error": f"Database error: {exc}"}), 502

        return jsonify({"ok": True, "booking": booking_record}), 201

    # ------------------------------------------------------------------
    # Admin Content & Cloudinary Management Routes (No Login Gate for Now)
    # ------------------------------------------------------------------
    @app.route("/api/admin/content", methods=["GET"])
    def get_admin_content():
        try:
            payload = _build_content_payload(include_hidden=True)
        except FirebaseError as exc:
            return jsonify({"ok": False, "error": f"Database error: {exc}"}), 502

        resp = make_response(jsonify({"ok": True, "content": payload}), 200)
        resp.headers["Cache-Control"] = "no-store"
        return resp

    @app.route("/api/admin/upload", methods=["POST"])
    def admin_upload_image():
        if "file" not in request.files:
            return jsonify({"ok": False, "error": "Please select an image file to upload."}), 400

        file_storage = request.files["file"]
        section = str(request.form.get("section", "general")).strip()
        old_public_id = str(request.form.get("old_public_id", "")).strip()

        if not file_storage or not file_storage.filename:
            return jsonify({"ok": False, "error": "Invalid image file."}), 400

        try:
            uploaded = media.upload_image(
                file_stream=file_storage.stream,
                filename=file_storage.filename,
                section=section,
                old_public_id=old_public_id,
            )
        except CloudinaryError as exc:
            status_code = 503 if not media.is_configured() else 400
            return jsonify({"ok": False, "error": str(exc)}), status_code

        return jsonify({"ok": True, **uploaded}), 201

    @app.route("/api/admin/media/delete", methods=["POST"])
    def admin_delete_media():
        body = request.get_json(silent=True) or {}
        public_id = str(body.get("public_id", "")).strip()
        if not public_id:
            return jsonify({"ok": False, "error": "public_id is required."}), 400

        deleted = media.delete_image(public_id)
        return jsonify({"ok": True, "deleted": deleted, "public_id": public_id}), 200

    @app.route("/api/admin/items/<section>", methods=["POST"])
    def admin_create_item(section: str):
        if section not in SECTION_PREFIXES:
            return jsonify({"ok": False, "error": f"Unknown section: {section}"}), 404

        body = request.get_json(silent=True) or {}
        try:
            raw = _ensure_site_content()
            existing_items = raw.get(section) or {}
            next_order = (
                max((int(v.get("order", 0) or 0) for v in existing_items.values() if isinstance(v, dict)), default=0)
                + 1
            )
            if "order" not in body:
                body["order"] = next_order

            item_id = f"{SECTION_PREFIXES[section]}-{uuid.uuid4().hex[:8]}"
            item_record = _clean_item_payload(section, body, existing=None)
            item_record["id"] = item_id

            rtdb.put(f"site_content/{section}/{item_id}", item_record)
            _invalidate_cache()
        except ValueError as exc:
            return jsonify({"ok": False, "error": str(exc)}), 400
        except FirebaseError as exc:
            return jsonify({"ok": False, "error": f"Database error: {exc}"}), 502

        return jsonify({"ok": True, "item": item_record}), 201

    @app.route("/api/admin/items/<section>/<item_id>", methods=["PATCH"])
    def admin_update_item(section: str, item_id: str):
        if section not in SECTION_PREFIXES:
            return jsonify({"ok": False, "error": f"Unknown section: {section}"}), 404

        body = request.get_json(silent=True) or {}
        try:
            existing = rtdb.get(f"site_content/{section}/{item_id}")
            if not existing or not isinstance(existing, dict):
                return jsonify({"ok": False, "error": "Slot item not found."}), 404

            old_pids = set(_collect_public_ids(existing))
            updated = _clean_item_payload(section, body, existing=existing)
            updated["id"] = item_id
            new_pids = set(_collect_public_ids(updated))

            rtdb.put(f"site_content/{section}/{item_id}", updated)
            _invalidate_cache()

            for removed_pid in old_pids - new_pids:
                media.delete_image(removed_pid)
        except ValueError as exc:
            return jsonify({"ok": False, "error": str(exc)}), 400
        except FirebaseError as exc:
            return jsonify({"ok": False, "error": f"Database error: {exc}"}), 502

        return jsonify({"ok": True, "item": updated}), 200

    @app.route("/api/admin/items/<section>/<item_id>", methods=["DELETE"])
    def admin_delete_item(section: str, item_id: str):
        if section not in SECTION_PREFIXES:
            return jsonify({"ok": False, "error": f"Unknown section: {section}"}), 404

        try:
            existing = rtdb.get(f"site_content/{section}/{item_id}")
            if not existing or not isinstance(existing, dict):
                return jsonify({"ok": False, "error": "Slot item not found."}), 404

            pids_to_delete = _collect_public_ids(existing)
            rtdb.delete(f"site_content/{section}/{item_id}")
            _invalidate_cache()

            for pid in pids_to_delete:
                media.delete_image(pid)
        except FirebaseError as exc:
            return jsonify({"ok": False, "error": f"Database error: {exc}"}), 502

        return jsonify({"ok": True, "deleted_id": item_id}), 200

    @app.route("/api/admin/lookbook", methods=["PATCH"])
    def admin_update_lookbook_meta():
        body = request.get_json(silent=True) or {}
        try:
            existing = rtdb.get("site_content/lookbook_meta") or get_default_site_content()["lookbook_meta"]
            updated = dict(existing)

            for field in ("heading", "description", "cta_label", "focal_point"):
                if field in body:
                    updated[field] = str(body[field]).strip()
            if updated.get("focal_point") not in ALLOWED_FOCAL_POINTS:
                updated["focal_point"] = "center center"

            for img_key in ("image", "mobile_image"):
                old_val = existing.get(img_key)
                old_pid = old_val.get("public_id", "").strip() if isinstance(old_val, dict) else ""
                if img_key in body:
                    updated[img_key] = _validate_image_obj(body[img_key], img_key)
                new_val = updated.get(img_key)
                new_pid = new_val.get("public_id", "").strip() if isinstance(new_val, dict) else ""
                if old_pid and old_pid != new_pid:
                    media.delete_image(old_pid)

            rtdb.put("site_content/lookbook_meta", updated)
            _invalidate_cache()
        except ValueError as exc:
            return jsonify({"ok": False, "error": str(exc)}), 400
        except FirebaseError as exc:
            return jsonify({"ok": False, "error": f"Database error: {exc}"}), 502

        return jsonify({"ok": True, "lookbook_meta": updated}), 200

    @app.route("/api/admin/detail-page", methods=["PATCH"])
    def admin_update_detail_page_meta():
        body = request.get_json(silent=True) or {}
        try:
            defaults = get_default_site_content()["detail_page_meta"]
            existing = rtdb.get("site_content/detail_page_meta") or defaults
            updated = dict(defaults)
            updated.update(existing if isinstance(existing, dict) else {})

            for field in (
                "inclusions_heading",
                "book_cta_label",
                "booking_note",
                "reviews_eyebrow",
                "reviews_heading",
                "related_heading",
            ):
                if field in body:
                    updated[field] = str(body[field]).strip()

            if "venue_options" in body:
                raw_venues = body["venue_options"]
                if isinstance(raw_venues, str):
                    updated["venue_options"] = [v.strip() for v in raw_venues.split(",") if v.strip()]
                elif isinstance(raw_venues, list):
                    updated["venue_options"] = [str(v).strip() for v in raw_venues if str(v).strip()]

            if "allow_reviews" in body:
                updated["allow_reviews"] = bool(body["allow_reviews"])

            rtdb.put("site_content/detail_page_meta", updated)
            _invalidate_cache()
        except FirebaseError as exc:
            return jsonify({"ok": False, "error": f"Database error: {exc}"}), 502

        return jsonify({"ok": True, "detail_page_meta": updated}), 200

    @app.route("/api/admin/marriage-pack", methods=["PATCH"])
    def admin_update_marriage_pack():
        body = request.get_json(silent=True) or {}
        try:
            defaults = get_default_site_content()["marriage_pack"]
            existing_raw = rtdb.get("site_content/marriage_pack")
            existing = _normalize_marriage_pack(existing_raw, defaults)
            updated = dict(existing)

            old_pids = set()
            if existing.get("central_image", {}).get("public_id"):
                old_pids.add(existing["central_image"]["public_id"])
            for ev in existing.get("events") or []:
                pid = (ev.get("image") or {}).get("public_id", "").strip()
                if pid:
                    old_pids.add(pid)

            for field in ("eyebrow", "title", "subtitle", "description", "badge", "price", "original_price"):
                if field in body:
                    updated[field] = str(body[field]).strip()

            if not updated.get("title"):
                updated["title"] = "Wedding Pack"

            if "visible" in body:
                updated["visible"] = bool(body["visible"])

            if "availability" in body:
                avail = str(body["availability"]).strip().lower()
                updated["availability"] = avail if avail in ALLOWED_AVAILABILITY else "available"

            if "duration_minutes" in body:
                try:
                    dur = int(body["duration_minutes"])
                    if 15 <= dur <= 720:
                        updated["duration_minutes"] = dur
                except (TypeError, ValueError):
                    pass

            if "slots" in body:
                raw_slots = body["slots"]
                if isinstance(raw_slots, str):
                    updated["slots"] = [s.strip() for s in raw_slots.split(",") if s.strip()]
                elif isinstance(raw_slots, list):
                    updated["slots"] = [str(s).strip() for s in raw_slots if str(s).strip()]

            if "central_image" in body:
                updated["central_image"] = _validate_image_obj(body["central_image"], "central_image")

            if "events" in body and isinstance(body["events"], list):
                cleaned_events: List[Dict[str, Any]] = []
                for idx, ev in enumerate(body["events"]):
                    if not isinstance(ev, dict):
                        continue
                    ev_name = str(ev.get("name", "")).strip()
                    if not ev_name:
                        continue
                    ev_id = str(ev.get("id") or f"event-{idx + 1}").strip()
                    cleaned_events.append(
                        {
                            "id": ev_id,
                            "name": ev_name,
                            "details": str(ev.get("details", "")).strip(),
                            "rate": str(ev.get("rate", "")).strip(),
                            "image": _validate_image_obj(ev.get("image"), f"event_{ev_id}_image"),
                        }
                    )
                if cleaned_events:
                    updated["events"] = cleaned_events

            updated["updated_at"] = _now_iso()

            new_pids = set()
            if updated.get("central_image", {}).get("public_id"):
                new_pids.add(updated["central_image"]["public_id"])
            for ev in updated.get("events") or []:
                pid = (ev.get("image") or {}).get("public_id", "").strip()
                if pid:
                    new_pids.add(pid)

            rtdb.put("site_content/marriage_pack", updated)
            _invalidate_cache()

            for removed_pid in old_pids - new_pids:
                media.delete_image(removed_pid)
        except ValueError as exc:
            return jsonify({"ok": False, "error": str(exc)}), 400
        except FirebaseError as exc:
            return jsonify({"ok": False, "error": f"Database error: {exc}"}), 502

        return jsonify({"ok": True, "marriage_pack": updated}), 200

    @app.route("/api/admin/password-requests", methods=["GET"])
    def admin_list_password_requests():
        """List all client forgot-password help requests enriched with matching user info."""
        try:
            raw_reqs = rtdb.get("password_help_requests") or {}
            raw_users = rtdb.get("users") or {}
        except FirebaseError as exc:
            return jsonify({"ok": False, "error": f"Database error: {exc}"}), 502

        users_by_email: Dict[str, Dict[str, Any]] = {}
        if isinstance(raw_users, dict):
            for uid, u in raw_users.items():
                if not isinstance(u, dict):
                    continue
                em = str(u.get("email", "")).strip().lower()
                if em:
                    clean_u = _sanitize_user(u)
                    clean_u.setdefault("user_id", uid)
                    users_by_email[em] = clean_u

        requests_list: List[Dict[str, Any]] = []
        if isinstance(raw_reqs, dict):
            for req_id, item in raw_reqs.items():
                if not isinstance(item, dict):
                    continue
                email = str(item.get("email", "")).strip().lower()
                status = str(item.get("status", "pending") or "pending").strip().lower()
                if status not in {"pending", "resolved", "dismissed"}:
                    status = "pending"
                matched_user = users_by_email.get(email)
                requests_list.append(
                    {
                        "id": req_id,
                        "email": email,
                        "note": str(item.get("note", "")).strip(),
                        "status": status,
                        "admin_note": str(item.get("admin_note", "")).strip(),
                        "created_at": item.get("created_at", ""),
                        "resolved_at": item.get("resolved_at", ""),
                        "user_found": bool(matched_user),
                        "user_profile": (
                            {
                                "user_id": matched_user.get("user_id", ""),
                                "first_name": matched_user.get("first_name", ""),
                                "last_name": matched_user.get("last_name", ""),
                                "mobile": matched_user.get("mobile", ""),
                                "date_of_birth": matched_user.get("date_of_birth", ""),
                            }
                            if matched_user
                            else None
                        ),
                    }
                )

        requests_list.sort(key=lambda r: str(r.get("created_at", "")), reverse=True)
        stats = {
            "total": len(requests_list),
            "pending": sum(1 for r in requests_list if r["status"] == "pending"),
            "resolved": sum(1 for r in requests_list if r["status"] == "resolved"),
            "dismissed": sum(1 for r in requests_list if r["status"] == "dismissed"),
        }
        resp = make_response(jsonify({"ok": True, "requests": requests_list, "stats": stats}), 200)
        resp.headers["Cache-Control"] = "no-store, max-age=0"
        return resp

    @app.route("/api/admin/password-requests/<req_id>", methods=["PATCH"])
    def admin_update_password_request(req_id: str):
        """Update password-help ticket status/note, or optionally reset the user's password directly."""
        body = request.get_json(silent=True) or {}
        try:
            existing = rtdb.get(f"password_help_requests/{req_id}")
            if not existing or not isinstance(existing, dict):
                return jsonify({"ok": False, "error": "Password request not found."}), 404

            email = str(existing.get("email", "")).strip().lower()
            new_password = str(body.get("new_password", ""))
            patch_data: Dict[str, Any] = {"updated_at": _now_iso()}

            if new_password:
                if len(new_password) < 6:
                    return jsonify({"ok": False, "error": "New password must be at least 6 characters."}), 400
                user_key = email_to_key(email)
                user_record = rtdb.get(f"users/{user_key}")
                if not user_record or not isinstance(user_record, dict):
                    return jsonify({"ok": False, "error": f"No registered account found for {email}."}), 404
                rtdb.patch(
                    f"users/{user_key}",
                    {
                        "password": new_password,
                        "password_hash": None,
                        "updated_at": _now_iso(),
                    },
                )
                patch_data["status"] = "resolved"
                patch_data["resolved_at"] = _now_iso()
                if "admin_note" not in body:
                    patch_data["admin_note"] = existing.get("admin_note") or "Password reset by studio admin."

            if "status" in body:
                st = str(body["status"]).strip().lower()
                if st not in {"pending", "resolved", "dismissed"}:
                    return jsonify({"ok": False, "error": "Invalid status. Use pending, resolved, or dismissed."}), 400
                patch_data["status"] = st
                if st in {"resolved", "dismissed"}:
                    patch_data["resolved_at"] = _now_iso()

            if "admin_note" in body:
                patch_data["admin_note"] = str(body["admin_note"]).strip()[:500]

            rtdb.patch(f"password_help_requests/{req_id}", patch_data)
            updated = dict(existing)
            updated.update(patch_data)
            updated["id"] = req_id
        except FirebaseError as exc:
            return jsonify({"ok": False, "error": f"Database error: {exc}"}), 502

        return jsonify({"ok": True, "request": updated, "password_reset": bool(new_password)}), 200

    @app.route("/api/admin/password-requests/<req_id>", methods=["DELETE"])
    def admin_delete_password_request(req_id: str):
        try:
            existing = rtdb.get(f"password_help_requests/{req_id}")
            if not existing or not isinstance(existing, dict):
                return jsonify({"ok": False, "error": "Password request not found."}), 404
            rtdb.delete(f"password_help_requests/{req_id}")
        except FirebaseError as exc:
            return jsonify({"ok": False, "error": f"Database error: {exc}"}), 502

        return jsonify({"ok": True, "deleted_id": req_id}), 200

    @app.route("/api/admin/reorder/<section>", methods=["POST"])
    def admin_reorder_section(section: str):
        if section not in SECTION_PREFIXES:
            return jsonify({"ok": False, "error": f"Unknown section: {section}"}), 404

        body = request.get_json(silent=True) or {}
        ordered_ids = body.get("ordered_ids")
        if not isinstance(ordered_ids, list):
            return jsonify({"ok": False, "error": "ordered_ids list is required."}), 400

        try:
            for idx, item_id in enumerate(ordered_ids, start=1):
                rtdb.patch(f"site_content/{section}/{item_id}", {"order": idx, "updated_at": _now_iso()})
            _invalidate_cache()
        except FirebaseError as exc:
            return jsonify({"ok": False, "error": f"Database error: {exc}"}), 502

        return jsonify({"ok": True}), 200

    # ------------------------------------------------------------------
    # Authentication Routes (Plaintext password in Firebase RTDB per user spec)
    # ------------------------------------------------------------------
    @app.route("/api/auth/register", methods=["POST"])
    def register():
        payload = request.get_json(silent=True) or {}
        cleaned, error = _validate_registration(payload)
        if error or cleaned is None:
            return jsonify({"ok": False, "error": error}), 400

        user_key = email_to_key(cleaned["email"])
        try:
            existing = rtdb.get(f"users/{user_key}")
            if existing:
                return jsonify({"ok": False, "error": "An account with this email already exists."}), 409

            now = _now_iso()
            user_record = {
                "user_id": user_key,
                "first_name": cleaned["first_name"],
                "last_name": cleaned["last_name"],
                "date_of_birth": cleaned["date_of_birth"],
                "age": cleaned["age"],
                "gender": cleaned["gender"],
                "mobile": cleaned["mobile"],
                "email": cleaned["email"],
                "skin_tone": cleaned["skin_tone"],
                "skin_undertone": cleaned["skin_undertone"],
                "address_line": cleaned["address_line"],
                "landmark": cleaned["landmark"],
                "city": cleaned["city"],
                "state": cleaned["state"],
                "pincode": cleaned["pincode"],
                "full_address": cleaned["full_address"],
                "latitude": cleaned["latitude"],
                "longitude": cleaned["longitude"],
                "location_accuracy_m": cleaned["location_accuracy_m"],
                "location_source": cleaned["location_source"],
                "maps_url": cleaned["maps_url"],
                "directions_url": cleaned["directions_url"],
                "password": cleaned["password"],
                "created_at": now,
                "updated_at": now,
            }
            rtdb.put(f"users/{user_key}", user_record)
        except FirebaseError as exc:
            return jsonify({"ok": False, "error": f"Database error: {exc}"}), 502

        token = serializer.dumps({"user_id": user_key, "email": cleaned["email"]})
        return (
            jsonify(
                {
                    "ok": True,
                    "message": "Welcome to Aruna's Bridal Bloom. Your profile has been created.",
                    "token": token,
                    "user": _sanitize_user(user_record),
                }
            ),
            201,
        )

    @app.route("/api/auth/login", methods=["POST"])
    def login():
        payload = request.get_json(silent=True) or {}
        email = str(payload.get("email", "")).strip().lower()
        password = str(payload.get("password", ""))

        if not EMAIL_REGEX.match(email) or not password:
            return jsonify({"ok": False, "error": "Please enter a valid email and password."}), 400

        user_key = email_to_key(email)
        try:
            user_record = rtdb.get(f"users/{user_key}")
        except FirebaseError as exc:
            return jsonify({"ok": False, "error": f"Database error: {exc}"}), 502

        if not user_record or not _verify_user_password(user_record, password):
            return jsonify({"ok": False, "error": "Invalid email or password."}), 401

        token = serializer.dumps({"user_id": user_key, "email": email})
        return (
            jsonify(
                {
                    "ok": True,
                    "message": "Signed in successfully.",
                    "token": token,
                    "user": _sanitize_user(user_record),
                }
            ),
            200,
        )

    @app.route("/api/auth/me", methods=["GET", "PATCH"])
    def me():
        user_record, auth_err = _get_authenticated_user()
        if auth_err or user_record is None:
            return auth_err  # type: ignore[return-value]

        if request.method == "GET":
            return jsonify({"ok": True, "user": _sanitize_user(user_record)}), 200

        payload = request.get_json(silent=True) or {}
        updates: Dict[str, Any] = {}

        if "first_name" in payload:
            fn = str(payload.get("first_name", "")).strip()
            if len(fn) < 2:
                return jsonify({"ok": False, "error": "First name must be at least 2 characters."}), 400
            updates["first_name"] = fn

        if "last_name" in payload:
            ln = str(payload.get("last_name", "")).strip()
            if not ln:
                return jsonify({"ok": False, "error": "Last name is required."}), 400
            updates["last_name"] = ln

        if "date_of_birth" in payload and str(payload.get("date_of_birth", "")).strip():
            dob_str = str(payload["date_of_birth"]).strip()
            age_val, dob_err = _compute_age_from_dob(dob_str)
            if dob_err or age_val is None:
                return jsonify({"ok": False, "error": dob_err}), 400
            updates["date_of_birth"] = dob_str
            updates["age"] = age_val

        if "gender" in payload:
            gen = str(payload.get("gender", "")).strip().lower()
            if gen not in ALLOWED_GENDERS:
                return jsonify({"ok": False, "error": "Please select a valid gender."}), 400
            updates["gender"] = gen

        if "mobile" in payload:
            mob = str(payload.get("mobile", "")).strip()
            if not _is_valid_mobile(mob):
                return jsonify({"ok": False, "error": "Please enter a valid 8–15 digit mobile number."}), 400
            updates["mobile"] = _normalize_mobile(mob)

        if "skin_tone" in payload:
            tone = str(payload.get("skin_tone", "")).strip().lower()
            if tone not in ALLOWED_SKIN_TONES:
                return jsonify({"ok": False, "error": "Please select a valid skin tone."}), 400
            updates["skin_tone"] = tone

        if "skin_undertone" in payload:
            updates["skin_undertone"] = str(payload.get("skin_undertone", "")).strip().lower()

        loc_keys = ("address_line", "landmark", "city", "state", "pincode", "latitude", "longitude", "location_accuracy_m")
        if any(k in payload for k in loc_keys):
            merged_loc = {k: payload[k] if k in payload else user_record.get(k) for k in loc_keys}
            has_any_text = any(str(merged_loc.get(k) or "").strip() for k in ("address_line", "city", "pincode"))
            loc_cleaned, loc_err = _normalize_location_data(merged_loc, require_address=has_any_text)
            if loc_err or loc_cleaned is None:
                return jsonify({"ok": False, "error": loc_err}), 400
            updates.update(loc_cleaned)

        if updates:
            updates["updated_at"] = _now_iso()
            try:
                rtdb.patch(f"users/{user_record['user_id']}", updates)
                refreshed = rtdb.get(f"users/{user_record['user_id']}") or {**user_record, **updates}
            except FirebaseError as exc:
                return jsonify({"ok": False, "error": f"Database error: {exc}"}), 502
        else:
            refreshed = user_record

        return (
            jsonify({"ok": True, "user": _sanitize_user(refreshed), "message": "Beauty profile updated."}),
            200,
        )

    @app.route("/api/geocode/reverse", methods=["GET"])
    def reverse_geocode():
        """Best-effort reverse geocoding for client GPS coordinates (OSM Nominatim)."""
        lat = _parse_coord(request.args.get("lat"), -90.0, 90.0)
        lon = _parse_coord(request.args.get("lon"), -180.0, 180.0)
        if lat is None or lon is None:
            return jsonify({"ok": False, "error": "Invalid latitude or longitude."}), 400

        maps_url, directions_url = _build_maps_links("", lat, lon)
        try:
            resp = requests.get(
                "https://nominatim.openstreetmap.org/reverse",
                params={"format": "jsonv2", "lat": lat, "lon": lon, "addressdetails": 1},
                headers={"User-Agent": "ArunasBridalBloomStudio/1.0 (studio-booking)"},
                timeout=5,
            )
            if resp.ok:
                data = resp.json()
                addr = data.get("address") or {}
                line_parts = [
                    addr.get("house_number") or "",
                    addr.get("road") or addr.get("pedestrian") or "",
                    addr.get("neighbourhood") or addr.get("suburb") or addr.get("residential") or "",
                ]
                suggested_line = ", ".join(p for p in line_parts if p).strip()
                landmark = (
                    addr.get("amenity")
                    or addr.get("building")
                    or addr.get("suburb")
                    or ""
                )
                city = (
                    addr.get("city")
                    or addr.get("town")
                    or addr.get("village")
                    or addr.get("state_district")
                    or ""
                )
                return (
                    jsonify(
                        {
                            "ok": True,
                            "geocoded": True,
                            "latitude": lat,
                            "longitude": lon,
                            "maps_url": maps_url,
                            "directions_url": directions_url,
                            "address_line": suggested_line,
                            "landmark": str(landmark),
                            "city": str(city),
                            "state": str(addr.get("state") or ""),
                            "pincode": str(addr.get("postcode") or ""),
                            "display_name": str(data.get("display_name") or ""),
                        }
                    ),
                    200,
                )
        except Exception:
            pass

        return (
            jsonify(
                {
                    "ok": True,
                    "geocoded": False,
                    "latitude": lat,
                    "longitude": lon,
                    "maps_url": maps_url,
                    "directions_url": directions_url,
                }
            ),
            200,
        )

    @app.route("/api/auth/change-password", methods=["POST"])
    def change_password():
        user_record, auth_err = _get_authenticated_user()
        if auth_err or user_record is None:
            return auth_err  # type: ignore[return-value]

        payload = request.get_json(silent=True) or {}
        curr_pw = str(payload.get("current_password", ""))
        new_pw = str(payload.get("new_password", ""))
        conf_pw = str(payload.get("confirm_password", ""))

        if not _verify_user_password(user_record, curr_pw):
            return jsonify({"ok": False, "error": "Current password is incorrect."}), 403
        if len(new_pw) < 6:
            return jsonify({"ok": False, "error": "New password must be at least 6 characters."}), 400
        if new_pw != conf_pw:
            return jsonify({"ok": False, "error": "New password and confirmation do not match."}), 400

        try:
            rtdb.patch(
                f"users/{user_record['user_id']}",
                {"password": new_pw, "password_hash": None, "updated_at": _now_iso()},
            )
        except FirebaseError as exc:
            return jsonify({"ok": False, "error": f"Database error: {exc}"}), 502

        return jsonify({"ok": True, "message": "Password changed successfully."}), 200

    @app.route("/api/my-reviews", methods=["GET"])
    def get_my_reviews():
        user_record, auth_err = _get_authenticated_user()
        if auth_err or user_record is None:
            return auth_err  # type: ignore[return-value]

        uid = user_record.get("user_id", "")
        email = str(user_record.get("email", "")).strip().lower()
        try:
            raw_revs = rtdb.get("package_reviews") or {}
            content = _build_content_payload(include_hidden=True)
        except FirebaseError as exc:
            return jsonify({"ok": False, "error": f"Database error: {exc}"}), 502

        pkg_titles: Dict[str, str] = {}
        for sec in ("packages", "split_showcase", "categories"):
            for item in content.get(sec) or []:
                if item.get("id"):
                    pkg_titles[item["id"]] = item.get("title", item["id"])

        mine: List[Dict[str, Any]] = []
        if isinstance(raw_revs, dict):
            for pkg_id, rev_map in raw_revs.items():
                if not isinstance(rev_map, dict):
                    continue
                for rev_id, rev in rev_map.items():
                    if not isinstance(rev, dict):
                        continue
                    r_uid = str(rev.get("user_id", "")).strip()
                    r_email = str(rev.get("user_email", "")).strip().lower()
                    if (uid and r_uid == uid) or (email and r_email == email):
                        item = dict(rev)
                        item.setdefault("id", rev_id)
                        item["package_id"] = pkg_id
                        item["package_title"] = pkg_titles.get(pkg_id, pkg_id)
                        mine.append(item)

        mine.sort(key=lambda r: str(r.get("created_at", "")), reverse=True)
        resp = make_response(jsonify({"ok": True, "reviews": mine}), 200)
        resp.headers["Cache-Control"] = "no-store, max-age=0"
        return resp

    @app.route("/api/my-reviews/<pkg_id>/<review_id>", methods=["DELETE"])
    def delete_my_review(pkg_id: str, review_id: str):
        user_record, auth_err = _get_authenticated_user()
        if auth_err or user_record is None:
            return auth_err  # type: ignore[return-value]

        uid = user_record.get("user_id", "")
        email = str(user_record.get("email", "")).strip().lower()
        try:
            rev = rtdb.get(f"package_reviews/{pkg_id}/{review_id}")
            if not rev or not isinstance(rev, dict):
                return jsonify({"ok": False, "error": "Review not found."}), 404
            r_uid = str(rev.get("user_id", "")).strip()
            r_email = str(rev.get("user_email", "")).strip().lower()
            if (r_uid != uid) and (not email or r_email != email):
                return jsonify({"ok": False, "error": "You can only delete your own reviews."}), 403
            rtdb.delete(f"package_reviews/{pkg_id}/{review_id}")
            reviews_cache.pop(pkg_id, None)
        except FirebaseError as exc:
            return jsonify({"ok": False, "error": f"Database error: {exc}"}), 502

        return jsonify({"ok": True, "deleted_id": review_id}), 200

    @app.route("/api/auth/forgot-password/reset", methods=["POST"])
    def forgot_password_reset():
        """Verify email + date of birth + registered mobile number against Firebase RTDB and update password."""
        payload = request.get_json(silent=True) or {}
        email = str(payload.get("email", "")).strip().lower()
        dob_str = str(payload.get("date_of_birth", "")).strip()
        mobile = _normalize_mobile(str(payload.get("mobile", "")))
        new_password = str(payload.get("new_password", ""))
        confirm_password = str(payload.get("confirm_password", ""))

        if not EMAIL_REGEX.match(email):
            return jsonify({"ok": False, "error": "Please enter a valid registered email address."}), 400
        if not DATE_ISO_REGEX.match(dob_str):
            return jsonify({"ok": False, "error": "Please enter your registered date of birth."}), 400
        if not mobile:
            return jsonify({"ok": False, "error": "Please enter your registered mobile number."}), 400
        if len(new_password) < 6:
            return jsonify({"ok": False, "error": "New password must be at least 6 characters."}), 400
        if new_password != confirm_password:
            return jsonify({"ok": False, "error": "New password and confirm password do not match."}), 400

        user_key = email_to_key(email)
        try:
            user_record = rtdb.get(f"users/{user_key}")
            if not user_record:
                return jsonify({"ok": False, "error": "No account found with that email address."}), 404

            stored_dob = str(user_record.get("date_of_birth", "")).strip()
            stored_mobile = _normalize_mobile(str(user_record.get("mobile", "")))
            dob_matches = bool(stored_dob and hmac.compare_digest(stored_dob, dob_str))
            mobile_matches = bool(
                stored_mobile and (stored_mobile == mobile or stored_mobile[-10:] == mobile[-10:])
            )
            if not dob_matches or not mobile_matches:
                return (
                    jsonify(
                        {
                            "ok": False,
                            "error": (
                                "Date of birth or mobile number does not match our records. "
                                "Please use the Studio Help tab for concierge verification."
                            ),
                        }
                    ),
                    403,
                )

            rtdb.patch(
                f"users/{user_key}",
                {
                    "password": new_password,
                    "password_hash": None,
                    "updated_at": _now_iso(),
                },
            )
        except FirebaseError as exc:
            return jsonify({"ok": False, "error": f"Database error: {exc}"}), 502

        return (
            jsonify(
                {
                    "ok": True,
                    "message": "Your password has been updated. You can now sign in with your new password.",
                }
            ),
            200,
        )

    @app.route("/api/auth/forgot-password/help", methods=["POST"])
    def forgot_password_help():
        """Log a studio password-help ticket in Firebase RTDB when user needs manual support."""
        payload = request.get_json(silent=True) or {}
        email = str(payload.get("email", "")).strip().lower()
        note = str(payload.get("note", "")).strip()

        if not EMAIL_REGEX.match(email):
            return jsonify({"ok": False, "error": "Please enter a valid email address."}), 400

        ticket = {
            "email": email,
            "note": note[:500],
            "status": "pending",
            "created_at": _now_iso(),
        }
        try:
            rtdb.post("password_help_requests", ticket)
        except FirebaseError as exc:
            return jsonify({"ok": False, "error": f"Database error: {exc}"}), 502

        return (
            jsonify(
                {
                    "ok": True,
                    "message": "Support request logged. Our studio concierge will reach out to your email shortly.",
                }
            ),
            201,
        )

    @app.route("/api/newsletter", methods=["POST"])
    def newsletter_subscribe():
        payload = request.get_json(silent=True) or {}
        email = str(payload.get("email", "")).strip().lower()
        if not EMAIL_REGEX.match(email):
            return jsonify({"ok": False, "error": "Please enter a valid email address."}), 400

        key = email_to_key(email)
        try:
            rtdb.put("newsletter_subscribers/" + key, {"email": email, "subscribed_at": _now_iso()})
        except FirebaseError as exc:
            return jsonify({"ok": False, "error": f"Database error: {exc}"}), 502

        return jsonify({"ok": True, "message": "Thank you for subscribing to Aruna's Bridal Bloom."}), 201

    return app


app = create_app()

if __name__ == "__main__":
    port = int(os.environ.get("PORT", "5000"))
    use_reloader = os.environ.get("FLASK_RELOADER", "0") == "1"
    app.run(host="127.0.0.1", port=port, debug=True, use_reloader=use_reloader)
