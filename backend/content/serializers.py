"""Admin serializers.

Every write goes through `full_clean()` on the model, so length limits, link
scheme rules, the HTML ban and the brand contrast check are enforced in one
place regardless of which endpoint is used.
"""

from __future__ import annotations

from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from .models import (
    AuditLog,
    ChatLog,
    ClientLogo,
    ContactFormField,
    ContactFormSettings,
    FAQ,
    FooterColumn,
    FooterLink,
    HeroBadge,
    Highlight,
    HomeSection,
    Lead,
    NavItem,
    PageSEO,
    PricingFeature,
    PricingPackage,
    ProcessStep,
    Project,
    ProjectScreenshot,
    Revision,
    SectionMicrocopy,
    SecurityPoint,
    Service,
    ShowcaseTab,
    SiteSettings,
    SocialLink,
    Stat,
    SuggestedQuestion,
    TeamMember,
    Testimonial,
)
from .schema import SECTION_ITEMS, SECTION_SPECS
from .validators import contrast_report


class MediaField(serializers.CharField):
    """An image reference that crosses the API as a URL.

    Uploads happen through /api/v1/admin/uploads/ (which validates type, size
    and decodes the bytes). This field only accepts the resulting media path,
    so a client cannot point an image column at an arbitrary URL or traverse
    out of the media directory.
    """

    def __init__(self, **kwargs):
        kwargs.setdefault("required", False)
        kwargs.setdefault("allow_null", True)
        kwargs.setdefault("allow_blank", True)
        super().__init__(**kwargs)

    def to_internal_value(self, data):
        value = super().to_internal_value(data)
        if not value:
            return ""
        if ".." in value or value.startswith("//"):
            raise serializers.ValidationError("That image path is not allowed.")
        from django.conf import settings

        media_url = settings.MEDIA_URL
        if value.startswith(media_url):
            return value[len(media_url) :]
        if value.startswith("http://") or value.startswith("https://"):
            raise serializers.ValidationError("Upload the image instead of linking to it.")
        return value

    def to_representation(self, value):
        if not value:
            return None
        try:
            return value.url
        except Exception:  # noqa: BLE001 - a missing file should not break the API
            return None


def format_validation_error(error: DjangoValidationError) -> dict:
    if hasattr(error, "message_dict"):
        return {key: [str(message) for message in messages] for key, messages in error.message_dict.items()}
    return {"detail": [str(message) for message in error.messages]}


def run_full_clean(instance) -> None:
    try:
        instance.full_clean(exclude=[f.name for f in instance._meta.fields if not f.editable])
    except DjangoValidationError as error:
        raise serializers.ValidationError(format_validation_error(error)) from error


class SafeModelSerializer(serializers.ModelSerializer):
    """ModelSerializer whose validate() runs the model's own rules."""

    def validate(self, attrs):
        attrs = super().validate(attrs)
        instance = self.instance if self.instance is not None else self.Meta.model()
        for key, value in attrs.items():
            if key == "microcopy":
                continue
            setattr(instance, key, value)
        run_full_clean(instance)
        return attrs


def validate_microcopy_payload(section_key: str, data: dict) -> None:
    spec = SECTION_SPECS.get(section_key, {})
    known = {item["key"]: item for item in spec.get("microcopy", ())}
    errors = {}
    for key, value in data.items():
        if key not in known:
            errors[key] = ["This string does not belong to this block."]
            continue
        if len(value) > known[key]["max_length"]:
            errors[key] = [f"Keep this under {known[key]['max_length']} characters."]
    if errors:
        raise serializers.ValidationError({"microcopy": errors})


class HomeSectionSerializer(SafeModelSerializer):
    image = MediaField()
    # Write-only here, then filled in by to_representation: the model attribute
    # is a related manager, not a dict, so DRF must not read it directly.
    microcopy = serializers.DictField(
        child=serializers.CharField(allow_blank=True), required=False, write_only=True
    )
    item_count = serializers.SerializerMethodField()
    published_item_count = serializers.SerializerMethodField()
    status = serializers.SerializerMethodField()
    item_kind = serializers.SerializerMethodField()

    class Meta:
        model = HomeSection
        fields = [
            "id",
            "key",
            "enabled",
            "order",
            "eyebrow",
            "heading",
            "heading_highlight",
            "subheading",
            "layout_variant",
            "background",
            "cta_label",
            "cta_url",
            "image",
            "image_alt",
            "microcopy",
            "item_count",
            "published_item_count",
            "status",
            "item_kind",
            "updated_at",
        ]
        read_only_fields = ["updated_at"]

    def to_representation(self, instance):
        data = super().to_representation(instance)
        stored = {row.key: row.value for row in instance.microcopy.all()}
        spec = SECTION_SPECS.get(instance.key, {})
        data["microcopy"] = {
            item["key"]: stored.get(item["key"], item["default"]) for item in spec.get("microcopy", ())
        }
        return data

    def _items(self, instance):
        kind = SECTION_ITEMS.get(instance.key)
        if kind == "nav_items":
            return NavItem.objects.all()
        if kind == "hero_badges":
            return HeroBadge.objects.all()
        if kind == "client_logos":
            return ClientLogo.objects.all()
        if kind == "services":
            return Service.objects.all()
        if kind == "projects":
            return Project.objects.all()
        if kind == "process_steps":
            return ProcessStep.objects.all()
        if kind == "security_points":
            return SecurityPoint.objects.all()
        if kind == "showcase_tabs":
            return ShowcaseTab.objects.all()
        if kind == "stats":
            return Stat.objects.all()
        if kind == "testimonials":
            return Testimonial.objects.all()
        if kind == "pricing_packages":
            return PricingPackage.objects.all()
        if kind == "faqs":
            return FAQ.objects.all()
        if kind == "contact_fields":
            return ContactFormField.objects.all()
        if kind == "footer_columns":
            return FooterColumn.objects.all()
        return NavItem.objects.none()

    def get_item_count(self, instance) -> int:
        return self._items(instance).count()

    def get_published_item_count(self, instance) -> int:
        queryset = self._items(instance)
        if instance.key == "testimonials":
            return queryset.filter(visible=True, permission_confirmed=True).count()
        if hasattr(queryset.model, "visible"):
            return queryset.filter(visible=True).count()
        return queryset.count()

    def get_item_kind(self, instance) -> str:
        return SECTION_ITEMS.get(instance.key, "")

    def get_status(self, instance) -> str:
        if not instance.enabled:
            return "hidden"
        if self.get_published_item_count(instance) == 0 and not instance.heading.strip():
            return "empty"
        return "live"

    def validate(self, attrs):
        attrs = super().validate(attrs)
        microcopy = attrs.get("microcopy")
        key = attrs.get("key", getattr(self.instance, "key", ""))
        if microcopy:
            validate_microcopy_payload(key, microcopy)
        return attrs

    def _save_microcopy(self, instance, data: dict) -> None:
        for key, value in data.items():
            row, _ = SectionMicrocopy.objects.get_or_create(section=instance, key=key)
            row.value = value
            row.full_clean()
            row.save()

    def create(self, validated_data):
        microcopy = validated_data.pop("microcopy", None)
        instance = super().create(validated_data)
        if microcopy:
            self._save_microcopy(instance, microcopy)
        return instance

    def update(self, instance, validated_data):
        microcopy = validated_data.pop("microcopy", None)
        instance = super().update(instance, validated_data)
        if microcopy is not None:
            self._save_microcopy(instance, microcopy)
        return instance


class SiteSettingsSerializer(SafeModelSerializer):
    logo = MediaField()
    favicon = MediaField()
    seo_og_image = MediaField()
    brand_contrast = serializers.SerializerMethodField()

    class Meta:
        model = SiteSettings
        fields = [
            "company_name",
            "tagline",
            "logo",
            "logo_alt",
            "favicon",
            "whatsapp_number",
            "whatsapp_message",
            "whatsapp_enabled",
            "email",
            "phone",
            "location",
            "footer_legal_text",
            "announcement_text",
            "announcement_url",
            "announcement_enabled",
            "announcement_starts_at",
            "announcement_ends_at",
            "brand_primary",
            "brand_accent",
            "font_choice",
            "seo_title",
            "seo_description",
            "seo_og_image",
            "header_cta_label",
            "header_cta_url",
            "header_secondary_label",
            "header_secondary_url",
            "chat_enabled",
            "chat_title",
            "chat_greeting",
            "brand_contrast",
            "updated_at",
        ]
        read_only_fields = ["updated_at", "brand_contrast"]

    def get_brand_contrast(self, instance) -> dict:
        return contrast_report(instance.brand_primary, instance.brand_accent)


class NavItemSerializer(SafeModelSerializer):
    class Meta:
        model = NavItem
        fields = ["id", "label", "url", "order", "visible"]


class HeroBadgeSerializer(SafeModelSerializer):
    class Meta:
        model = HeroBadge
        fields = ["id", "label", "url", "order", "visible"]


class ClientLogoSerializer(SafeModelSerializer):
    image = MediaField()

    class Meta:
        model = ClientLogo
        fields = ["id", "name", "mark", "image", "image_alt", "order", "visible"]


class ServiceSerializer(SafeModelSerializer):
    image = MediaField()

    class Meta:
        model = Service
        fields = ["id", "title", "description", "visual", "span", "image", "image_alt", "order", "visible"]


class HighlightSerializer(SafeModelSerializer):
    class Meta:
        model = Highlight
        fields = ["id", "service", "kind", "label", "value", "colour", "order", "visible"]


class ProcessStepSerializer(SafeModelSerializer):
    class Meta:
        model = ProcessStep
        fields = ["id", "title", "description", "order", "visible"]


class ShowcaseTabSerializer(SafeModelSerializer):
    class Meta:
        model = ShowcaseTab
        fields = ["id", "title", "description", "panel", "order", "visible"]


class StatSerializer(SafeModelSerializer):
    class Meta:
        model = Stat
        fields = ["id", "value", "decimals", "suffix", "label", "order", "visible"]


class TestimonialSerializer(SafeModelSerializer):
    avatar = MediaField()

    class Meta:
        model = Testimonial
        fields = [
            "id",
            "quote",
            "author_name",
            "author_role",
            "avatar",
            "avatar_alt",
            "hue",
            "permission_confirmed",
            "is_placeholder",
            "order",
            "visible",
        ]


class PricingFeatureSerializer(SafeModelSerializer):
    class Meta:
        model = PricingFeature
        fields = ["id", "package", "label", "order", "visible"]


class PricingPackageSerializer(SafeModelSerializer):
    features = PricingFeatureSerializer(many=True, read_only=True)

    class Meta:
        model = PricingPackage
        fields = [
            "id",
            "name",
            "description",
            "price_monthly",
            "price_yearly",
            "price_on_request",
            "billing_note",
            "is_popular",
            "cta_label",
            "cta_url",
            "features",
            "order",
            "visible",
        ]


class FAQSerializer(SafeModelSerializer):
    class Meta:
        model = FAQ
        fields = ["id", "question", "answer", "order", "visible"]


class FooterLinkSerializer(SafeModelSerializer):
    class Meta:
        model = FooterLink
        fields = ["id", "column", "label", "url", "order", "visible"]


class FooterColumnSerializer(SafeModelSerializer):
    links = FooterLinkSerializer(many=True, read_only=True)

    class Meta:
        model = FooterColumn
        fields = ["id", "title", "links", "order", "visible"]


class SocialLinkSerializer(SafeModelSerializer):
    class Meta:
        model = SocialLink
        fields = ["id", "platform", "label", "url", "order", "visible"]


class TeamMemberSerializer(SafeModelSerializer):
    photo = MediaField()

    class Meta:
        model = TeamMember
        fields = ["id", "name", "role", "bio", "photo", "photo_alt", "order", "visible"]


class ProjectScreenshotSerializer(SafeModelSerializer):
    image = MediaField()

    class Meta:
        model = ProjectScreenshot
        fields = ["id", "project", "image", "alt", "order", "visible"]


class ProjectSerializer(SafeModelSerializer):
    cover = MediaField()
    screenshots = ProjectScreenshotSerializer(many=True, read_only=True)

    class Meta:
        model = Project
        fields = [
            "id",
            "title",
            "client",
            "summary",
            "case_study_url",
            "cover",
            "cover_alt",
            "is_sample",
            "screenshots",
            "order",
            "visible",
        ]


class SecurityPointSerializer(SafeModelSerializer):
    class Meta:
        model = SecurityPoint
        fields = ["id", "title", "description", "order", "visible"]


class SuggestedQuestionSerializer(SafeModelSerializer):
    class Meta:
        model = SuggestedQuestion
        fields = ["id", "question", "order", "visible"]


class ContactFormFieldSerializer(SafeModelSerializer):
    class Meta:
        model = ContactFormField
        fields = ["id", "key", "label", "placeholder", "input_type", "required", "maps_to", "order", "visible"]


class ContactFormSettingsSerializer(SafeModelSerializer):
    class Meta:
        model = ContactFormSettings
        fields = ["submit_label", "success_message", "error_message", "notification_email", "updated_at"]
        read_only_fields = ["updated_at"]


class PageSEOSerializer(SafeModelSerializer):
    og_image = MediaField()

    class Meta:
        model = PageSEO
        fields = ["id", "page", "title", "description", "og_image", "og_image_alt"]


class LeadSerializer(SafeModelSerializer):
    class Meta:
        model = Lead
        fields = [
            "id",
            "name",
            "phone",
            "email",
            "business",
            "service_interest",
            "message",
            "source",
            "status",
            "notes",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["created_at", "updated_at"]


class ChatLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = ChatLog
        fields = ["id", "session_id", "role", "message", "created_at"]
        read_only_fields = ["id", "session_id", "role", "message", "created_at"]


class AuditLogSerializer(serializers.ModelSerializer):
    actor_label = serializers.SerializerMethodField()

    class Meta:
        model = AuditLog
        fields = ["id", "actor_label", "action", "model_label", "object_id", "object_repr", "changes", "created_at"]
        read_only_fields = fields

    def get_actor_label(self, instance) -> str:
        if not instance.actor:
            return "system"
        return instance.actor.get_username()


class RevisionSerializer(serializers.ModelSerializer):
    created_by_label = serializers.SerializerMethodField()

    class Meta:
        model = Revision
        fields = ["id", "model_label", "object_id", "object_repr", "snapshot", "reason", "created_by_label", "created_at"]
        read_only_fields = fields

    def get_created_by_label(self, instance) -> str:
        if not instance.created_by:
            return "system"
        return instance.created_by.get_username()
