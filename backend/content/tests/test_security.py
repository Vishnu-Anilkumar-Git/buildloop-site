"""Input rules: links, HTML, contrast, uploads and cross-origin writes."""

from __future__ import annotations

from io import BytesIO

from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image

from content.markdown import render_rich_text
from content.models import Lead, SiteSettings
from content.validators import contrast_ratio, safe_upload_name, validate_link

from .base import ApiTestCase


class LinkRuleTests(ApiTestCase):
    def test_allowed_links_pass(self):
        for value in (
            "https://wa.me/447700900123?text=Hi",
            "https://example.com/page",
            "mailto:hello@example.com",
            "tel:+447700900123",
            "#pricing",
            "/pricing",
            "",
        ):
            self.assertEqual(validate_link(value), value)

    def test_dangerous_and_malformed_links_are_rejected(self):
        for value in (
            "javascript:alert(1)",
            "JavaScript:alert(1)",
            "data:text/html;base64,PHNjcmlwdD4=",
            "vbscript:msgbox(1)",
            "//evil.example.com",
            "example.com",
            "https://example.com/has space",
            "https://",
            "file:///etc/passwd",
        ):
            with self.assertRaises(ValidationError, msg=value):
                validate_link(value)

    def test_api_rejects_a_javascript_link(self):
        self.seed()
        hero = self.section("hero")
        response = self.client.patch(
            f"/api/v1/admin/sections/{hero.pk}/",
            {"cta_url": "javascript:alert(1)"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("error", response.json())


class HtmlRuleTests(ApiTestCase):
    def test_api_rejects_raw_html(self):
        self.seed()
        hero = self.section("hero")
        response = self.client.patch(
            f"/api/v1/admin/sections/{hero.pk}/",
            {"heading": "<script>alert(1)</script>"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(hero.__class__.objects.get(pk=hero.pk).heading, "Software, built")

    def test_renderer_escapes_html_and_keeps_the_allowed_subset(self):
        rendered = render_rich_text("<script>alert(1)</script> **bold** *em* `code`")
        self.assertNotIn("<script>", rendered)
        self.assertIn("&lt;script&gt;", rendered)
        self.assertIn("<strong>bold</strong>", rendered)
        self.assertIn("<em>em</em>", rendered)
        self.assertIn("<code>code</code>", rendered)

    def test_renderer_drops_an_unsafe_markdown_link(self):
        rendered = render_rich_text("[click](javascript:alert(1))")
        self.assertNotIn("javascript:", rendered)
        self.assertIn("click", rendered)


class ContrastRuleTests(ApiTestCase):
    def test_ratio_matches_known_values(self):
        self.assertAlmostEqual(contrast_ratio("#0b0908", "#ffffff"), 19.87, places=1)
        self.assertAlmostEqual(contrast_ratio("#0b0908", "#0b0908"), 1.0, places=2)

    def test_unreadable_pair_is_blocked_with_a_clear_message(self):
        self.seed()
        response = self.client.patch(
            "/api/v1/admin/settings/",
            {"brand_primary": "#1a1512", "brand_accent": "#181310"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        body = response.json()
        self.assertIn("brand_primary", body["fields"])
        self.assertIn("WCAG AA", " ".join(body["fields"]["brand_primary"]))
        site = SiteSettings.load()
        self.assertEqual(site.brand_primary, "#ff7a45")

    def test_template_defaults_pass(self):
        self.seed()
        response = self.client.patch(
            "/api/v1/admin/settings/",
            {"brand_primary": "#ff7a45", "brand_accent": "#ffb547"},
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.content)


def png_upload(name: str = "logo.png", size: tuple[int, int] = (8, 8)) -> SimpleUploadedFile:
    buffer = BytesIO()
    Image.new("RGB", size, (255, 122, 69)).save(buffer, format="PNG")
    buffer.seek(0)
    return SimpleUploadedFile(name, buffer.read(), content_type="image/png")


class UploadRuleTests(ApiTestCase):
    def test_png_is_accepted(self):
        self.seed()
        response = self.client.post("/api/v1/admin/uploads/", {"file": png_upload()}, format="multipart")
        self.assertEqual(response.status_code, 201, response.content)
        self.assertTrue(response.json()["url"].startswith("/media/uploads/"))

    def test_svg_is_rejected(self):
        self.seed()
        svg = SimpleUploadedFile(
            "logo.svg",
            b'<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
            content_type="image/svg+xml",
        )
        response = self.client.post("/api/v1/admin/uploads/", {"file": svg}, format="multipart")
        self.assertEqual(response.status_code, 400)
        self.assertIn("JPG", response.json()["error"])

    def test_oversized_and_mislabelled_files_are_rejected(self):
        self.seed()
        big = SimpleUploadedFile("big.png", b"x" * (3 * 1024 * 1024), content_type="image/png")
        response = self.client.post("/api/v1/admin/uploads/", {"file": big}, format="multipart")
        self.assertEqual(response.status_code, 400)

        fake = SimpleUploadedFile("fake.png", b"not really a png", content_type="image/png")
        response = self.client.post("/api/v1/admin/uploads/", {"file": fake}, format="multipart")
        self.assertEqual(response.status_code, 400)

    def test_uploaded_filenames_are_made_safe(self):
        self.assertTrue(safe_upload_name("../../evil.php.png").endswith(".png"))
        self.assertNotIn("..", safe_upload_name("../../evil.php.png"))
        with self.assertRaises(ValidationError):
            safe_upload_name("payload.svg")


class PublicWriteTests(ApiTestCase):
    def setUp(self):
        super().setUp()
        self.seed()
        self.as_anonymous()

    def test_lead_is_created_from_the_public_form(self):
        response = self.client.post(
            "/api/v1/leads/",
            {"name": "Ada", "email": "ada@example.com", "message": "Hello"},
            format="json",
        )
        self.assertEqual(response.status_code, 201, response.content)
        self.assertTrue(Lead.objects.filter(email="ada@example.com").exists())

    def test_lead_without_contact_details_is_rejected(self):
        response = self.client.post("/api/v1/leads/", {"name": "Ada"}, format="json")
        self.assertEqual(response.status_code, 400)

    def test_email_only_lead_from_the_closing_form_is_accepted(self):
        # The template's closing form asks for an email address, not a name.
        response = self.client.post(
            "/api/v1/leads/", {"email": "visitor@example.com"}, format="json"
        )
        self.assertEqual(response.status_code, 201, response.content)
        self.assertTrue(Lead.objects.filter(email="visitor@example.com").exists())

    def test_honeypot_submission_is_accepted_but_not_stored(self):
        before = Lead.objects.count()
        response = self.client.post(
            "/api/v1/leads/",
            {"name": "Bot", "email": "bot@example.com", "website": "spam.example"},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(Lead.objects.count(), before)

    def test_foreign_origin_is_rejected(self):
        response = self.client.post(
            "/api/v1/leads/",
            {"name": "Ada", "email": "ada@example.com"},
            format="json",
            HTTP_ORIGIN="https://evil.example",
        )
        self.assertEqual(response.status_code, 403)

    def test_chat_is_unavailable_while_disabled(self):
        response = self.client.post("/api/v1/chat/", {"message": "Hi"}, format="json")
        self.assertEqual(response.status_code, 404)
