from __future__ import annotations

from io import StringIO

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core.management import call_command
from rest_framework.test import APITestCase

from content import rebuild
from content.models import HomeSection


class ApiTestCase(APITestCase):
    """Shared setup: a staff editor, a clean cache and no pending rebuild."""

    def setUp(self):
        super().setUp()
        cache.clear()
        rebuild.cancel()
        self.addCleanup(rebuild.cancel)
        self.user = get_user_model().objects.create_user(
            username="editor",
            password="a-long-test-password",
            is_staff=True,
            is_superuser=True,
        )
        self.client.force_authenticate(self.user)

    def as_anonymous(self):
        self.client.force_authenticate(None)

    def seed(self):
        call_command("seed_company", stdout=StringIO())

    def payload(self, preview_token: str | None = None) -> dict:
        url = "/api/v1/site/"
        if preview_token:
            url = f"{url}?preview={preview_token}"
        response = self.client.get(url)
        assert response.status_code == 200, response.content
        return response.json()

    def section(self, key: str) -> HomeSection:
        return HomeSection.objects.get(key=key)

    def section_payload(self, payload: dict, key: str) -> dict | None:
        for section in payload["sections"]:
            if section["key"] == key:
                return section
        return None
