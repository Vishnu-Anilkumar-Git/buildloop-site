"""Signed preview links: creation, scope and expiry."""

from __future__ import annotations

from django.test import override_settings

from content import preview

from .base import ApiTestCase


class PreviewTests(ApiTestCase):
    def setUp(self):
        super().setUp()
        self.seed()

    def test_token_endpoint_requires_staff(self):
        self.as_anonymous()
        response = self.client.post("/api/v1/admin/preview-token/", {}, format="json")
        self.assertIn(response.status_code, (401, 403))

    def test_token_endpoint_returns_a_short_lived_url(self):
        response = self.client.post("/api/v1/admin/preview-token/", {}, format="json")
        self.assertEqual(response.status_code, 200, response.content)
        body = response.json()
        self.assertTrue(body["token"])
        self.assertEqual(body["expires_in"], 900)
        self.assertIn("?preview=", body["preview_url"])

    def test_preview_includes_disabled_sections_marked_disabled(self):
        self.client.patch(f"/api/v1/admin/sections/{self.section('services').pk}/", {"enabled": False}, format="json")
        token = self.client.post("/api/v1/admin/preview-token/", {}, format="json").json()["token"]

        public = self.payload()
        self.assertIsNone(self.section_payload(public, "services"))

        preview_payload = self.payload(preview_token=token)
        self.assertTrue(preview_payload["preview"])
        services = self.section_payload(preview_payload, "services")
        self.assertIsNotNone(services)
        self.assertFalse(services["enabled"])
        self.assertTrue(services["disabled"])
        self.assertEqual(len(services["items"]), 4)

    def test_invalid_token_is_rejected_rather_than_silently_ignored(self):
        response = self.client.get("/api/v1/site/?preview=not-a-real-token")
        self.assertEqual(response.status_code, 403)
        self.assertIn("expired", response.json()["error"])

    @override_settings(PREVIEW_TOKEN_TTL=-1)
    def test_expired_token_is_rejected(self):
        token = self.client.post("/api/v1/admin/preview-token/", {}, format="json").json()["token"]
        self.assertFalse(preview.is_valid_preview_token(token))
        response = self.client.get(f"/api/v1/site/?preview={token}")
        self.assertEqual(response.status_code, 403)

    def test_public_response_is_not_marked_private(self):
        response = self.client.get("/api/v1/site/")
        self.assertIn("public", response["Cache-Control"])

    def test_preview_response_is_not_cached_by_shared_caches(self):
        token = self.client.post("/api/v1/admin/preview-token/", {}, format="json").json()["token"]
        response = self.client.get(f"/api/v1/site/?preview={token}")
        self.assertIn("no-store", response["Cache-Control"])
