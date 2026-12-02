"""Content health checks surfaced on the admin dashboard.

Each check is a plain function so it can be unit-tested and reused. Nothing
here mutates data: it only reports what an editor should look at.
"""

from __future__ import annotations

from typing import Any

from django.utils import timezone

from .models import (
    ClientLogo,
    FooterLink,
    HomeSection,
    PageSEO,
    ProjectScreenshot,
    Project,
    Service,
    SiteSettings,
    SocialLink,
    TeamMember,
    Testimonial,
)
from .payload import build_payload


def _issue(code: str, severity: str, message: str, **extra: Any) -> dict[str, Any]:
    return {"code": code, "severity": severity, "message": message, **extra}


def content_health() -> dict[str, Any]:
    site = SiteSettings.load()
    issues: list[dict[str, Any]] = []

    if not site.whatsapp_number:
        issues.append(
            _issue(
                "whatsapp_missing",
                "warning",
                "No WhatsApp number is set, so the floating button cannot be enabled.",
                screen="brand",
            )
        )
    elif site.whatsapp_enabled and not site.whatsapp_message:
        issues.append(
            _issue("whatsapp_no_message", "info", "The WhatsApp button is on but has no prefilled message.")
        )

    if not site.email:
        issues.append(_issue("email_missing", "warning", "No contact email is set in Site settings."))
    if not site.seo_title or not site.seo_description:
        issues.append(_issue("seo_missing", "warning", "Default SEO title or description is empty."))

    hero = HomeSection.objects.filter(key="hero").first()
    if hero and hero.enabled and not hero.image and not hero.image_alt:
        issues.append(
            _issue(
                "hero_image_missing",
                "info",
                "The hero has no image; the template's built-in product mock is shown instead.",
                section="hero",
            )
        )

    if not Service.objects.filter(visible=True).exists():
        issues.append(
            _issue("services_empty", "error", "No visible services: the Services block will not render.", section="services")
        )

    unpermissioned = Testimonial.objects.filter(visible=True, permission_confirmed=False)
    for row in unpermissioned:
        issues.append(
            _issue(
                "testimonial_no_permission",
                "error",
                f"Testimonial from {row.author_name} is visible but permission is not confirmed, so it is not published.",
                section="testimonials",
                object_id=row.pk,
            )
        )

    # A preview payload includes disabled blocks too, so the `enabled` flag is
    # checked explicitly rather than relying on the query filter.
    payload = build_payload(preview=True)
    for rendered in payload["sections"]:
        if rendered["enabled"] and rendered["empty"]:
            issues.append(
                _issue(
                    "section_empty",
                    "warning",
                    f"{rendered['label']} is switched on but has nothing to show, so it is skipped.",
                    section=rendered["key"],
                )
            )

    social_without_url = SocialLink.objects.filter(visible=True, url="").count()
    if social_without_url:
        issues.append(
            _issue(
                "social_link_without_url",
                "warning",
                f"{social_without_url} social link(s) have no URL and are hidden from the footer.",
                section="footer",
            )
        )

    footer_links_without_url = FooterLink.objects.filter(visible=True, url="").count()
    if footer_links_without_url:
        issues.append(
            _issue(
                "footer_link_without_url",
                "info",
                f"{footer_links_without_url} footer link(s) have no URL and render as plain text.",
                section="footer",
            )
        )

    missing_alt: list[str] = []
    for logo in ClientLogo.objects.exclude(image=""):
        if not logo.image_alt.strip():
            missing_alt.append(f"Client logo {logo.name}")
    for member in TeamMember.objects.exclude(photo=""):
        if not member.photo_alt.strip():
            missing_alt.append(f"Team member {member.name}")
    for shot in ProjectScreenshot.objects.all():
        if not shot.alt.strip():
            missing_alt.append(f"Screenshot #{shot.pk}")
    for project in Project.objects.exclude(cover=""):
        if not project.cover_alt.strip():
            missing_alt.append(f"Project {project.title}")
    if hero and hero.image and not hero.image_alt.strip():
        missing_alt.append("Hero image")
    if site.logo and not site.logo_alt.strip():
        missing_alt.append("Site logo")
    for page in PageSEO.objects.exclude(og_image=""):
        if not page.og_image_alt.strip():
            missing_alt.append(f"OG image for {page.page}")
    for name in missing_alt:
        issues.append(_issue("image_alt_missing", "warning", f"{name} has no alt text.", section="images"))

    ordered = {"error": 0, "warning": 1, "info": 2}
    issues.sort(key=lambda item: ordered.get(item["severity"], 3))
    return {
        "generated_at": timezone.now().isoformat(),
        "counts": {
            "error": sum(1 for i in issues if i["severity"] == "error"),
            "warning": sum(1 for i in issues if i["severity"] == "warning"),
            "info": sum(1 for i in issues if i["severity"] == "info"),
        },
        "issues": issues,
    }
