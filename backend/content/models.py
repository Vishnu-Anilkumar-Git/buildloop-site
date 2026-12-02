"""Content models.

Every string, image, link and number the public home page shows is stored
here. The renderer iterates HomeSection rows, so enabling, disabling or
reordering a block is a data change, not a deploy.

Field length limits are deliberately tight: they are the first line of defence
against a long edit breaking the template's layout.
"""

from __future__ import annotations

from decimal import Decimal

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone

from .fields import HexColourField, LinkField, SafeCharField, SafeTextField
from .schema import (
    BACKGROUNDS,
    BACKGROUND_LABELS,
    FONT_CHOICES,
    MAX_FOOTER_COLUMNS,
    MAX_NAV_ITEMS,
    MAX_PRICING_PACKAGES,
    MAX_PROJECTS,
    MAX_SECURITY_POINTS,
    MAX_SERVICES,
    MAX_SOCIAL_LINKS,
    MAX_STATS,
    SECTION_SPECS,
)
from .validators import check_brand_contrast, no_html, safe_upload_name


def image_upload_to(instance: models.Model, filename: str) -> str:
    return f"uploads/{safe_upload_name(filename)}"


class OrderedVisible(models.Model):
    """Shared ordering + visibility, used by every item table."""

    order = models.PositiveIntegerField(default=0, db_index=True)
    visible = models.BooleanField(default=True)

    class Meta:
        abstract = True
        ordering = ("order", "id")


class SingletonModel(models.Model):
    """A model with exactly one row, created on demand."""

    class Meta:
        abstract = True

    def save(self, *args, **kwargs):
        self.pk = 1
        super().save(*args, **kwargs)

    @classmethod
    def load(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj


class Timestamped(models.Model):
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class SiteSettings(SingletonModel, Timestamped):
    """Global identity, contact details, brand tokens and defaults.

    Everything here appears somewhere the visitor can see, so none of it is
    allowed to be a code constant.
    """

    company_name = SafeCharField(max_length=80, default="BuildLoop")
    tagline = SafeCharField(max_length=120, blank=True, default="")
    logo = models.ImageField(upload_to=image_upload_to, blank=True, null=True)
    logo_alt = SafeCharField(max_length=160, blank=True, default="")
    favicon = models.ImageField(upload_to=image_upload_to, blank=True, null=True)

    whatsapp_number = SafeCharField(max_length=32, blank=True, default="")
    whatsapp_message = SafeCharField(max_length=200, blank=True, default="")
    whatsapp_enabled = models.BooleanField(default=False)

    email = models.EmailField(blank=True, default="")
    phone = SafeCharField(max_length=32, blank=True, default="")
    location = SafeCharField(max_length=120, blank=True, default="")
    footer_legal_text = SafeCharField(max_length=160, blank=True, default="")

    announcement_text = SafeCharField(max_length=120, blank=True, default="")
    announcement_url = LinkField(blank=True, default="")
    announcement_enabled = models.BooleanField(default=False)
    announcement_starts_at = models.DateTimeField(blank=True, null=True)
    announcement_ends_at = models.DateTimeField(blank=True, null=True)

    brand_primary = HexColourField(default="#ff7a45")
    brand_accent = HexColourField(default="#ffb547")
    font_choice = models.CharField(max_length=32, choices=FONT_CHOICES, default="google-sans")

    seo_title = SafeCharField(max_length=60, blank=True, default="")
    seo_description = SafeCharField(max_length=160, blank=True, default="")
    seo_og_image = models.ImageField(upload_to=image_upload_to, blank=True, null=True)

    # Header buttons. The nav links themselves are NavItem rows.
    header_cta_label = SafeCharField(max_length=40, blank=True, default="Get started")
    header_cta_url = LinkField(blank=True, default="#contact")
    header_secondary_label = SafeCharField(max_length=40, blank=True, default="Sign in")
    header_secondary_url = LinkField(blank=True, default="")

    chat_enabled = models.BooleanField(default=False)
    chat_title = SafeCharField(max_length=40, blank=True, default="Ask us anything")
    chat_greeting = SafeCharField(max_length=200, blank=True, default="")

    class Meta:
        verbose_name_plural = "Site settings"

    def __str__(self) -> str:
        return self.company_name

    def clean(self) -> None:
        super().clean()
        problems = check_brand_contrast(self.brand_primary, self.brand_accent)
        if problems:
            raise ValidationError({"brand_primary": problems})
        if self.announcement_enabled and not self.announcement_text.strip():
            raise ValidationError({"announcement_text": "An enabled announcement bar needs text."})
        if self.announcement_starts_at and self.announcement_ends_at:
            if self.announcement_ends_at <= self.announcement_starts_at:
                raise ValidationError({"announcement_ends_at": "The end must be after the start."})
        if self.whatsapp_enabled and not self.whatsapp_number.strip():
            raise ValidationError({"whatsapp_number": "Add a WhatsApp number before enabling the button."})
        if self.whatsapp_number:
            digits = "".join(ch for ch in self.whatsapp_number if ch.isdigit())
            if not 7 <= len(digits) <= 15:
                raise ValidationError({"whatsapp_number": "Enter 7-15 digits, including the country code."})

    @property
    def announcement_is_live(self) -> bool:
        if not self.announcement_enabled or not self.announcement_text:
            return False
        now = timezone.now()
        if self.announcement_starts_at and now < self.announcement_starts_at:
            return False
        if self.announcement_ends_at and now > self.announcement_ends_at:
            return False
        return True


SECTION_KEY_CHOICES = tuple((key, spec["label"]) for key, spec in SECTION_SPECS.items())


class HomeSection(Timestamped):
    """One row per home-page block, with a fixed key from the inventory."""

    key = models.CharField(max_length=32, choices=SECTION_KEY_CHOICES, unique=True)
    enabled = models.BooleanField(default=True)
    order = models.PositiveIntegerField(default=0, db_index=True)
    eyebrow = SafeCharField(max_length=60, blank=True, default="")
    heading = SafeCharField(max_length=120, blank=True, default="")
    heading_highlight = SafeCharField(max_length=24, blank=True, default="")
    subheading = SafeCharField(max_length=300, blank=True, default="")
    layout_variant = models.CharField(max_length=32, blank=True, default="")
    background = models.CharField(
        max_length=16, choices=tuple((b, BACKGROUND_LABELS[b]) for b in BACKGROUNDS), default="dark"
    )
    cta_label = SafeCharField(max_length=40, blank=True, default="")
    cta_url = LinkField(blank=True, default="")
    image = models.ImageField(upload_to=image_upload_to, blank=True, null=True)
    image_alt = SafeCharField(max_length=160, blank=True, default="")

    class Meta:
        ordering = ("order", "id")

    def __str__(self) -> str:
        return f"{self.get_key_display()} ({self.key})"

    @property
    def spec(self) -> dict:
        return SECTION_SPECS[self.key]

    def clean(self) -> None:
        super().clean()
        spec = SECTION_SPECS.get(self.key)
        if spec is None:
            raise ValidationError({"key": "Unknown section key."})
        allowed_layouts = [value for value, _ in spec["layout_variants"]]
        if not self.layout_variant:
            self.layout_variant = spec["default_layout"]
        elif self.layout_variant not in allowed_layouts:
            raise ValidationError(
                {"layout_variant": f"This block only supports: {', '.join(allowed_layouts)}."}
            )
        if self.background not in spec["backgrounds"]:
            raise ValidationError(
                {"background": f"This block only supports: {', '.join(spec['backgrounds'])}."}
            )
        limit = spec["heading_max_length"] or 120
        if len(self.heading) > limit:
            raise ValidationError({"heading": f"Keep this heading under {limit} characters."})
        if self.heading_highlight and self.heading:
            if self.heading_highlight.lower() not in self.heading.lower():
                raise ValidationError(
                    {"heading_highlight": "The highlighted word must appear in the heading."}
                )
        # The closing CTA's button submits the form, so it has no URL of its own.
        if self.cta_label and not self.cta_url and self.key != "cta":
            raise ValidationError({"cta_url": "Add a link for this button, or clear its label."})
        if self.image and not self.image_alt.strip():
            raise ValidationError({"image_alt": "Describe the image for screen readers."})


class SectionMicrocopy(Timestamped):
    """Small editable strings inside a block (labels, notes, placeholders).

    Keeping them as rows rather than columns means the schema in schema.py
    stays the reference for what exists, its label and its limit.
    """

    section = models.ForeignKey(HomeSection, related_name="microcopy", on_delete=models.CASCADE)
    key = models.CharField(max_length=40)
    value = SafeCharField(max_length=500, blank=True, default="")

    class Meta:
        ordering = ("key",)
        constraints = [models.UniqueConstraint(fields=("section", "key"), name="unique_microcopy_key")]

    def __str__(self) -> str:
        return f"{self.section.key}.{self.key}"

    def clean(self) -> None:
        super().clean()
        spec = SECTION_SPECS.get(self.section.key) if self.section_id else None
        known = {item["key"]: item for item in (spec or {}).get("microcopy", ())}
        if self.key not in known:
            raise ValidationError({"key": f"{self.key} is not a known string for this block."})
        limit = known[self.key]["max_length"]
        if len(self.value) > limit:
            raise ValidationError({"value": f"Keep this under {limit} characters."})


class NavItem(OrderedVisible, Timestamped):
    label = SafeCharField(max_length=24)
    url = LinkField()

    def __str__(self) -> str:
        return self.label


class HeroBadge(OrderedVisible, Timestamped):
    label = SafeCharField(max_length=40)
    url = LinkField()

    def __str__(self) -> str:
        return self.label


LOGO_MARKS = (
    ("circle", "Circle"),
    ("triangle", "Triangle"),
    ("sun", "Sun"),
    ("wave", "Wave"),
    ("pin", "Pin"),
    ("orbit", "Orbit"),
    ("meridian", "Meridian"),
    ("quill", "Quill"),
)


class ClientLogo(OrderedVisible, Timestamped):
    name = SafeCharField(max_length=32)
    mark = models.CharField(max_length=16, choices=LOGO_MARKS, default="circle")
    image = models.ImageField(upload_to=image_upload_to, blank=True, null=True)
    image_alt = SafeCharField(max_length=160, blank=True, default="")

    def __str__(self) -> str:
        return self.name

    def clean(self) -> None:
        super().clean()
        if self.image and not self.image_alt.strip():
            raise ValidationError({"image_alt": "Describe the logo for screen readers."})


SERVICE_VISUALS = (
    ("collab", "Collaboration mock"),
    ("automation", "Automation mock"),
    ("analytics", "Analytics mock"),
    ("integrations", "Integrations mock"),
)

SERVICE_SPANS = ((1, "One column"), (2, "Two columns"))


class Service(OrderedVisible, Timestamped):
    title = SafeCharField(max_length=60)
    description = SafeCharField(max_length=140)
    visual = models.CharField(max_length=16, choices=SERVICE_VISUALS, default="collab")
    span = models.PositiveSmallIntegerField(choices=SERVICE_SPANS, default=1)
    image = models.ImageField(upload_to=image_upload_to, blank=True, null=True)
    image_alt = SafeCharField(max_length=160, blank=True, default="")

    def __str__(self) -> str:
        return self.title

    def clean(self) -> None:
        super().clean()
        if self.image and not self.image_alt.strip():
            raise ValidationError({"image_alt": "Describe the image for screen readers."})
        if not self.pk and Service.objects.count() >= MAX_SERVICES:
            raise ValidationError(f"The bento grid supports at most {MAX_SERVICES} services.")


HIGHLIGHT_KINDS = (
    ("note", "Note"),
    ("flow", "Flow step"),
    ("app", "App tile"),
    ("stat", "Stat"),
)


class Highlight(OrderedVisible, Timestamped):
    """The short strings inside a service's decorative mock."""

    service = models.ForeignKey(Service, related_name="highlights", on_delete=models.CASCADE)
    kind = models.CharField(max_length=8, choices=HIGHLIGHT_KINDS, default="note")
    label = SafeCharField(max_length=80)
    value = SafeCharField(max_length=24, blank=True, default="")
    colour = HexColourField(blank=True, default="")

    def __str__(self) -> str:
        return self.label


class ProcessStep(OrderedVisible, Timestamped):
    title = SafeCharField(max_length=60)
    description = SafeCharField(max_length=160)

    def __str__(self) -> str:
        return self.title


SHOWCASE_PANELS = (
    ("inbox", "Inbox panel"),
    ("board", "Board panel"),
    ("report", "Report panel"),
)


class ShowcaseTab(OrderedVisible, Timestamped):
    title = SafeCharField(max_length=32)
    description = SafeCharField(max_length=120)
    panel = models.CharField(max_length=16, choices=SHOWCASE_PANELS, default="inbox")

    def __str__(self) -> str:
        return self.title


class Stat(OrderedVisible, Timestamped):
    value = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0"))
    decimals = models.PositiveSmallIntegerField(default=0)
    suffix = SafeCharField(max_length=4, blank=True, default="")
    label = SafeCharField(max_length=48)

    class Meta:
        ordering = ("order", "id")

    def __str__(self) -> str:
        return self.label

    def clean(self) -> None:
        super().clean()
        if self.decimals > 2:
            raise ValidationError({"decimals": "Use at most two decimal places."})
        if not self.pk and Stat.objects.count() >= MAX_STATS:
            raise ValidationError(f"The metrics row holds at most {MAX_STATS} statistics.")


class Testimonial(OrderedVisible, Timestamped):
    quote = SafeTextField(max_length=300)
    author_name = SafeCharField(max_length=60)
    author_role = SafeCharField(max_length=80, blank=True, default="")
    avatar = models.ImageField(upload_to=image_upload_to, blank=True, null=True)
    avatar_alt = SafeCharField(max_length=160, blank=True, default="")
    hue = models.PositiveSmallIntegerField(default=250)
    permission_confirmed = models.BooleanField(
        default=False,
        help_text="Only publish this quote once the person has confirmed we may use it.",
    )
    is_placeholder = models.BooleanField(default=False)

    def __str__(self) -> str:
        return f"{self.author_name} - {self.quote[:40]}"

    class Meta:
        ordering = ("order", "id")
        constraints = [
            models.CheckConstraint(
                condition=models.Q(hue__lte=360), name="testimonial_hue_in_range"
            )
        ]

    def clean(self) -> None:
        super().clean()
        if self.avatar and not self.avatar_alt.strip():
            raise ValidationError({"avatar_alt": "Describe the portrait for screen readers."})
        if self.visible and not self.permission_confirmed:
            # Not an error: the row is simply unpublished. The admin shows a
            # warning and Content health flags it, so nothing is hidden silently.
            pass


class PricingPackage(OrderedVisible, Timestamped):
    name = SafeCharField(max_length=32)
    description = SafeCharField(max_length=90, blank=True, default="")
    price_monthly = models.DecimalField(max_digits=8, decimal_places=2, default=Decimal("0"))
    price_yearly = models.DecimalField(max_digits=8, decimal_places=2, default=Decimal("0"))
    price_on_request = models.BooleanField(
        default=False,
        help_text="Show a scoped-on-request label instead of a number. Use when no price is published.",
    )
    billing_note = SafeCharField(
        max_length=40, blank=True, default="", help_text="Overrides the shared billing note."
    )
    is_popular = models.BooleanField(default=False)
    cta_label = SafeCharField(max_length=40)
    cta_url = LinkField()

    def __str__(self) -> str:
        return self.name

    def clean(self) -> None:
        super().clean()
        if not self.pk and PricingPackage.objects.count() >= MAX_PRICING_PACKAGES:
            raise ValidationError(f"Pricing supports at most {MAX_PRICING_PACKAGES} packages.")


class PricingFeature(OrderedVisible, Timestamped):
    package = models.ForeignKey(PricingPackage, related_name="features", on_delete=models.CASCADE)
    label = SafeCharField(max_length=90)

    class Meta:
        ordering = ("order", "id")

    def __str__(self) -> str:
        return self.label


class FAQ(OrderedVisible, Timestamped):
    question = SafeCharField(max_length=120)
    answer = SafeTextField(max_length=600)

    class Meta:
        ordering = ("order", "id")
        verbose_name = "FAQ"

    def __str__(self) -> str:
        return self.question


class FooterColumn(OrderedVisible, Timestamped):
    title = SafeCharField(max_length=24)

    def __str__(self) -> str:
        return self.title

    def clean(self) -> None:
        super().clean()
        if not self.pk and FooterColumn.objects.count() >= MAX_FOOTER_COLUMNS:
            raise ValidationError(f"The footer layout holds at most {MAX_FOOTER_COLUMNS} columns.")


class FooterLink(OrderedVisible, Timestamped):
    column = models.ForeignKey(FooterColumn, related_name="links", on_delete=models.CASCADE)
    label = SafeCharField(max_length=32)
    url = LinkField()

    class Meta:
        ordering = ("order", "id")

    def __str__(self) -> str:
        return self.label


SOCIAL_PLATFORMS = (
    ("x", "X"),
    ("github", "GitHub"),
    ("linkedin", "LinkedIn"),
)


class SocialLink(OrderedVisible, Timestamped):
    platform = models.CharField(max_length=16, choices=SOCIAL_PLATFORMS)
    label = SafeCharField(max_length=24, blank=True, default="")
    url = LinkField()

    def __str__(self) -> str:
        return self.label or self.get_platform_display()

    def clean(self) -> None:
        super().clean()
        if not self.pk and SocialLink.objects.count() >= MAX_SOCIAL_LINKS:
            raise ValidationError(f"At most {MAX_SOCIAL_LINKS} social links are supported.")


class TeamMember(OrderedVisible, Timestamped):
    """No block renders this in the template yet; editable ahead of that."""

    name = SafeCharField(max_length=60)
    role = SafeCharField(max_length=80, blank=True, default="")
    bio = SafeTextField(max_length=400, blank=True, default="")
    photo = models.ImageField(upload_to=image_upload_to, blank=True, null=True)
    photo_alt = SafeCharField(max_length=160, blank=True, default="")

    def __str__(self) -> str:
        return self.name


class Project(OrderedVisible, Timestamped):
    """Work cards. A row can be marked as a sample rather than a client project."""

    title = SafeCharField(max_length=80)
    client = SafeCharField(max_length=80, blank=True, default="")
    summary = SafeTextField(max_length=400, blank=True, default="")
    case_study_url = LinkField(blank=True, default="")
    cover = models.ImageField(upload_to=image_upload_to, blank=True, null=True)
    cover_alt = SafeCharField(max_length=160, blank=True, default="")
    is_sample = models.BooleanField(
        default=False,
        help_text="Marks an example project. The card carries the Sample project badge.",
    )

    def __str__(self) -> str:
        return self.title

    def clean(self) -> None:
        super().clean()
        if self.cover and not self.cover_alt.strip():
            raise ValidationError({"cover_alt": "Describe the project image for screen readers."})
        if not self.pk and Project.objects.count() >= MAX_PROJECTS:
            raise ValidationError(f"Work supports at most {MAX_PROJECTS} projects.")


class ProjectScreenshot(OrderedVisible, Timestamped):
    project = models.ForeignKey(Project, related_name="screenshots", on_delete=models.CASCADE)
    image = models.ImageField(upload_to=image_upload_to)
    alt = SafeCharField(max_length=160)

    def __str__(self) -> str:
        return self.alt

    def clean(self) -> None:
        super().clean()
        if not self.alt.strip():
            raise ValidationError({"alt": "Every screenshot needs alt text."})


class SecurityPoint(OrderedVisible, Timestamped):
    """One editable practice in the Secure by default block."""

    title = SafeCharField(max_length=60)
    description = SafeCharField(max_length=200)

    class Meta:
        ordering = ("order", "id")

    def __str__(self) -> str:
        return self.title

    def clean(self) -> None:
        super().clean()
        if not self.pk and SecurityPoint.objects.count() >= MAX_SECURITY_POINTS:
            raise ValidationError(f"Secure by default holds at most {MAX_SECURITY_POINTS} points.")


class SuggestedQuestion(OrderedVisible, Timestamped):
    question = SafeCharField(max_length=120)

    def __str__(self) -> str:
        return self.question


LEAD_STATUSES = (
    ("new", "New"),
    ("contacted", "Contacted"),
    ("qualified", "Qualified"),
    ("won", "Won"),
    ("lost", "Lost"),
    ("spam", "Spam"),
)


class Lead(Timestamped):
    name = SafeCharField(max_length=80, blank=True, default="")
    phone = SafeCharField(max_length=32, blank=True, default="")
    email = models.EmailField(blank=True, default="")
    business = SafeCharField(max_length=120, blank=True, default="")
    service_interest = SafeCharField(max_length=80, blank=True, default="")
    message = SafeTextField(max_length=1500, blank=True, default="")
    source = SafeCharField(max_length=32, blank=True, default="home")
    status = models.CharField(max_length=16, choices=LEAD_STATUSES, default="new", db_index=True)
    notes = SafeTextField(max_length=2000, blank=True, default="")

    class Meta:
        ordering = ("-created_at",)

    def __str__(self) -> str:
        return f"{self.name} <{self.email or self.phone}>"

    def clean(self) -> None:
        super().clean()
        if not self.email and not self.phone:
            raise ValidationError("A lead needs an email address or a phone number.")


class ContactFormSettings(SingletonModel, Timestamped):
    submit_label = SafeCharField(max_length=40, default="Send")
    success_message = SafeCharField(max_length=200, default="Thanks. We will be in touch shortly.")
    error_message = SafeCharField(max_length=200, default="Something went wrong. Please try again.")
    notification_email = models.EmailField(blank=True, default="")

    class Meta:
        verbose_name_plural = "Contact form settings"

    def __str__(self) -> str:
        return "Contact form settings"


FORM_INPUT_TYPES = (
    ("text", "Text"),
    ("email", "Email"),
    ("tel", "Phone"),
    ("textarea", "Long text"),
)


class ContactFormField(OrderedVisible, Timestamped):
    key = models.SlugField(max_length=24, unique=True)
    label = SafeCharField(max_length=40)
    placeholder = SafeCharField(max_length=60, blank=True, default="")
    input_type = models.CharField(max_length=12, choices=FORM_INPUT_TYPES, default="text")
    required = models.BooleanField(default=False)
    maps_to = models.CharField(
        max_length=24,
        blank=True,
        default="",
        help_text="Lead column this field fills: name, email, phone, business, service_interest, message.",
    )

    def __str__(self) -> str:
        return self.label


class PageSEO(Timestamped):
    page = models.SlugField(max_length=32, unique=True, default="home")
    title = SafeCharField(max_length=60, blank=True, default="")
    description = SafeCharField(max_length=160, blank=True, default="")
    og_image = models.ImageField(upload_to=image_upload_to, blank=True, null=True)
    og_image_alt = SafeCharField(max_length=160, blank=True, default="")

    class Meta:
        ordering = ("page",)
        verbose_name = "Page SEO"
        verbose_name_plural = "Page SEO"

    def __str__(self) -> str:
        return self.page


class AuditLog(models.Model):
    """Who changed what, when. Written by signal handlers on every save."""

    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    action = models.CharField(max_length=16)
    model_label = models.CharField(max_length=64)
    object_id = models.CharField(max_length=64, blank=True, default="")
    object_repr = models.CharField(max_length=200, blank=True, default="")
    changes = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ("-created_at",)

    def __str__(self) -> str:
        return f"{self.action} {self.model_label} {self.object_id}"


class Revision(models.Model):
    """A snapshot of one row's text fields, for "restore previous version"."""

    model_label = models.CharField(max_length=64, db_index=True)
    object_id = models.CharField(max_length=64, db_index=True)
    object_repr = models.CharField(max_length=200, blank=True, default="")
    snapshot = models.JSONField(default=dict)
    reason = models.CharField(max_length=40, blank=True, default="save")
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ("-created_at",)

    def __str__(self) -> str:
        return f"{self.model_label}#{self.object_id} @ {self.created_at:%Y-%m-%d %H:%M}"


class ChatLog(models.Model):
    """Messages from the (optional) chat widget, for the admin chat screen."""

    session_id = models.CharField(max_length=64, db_index=True)
    role = models.CharField(max_length=12, default="visitor")
    message = SafeTextField(max_length=2000)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ("-created_at",)

    def __str__(self) -> str:
        return f"{self.session_id}: {self.message[:40]}"


__all__ = [
    "AuditLog",
    "ChatLog",
    "ClientLogo",
    "ContactFormField",
    "ContactFormSettings",
    "FAQ",
    "FooterColumn",
    "FooterLink",
    "HeroBadge",
    "Highlight",
    "HomeSection",
    "Lead",
    "NavItem",
    "PageSEO",
    "PricingFeature",
    "PricingPackage",
    "ProcessStep",
    "Project",
    "ProjectScreenshot",
    "Revision",
    "SectionMicrocopy",
    "SecurityPoint",
    "Service",
    "ShowcaseTab",
    "SiteSettings",
    "SocialLink",
    "Stat",
    "SuggestedQuestion",
    "TeamMember",
    "Testimonial",
    "no_html",
]
