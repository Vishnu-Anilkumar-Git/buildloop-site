"""The numbered acceptance tests from the brief, exercised through the API.

Each test name states which acceptance item it covers. Items 8 (no hardcoded
copy) and 9 (builds and test suites) are checked from the command line and
reported alongside these results.
"""

from __future__ import annotations

from content.models import PricingPackage, Testimonial

from .base import ApiTestCase


class AcceptanceTests(ApiTestCase):
    def setUp(self):
        super().setUp()
        self.seed()

    # 1 --------------------------------------------------------------------
    def test_acceptance_1_services_toggle_hides_and_returns_the_block(self):
        self.assertIsNotNone(self.section_payload(self.payload(), "services"))
        self.client.patch(f"/api/v1/admin/sections/{self.section('services').pk}/", {"enabled": False}, format="json")
        self.assertIsNone(self.section_payload(self.payload(), "services"))
        self.client.patch(f"/api/v1/admin/sections/{self.section('services').pk}/", {"enabled": True}, format="json")
        self.assertIsNotNone(self.section_payload(self.payload(), "services"))

    # 2 --------------------------------------------------------------------
    def test_acceptance_2_dragging_process_above_services_reorders_the_page(self):
        services = self.section("services")
        process = self.section("process")
        keys_before = [section["key"] for section in self.payload()["sections"]]
        self.assertLess(keys_before.index("services"), keys_before.index("process"))

        self.client.post(
            "/api/v1/admin/sections/reorder/",
            {"ids": [process.pk, services.pk]},
            format="json",
        )
        keys_after = [section["key"] for section in self.payload()["sections"]]
        self.assertLess(keys_after.index("process"), keys_after.index("services"))

    # 3 --------------------------------------------------------------------
    def test_acceptance_3_hero_headline_and_button_update(self):
        hero = self.section("hero")
        response = self.client.patch(
            f"/api/v1/admin/sections/{hero.pk}/",
            {"heading": "Build in the open", "cta_label": "Book a call", "cta_url": "https://example.com/call"},
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.content)
        payload = self.section_payload(self.payload(), "hero")
        self.assertEqual(payload["heading"], "Build in the open")
        self.assertEqual(payload["cta"]["label"], "Book a call")
        self.assertEqual(payload["cta"]["url"], "https://example.com/call")

    # 4 --------------------------------------------------------------------
    def test_acceptance_4_new_popular_package_shows_the_badge(self):
        response = self.client.post(
            "/api/v1/admin/pricing-packages/",
            {
                "name": "Studio",
                "description": "For agencies.",
                "price_monthly": "40",
                "price_yearly": "32",
                "is_popular": True,
                "cta_label": "Talk to us",
                "cta_url": "#cta",
                "order": 9,
                "visible": True,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201, response.content)
        pricing = self.section_payload(self.payload(), "pricing")
        studio = next(item for item in pricing["items"] if item["name"] == "Studio")
        self.assertTrue(studio["is_popular"])
        self.assertEqual(studio["cta_label"], "Talk to us")

    # 5 --------------------------------------------------------------------
    def test_acceptance_5_unconfirmed_permission_removes_the_testimonial(self):
        testimonial = Testimonial.objects.create(
            quote="A real quote would go here.", author_name="Test Client", visible=True
        )
        self.client.patch(
            f"/api/v1/admin/testimonials/{testimonial.pk}/",
            {"permission_confirmed": True, "visible": True},
            format="json",
        )
        self.assertIsNotNone(self.section_payload(self.payload(), "testimonials"))
        self.client.patch(
            f"/api/v1/admin/testimonials/{testimonial.pk}/",
            {"permission_confirmed": False},
            format="json",
        )
        self.assertIsNone(self.section_payload(self.payload(), "testimonials"))

    # 6 --------------------------------------------------------------------
    def test_acceptance_6_unreadable_brand_pair_is_blocked(self):
        response = self.client.patch(
            "/api/v1/admin/settings/",
            {"brand_primary": "#141110", "brand_accent": "#100e0d"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        message = " ".join(response.json()["fields"]["brand_primary"])
        self.assertIn("WCAG AA", message)
        self.assertIn("needs 4.5:1", message)

    # 7 --------------------------------------------------------------------
    def test_acceptance_7_javascript_link_and_script_text_are_rejected(self):
        hero = self.section("hero")
        link = self.client.patch(
            f"/api/v1/admin/sections/{hero.pk}/", {"cta_url": "javascript:alert(1)"}, format="json"
        )
        self.assertEqual(link.status_code, 400)

        script = self.client.patch(
            f"/api/v1/admin/sections/{hero.pk}/",
            {"subheading": "<script>alert('xss')</script>"},
            format="json",
        )
        self.assertEqual(script.status_code, 400)

        # And a value that reaches storage is still escaped on output.
        from content.markdown import render_rich_text

        rendered = render_rich_text("<script>alert('xss')</script>")
        self.assertNotIn("<script>", rendered)

    # Extra: preview mode ------------------------------------------------
    def test_acceptance_preview_shows_a_disabled_block_marked_disabled(self):
        self.client.patch(f"/api/v1/admin/sections/{self.section('pricing').pk}/", {"enabled": False}, format="json")
        token = self.client.post("/api/v1/admin/preview-token/", {}, format="json").json()["token"]
        preview = self.payload(preview_token=token)
        pricing = self.section_payload(preview, "pricing")
        self.assertIsNotNone(pricing)
        self.assertTrue(pricing["disabled"])
        self.assertIsNone(self.section_payload(self.payload(), "pricing"))

    # Extra: seed idempotency -------------------------------------------
    def test_seed_is_idempotent(self):
        before = PricingPackage.objects.count()
        self.seed()
        self.assertEqual(PricingPackage.objects.count(), before)
