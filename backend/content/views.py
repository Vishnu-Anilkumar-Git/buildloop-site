"""Public and admin API endpoints.

Public reads are open and cached. Public writes are rate limited, honeypot
checked and origin checked. Admin endpoints require a staff JWT and the
matching model permission.
"""

from __future__ import annotations

import logging
from datetime import timedelta

from django.conf import settings
from django.core.files.storage import default_storage
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from . import cache, preview
from .api import same_origin_ok
from .audit import clear_current_user, restore_revision, set_current_user
from .health import content_health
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
from .payload import build_payload
from .permissions import IsContentEditor, IsStaffReader
from .serializers import (
    AuditLogSerializer,
    ChatLogSerializer,
    ClientLogoSerializer,
    ContactFormFieldSerializer,
    ContactFormSettingsSerializer,
    FAQSerializer,
    FooterColumnSerializer,
    FooterLinkSerializer,
    HeroBadgeSerializer,
    HighlightSerializer,
    HomeSectionSerializer,
    LeadSerializer,
    NavItemSerializer,
    PageSEOSerializer,
    PricingFeatureSerializer,
    PricingPackageSerializer,
    ProcessStepSerializer,
    ProjectScreenshotSerializer,
    ProjectSerializer,
    RevisionSerializer,
    SecurityPointSerializer,
    ServiceSerializer,
    ShowcaseTabSerializer,
    SiteSettingsSerializer,
    SocialLinkSerializer,
    StatSerializer,
    SuggestedQuestionSerializer,
    TeamMemberSerializer,
    TestimonialSerializer,
    format_validation_error,
)
from .validators import contrast_report, safe_upload_name, validate_image_upload

logger = logging.getLogger("content")


# --------------------------------------------------------------------------- #
# Public
# --------------------------------------------------------------------------- #


class SitePayloadView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        token = request.query_params.get("preview")
        if token and not preview.is_valid_preview_token(token):
            return Response(
                {"error": "This preview link is invalid or has expired. Ask an admin for a new one."},
                status=403,
            )
        is_preview = bool(token)

        if is_preview:
            payload = cache.get_preview()
            if payload is None:
                payload = build_payload(preview=True)
                cache.set_preview(payload, min(settings.SITE_PAYLOAD_CACHE_SECONDS, 60))
            response = Response(payload)
            # Personalised/editorial state: never stored by a shared cache.
            response["Cache-Control"] = "private, no-store"
            return response

        payload = cache.get_live()
        if payload is None:
            payload = build_payload(preview=False)
            cache.set_live(payload, settings.SITE_PAYLOAD_CACHE_SECONDS)
        response = Response(payload)
        response["Cache-Control"] = "public, max-age=60, stale-while-revalidate=300"
        return response


class LeadCreateView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "lead"

    FIELDS = {"name", "email", "phone", "business", "service_interest", "message"}

    def post(self, request):
        if not same_origin_ok(request):
            return Response({"error": "Cross-origin submissions are not accepted."}, status=403)
        data = request.data or {}
        if not isinstance(data, dict):
            raise ValidationError({"error": "Send a JSON object."})

        # Honeypot: real visitors never fill a hidden "website" field.
        if str(data.get("website", "")).strip():
            return Response({"ok": True, "message": ContactFormSettings.load().success_message})

        values = {key: str(data.get(key, "")).strip()[:1500] for key in self.FIELDS}
        fields = ContactFormField.objects.filter(visible=True)
        for field in fields:
            if field.required and not values.get(field.maps_to):
                raise ValidationError({field.maps_to or field.key: [f"{field.label} is required."]})

        # The template's closing form only asks for an email address, so a name
        # is optional. One contact method is still required.
        if not values["email"] and not values["phone"]:
            raise ValidationError({"email": ["Add an email address or a phone number."]})

        lead = Lead(
            name=values["name"][:80],
            phone=values["phone"][:32],
            email=values["email"][:254],
            business=values["business"][:120],
            service_interest=values["service_interest"][:80],
            message=values["message"][:1500],
            source="home",
        )
        try:
            lead.full_clean()
        except DjangoValidationError as error:
            raise ValidationError(format_validation_error(error)) from error
        lead.save()

        form = ContactFormSettings.load()
        return Response(
            {"ok": True, "message": form.success_message},
            status=status.HTTP_201_CREATED,
        )


class ChatMessageView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "chat"

    def post(self, request):
        if not same_origin_ok(request):
            return Response({"error": "Cross-origin submissions are not accepted."}, status=403)
        settings_row = SiteSettings.load()
        if not settings_row.chat_enabled:
            raise NotFound("Chat is not enabled.")
        data = request.data or {}
        message = str(data.get("message", "")).strip()[:2000]
        session_id = str(data.get("session_id", "")).strip()[:64] or "anonymous"
        if not message:
            raise ValidationError({"message": ["Write a message first."]})
        ChatLog.objects.create(session_id=session_id, role="visitor", message=message)
        # The widget shows the greeting as its reply; there is no bot backend.
        return Response(
            {
                "ok": True,
                "reply": settings_row.chat_greeting,
                "questions": list(
                    SuggestedQuestion.objects.filter(visible=True).values_list("question", flat=True)
                ),
            }
        )


# --------------------------------------------------------------------------- #
# Admin: generic resources
# --------------------------------------------------------------------------- #

RESOURCES: dict[str, tuple[type, type]] = {
    "sections": (HomeSection, HomeSectionSerializer),
    "nav-items": (NavItem, NavItemSerializer),
    "hero-badges": (HeroBadge, HeroBadgeSerializer),
    "client-logos": (ClientLogo, ClientLogoSerializer),
    "services": (Service, ServiceSerializer),
    "highlights": (Highlight, HighlightSerializer),
    "process-steps": (ProcessStep, ProcessStepSerializer),
    "showcase-tabs": (ShowcaseTab, ShowcaseTabSerializer),
    "stats": (Stat, StatSerializer),
    "testimonials": (Testimonial, TestimonialSerializer),
    "pricing-packages": (PricingPackage, PricingPackageSerializer),
    "pricing-features": (PricingFeature, PricingFeatureSerializer),
    "faqs": (FAQ, FAQSerializer),
    "footer-columns": (FooterColumn, FooterColumnSerializer),
    "footer-links": (FooterLink, FooterLinkSerializer),
    "social-links": (SocialLink, SocialLinkSerializer),
    "team-members": (TeamMember, TeamMemberSerializer),
    "projects": (Project, ProjectSerializer),
    "project-screenshots": (ProjectScreenshot, ProjectScreenshotSerializer),
    "security-points": (SecurityPoint, SecurityPointSerializer),
    "suggested-questions": (SuggestedQuestion, SuggestedQuestionSerializer),
    "contact-fields": (ContactFormField, ContactFormFieldSerializer),
    "page-seo": (PageSEO, PageSEOSerializer),
    "leads": (Lead, LeadSerializer),
    "chat-logs": (ChatLog, ChatLogSerializer),
}

# Resources whose rows carry `order` and can be dragged in the admin.
ORDERABLE = {
    "sections",
    "nav-items",
    "hero-badges",
    "client-logos",
    "services",
    "highlights",
    "process-steps",
    "showcase-tabs",
    "stats",
    "testimonials",
    "pricing-packages",
    "pricing-features",
    "faqs",
    "footer-columns",
    "footer-links",
    "social-links",
    "team-members",
    "projects",
    "project-screenshots",
    "security-points",
    "suggested-questions",
    "contact-fields",
}

# Read-only resources: the admin can list, not edit.
READ_ONLY = {"chat-logs"}

FILTERS = {
    "highlights": "service",
    "pricing-features": "package",
    "footer-links": "column",
    "project-screenshots": "project",
    "chat-logs": "session_id",
}


class ResourceMixin:
    resource: str

    def initial(self, request, *args, **kwargs):
        self.resource = kwargs.get("resource", "")
        entry = RESOURCES.get(self.resource)
        if entry is None:
            raise NotFound("Unknown resource.")
        self.model, self.serializer_class = entry
        super().initial(request, *args, **kwargs)

    def get_permissions(self):
        if self.resource in {"leads", "chat-logs"}:
            return [IsStaffReader()]
        return [IsContentEditor()]

    def get_queryset(self):
        queryset = self.model.objects.all()
        if hasattr(self.model, "order"):
            queryset = queryset.order_by("order", "id")
        filter_field = FILTERS.get(self.resource)
        if filter_field:
            value = self.request.query_params.get(filter_field)
            if value:
                queryset = queryset.filter(**{filter_field: value})
        if self.resource == "sections":
            kind = self.request.query_params.get("chrome")
            if kind == "page":
                queryset = queryset.exclude(key__in=["header", "footer"])
            elif kind == "chrome":
                queryset = queryset.filter(key__in=["header", "footer"])
        return queryset

    def perform_create(self, serializer):
        set_current_user(self.request.user)
        try:
            with transaction.atomic():
                serializer.save()
        finally:
            clear_current_user()

    def perform_update(self, serializer):
        set_current_user(self.request.user)
        try:
            with transaction.atomic():
                serializer.save()
        finally:
            clear_current_user()

    def perform_destroy(self, instance):
        set_current_user(self.request.user)
        try:
            instance.delete()
        finally:
            clear_current_user()


class ResourceListCreateView(ResourceMixin, generics.ListCreateAPIView):
    def get_serializer_class(self):
        return self.serializer_class

    def create(self, request, *args, **kwargs):
        if self.resource in READ_ONLY:
            return Response({"error": "This resource is read-only."}, status=405)
        return super().create(request, *args, **kwargs)


class ResourceDetailView(ResourceMixin, generics.RetrieveUpdateDestroyAPIView):
    lookup_field = "pk"

    def get_serializer_class(self):
        return self.serializer_class

    def update(self, request, *args, **kwargs):
        if self.resource in READ_ONLY:
            return Response({"error": "This resource is read-only."}, status=405)
        return super().update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        if self.resource in READ_ONLY:
            return Response({"error": "This resource is read-only."}, status=405)
        return super().destroy(request, *args, **kwargs)


class ResourceReorderView(ResourceMixin, APIView):
    """`POST {ids: [...]}` rewrites `order` to the given sequence."""

    def post(self, request, resource: str):
        if resource not in ORDERABLE:
            return Response({"error": "This resource cannot be reordered."}, status=400)
        ids = request.data.get("ids") if isinstance(request.data, dict) else None
        if not isinstance(ids, list) or not all(isinstance(value, int) for value in ids):
            return Response({"error": "Send a list of ids in the new order."}, status=400)
        rows = {row.pk: row for row in self.get_queryset().filter(pk__in=ids)}
        if len(rows) != len(set(ids)):
            return Response({"error": "Some of those rows no longer exist."}, status=409)
        set_current_user(request.user)
        try:
            with transaction.atomic():
                for index, pk in enumerate(ids):
                    row = rows[pk]
                    if row.order != index:
                        row.order = index
                        row.save(update_fields=["order", "updated_at"])
        finally:
            clear_current_user()
        return Response({"ok": True, "order": ids})


# --------------------------------------------------------------------------- #
# Admin: settings, health, preview, uploads, history
# --------------------------------------------------------------------------- #


class SiteSettingsView(APIView):
    permission_classes = [IsContentEditor]

    def get(self, request):
        return Response(SiteSettingsSerializer(SiteSettings.load()).data)

    def patch(self, request):
        instance = SiteSettings.load()
        serializer = SiteSettingsSerializer(instance, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        set_current_user(request.user)
        try:
            serializer.save()
        finally:
            clear_current_user()
        return Response(serializer.data)


class ContactFormSettingsView(APIView):
    permission_classes = [IsContentEditor]

    def get(self, request):
        return Response(ContactFormSettingsSerializer(ContactFormSettings.load()).data)

    def patch(self, request):
        instance = ContactFormSettings.load()
        serializer = ContactFormSettingsSerializer(instance, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class SchemaView(APIView):
    """Section and field metadata, so the admin UI is config-driven."""

    permission_classes = [IsStaffReader]

    def get(self, request):
        from .schema import BACKGROUND_LABELS, FONT_CHOICES, SECTION_SPECS

        sections = []
        for key, spec in SECTION_SPECS.items():
            sections.append(
                {
                    "key": key,
                    "label": spec["label"],
                    "description": spec["description"],
                    "layout_variants": [
                        {"value": value, "label": label} for value, label in spec["layout_variants"]
                    ],
                    "default_layout": spec["default_layout"],
                    "backgrounds": [
                        {"value": value, "label": BACKGROUND_LABELS[value]} for value in spec["backgrounds"]
                    ],
                    "show_eyebrow": spec["show_eyebrow"],
                    "show_heading": spec["show_heading"],
                    "show_subheading": spec["show_subheading"],
                    "show_cta": spec["show_cta"],
                    "heading_max_length": spec["heading_max_length"],
                    "chrome": spec["chrome"],
                    "microcopy": [dict(item) for item in spec["microcopy"]],
                }
            )
        return Response(
            {
                "sections": sections,
                "fonts": [{"value": value, "label": label} for value, label in FONT_CHOICES],
                "max_upload_mb": settings.MAX_UPLOAD_BYTES // (1024 * 1024),
            }
        )


class HealthView(APIView):
    permission_classes = [IsStaffReader]

    def get(self, request):
        return Response(content_health())


class PreviewTokenView(APIView):
    permission_classes = [IsContentEditor]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "preview"

    def post(self, request):
        issued = preview.make_preview_token(request.user)
        token = issued["token"]
        return Response(
            {
                "token": token,
                "expires_in": issued["expires_in"],
                "preview_url": f"{settings.PUBLIC_SITE_URL}/?preview={token}",
            }
        )


class ContrastCheckView(APIView):
    permission_classes = [IsContentEditor]

    def post(self, request):
        primary = str(request.data.get("brand_primary", ""))
        accent = str(request.data.get("brand_accent", ""))
        return Response(contrast_report(primary, accent))


class UploadView(APIView):
    permission_classes = [IsContentEditor]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        upload = request.FILES.get("file")
        if upload is None:
            return Response({"error": "No file was uploaded."}, status=400)
        try:
            validate_image_upload(upload, settings.MAX_UPLOAD_BYTES)
        except DjangoValidationError as error:
            return Response({"error": error.messages[0]}, status=400)
        name = default_storage.save(f"uploads/{safe_upload_name(upload.name)}", upload)
        return Response(
            {"url": default_storage.url(name), "name": name, "size": upload.size},
            status=status.HTTP_201_CREATED,
        )


class AuditLogView(APIView):
    permission_classes = [IsStaffReader]

    def get(self, request):
        queryset = AuditLog.objects.select_related("actor")
        model_label = request.query_params.get("model")
        object_id = request.query_params.get("object_id")
        if model_label:
            queryset = queryset.filter(model_label=model_label)
        if object_id:
            queryset = queryset.filter(object_id=object_id)
        try:
            limit = min(int(request.query_params.get("limit", 100)), 500)
        except ValueError:
            limit = 100
        return Response(AuditLogSerializer(queryset[:limit], many=True).data)


class RevisionListView(APIView):
    permission_classes = [IsContentEditor]

    def get(self, request):
        queryset = Revision.objects.select_related("created_by")
        model_label = request.query_params.get("model")
        object_id = request.query_params.get("object_id")
        if model_label:
            queryset = queryset.filter(model_label=model_label)
        if object_id:
            queryset = queryset.filter(object_id=object_id)
        try:
            limit = min(int(request.query_params.get("limit", 20)), 100)
        except ValueError:
            limit = 20
        return Response(RevisionSerializer(queryset[:limit], many=True).data)


class RevisionRestoreView(APIView):
    permission_classes = [IsContentEditor]

    def post(self, request, pk: int):
        revision = Revision.objects.filter(pk=pk).first()
        if revision is None:
            raise NotFound("That version no longer exists.")
        set_current_user(request.user)
        try:
            instance = restore_revision(revision)
        except DjangoValidationError as error:
            raise ValidationError(format_validation_error(error)) from error
        finally:
            clear_current_user()
        if isinstance(instance, SiteSettings):
            return Response(SiteSettingsSerializer(instance).data)
        return Response(HomeSectionSerializer(instance).data)


class DashboardSummaryView(APIView):
    """Counts for the admin dashboard cards."""

    permission_classes = [IsStaffReader]

    def get(self, request):
        today = timezone.now() - timedelta(days=1)
        return Response(
            {
                "sections": {
                    "total": HomeSection.objects.count(),
                    "live": HomeSection.objects.filter(enabled=True).count(),
                },
                "leads": {
                    "total": Lead.objects.count(),
                    "new": Lead.objects.filter(status="new").count(),
                    "last_24h": Lead.objects.filter(created_at__gte=today).count(),
                },
                "testimonials": {
                    "total": Testimonial.objects.count(),
                    "published": Testimonial.objects.filter(visible=True, permission_confirmed=True).count(),
                    "pending_permission": Testimonial.objects.filter(
                        visible=True, permission_confirmed=False
                    ).count(),
                },
                "health": content_health()["counts"],
            }
        )
