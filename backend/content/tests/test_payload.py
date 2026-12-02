"""The public payload: ordering, visibility, permissions and caching."""

from __future__ import annotations

from content.models import PricingPackage, Stat, Testimonial

from .base import ApiTestCase


class PayloadShapeTests(ApiTestCase):
    def setUp(self):
        super().setUp()
        self.seed()

    def test_all_enabled_sections_are_returned_in_order(self):
        data = self.payload()
        keys = [section["key"] for section in data["sections"]]
        self.assertEqual(keys[0], "header")
        self.assertEqual(keys[-1], "footer")
        self.assertIn("hero", keys)
        self.assertIn("pricing", keys)
        orders = [section["order"] for section in data["sections"]]
        self.assertEqual(orders, sorted(orders))

    def test_every_section_carries_its_own_items(self):
        data = self.payload()
        services = self.section_payload(data, "services")
        self.assertGreaterEqual(len(services["items"]), 4)
        self.assertEqual(services["items"][0]["visual"], "collab")
        self.assertTrue(services["items"][0]["highlights"])
        pricing = self.section_payload(data, "pricing")
        self.assertTrue(pricing["items"][0]["features"])

    def test_no_microcopy_key_is_missing(self):
        data = self.payload()
        hero = self.section_payload(data, "hero")
        for key in ("heading_line_two", "secondary_label", "footnote", "highlight"):
            self.assertTrue(hero["microcopy"][key], key)

    def test_disabling_a_section_removes_it_from_the_payload(self):
        sections = self.section_payload(self.payload(), "services")
        self.assertIsNotNone(sections)
        response = self.client.patch(f"/api/v1/admin/sections/{self.section('services').pk}/", {"enabled": False}, format="json")
        self.assertEqual(response.status_code, 200, response.content)
        self.assertIsNone(self.section_payload(self.payload(), "services"))

        self.client.patch(f"/api/v1/admin/sections/{self.section('services').pk}/", {"enabled": True}, format="json")
        self.assertIsNotNone(self.section_payload(self.payload(), "services"))

    def test_reordering_sections_changes_payload_order(self):
        services = self.section("services")
        process = self.section("process")
        self.assertLess(services.order, process.order)
        response = self.client.post(
            "/api/v1/admin/sections/reorder/",
            {"ids": [process.pk, services.pk]},
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.content)
        keys = [section["key"] for section in self.payload()["sections"]]
        self.assertLess(keys.index("process"), keys.index("services"))

    def test_headline_and_button_edits_are_published(self):
        hero = self.section("hero")
        response = self.client.patch(
            f"/api/v1/admin/sections/{hero.pk}/",
            {"heading": "Ship calmer", "cta_label": "Talk to us", "cta_url": "#cta"},
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.content)
        hero_payload = self.section_payload(self.payload(), "hero")
        self.assertEqual(hero_payload["heading"], "Ship calmer")
        self.assertEqual(hero_payload["cta"], {"label": "Talk to us", "url": "#cta"})

    def test_popular_package_shows_its_flag(self):
        product_build = PricingPackage.objects.get(name="Product build")
        self.assertTrue(product_build.is_popular)
        pricing = self.section_payload(self.payload(), "pricing")
        flags = {item["name"]: item["is_popular"] for item in pricing["items"]}
        self.assertTrue(flags["Product build"])
        self.assertFalse(flags["Discovery sprint"])

    def test_prices_render_as_on_request_without_a_number(self):
        pricing = self.section_payload(self.payload(), "pricing")
        self.assertTrue(all(item["price_on_request"] for item in pricing["items"]))

    def test_testimonial_requires_confirmed_permission(self):
        self.assertEqual(self.section_payload(self.payload(), "testimonials"), None)
        testimonial = Testimonial.objects.create(
            quote="A real quote would go here.", author_name="Test Client", visible=True
        )
        self.client.patch(
            f"/api/v1/admin/testimonials/{testimonial.pk}/",
            {"permission_confirmed": True},
            format="json",
        )
        section = self.section_payload(self.payload(), "testimonials")
        self.assertIsNotNone(section)
        self.assertEqual(len(section["items"]), 1)

        self.client.patch(
            f"/api/v1/admin/testimonials/{testimonial.pk}/",
            {"permission_confirmed": False},
            format="json",
        )
        self.assertIsNone(self.section_payload(self.payload(), "testimonials"))

    def test_stats_are_read_from_rows(self):
        # Metrics are switched off until a real fact is entered, so the test
        # turns the block on and adds the row through the admin API first.
        self.assertEqual(self.section_payload(self.payload(), "metrics"), None)
        first = Stat.objects.create(value=1, label="Placeholder", order=0, visible=True)
        self.client.patch(
            f"/api/v1/admin/stats/{first.pk}/",
            {"value": "4321", "label": "Supporters"},
            format="json",
        )
        self.client.patch(
            f"/api/v1/admin/sections/{self.section('metrics').pk}/", {"enabled": True}, format="json"
        )
        metrics = self.section_payload(self.payload(), "metrics")
        self.assertEqual(metrics["items"][0]["value"], 4321)
        self.assertEqual(metrics["items"][0]["label"], "Supporters")

    def test_payload_cache_is_invalidated_on_save(self):
        self.assertEqual(self.section_payload(self.payload(), "hero")["heading"], "Software, built")
        hero = self.section("hero")
        self.client.patch(f"/api/v1/admin/sections/{hero.pk}/", {"heading": "Fresh copy"}, format="json")
        self.assertEqual(self.section_payload(self.payload(), "hero")["heading"], "Fresh copy")

    def test_section_with_no_items_is_left_out_of_the_public_payload(self):
        Stat.objects.create(value=1, label="Hidden fact", order=0, visible=False)
        self.client.patch(
            f"/api/v1/admin/sections/{self.section('metrics').pk}/", {"enabled": True}, format="json"
        )
        self.assertIsNone(self.section_payload(self.payload(), "metrics"))
