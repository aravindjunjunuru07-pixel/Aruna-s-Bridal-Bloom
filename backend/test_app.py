"""Comprehensive unit & integration tests for Aruna's Bridal Bloom backend."""

import copy
import io
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(__file__))

from app import create_app
from booking_utils import build_upi_intent_url, is_valid_upi_id, render_qr_svg
from cloudinary_service import CloudinaryError, CloudinaryMediaService
from firebase_db import FirebaseError, FirebaseRTDB


class InMemoryRTDB:
    """In-memory Firebase RTDB double for deterministic offline testing."""

    def __init__(self):
        self.store = {}
        self._counter = 0

    def is_configured(self):
        return True

    def _walk(self, path: str, create: bool = False):
        parts = [p for p in path.strip("/").split("/") if p]
        curr = self.store
        for part in parts[:-1]:
            if part not in curr or not isinstance(curr[part], dict):
                if not create:
                    return None, None
                curr[part] = {}
            curr = curr[part]
        return curr, (parts[-1] if parts else None)

    def get(self, path: str):
        parent, leaf = self._walk(path, create=False)
        if parent is None:
            return None
        if leaf is None:
            return copy.deepcopy(parent)
        return copy.deepcopy(parent.get(leaf))

    def put(self, path: str, data):
        parent, leaf = self._walk(path, create=True)
        if leaf is None:
            self.store = copy.deepcopy(data)
        else:
            parent[leaf] = copy.deepcopy(data)
        return copy.deepcopy(data)

    def post(self, path: str, data):
        self._counter += 1
        key = f"-PushKey{self._counter}"
        parent, leaf = self._walk(path, create=True)
        if leaf not in parent or not isinstance(parent[leaf], dict):
            parent[leaf] = {}
        parent[leaf][key] = copy.deepcopy(data)
        return {"name": key}

    def patch(self, path: str, data):
        existing = self.get(path) or {}
        existing.update(copy.deepcopy(data))
        self.put(path, existing)
        return existing

    def delete(self, path: str):
        parent, leaf = self._walk(path, create=False)
        if parent is not None and leaf is not None and leaf in parent:
            del parent[leaf]
        return None


class MockMediaService:
    """In-memory Cloudinary double tracking uploads and deletions."""

    def __init__(self, configured=True):
        self.configured = configured
        self.counter = 0
        self.deleted_ids = []

    def is_configured(self):
        return self.configured

    def upload_image(self, file_stream, filename, section="general", old_public_id=""):
        if not self.configured:
            raise CloudinaryError("Cloudinary is not configured yet.")
        self.counter += 1
        pid = f"arunas-bridal-bloom/{section}/mock-{self.counter}"
        if old_public_id:
            self.deleted_ids.append(old_public_id)
        return {
            "url": f"https://res.cloudinary.com/demo/image/upload/{pid}.webp",
            "public_id": pid,
            "width": 1200,
            "height": 1500,
            "bytes": 42000,
        }

    def delete_image(self, public_id):
        if public_id and not public_id.startswith("/assets/"):
            self.deleted_ids.append(public_id)
            return True
        return False


class BridalBloomTests(unittest.TestCase):
    ADMIN_USERNAME = "aruna_admin"
    ADMIN_PASSWORD = "AdminSecretTestPassword!"

    def setUp(self):
        self.rtdb = InMemoryRTDB()
        self.rtdb.put("admin", {"username": self.ADMIN_USERNAME, "password": self.ADMIN_PASSWORD})
        self.media = MockMediaService(configured=True)
        self.app = create_app(
            db_client=self.rtdb,
            media_service=self.media,
            session_secret="unit-test-ephemeral-secret",
        )
        self.client = self.app.test_client()

    def _admin_headers(self, client=None):
        target_client = client or self.client
        res = target_client.post(
            "/api/admin/auth/login",
            json={"username": self.ADMIN_USERNAME, "password": self.ADMIN_PASSWORD},
        )
        self.assertEqual(res.status_code, 200, f"Admin login failed: {res.get_json()}")
        token = res.get_json()["token"]
        return {"Authorization": f"Bearer {token}"}

    def _sample_user(self):
        return {
            "first_name": "Ananya",
            "last_name": "Sharma",
            "date_of_birth": "1999-05-14",
            "gender": "female",
            "mobile": "+91 98765 43210",
            "email": "ananya@example.com",
            "skin_tone": "medium",
            "skin_undertone": "warm",
            "address_line": "Flat 302, Lotus Enclave, Road No. 12, Madhapur",
            "landmark": "Near KBR Park Main Gate",
            "city": "Hyderabad",
            "state": "Telangana",
            "pincode": "500034",
            "latitude": 17.4156,
            "longitude": 78.4347,
            "location_accuracy_m": 18,
            "password": "BridePassword123",
            "confirm_password": "BridePassword123",
        }

    def test_health_and_static_pages_contain_no_secrets(self):
        res = self.client.get("/api/health")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.get_json()["status"], "ok")

        secret_values = [
            os.environ.get(k, "").strip()
            for k in ("FIREBASE_ADMIN_SECRET", "CLOUDINARY_API_SECRET", "APP_SESSION_SECRET")
            if os.environ.get(k, "").strip()
        ]

        for route in [
            "/home/index.html",
            "/home/home.js",
            "/package/",
            "/package/package.js",
            "/profile/",
            "/profile/profile.js",
            "/assets/js/app-config.js",
            "/assets/js/session-ui.js",
            "/assets/js/location-picker.js",
            "/assets/js/pwa-install.js",
            "/manifest.webmanifest",
            "/sw.js",
            "/assets/images/icon-192.jpg",
            "/assets/images/icon-192.png",
            "/assets/images/icon-512.png",
            "/admin/",
            "/admin/admin.js",
            "/authentication/login.html",
            "/authentication/register.html",
            "/assets/css/theme.css",
        ]:
            page = self.client.get(route)
            try:
                self.assertEqual(page.status_code, 200, f"Failed route: {route}")
                self.assertNotIn(self.ADMIN_PASSWORD.encode(), page.data)
                for secret_val in secret_values:
                    self.assertNotIn(secret_val.encode(), page.data)
            finally:
                page.close()

    def test_admin_auth_rtdb_login_and_endpoint_protection(self):
        # 1. Unauthenticated access to all admin APIs is rejected (401)
        for method, path in [
            ("GET", "/api/admin/auth/me"),
            ("GET", "/api/admin/content"),
            ("GET", "/api/admin/bookings"),
            ("GET", "/api/admin/users"),
            ("GET", "/api/admin/schedule?date=2027-12-20"),
            ("POST", "/api/admin/items/packages"),
        ]:
            res = self.client.open(path, method=method)
            self.assertEqual(res.status_code, 401, f"Expected 401 on {method} {path}")

        # 2. CORS preflight OPTIONS passes through cleanly for cross-origin hosts (Cloudflare -> Render)
        opt_res = self.client.open("/api/admin/content", method="OPTIONS")
        self.assertIn(opt_res.status_code, (200, 204))

        # 3. Customer session token cannot impersonate admin (401)
        reg = self.client.post("/api/auth/register", json=self._sample_user())
        self.assertEqual(reg.status_code, 201)
        cust_headers = {"Authorization": f"Bearer {reg.get_json()['token']}"}
        self.assertEqual(self.client.get("/api/admin/content", headers=cust_headers).status_code, 401)
        self.assertEqual(self.client.get("/api/admin/bookings", headers=cust_headers).status_code, 401)

        # 4. Wrong credentials / empty credentials fail cleanly
        self.assertEqual(self.client.post("/api/admin/auth/login", json={"username": "", "password": ""}).status_code, 400)
        bad_pw = self.client.post(
            "/api/admin/auth/login",
            json={"username": self.ADMIN_USERNAME, "password": "wrong-password"},
        )
        self.assertEqual(bad_pw.status_code, 401)

        # 5. Missing rtdb/admin returns 503 instead of failing open
        empty_rtdb = InMemoryRTDB()
        unconfigured_app = create_app(
            db_client=empty_rtdb,
            media_service=self.media,
            session_secret="unit-test-ephemeral-secret",
        )
        unconfigured_res = unconfigured_app.test_client().post(
            "/api/admin/auth/login",
            json={"username": self.ADMIN_USERNAME, "password": self.ADMIN_PASSWORD},
        )
        self.assertEqual(unconfigured_res.status_code, 503)

        # 6. Valid RTDB credentials return admin token and unlock CMS APIs
        admin_headers = self._admin_headers()
        me_res = self.client.get("/api/admin/auth/me", headers=admin_headers)
        self.assertEqual(me_res.status_code, 200)
        self.assertEqual(me_res.get_json()["admin"]["username"], self.ADMIN_USERNAME)
        self.assertEqual(self.client.get("/api/admin/content", headers=admin_headers).status_code, 200)

        # 7. Rotating password in RTDB immediately invalidates old admin sessions on /api/admin/auth/me
        self.rtdb.put("admin/password", "RotatedNewAdminPassword!")
        revoked_res = self.client.get("/api/admin/auth/me", headers=admin_headers)
        self.assertEqual(revoked_res.status_code, 401)

    def test_missing_env_credentials_raise_explicit_errors(self):
        unconfigured_db = FirebaseRTDB(base_url="", secret="")
        with self.assertRaises(FirebaseError):
            unconfigured_db.get("site_content")

        unconfigured_media = CloudinaryMediaService(cloud_name="", api_key="", api_secret="")
        self.assertFalse(unconfigured_media.is_configured())
        with self.assertRaises(CloudinaryError):
            unconfigured_media.upload_image(io.BytesIO(b"123"), "look.png")

    def test_register_validation_errors(self):
        bad = self._sample_user()
        bad["confirm_password"] = "Mismatch123"
        res = self.client.post("/api/auth/register", json=bad)
        self.assertEqual(res.status_code, 400)

        bad_tone = self._sample_user()
        bad_tone["skin_tone"] = ""
        res = self.client.post("/api/auth/register", json=bad_tone)
        self.assertEqual(res.status_code, 400)

        bad_dob = self._sample_user()
        bad_dob["date_of_birth"] = "2020-01-01"
        res = self.client.post("/api/auth/register", json=bad_dob)
        self.assertEqual(res.status_code, 400)

        bad_fmt = self._sample_user()
        bad_fmt["date_of_birth"] = "14-05-1999"
        res_fmt = self.client.post("/api/auth/register", json=bad_fmt)
        self.assertEqual(res_fmt.status_code, 400)

        bad_addr = self._sample_user()
        bad_addr["address_line"] = "abc"
        res_addr = self.client.post("/api/auth/register", json=bad_addr)
        self.assertEqual(res_addr.status_code, 400)

        bad_geo = self.client.get("/api/geocode/reverse?lat=invalid&lon=78.4")
        self.assertEqual(bad_geo.status_code, 400)

        formatted_mob = self._sample_user()
        formatted_mob["email"] = "formatted.phone@example.com"
        formatted_mob["mobile"] = "+91 (98490) - 22110"
        ok_mob = self.client.post("/api/auth/register", json=formatted_mob)
        self.assertEqual(ok_mob.status_code, 201)
        self.assertEqual(ok_mob.get_json()["user"]["mobile"], "+919849022110")

    def test_full_auth_with_plaintext_storage_and_sanitized_responses(self):
        # 1. Register
        res = self.client.post("/api/auth/register", json=self._sample_user())
        self.assertEqual(res.status_code, 201)
        data = res.get_json()
        self.assertTrue(data["ok"])
        self.assertNotIn("password", data["user"])
        self.assertNotIn("password_hash", data["user"])

        # Stored in DB in plaintext as requested
        users_in_db = self.rtdb.store.get("users", {})
        stored_user = next(iter(users_in_db.values()))
        self.assertEqual(stored_user["password"], "BridePassword123")

        # 2. Duplicate rejected
        dup = self.client.post("/api/auth/register", json=self._sample_user())
        self.assertEqual(dup.status_code, 409)

        # 3. Wrong password fails
        bad_login = self.client.post(
            "/api/auth/login",
            json={"email": "ananya@example.com", "password": "WrongPassword"},
        )
        self.assertEqual(bad_login.status_code, 401)

        # 4. Valid login succeeds & /api/auth/me works
        good_login = self.client.post(
            "/api/auth/login",
            json={"email": "ananya@example.com", "password": "BridePassword123"},
        )
        self.assertEqual(good_login.status_code, 200)
        token = good_login.get_json()["token"]
        self.assertNotIn("password", good_login.get_json()["user"])

        me = self.client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
        self.assertEqual(me.status_code, 200)
        me_u = me.get_json()["user"]
        self.assertEqual(me_u["first_name"], "Ananya")
        self.assertEqual(me_u["date_of_birth"], "1999-05-14")
        self.assertIn("Lotus Enclave", me_u["full_address"])
        self.assertIn("17.4156,78.4347", me_u["maps_url"])

        # 4b. Edit profile skin tone, details & address via PATCH /api/auth/me
        me_patch = self.client.patch(
            "/api/auth/me",
            headers={"Authorization": f"Bearer {token}"},
            json={
                "first_name": "Ananya",
                "last_name": "Verma",
                "date_of_birth": "1999-05-14",
                "gender": "female",
                "mobile": "+91 98765 43210",
                "skin_tone": "olive",
                "skin_undertone": "neutral",
                "address_line": "Villa 9, Jubilee Hills Colony",
                "landmark": "Opp Film Nagar Club",
                "city": "Hyderabad",
                "state": "Telangana",
                "pincode": "500033",
                "latitude": 17.4312,
                "longitude": 78.4072,
            },
        )
        self.assertEqual(me_patch.status_code, 200)
        patched_u = me_patch.get_json()["user"]
        self.assertEqual(patched_u["skin_tone"], "olive")
        self.assertEqual(patched_u["last_name"], "Verma")
        self.assertIn("Jubilee Hills", patched_u["full_address"])
        self.assertIn("17.4312,78.4072", patched_u["directions_url"])

        # 4c. Change password cleanly via /api/auth/change-password
        bad_cpw = self.client.post(
            "/api/auth/change-password",
            headers={"Authorization": f"Bearer {token}"},
            json={
                "current_password": "WrongPassword",
                "new_password": "ChangedPass123",
                "confirm_password": "ChangedPass123",
            },
        )
        self.assertEqual(bad_cpw.status_code, 403)

        ok_cpw = self.client.post(
            "/api/auth/change-password",
            headers={"Authorization": f"Bearer {token}"},
            json={
                "current_password": "BridePassword123",
                "new_password": "ChangedPass123",
                "confirm_password": "ChangedPass123",
            },
        )
        self.assertEqual(ok_cpw.status_code, 200)

        # 5. Forgot-password reset validates DOB + mobile and updates plain password
        wrong_dob = self.client.post(
            "/api/auth/forgot-password/reset",
            json={
                "email": "ananya@example.com",
                "date_of_birth": "1995-01-01",
                "mobile": "9876543210",
                "new_password": "NewPassword999",
                "confirm_password": "NewPassword999",
            },
        )
        self.assertEqual(wrong_dob.status_code, 403)

        wrong_mobile = self.client.post(
            "/api/auth/forgot-password/reset",
            json={
                "email": "ananya@example.com",
                "date_of_birth": "1999-05-14",
                "mobile": "9999999999",
                "new_password": "NewPassword999",
                "confirm_password": "NewPassword999",
            },
        )
        self.assertEqual(wrong_mobile.status_code, 403)

        reset_ok = self.client.post(
            "/api/auth/forgot-password/reset",
            json={
                "email": "ananya@example.com",
                "date_of_birth": "1999-05-14",
                "mobile": "9876543210",
                "new_password": "NewPassword999",
                "confirm_password": "NewPassword999",
            },
        )
        self.assertEqual(reset_ok.status_code, 200)

        new_try = self.client.post(
            "/api/auth/login",
            json={"email": "ananya@example.com", "password": "NewPassword999"},
        )
        self.assertEqual(new_try.status_code, 200)

    def test_admin_upload_crud_and_public_content_sync(self):
        admin_headers = self._admin_headers()

        # 1. Auto-seed occurs on first content fetch
        pub_res = self.client.get("/api/content")
        self.assertEqual(pub_res.status_code, 200)
        pub_content = pub_res.get_json()["content"]
        self.assertEqual(len(pub_content["packages"]), 12)
        self.assertEqual(len(pub_content["inspired_gallery"]), 6)

        # 2. Upload image to Cloudinary mock
        upload_res = self.client.post(
            "/api/admin/upload",
            headers=admin_headers,
            data={"section": "packages", "file": (io.BytesIO(b"fake-image-bytes"), "editorial.png")},
            content_type="multipart/form-data",
        )
        self.assertEqual(upload_res.status_code, 201)
        upload_data = upload_res.get_json()
        self.assertIn("res.cloudinary.com", upload_data["url"])

        # 3. Create extra package slot
        create_res = self.client.post(
            "/api/admin/items/packages",
            headers=admin_headers,
            json={
                "tab": "airbrush",
                "title": "Custom Editorial Glow",
                "meta": "3 Hrs · Studio Slot",
                "price": "₹16,000",
                "availability": "limited",
                "slots": ["07:00 AM", "02:00 PM"],
                "img_main": {"url": upload_data["url"], "public_id": upload_data["public_id"]},
                "img_alt": {"url": upload_data["url"], "public_id": upload_data["public_id"]},
            },
        )
        self.assertEqual(create_res.status_code, 201)
        created_id = create_res.get_json()["item"]["id"]

        # Cache invalidated immediately; public endpoint returns 13 packages
        pub_after = self.client.get("/api/content").get_json()["content"]
        self.assertEqual(len(pub_after["packages"]), 13)

        # 4. Hide item -> excluded from public /api/content, still visible in /api/admin/content
        patch_res = self.client.patch(
            f"/api/admin/items/packages/{created_id}",
            headers=admin_headers,
            json={"visible": False, "availability": "unavailable"},
        )
        self.assertEqual(patch_res.status_code, 200)
        self.assertEqual(len(self.client.get("/api/content").get_json()["content"]["packages"]), 12)
        self.assertEqual(len(self.client.get("/api/admin/content", headers=admin_headers).get_json()["content"]["packages"]), 13)

        # 5. Delete item -> removes DB record and deletes Cloudinary public_id
        del_res = self.client.delete(f"/api/admin/items/packages/{created_id}", headers=admin_headers)
        self.assertEqual(del_res.status_code, 200)
        self.assertIn(upload_data["public_id"], self.media.deleted_ids)

    def test_mobile_image_focal_point_and_cloudinary_removal(self):
        admin_headers = self._admin_headers()

        # Seed defaults
        self.client.get("/api/content")

        # Save mobile_image and focal_point on hero-1
        mob_pid = "arunas-bridal-bloom/hero_slides/mobile-1"
        patch_hero = self.client.patch(
            "/api/admin/items/hero_slides/hero-1",
            headers=admin_headers,
            json={
                "focal_point": "center top",
                "mobile_image": {"url": f"https://res.cloudinary.com/demo/image/upload/{mob_pid}.webp", "public_id": mob_pid},
            },
        )
        self.assertEqual(patch_hero.status_code, 200)
        hero1 = patch_hero.get_json()["item"]
        self.assertEqual(hero1["focal_point"], "center top")
        self.assertEqual(hero1["mobile_image"]["public_id"], mob_pid)

        # Clear mobile_image -> must trigger Cloudinary delete of mob_pid
        clear_hero = self.client.patch(
            "/api/admin/items/hero_slides/hero-1",
            headers=admin_headers,
            json={"mobile_image": {"url": "", "public_id": ""}},
        )
        self.assertEqual(clear_hero.status_code, 200)
        self.assertIn(mob_pid, self.media.deleted_ids)

        # Lookbook mobile_image save + clear deletes from Cloudinary
        lb_pid = "arunas-bridal-bloom/lookbook/mob-lb"
        save_lb = self.client.patch(
            "/api/admin/lookbook",
            headers=admin_headers,
            json={
                "focal_point": "70% center",
                "mobile_image": {"url": f"https://res.cloudinary.com/demo/image/upload/{lb_pid}.webp", "public_id": lb_pid},
            },
        )
        self.assertEqual(save_lb.status_code, 200)
        clear_lb = self.client.patch(
            "/api/admin/lookbook",
            headers=admin_headers,
            json={"mobile_image": {"url": "", "public_id": ""}},
        )
        self.assertEqual(clear_lb.status_code, 200)
        self.assertIn(lb_pid, self.media.deleted_ids)

        # Direct draft media deletion endpoint
        draft_pid = "arunas-bridal-bloom/packages/draft-1"
        del_media = self.client.post("/api/admin/media/delete", headers=admin_headers, json={"public_id": draft_pid})
        self.assertEqual(del_media.status_code, 200)
        self.assertIn(draft_pid, self.media.deleted_ids)

    def test_testimonials_image_persistence_validation_and_cleanup(self):
        admin_headers = self._admin_headers()
        self.client.get("/api/content")

        up_portrait = self.client.post(
            "/api/admin/upload",
            headers=admin_headers,
            data={"section": "testimonials", "file": (io.BytesIO(b"bride-portrait"), "bride.webp")},
            content_type="multipart/form-data",
        ).get_json()
        up_thumb = self.client.post(
            "/api/admin/upload",
            headers=admin_headers,
            data={"section": "testimonials", "file": (io.BytesIO(b"pkg-thumb"), "thumb.webp")},
            content_type="multipart/form-data",
        ).get_json()

        create_res = self.client.post(
            "/api/admin/items/testimonials",
            headers=admin_headers,
            json={
                "author": "Ananya Rao",
                "location": "Verified Bride · Hyderabad",
                "stars": 5,
                "headline": "Flawless finish all evening",
                "quote": "Zero creasing and luminous under flash.",
                "linked_package": "Muhurtham Luminous Bridal",
                "price": "₹18,500",
                "portrait_image": {"url": up_portrait["url"], "public_id": up_portrait["public_id"]},
                "linked_thumb": {"url": up_thumb["url"], "public_id": up_thumb["public_id"]},
            },
        )
        self.assertEqual(create_res.status_code, 201)
        tid = create_res.get_json()["item"]["id"]

        # Public content endpoint returns the uploaded Cloudinary URLs immediately
        pub_tests = self.client.get("/api/content").get_json()["content"]["testimonials"]
        created_pub = next((t for t in pub_tests if t["id"] == tid), None)
        self.assertIsNotNone(created_pub)
        self.assertEqual(created_pub["portrait_image"]["url"], up_portrait["url"])
        self.assertEqual(created_pub["linked_thumb"]["url"], up_thumb["url"])

        # Invalid image URL is rejected cleanly with 400
        bad_img = self.client.patch(
            f"/api/admin/items/testimonials/{tid}",
            headers=admin_headers,
            json={"portrait_image": {"url": "inbox-icon-color-512.jpeg", "public_id": ""}},
        )
        self.assertEqual(bad_img.status_code, 400)

        # Replacing portrait cleans up previous Cloudinary asset
        up_portrait_2 = self.client.post(
            "/api/admin/upload",
            headers=admin_headers,
            data={"section": "testimonials", "file": (io.BytesIO(b"bride-portrait-2"), "bride2.webp")},
            content_type="multipart/form-data",
        ).get_json()
        patch_ok = self.client.patch(
            f"/api/admin/items/testimonials/{tid}",
            headers=admin_headers,
            json={"portrait_image": {"url": up_portrait_2["url"], "public_id": up_portrait_2["public_id"]}},
        )
        self.assertEqual(patch_ok.status_code, 200)
        self.assertIn(up_portrait["public_id"], self.media.deleted_ids)

        # Deleting testimonial removes both remaining Cloudinary assets
        del_res = self.client.delete(f"/api/admin/items/testimonials/{tid}", headers=admin_headers)
        self.assertEqual(del_res.status_code, 200)
        self.assertIn(up_portrait_2["public_id"], self.media.deleted_ids)
        self.assertIn(up_thumb["public_id"], self.media.deleted_ids)

    def test_package_detail_gallery_and_reviews(self):
        admin_headers = self._admin_headers()

        # 1. Detail page API returns package, all_images, starter reviews, and related
        detail = self.client.get("/api/packages/pkg-airbrush-2")
        self.assertEqual(detail.status_code, 200)
        payload = detail.get_json()
        self.assertEqual(payload["package"]["title"], "HD Glass-Skin Editorial")
        self.assertGreaterEqual(len(payload["package"]["all_images"]), 2)
        self.assertGreaterEqual(payload["rating_summary"]["count"], 2)
        self.assertEqual(len(payload["related"]), 4)

        # 2. Split showcase title lookup resolves cleanly
        split_res = self.client.get("/api/packages/Morning%20Muhurtham%20Suite")
        self.assertEqual(split_res.status_code, 200)
        self.assertEqual(split_res.get_json()["package"]["title"], "Morning Muhurtham Suite")

        # 3. Updating and removing gallery_images triggers Cloudinary cleanup
        gal_pid = "arunas-bridal-bloom/packages/extra-gal-1"
        add_gal = self.client.patch(
            "/api/admin/items/packages/pkg-airbrush-2",
            headers=admin_headers,
            json={"gallery_images": [{"url": f"https://res.cloudinary.com/demo/image/upload/{gal_pid}.webp", "public_id": gal_pid}]},
        )
        self.assertEqual(add_gal.status_code, 200)

        rm_gal = self.client.patch(
            "/api/admin/items/packages/pkg-airbrush-2",
            headers=admin_headers,
            json={"gallery_images": []},
        )
        self.assertEqual(rm_gal.status_code, 200)
        self.assertIn(gal_pid, self.media.deleted_ids)

        # 4. Submitting a client review updates count & average, and admin delete removes it
        post_rev = self.client.post(
            "/api/packages/pkg-airbrush-2/reviews",
            json={
                "author": "Priya Nair",
                "location": "Verified Bride · Kochi",
                "skin_tone": "Medium Warm",
                "stars": 4,
                "headline": "Glowing finish in natural daylight",
                "quote": "Held up beautifully from morning rituals through afternoon portraits.",
            },
        )
        self.assertEqual(post_rev.status_code, 201)
        rev_data = post_rev.get_json()
        new_rev_id = rev_data["review"]["id"]
        self.assertEqual(rev_data["rating_summary"]["count"], 3)
        self.assertEqual(rev_data["rating_summary"]["average"], 4.7)

        del_rev = self.client.delete(f"/api/admin/packages/pkg-airbrush-2/reviews/{new_rev_id}", headers=admin_headers)
        self.assertEqual(del_rev.status_code, 200)
        self.assertEqual(del_rev.get_json()["rating_summary"]["count"], 2)

        # 5. Admin Detail Page global settings update & propagate to /api/packages/<id>
        dp_res = self.client.patch(
            "/api/admin/detail-page",
            headers=admin_headers,
            json={
                "inclusions_heading": "Included Bridal Rituals",
                "venue_options": ["Hyderabad Studio", "Destination Venue"],
                "book_cta_label": "Book This Look",
                "allow_reviews": False,
            },
        )
        self.assertEqual(dp_res.status_code, 200)
        detail_after = self.client.get("/api/packages/pkg-airbrush-2").get_json()
        self.assertEqual(detail_after["detail_page_meta"]["inclusions_heading"], "Included Bridal Rituals")
        self.assertEqual(detail_after["detail_page_meta"]["venue_options"], ["Hyderabad Studio", "Destination Venue"])
        self.assertFalse(detail_after["detail_page_meta"]["allow_reviews"])

        # 6. Split Showcase supports detail fields & gallery_images cleanup
        split_pid = "arunas-bridal-bloom/split_showcase/extra-1"
        split_patch = self.client.patch(
            "/api/admin/items/split_showcase/split-1",
            headers=admin_headers,
            json={
                "description": "Custom morning muhurtham artistry description.",
                "inclusions": ["Skin Prep", "Temple Hair"],
                "gallery_images": [{"url": f"https://res.cloudinary.com/demo/image/upload/{split_pid}.webp", "public_id": split_pid}],
            },
        )
        self.assertEqual(split_patch.status_code, 200)
        split_detail = self.client.get("/api/packages/Morning%20Muhurtham%20Suite").get_json()
        self.assertEqual(split_detail["package"]["description"], "Custom morning muhurtham artistry description.")
        self.assertEqual(split_detail["package"]["inclusions"], ["Skin Prep", "Temple Hair"])
        self.assertTrue(any(img["public_id"] == split_pid for img in split_detail["package"]["all_images"]))

    def test_upload_returns_503_when_cloudinary_unconfigured(self):
        rtdb_no_cloud = InMemoryRTDB()
        rtdb_no_cloud.put("admin", {"username": self.ADMIN_USERNAME, "password": self.ADMIN_PASSWORD})
        app_no_cloud = create_app(
            db_client=rtdb_no_cloud,
            media_service=MockMediaService(configured=False),
            session_secret="test-secret",
        )
        client = app_no_cloud.test_client()
        admin_headers = self._admin_headers(client)
        res = client.post(
            "/api/admin/upload",
            headers=admin_headers,
            data={"section": "packages", "file": (io.BytesIO(b"123"), "look.png")},
            content_type="multipart/form-data",
        )
        self.assertEqual(res.status_code, 503)

    def test_booking_concierge_help_and_newsletter(self):
        # Register & get auth token
        reg = self.client.post("/api/auth/register", json=self._sample_user())
        self.assertEqual(reg.status_code, 201)
        token = reg.get_json()["token"]
        headers = {"Authorization": f"Bearer {token}"}

        # 1. Unauthenticated booking is rejected (401)
        unauth = self.client.post(
            "/api/bookings",
            json={
                "package_id": "pkg-bridal-1",
                "date": "2027-12-20",
                "time_slot": "06:30 AM",
                "transaction_id": "432198765432",
                "accepted_non_refundable": True,
            },
        )
        self.assertEqual(unauth.status_code, 401)

        # 2. Missing non-refundable agreement or bad UTR returns 400
        bad_nonref = self.client.post(
            "/api/bookings",
            headers=headers,
            json={
                "package_id": "pkg-bridal-1",
                "date": "2027-12-20",
                "time_slot": "06:30 AM",
                "transaction_id": "432198765432",
                "accepted_non_refundable": False,
            },
        )
        self.assertEqual(bad_nonref.status_code, 400)

        bad_utr = self.client.post(
            "/api/bookings",
            headers=headers,
            json={
                "package_id": "pkg-bridal-1",
                "date": "2027-12-20",
                "time_slot": "06:30 AM",
                "transaction_id": "ab",
                "accepted_non_refundable": True,
            },
        )
        self.assertEqual(bad_utr.status_code, 400)

        # 3. Valid 20% advance booking locks [06:30 AM - 10:00 AM] (210 mins)
        book_res = self.client.post(
            "/api/bookings",
            headers=headers,
            json={
                "package_id": "pkg-bridal-1",
                "venue": "At Your Home / Doorstep",
                "date": "2027-12-20",
                "time_slot": "06:30 AM",
                "client_phone": "9876543210",
                "transaction_id": "UPI432198765432",
                "accepted_non_refundable": True,
            },
        )
        self.assertEqual(book_res.status_code, 201)
        bk_json = book_res.get_json()
        bk1_id = bk_json["booking_id"]
        self.assertEqual(bk_json["booking"]["total_amount"], 18500)
        self.assertEqual(bk_json["booking"]["advance_amount"], 3700)
        self.assertEqual(bk_json["booking"]["balance_amount"], 14800)
        self.assertEqual(bk_json["booking"]["status"], "pending_verification")

        # 4. Duplicate UTR rejected & Single-Artist 10-min buffer blocks 10:00 AM across packages
        avail_res = self.client.get("/api/bookings/availability?date=2027-12-20&package_id=pkg-bridal-2")
        self.assertEqual(avail_res.status_code, 200)
        avail_data = avail_res.get_json()
        self.assertFalse(avail_data["slot_states"]["06:30 AM"]["available"])
        self.assertFalse(avail_data["slot_states"]["10:00 AM"]["available"])
        self.assertTrue(avail_data["slot_states"]["03:30 PM"]["available"])

        overlap_res = self.client.post(
            "/api/bookings",
            headers=headers,
            json={
                "package_id": "pkg-party-3",
                "date": "2027-12-20",
                "time_slot": "08:00 AM",
                "transaction_id": "UPI998877665544",
                "accepted_non_refundable": True,
            },
        )
        self.assertEqual(overlap_res.status_code, 409)

        # Exactly after 10-min buffer (10:10 AM) is allowed
        post_buf = self.client.post(
            "/api/bookings",
            headers=headers,
            json={
                "package_id": "pkg-party-3",
                "date": "2027-12-20",
                "time_slot": "10:10 AM",
                "transaction_id": "UPI556677889900",
                "accepted_non_refundable": True,
            },
        )
        self.assertEqual(post_buf.status_code, 201)
        bk2_id = post_buf.get_json()["booking_id"]

        # 5. Customer My Bookings & Admin Bookings workflow
        admin_headers = self._admin_headers()
        my_bks = self.client.get("/api/my-bookings", headers=headers)
        self.assertEqual(my_bks.status_code, 200)
        self.assertEqual(len(my_bks.get_json()["bookings"]), 2)

        admin_list = self.client.get("/api/admin/bookings", headers=admin_headers)
        self.assertEqual(admin_list.status_code, 200)
        admin_bks = admin_list.get_json()["bookings"]
        self.assertEqual(admin_list.get_json()["stats"]["pending_verification"], 2)
        self.assertEqual(admin_bks[0]["user_profile"]["date_of_birth"], "1999-05-14")
        self.assertEqual(admin_bks[0]["user_profile"]["skin_tone"], "medium")
        self.assertIn("Lotus Enclave", admin_bks[0]["service_address"])
        self.assertIn("google.com/maps", admin_bks[0]["directions_url"])

        # Admin confirms bk1 -> 20% advance verified, then completes -> 80% paid offline
        conf_res = self.client.patch(
            f"/api/admin/bookings/{bk1_id}",
            headers=admin_headers,
            json={"status": "confirmed", "admin_note": "Verified in SBI bank statement"},
        )
        self.assertEqual(conf_res.status_code, 200)
        self.assertEqual(conf_res.get_json()["booking"]["advance_payment_status"], "verified")

        comp_res = self.client.patch(
            f"/api/admin/bookings/{bk1_id}",
            headers=admin_headers,
            json={"status": "completed"},
        )
        self.assertEqual(comp_res.status_code, 200)
        self.assertEqual(comp_res.get_json()["booking"]["balance_payment_status"], "paid_offline")

        # Admin rejects bk2 -> automatically releases 10:10 AM slot
        fail_res = self.client.patch(
            f"/api/admin/bookings/{bk2_id}",
            headers=admin_headers,
            json={"status": "failed", "admin_note": "UTR not found"},
        )
        self.assertEqual(fail_res.status_code, 200)
        reavail = self.client.get("/api/bookings/availability?date=2027-12-20&package_id=pkg-party-3").get_json()
        self.assertTrue(reavail["slot_states"]["11:30 AM"]["available"])

        # 6. QR SVG endpoint (with xmlns for <img src>) & Booking Settings URL validation + Cloudinary cleanup
        qr_res = self.client.get("/api/bookings/qr.svg?amount=3700")
        try:
            self.assertEqual(qr_res.status_code, 200)
            self.assertIn("image/svg+xml", qr_res.content_type)
            self.assertIn(b"<svg", qr_res.data)
            self.assertIn(b'xmlns="http://www.w3.org/2000/svg"', qr_res.data)
        finally:
            qr_res.close()

        bad_qr_patch = self.client.patch(
            "/api/admin/booking-settings",
            headers=admin_headers,
            json={"qr_image": {"url": "Arunateddy@ybl", "public_id": ""}},
        )
        self.assertEqual(bad_qr_patch.status_code, 400)

        bad_vpa_patch = self.client.patch(
            "/api/admin/booking-settings",
            headers=admin_headers,
            json={"upi_id": "invalid-upi-without-handle"},
        )
        self.assertEqual(bad_vpa_patch.status_code, 400)
        self.assertTrue(is_valid_upi_id("Arunateddy@ybl"))
        self.assertFalse(is_valid_upi_id("Arunateddy"))

        # Verify NPCI URI formatting (2 decimals, %20 spaces, zero apostrophes)
        npci_uri = build_upi_intent_url("Arunateddy@ybl", "Aruna's Bridal Bloom", 3700, "Bridal Makeup 2026")
        self.assertEqual(
            npci_uri,
            "upi://pay?pa=Arunateddy@ybl&pn=Arunas%20Bridal%20Bloom&cu=INR&am=3700.00&tn=Bridal%20Makeup%202026",
        )

        # Unrecognized package with spoofed price is rejected (400)
        spoof_pkg = self.client.post(
            "/api/bookings",
            headers=headers,
            json={
                "package_id": "nonexistent-pkg-999",
                "package_name": "Spoofed Package",
                "price": "₹1",
                "date": "2027-12-22",
                "time_slot": "10:00 AM",
                "transaction_id": "UPISPOOF0001",
                "accepted_non_refundable": True,
            },
        )
        self.assertEqual(spoof_pkg.status_code, 400)

        qr_pid = "arunas-bridal-bloom/qr_codes/mock-qr-1"
        bs_patch = self.client.patch(
            "/api/admin/booking-settings",
            headers=admin_headers,
            json={
                "upi_id": "studio.aruna@okicici",
                "advance_percent": 20,
                "buffer_minutes": 10,
                "qr_image": {"url": f"https://res.cloudinary.com/demo/image/upload/{qr_pid}.webp", "public_id": qr_pid},
            },
        )
        self.assertEqual(bs_patch.status_code, 200)

        # Checkout QR ignores attacker upi_id and tampered amount=1 when package_id is resolved server-side
        tampered_qr = self.client.get(
            "/api/bookings/qr.svg?package_id=pkg-bridal-1&upi_id=attacker@ybl&amount=1&note=Advance"
        )
        expected_qr = render_qr_svg(
            build_upi_intent_url("studio.aruna@okicici", "Arunas Bridal Bloom", 3700, "Advance")
        ).encode("utf-8")
        try:
            self.assertEqual(tampered_qr.status_code, 200)
            self.assertEqual(tampered_qr.data, expected_qr)
        finally:
            tampered_qr.close()

        # Admin preview mode with invalid VPA is rejected
        bad_prev = self.client.get("/api/bookings/qr.svg?preview=1&upi_id=badvpa&amount=1")
        self.assertEqual(bad_prev.status_code, 400)

        bs_clear = self.client.patch(
            "/api/admin/booking-settings",
            headers=admin_headers,
            json={"qr_image": {"url": "", "public_id": ""}, "test_qr_amount": 5},
        )
        self.assertEqual(bs_clear.status_code, 200)
        self.assertIn(qr_pid, self.media.deleted_ids)
        self.assertEqual(bs_clear.get_json()["booking_settings"]["test_qr_amount"], 5)

        test_override_bk = self.client.post(
            "/api/bookings",
            headers=headers,
            json={
                "package_id": "pkg-party-2",
                "date": "2027-12-21",
                "time_slot": "10:00 AM",
                "transaction_id": "UPITEST00005",
                "accepted_non_refundable": True,
            },
        )
        self.assertEqual(test_override_bk.status_code, 201)
        self.assertEqual(test_override_bk.get_json()["booking"]["advance_amount"], 5)
        self.client.patch("/api/admin/booking-settings", headers=admin_headers, json={"test_qr_amount": 0})

        # 6b. Admin Users directory & Slot Schedule + Manual Slot Assignment
        users_res = self.client.get("/api/admin/users", headers=admin_headers)
        self.assertEqual(users_res.status_code, 200)
        users_payload = users_res.get_json()["users"]
        self.assertEqual(len(users_payload), 1)
        self.assertNotIn("password", users_payload[0])
        self.assertNotIn("password_hash", users_payload[0])
        self.assertEqual(users_payload[0]["bookings_count"], 3)
        self.assertEqual(users_payload[0]["advance_verified_rupees"], 3700)

        sched_res = self.client.get("/api/admin/schedule?date=2027-12-20", headers=admin_headers)
        self.assertEqual(sched_res.status_code, 200)
        sched_json = sched_res.get_json()
        self.assertEqual(len(sched_json["timeline_bookings"]), 2)
        bridal1_matrix = next(p for p in sched_json["package_matrix"] if p["id"] == "pkg-bridal-1")
        slot_0630 = next(s for s in bridal1_matrix["slots"] if s["time_slot"] == "06:30 AM")
        slot_0330 = next(s for s in bridal1_matrix["slots"] if s["time_slot"] == "03:30 PM")
        self.assertFalse(slot_0630["available"])
        self.assertEqual(slot_0630["occupied_by"]["client_name"], "Ananya Sharma")
        self.assertTrue(slot_0330["available"])

        manual_ok = self.client.post(
            "/api/admin/bookings/manual",
            headers=admin_headers,
            json={
                "user_id": users_payload[0]["user_id"],
                "package_id": "pkg-party-1",
                "date": "2027-12-20",
                "time_slot": "03:30 PM",
                "status": "confirmed",
            },
        )
        self.assertEqual(manual_ok.status_code, 201)

        manual_conflict = self.client.post(
            "/api/admin/bookings/manual",
            headers=admin_headers,
            json={
                "package_id": "pkg-party-2",
                "date": "2027-12-20",
                "time_slot": "04:00 PM",
                "client_name": "Walkin Guest",
            },
        )
        self.assertEqual(manual_conflict.status_code, 409)

        # 7. Authenticated reviews (/api/my-reviews + Admin reviews_count), Concierge help & newsletter
        rev_post = self.client.post(
            "/api/packages/pkg-bridal-1/reviews",
            headers=headers,
            json={
                "author": "Ananya Sharma",
                "skin_tone": "Medium · Warm",
                "stars": 5,
                "headline": "Lasted 14 hours",
                "quote": "Flawless radiant finish!",
            },
        )
        self.assertEqual(rev_post.status_code, 201)

        my_revs = self.client.get("/api/my-reviews", headers=headers)
        self.assertEqual(my_revs.status_code, 200)
        rev_items = my_revs.get_json()["reviews"]
        self.assertEqual(len(rev_items), 1)
        rev_id = rev_items[0]["id"]

        users_with_rev = self.client.get("/api/admin/users", headers=admin_headers).get_json()["users"]
        self.assertEqual(users_with_rev[0]["reviews_count"], 1)

        del_rev = self.client.delete(f"/api/my-reviews/pkg-bridal-1/{rev_id}", headers=headers)
        self.assertEqual(del_rev.status_code, 200)
        self.assertEqual(len(self.client.get("/api/my-reviews", headers=headers).get_json()["reviews"]), 0)

        help_res = self.client.post(
            "/api/auth/forgot-password/help",
            json={"email": "bride@example.com", "note": "Need number update"},
        )
        self.assertEqual(help_res.status_code, 201)

        news_res = self.client.post(
            "/api/newsletter",
            json={"email": "bride@example.com"},
        )
        self.assertEqual(news_res.status_code, 201)


if __name__ == "__main__":
    unittest.main(verbosity=2)
