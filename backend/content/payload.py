"""Build the single JSON document the public site renders.

The response is deliberately shaped for the renderer: one ordered `sections`
list, each with its own `items`. Header and footer travel in the same list
(`chrome: true`) so there is exactly one loop on the client.
"""

from __future__ import annotations

from typing import Any

from django.db.models import Prefetch
from django.utils import timezone

from .models import (
    ClientLogo,
    ContactFormField,
    ContactFormSettings,
    FAQ,
    FooterColumn,
    FooterLink,
    HeroBadge,
    Highlight,
    HomeSection,
    NavItem,
    PricingFeature,
    PricingPackage,
    ProcessStep,
    Project,
    SecurityPoint,
    Service,
    ShowcaseTab,
    SiteSettings,
    SocialLink,
    Stat,
    SuggestedQuestion,
    Testimonial,
)
from .schema import FONT_FAMILIES, FONT_STACKS, SECTION_SPECS


def _image(field, alt: str) -> dict[str, str]:
    return {"url": field.url if field and field.name else "", "alt": alt or ""}


def _microcopy(section: HomeSection, spec: dict) -> dict[str, str]:
    stored = {row.key: row.value for row in section.microcopy.all()}
    return {item["key"]: stored.get(item["key"], item["default"]) for item in spec["microcopy"]}


def _visible(queryset):
    return [row for row in queryset if row.visible]


def _nav_items() -> list[dict]:
    return [
        {"id": row.id, "label": row.label, "url": row.url}
        for row in _visible(NavItem.objects.all())
    ]


def _hero_badges() -> list[dict]:
    return [
        {"id": row.id, "label": row.label, "url": row.url}
        for row in _visible(HeroBadge.objects.all())
    ]


def _client_logos() -> list[dict]:
    return [
        {
            "id": row.id,
            "name": row.name,
            "mark": row.mark,
            "image": _image(row.image, row.image_alt),
        }
        for row in _visible(ClientLogo.objects.all())
    ]


def _services() -> list[dict]:
    queryset = Service.objects.prefetch_related(Prefetch("highlights", queryset=Highlight.objects.all()))
    services = []
    for row in _visible(queryset):
        services.append(
            {
                "id": row.id,
                "title": row.title,
                "description": row.description,
                "visual": row.visual,
                "span": row.span,
                "image": _image(row.image, row.image_alt),
                "highlights": [
                    {"id": h.id, "kind": h.kind, "label": h.label, "value": h.value, "colour": h.colour}
                    for h in _visible(row.highlights.all())
                ],
            }
        )
    return services


def _projects() -> list[dict]:
    return [
        {
            "id": row.id,
            "title": row.title,
            "client": row.client,
            "summary": row.summary,
            "case_study_url": row.case_study_url,
            "cover": _image(row.cover, row.cover_alt),
            "is_sample": row.is_sample,
        }
        for row in _visible(Project.objects.all())
    ]


def _security_points() -> list[dict]:
    return [
        {"id": row.id, "title": row.title, "description": row.description}
        for row in _visible(SecurityPoint.objects.all())
    ]


def _process_steps() -> list[dict]:
    return [
        {"id": row.id, "title": row.title, "description": row.description, "number": index + 1}
        for index, row in enumerate(_visible(ProcessStep.objects.all()))
    ]


def _showcase_tabs() -> list[dict]:
    return [
        {"id": row.id, "title": row.title, "description": row.description, "panel": row.panel}
        for row in _visible(ShowcaseTab.objects.all())
    ]


def _stats() -> list[dict]:
    return [
        {
            "id": row.id,
            "value": float(row.value),
            "decimals": row.decimals,
            "suffix": row.suffix,
            "label": row.label,
        }
        for row in _visible(Stat.objects.all())
    ]


def _testimonials() -> list[dict]:
    # Publishing requires both flags; a quote without confirmed permission is
    # never sent to the browser, not even in a hidden section.
    queryset = Testimonial.objects.filter(visible=True, permission_confirmed=True)
    return [
        {
            "id": row.id,
            "quote": row.quote,
            "name": row.author_name,
            "role": row.author_role,
            "hue": row.hue,
            "avatar": _image(row.avatar, row.avatar_alt),
        }
        for row in queryset
    ]


def _pricing() -> list[dict]:
    packages = PricingPackage.objects.prefetch_related("features")
    result = []
    for row in _visible(packages):
        result.append(
            {
                "id": row.id,
                "name": row.name,
                "description": row.description,
                "price_monthly": str(row.price_monthly),
                "price_yearly": str(row.price_yearly),
                "price_on_request": row.price_on_request,
                "billing_note": row.billing_note,
                "is_popular": row.is_popular,
                "cta_label": row.cta_label,
                "cta_url": row.cta_url,
                "features": [
                    {"id": f.id, "label": f.label}
                    for f in _visible(row.features.all())
                ],
            }
        )
    return result


def _faqs() -> list[dict]:
    return [{"id": row.id, "question": row.question, "answer": row.answer} for row in _visible(FAQ.objects.all())]


def _contact_fields() -> list[dict]:
    return [
        {
            "id": row.id,
            "key": row.key,
            "label": row.label,
            "placeholder": row.placeholder,
            "input_type": row.input_type,
            "required": row.required,
            "maps_to": row.maps_to,
        }
        for row in _visible(ContactFormField.objects.all())
    ]


def _footer_columns() -> list[dict]:
    columns = FooterColumn.objects.prefetch_related("links")
    return [
        {
            "id": row.id,
            "title": row.title,
            "links": [
                {"id": link.id, "label": link.label, "url": link.url}
                for link in _visible(row.links.all())
            ],
        }
        for row in _visible(columns)
    ]


def _social_links() -> list[dict]:
    # A social icon without a destination would be a dead link, so it is left
    # out of the payload entirely. Content health flags the missing URL.
    return [
        {"id": row.id, "platform": row.platform, "label": row.label or row.get_platform_display(), "url": row.url}
        for row in _visible(SocialLink.objects.all())
        if row.url
    ]


BUILDERS = {
    "header": _nav_items,
    "hero": _hero_badges,
    "clients": _client_logos,
    "services": _services,
    "work": _projects,
    "process": _process_steps,
    "security": _security_points,
    "showcase": _showcase_tabs,
    "metrics": _stats,
    "testimonials": _testimonials,
    "pricing": _pricing,
    "faq": _faqs,
    "cta": _contact_fields,
    "footer": _footer_columns,
}


def _site_block(settings: SiteSettings, announcement_live: bool) -> dict[str, Any]:
    form = ContactFormSettings.load()
    return {
        "company_name": settings.company_name,
        "tagline": settings.tagline,
        "logo": _image(settings.logo, settings.logo_alt),
        "favicon": _image(settings.favicon, ""),
        "contact": {
            "email": settings.email,
            "phone": settings.phone,
            "location": settings.location,
        },
        "whatsapp": {
            "enabled": settings.whatsapp_enabled,
            "number": settings.whatsapp_number,
            "message": settings.whatsapp_message,
        },
        "announcement": {
            "enabled": announcement_live,
            "text": settings.announcement_text,
            "url": settings.announcement_url,
            "starts_at": settings.announcement_starts_at.isoformat() if settings.announcement_starts_at else None,
            "ends_at": settings.announcement_ends_at.isoformat() if settings.announcement_ends_at else None,
        },
        "brand": {
            "primary": settings.brand_primary,
            "accent": settings.brand_accent,
            "font": settings.font_choice,
            "font_family": FONT_FAMILIES.get(settings.font_choice, ""),
            "font_stack": FONT_STACKS.get(settings.font_choice, FONT_STACKS["system-ui"]),
        },
        "header": {
            "cta": {"label": settings.header_cta_label, "url": settings.header_cta_url}
            if settings.header_cta_label
            else None,
            "secondary": {"label": settings.header_secondary_label, "url": settings.header_secondary_url}
            if settings.header_secondary_label
            else None,
        },
        "footer": {"legal": settings.footer_legal_text, "social": _social_links()},
        "chat": {
            "enabled": settings.chat_enabled,
            "title": settings.chat_title,
            "greeting": settings.chat_greeting,
            "questions": list(
                SuggestedQuestion.objects.filter(visible=True).values_list("question", flat=True)
            ),
        },
        "form": {
            "submit_label": form.submit_label,
            "success_message": form.success_message,
            "error_message": form.error_message,
        },
        "seo": {
            "title": settings.seo_title or settings.company_name,
            "description": settings.seo_description or settings.tagline,
            "og_image": _image(settings.seo_og_image, ""),
        },
    }


# Blocks whose whole point is their rows: with no rows there is nothing to
# show, so the renderer skips them rather than printing a bare heading.
ITEM_DRIVEN = {
    "header",
    "clients",
    "services",
    "work",
    "process",
    "security",
    "showcase",
    "metrics",
    "testimonials",
    "pricing",
    "faq",
    "footer",
}


def _is_empty(key: str, section: HomeSection, items: list[dict]) -> bool:
    if key in ITEM_DRIVEN:
        return not items
    return not items and not section.heading.strip()


def build_payload(preview: bool = False) -> dict[str, Any]:
    site_settings = SiteSettings.load()
    sections = HomeSection.objects.prefetch_related("microcopy")
    if not preview:
        sections = sections.filter(enabled=True)

    rendered: list[dict[str, Any]] = []
    for section in sections:
        spec = SECTION_SPECS.get(section.key)
        if spec is None:  # pragma: no cover - guarded by choices
            continue
        builder = BUILDERS.get(section.key)
        items = builder() if builder else []
        empty = _is_empty(section.key, section, items)
        # The public payload carries only blocks that have something to show,
        # so the renderer never prints an empty heading. The preview payload
        # keeps empties (flagged) because that is what the editor needs to see.
        if empty and not preview:
            continue
        rendered.append(
            {
                "key": section.key,
                "label": spec["label"],
                "enabled": section.enabled,
                "disabled": not section.enabled,
                "chrome": spec["chrome"],
                "order": section.order,
                "layout": section.layout_variant or spec["default_layout"],
                "background": section.background,
                "eyebrow": section.eyebrow,
                "heading": section.heading,
                "heading_highlight": section.heading_highlight,
                "subheading": section.subheading,
                "cta": {"label": section.cta_label, "url": section.cta_url} if section.cta_label else None,
                "image": _image(section.image, section.image_alt),
                "microcopy": _microcopy(section, spec),
                "items": items,
                "empty": empty,
            }
        )

    return {
        "version": timezone.now().isoformat(),
        "preview": preview,
        "site": _site_block(site_settings, site_settings.announcement_is_live),
        "sections": rendered,
    }
