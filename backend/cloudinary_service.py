"""Cloudinary media upload and deletion helper optimized for free-tier usage.

Credentials are read strictly from environment variables (.env locally):
  - CLOUDINARY_CLOUD_NAME
  - CLOUDINARY_API_KEY
  - CLOUDINARY_API_SECRET

Free-tier optimization strategy:
  1. Applies incoming upload optimization (max 1600x2000 limit + auto:good + webp)
     so a single compact asset is stored without generating dozens of derived transforms.
  2. Returns one reusable secure_url per uploaded asset (browser + CDN cached across sections).
  3. Automatically destroys old Cloudinary public_ids when images are replaced or deleted.
"""

import os
import re
from typing import Any, Dict, Optional, Tuple

import cloudinary
import cloudinary.uploader
from dotenv import dotenv_values, load_dotenv

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
ENV_PATH = os.path.join(BASE_DIR, ".env")
load_dotenv(ENV_PATH, override=False)

ALLOWED_EXTENSIONS = {"png", "jpg", "jpeg", "webp", "avif"}
MAX_UPLOAD_BYTES = 8 * 1024 * 1024  # 8 MB raw cap before incoming optimization
SAFE_FOLDER_RE = re.compile(r"^[a-z0-9_-]+$")


class CloudinaryError(Exception):
    """Raised when Cloudinary is misconfigured or an upload/delete fails."""


class CloudinaryMediaService:
    """Server-side wrapper around Cloudinary uploader API."""

    def __init__(
        self,
        cloud_name: Optional[str] = None,
        api_key: Optional[str] = None,
        api_secret: Optional[str] = None,
    ) -> None:
        self._explicit_cloud_name = cloud_name
        self._explicit_api_key = api_key
        self._explicit_api_secret = api_secret

    def _get_credentials(self) -> Tuple[str, str, str]:
        env_file = dotenv_values(ENV_PATH) if os.path.exists(ENV_PATH) else {}
        cn = (
            self._explicit_cloud_name
            if self._explicit_cloud_name is not None
            else (env_file.get("CLOUDINARY_CLOUD_NAME") or os.environ.get("CLOUDINARY_CLOUD_NAME") or "")
        ).strip()
        ak = (
            self._explicit_api_key
            if self._explicit_api_key is not None
            else (env_file.get("CLOUDINARY_API_KEY") or os.environ.get("CLOUDINARY_API_KEY") or "")
        ).strip()
        sec = (
            self._explicit_api_secret
            if self._explicit_api_secret is not None
            else (env_file.get("CLOUDINARY_API_SECRET") or os.environ.get("CLOUDINARY_API_SECRET") or "")
        ).strip()
        return cn, ak, sec

    def is_configured(self) -> bool:
        cn, ak, sec = self._get_credentials()
        return bool(cn and ak and sec)

    def _configure(self) -> None:
        cn, ak, sec = self._get_credentials()
        if not (cn and ak and sec):
            raise CloudinaryError(
                "Cloudinary is not configured yet. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, "
                "and CLOUDINARY_API_SECRET to your .env file."
            )
        if not re.match(r"^[a-zA-Z0-9_-]+$", cn):
            raise CloudinaryError(
                f"Invalid CLOUDINARY_CLOUD_NAME '{cn}' in .env: Cloud Name cannot contain spaces. "
                "Copy the exact Cloud Name (e.g. dxxxxxxx) from Cloudinary Dashboard -> Product Environment Credentials."
            )
        cloudinary.config(
            cloud_name=cn,
            api_key=ak,
            api_secret=sec,
            secure=True,
        )

    def validate_upload(self, filename: str, file_bytes: bytes) -> None:
        ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
        if ext not in ALLOWED_EXTENSIONS:
            allowed = ", ".join(sorted(ALLOWED_EXTENSIONS))
            raise CloudinaryError(f"Unsupported image format. Please upload one of: {allowed}.")
        if not file_bytes:
            raise CloudinaryError("Uploaded image file is empty.")
        if len(file_bytes) > MAX_UPLOAD_BYTES:
            raise CloudinaryError("Image exceeds the 8 MB limit. Please choose a smaller file.")

    def upload_image(
        self,
        file_stream: Any,
        filename: str,
        section: str = "general",
        old_public_id: str = "",
    ) -> Dict[str, Any]:
        """Upload an image to Cloudinary and optionally delete the replaced asset."""
        self._configure()

        file_stream.seek(0)
        raw_bytes = file_stream.read()
        self.validate_upload(filename, raw_bytes)
        file_stream.seek(0)

        clean_section = section.strip().lower()
        if not SAFE_FOLDER_RE.match(clean_section):
            clean_section = "general"

        try:
            result = cloudinary.uploader.upload(
                file_stream,
                folder=f"arunas-bridal-bloom/{clean_section}",
                resource_type="image",
                unique_filename=True,
                overwrite=False,
                format="webp",
                # Incoming optimization reduces storage + bandwidth in a single asset
                transformation=[
                    {
                        "width": 1600,
                        "height": 2000,
                        "crop": "limit",
                        "quality": "auto:good",
                    }
                ],
            )
        except Exception as exc:
            raise CloudinaryError(f"Cloudinary upload failed: {exc}") from exc

        old_id = (old_public_id or "").strip()
        new_id = str(result.get("public_id", "")).strip()
        if old_id and old_id != new_id:
            self.delete_image(old_id)

        return {
            "url": result.get("secure_url", ""),
            "public_id": new_id,
            "width": result.get("width"),
            "height": result.get("height"),
            "bytes": result.get("bytes"),
        }

    def delete_image(self, public_id: str) -> bool:
        """Delete an asset from Cloudinary by public_id (ignores local fallback assets)."""
        clean_id = (public_id or "").strip()
        if not clean_id or clean_id.startswith("../") or clean_id.startswith("/assets/"):
            return False
        if not self.is_configured():
            return False

        self._configure()
        try:
            res = cloudinary.uploader.destroy(clean_id, resource_type="image", invalidate=True)
            return res.get("result") in {"ok", "not found"}
        except Exception:
            return False
