"""Admin endpoint permissions, audit trail, revisions and health."""

from __future__ import annotations

from django.contrib.auth import get_user_model

from content.models import AuditLog, HomeSection, Lead, NavItem, Revision

from .base import ApiTestCase


class PermissionTests(ApiTestCase):
    def setUp(self):
        super().setUp()
        self.seed()

    def test_anonymous_cannot_read_admin_resources(self):
        self.as_anonymous()
        for path in (
            "/api/v1/admin/sections/",
            "/api/v1/admin/settings/",
            "/api/v1/admin/health/",
            "/api/v1/admin/audit/",
            "/api/v1/admin/summary/",
            "/api/v1/admin/schema/",
        ):
            response = self.client.get(path)
            self.assertEqual(response.status_code, 401, path)

    def test_authenticated_non_staff_is_forbidden(self):
        user = get_user_model().objects.create_user(username="visitor", password="x-long-password")
        self.client.force_authenticate(user)
        response = self.client.get("/api/v1/admin/sections/")
        self.assertEqual(response.status_code, 403)

    def test_staff_without_change_permission_can_read_but_not_write(self):
        user = get_user_model().objects.create_user(
            username="reader", password="x-long-password", is_staff=True
        )
        self.client.force_authenticate(user)
        self.assertEqual(self.client.get("/api/v1/admin/sections/").status_code, 200)
        hero = self.section("hero")
        response = self.client.patch(
            f"/api/v1/admin/sections/{hero.pk}/", {"heading": "Nope"}, format="json"
        )
        self.assertEqual(response.status_code, 403)

    def test_writes_require_staff(self):
        self.as_anonymous()
        hero = self.section("hero")
        response = self.client.patch(
            f"/api/v1/admin/sections/{hero.pk}/", {"heading": "Nope"}, format="json"
        )
        self.assertEqual(response.status_code, 401)

    def test_upload_endpoint_requires_staff(self):
        self.as_anonymous()
        response = self.client.post("/api/v1/admin/uploads/", {}, format="multipart")
        self.assertEqual(response.status_code, 401)

    def test_preview_token_requires_staff(self):
        self.as_anonymous()
        self.assertIn(
            self.client.post("/api/v1/admin/preview-token/", {}, format="json").status_code,
            (401, 403),
        )


class AuditTests(ApiTestCase):
    def setUp(self):
        super().setUp()
        self.seed()

    def test_every_content_change_is_logged_with_the_actor(self):
        hero = self.section("hero")
        AuditLog.objects.all().delete()
        self.client.patch(f"/api/v1/admin/sections/{hero.pk}/", {"heading": "Audited"}, format="json")
        entry = AuditLog.objects.filter(
            model_label="content.homesection", object_id=str(hero.pk)
        ).first()
        self.assertIsNotNone(entry)
        self.assertEqual(entry.action, "updated")
        self.assertEqual(entry.actor, self.user)
        self.assertIn("heading", entry.changes)
        self.assertEqual(entry.changes["heading"]["to"], "Audited")

    def test_audit_endpoint_lists_entries_for_one_object(self):
        hero = self.section("hero")
        self.client.patch(f"/api/v1/admin/sections/{hero.pk}/", {"heading": "Logged"}, format="json")
        response = self.client.get(
            f"/api/v1/admin/audit/?model=content.homesection&object_id={hero.pk}&limit=10"
        )
        self.assertEqual(response.status_code, 200)
        rows = response.json()
        self.assertGreaterEqual(len(rows), 1)
        self.assertEqual(rows[0]["actor_label"], "editor")

    def test_deletes_are_logged(self):
        nav = NavItem.objects.first()
        self.client.delete(f"/api/v1/admin/nav-items/{nav.pk}/")
        self.assertTrue(
            AuditLog.objects.filter(action="deleted", model_label="content.navitem").exists()
        )


class RevisionTests(ApiTestCase):
    def setUp(self):
        super().setUp()
        self.seed()

    def test_previous_version_can_be_restored(self):
        hero = self.section("hero")
        self.client.patch(f"/api/v1/admin/sections/{hero.pk}/", {"heading": "Version A"}, format="json")
        self.client.patch(f"/api/v1/admin/sections/{hero.pk}/", {"heading": "Version B"}, format="json")

        revisions = self.client.get(
            f"/api/v1/admin/revisions/?model=homesection&object_id={hero.pk}&limit=10"
        ).json()
        target = next(item for item in revisions if item["snapshot"].get("heading") == "Version A")
        response = self.client.post(f"/api/v1/admin/revisions/{target['id']}/restore/", {}, format="json")
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(response.json()["heading"], "Version A")
        self.assertEqual(HomeSection.objects.get(pk=hero.pk).heading, "Version A")

    def test_site_settings_restore_is_supported(self):
        self.client.patch("/api/v1/admin/settings/", {"company_name": "First"}, format="json")
        self.client.patch("/api/v1/admin/settings/", {"company_name": "Second"}, format="json")
        revisions = self.client.get("/api/v1/admin/revisions/?model=sitesettings&object_id=1").json()
        target = next(item for item in revisions if item["snapshot"].get("company_name") == "First")
        response = self.client.post(f"/api/v1/admin/revisions/{target['id']}/restore/", {}, format="json")
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(response.json()["company_name"], "First")

    def test_restoring_a_missing_revision_is_404(self):
        response = self.client.post("/api/v1/admin/revisions/999999/restore/", {}, format="json")
        self.assertEqual(response.status_code, 404)


class AdminApiTests(ApiTestCase):
    def setUp(self):
        super().setUp()
        self.seed()

    def test_schema_lists_every_block_and_its_limits(self):
        body = self.client.get("/api/v1/admin/schema/").json()
        self.assertEqual(len(body["sections"]), 14)
        keys = {row["key"] for row in body["sections"]}
        self.assertIn("work", keys)
        self.assertIn("security", keys)
        hero = next(item for item in body["sections"] if item["key"] == "hero")
        self.assertEqual(hero["heading_max_length"], 120)
        self.assertTrue(any(item["key"] == "highlight" for item in hero["microcopy"]))
        self.assertTrue(body["fonts"])

    def test_section_status_labels(self):
        rows = self.client.get("/api/v1/admin/sections/").json()
        by_key = {row["key"]: row for row in rows}
        self.assertEqual(by_key["hero"]["status"], "live")
        self.client.patch(f"/api/v1/admin/sections/{self.section('faq').pk}/", {"enabled": False}, format="json")
        rows = self.client.get("/api/v1/admin/sections/").json()
        by_key = {row["key"]: row for row in rows}
        self.assertEqual(by_key["faq"]["status"], "hidden")

    def test_chrome_filter_separates_header_and_footer(self):
        page = self.client.get("/api/v1/admin/sections/?chrome=page").json()
        keys = {row["key"] for row in page}
        self.assertNotIn("header", keys)
        self.assertNotIn("footer", keys)

    def test_health_flags_permissions_and_missing_contact_details(self):
        from content.models import Testimonial

        Testimonial.objects.create(quote="Unconfirmed quote.", author_name="Test Client", visible=True)
        body = self.client.get("/api/v1/admin/health/").json()
        codes = {issue["code"] for issue in body["issues"]}
        self.assertIn("testimonial_no_permission", codes)
        self.assertIn("whatsapp_missing", codes)

    def test_summary_counts(self):
        from content.models import Testimonial

        for index in range(2):
            Testimonial.objects.create(
                quote=f"Unconfirmed quote {index}.", author_name=f"Client {index}", visible=True
            )
        body = self.client.get("/api/v1/admin/summary/").json()
        self.assertGreaterEqual(body["sections"]["total"], 14)
        self.assertEqual(body["testimonials"]["pending_permission"], 2)

    def test_reorder_rejects_unknown_ids(self):
        response = self.client.post("/api/v1/admin/sections/reorder/", {"ids": [999999]}, format="json")
        self.assertEqual(response.status_code, 409)

    def test_leads_are_visible_and_updatable_in_the_admin(self):
        Lead.objects.create(name="Ada", email="ada@example.com")
        rows = self.client.get("/api/v1/admin/leads/").json()
        self.assertEqual(len(rows), 1)
        response = self.client.patch(f"/api/v1/admin/leads/{rows[0]['id']}/", {"status": "contacted"}, format="json")
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(response.json()["status"], "contacted")

    def test_chat_logs_are_read_only(self):
        response = self.client.post("/api/v1/admin/chat-logs/", {"message": "Hi"}, format="json")
        self.assertEqual(response.status_code, 405)

    def test_unknown_resource_is_404(self):
        self.assertEqual(self.client.get("/api/v1/admin/nonsense/").status_code, 404)

    def test_microcopy_is_written_with_the_section(self):
        hero = self.section("hero")
        response = self.client.patch(
            f"/api/v1/admin/sections/{hero.pk}/",
            {"microcopy": {"footnote": "No card needed."}},
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(response.json()["microcopy"]["footnote"], "No card needed.")
        self.assertEqual(
            self.section_payload(self.payload(), "hero")["microcopy"]["footnote"], "No card needed."
        )

    def test_microcopy_rejects_unknown_keys_and_overlong_values(self):
        hero = self.section("hero")
        bad_key = self.client.patch(
            f"/api/v1/admin/sections/{hero.pk}/", {"microcopy": {"nope": "x"}}, format="json"
        )
        self.assertEqual(bad_key.status_code, 400)
        too_long = self.client.patch(
            f"/api/v1/admin/sections/{hero.pk}/", {"microcopy": {"footnote": "x" * 500}}, format="json"
        )
        self.assertEqual(too_long.status_code, 400)

    def test_heading_highlight_must_appear_in_the_heading(self):
        hero = self.section("hero")
        response = self.client.patch(
            f"/api/v1/admin/sections/{hero.pk}/",
            {"heading": "Plan and ship", "heading_highlight": "calm"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("heading_highlight", response.json()["fields"])

    def test_layout_variant_is_limited_to_what_the_template_supports(self):
        hero = self.section("hero")
        response = self.client.patch(
            f"/api/v1/admin/sections/{hero.pk}/", {"layout_variant": "split"}, format="json"
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("layout_variant", response.json()["fields"])

    def test_revision_rows_exist_for_sections(self):
        sport = Revision.objects.filter(model_label="homesection").count()
        self.assertGreater(sport, 0)
