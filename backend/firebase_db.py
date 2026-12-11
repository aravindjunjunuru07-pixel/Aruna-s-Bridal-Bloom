"""Firebase Realtime Database REST client for Aruna's Bridal Bloom.

All credentials are loaded strictly from environment variables (.env locally).
Zero secrets or URLs are hardcoded in source files.
"""

import base64
import hashlib
import os
from typing import Any, Dict, Optional

from dotenv import load_dotenv
import requests

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
load_dotenv(os.path.join(BASE_DIR, ".env"), override=False)

REQUEST_TIMEOUT = 12


class FirebaseError(Exception):
    """Raised when Firebase Realtime Database returns an error or is misconfigured."""


def email_to_key(email: str) -> str:
    """Convert an email address into a valid, deterministic Firebase RTDB key."""
    normalized = email.strip().lower()
    digest = hashlib.sha256(normalized.encode("utf-8")).hexdigest()[:24]
    safe_prefix = base64.urlsafe_b64encode(normalized.encode("utf-8")).decode("ascii").rstrip("=")
    return f"{safe_prefix[:24]}_{digest[:10]}"


class FirebaseRTDB:
    """Lightweight REST wrapper for Firebase Realtime Database using env credentials."""

    def __init__(self, base_url: Optional[str] = None, secret: Optional[str] = None) -> None:
        raw_url = base_url if base_url is not None else os.environ.get("FIREBASE_RTDB_URL", "")
        raw_secret = secret if secret is not None else os.environ.get("FIREBASE_ADMIN_SECRET", "")
        self.base_url = raw_url.strip().rstrip("/")
        self.secret = raw_secret.strip()
        self.session = requests.Session()

    def is_configured(self) -> bool:
        return bool(self.base_url and self.secret)

    def _url(self, path: str) -> str:
        clean_path = path.strip("/")
        return f"{self.base_url}/{clean_path}.json" if clean_path else f"{self.base_url}/.json"

    def _request(self, method: str, path: str, data: Optional[Any] = None) -> Any:
        if not self.is_configured():
            raise FirebaseError(
                "Firebase RTDB is not configured. Set FIREBASE_RTDB_URL and FIREBASE_ADMIN_SECRET in .env."
            )

        try:
            response = self.session.request(
                method=method,
                url=self._url(path),
                params={"auth": self.secret},
                json=data,
                timeout=REQUEST_TIMEOUT,
            )
        except requests.RequestException as exc:
            raise FirebaseError(f"Unable to reach Firebase RTDB: {exc}") from exc

        if not response.ok:
            raise FirebaseError(
                f"Firebase RTDB {method} {path} failed ({response.status_code}): {response.text}"
            )
        return response.json()

    def get(self, path: str) -> Any:
        return self._request("GET", path)

    def put(self, path: str, data: Any) -> Any:
        return self._request("PUT", path, data=data)

    def post(self, path: str, data: Any) -> Any:
        return self._request("POST", path, data=data)

    def patch(self, path: str, data: Dict[str, Any]) -> Any:
        return self._request("PATCH", path, data=data)

    def delete(self, path: str) -> Any:
        return self._request("DELETE", path)
