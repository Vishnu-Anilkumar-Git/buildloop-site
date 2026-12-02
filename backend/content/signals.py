"""Signals: audit trail, revision snapshots, cache invalidation, rebuild hook.

Connected once in `ContentConfig.ready`. Audit/revision rows are not themselves
watched, so saving an AuditLog never recurses.
"""

from __future__ import annotations

from django.db.models.signals import post_delete, post_save, pre_save
from django.dispatch import receiver

from . import cache, rebuild
from .audit import get_current_user, json_safe, record_revision
from .models import (
    AuditLog,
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
    PageSEO,
    PricingFeature,
    PricingPackage,
    ProcessStep,
    Project,
    ProjectScreenshot,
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

CONTENT_MODELS = (
    SiteSettings,
    HomeSection,
    SectionMicrocopy,
    NavItem,
    HeroBadge,
    ClientLogo,
    Service,
    Highlight,
    ProcessStep,
    ShowcaseTab,
    Stat,
    Testimonial,
    PricingPackage,
    PricingFeature,
    FAQ,
    FooterColumn,
    FooterLink,
    SocialLink,
    TeamMember,
    Project,
    ProjectScreenshot,
    SecurityPoint,
    SuggestedQuestion,
    ContactFormField,
    ContactFormSettings,
    PageSEO,
)

IGNORED_FIELDS = {"created_at", "updated_at"}


def _diff(instance) -> dict:
    before = getattr(instance, "_audit_before", None)
    changes: dict[str, dict] = {}
    for field in instance._meta.concrete_fields:
        if field.name in IGNORED_FIELDS:
            continue
        value = getattr(instance, field.attname)
        old = (before or {}).get(field.attname)
        if before is None or old != value:
            changes[field.name] = {"from": json_safe(old), "to": json_safe(value)}
    return changes


@receiver(pre_save)
def capture_before_save(sender, instance, **kwargs):
    if sender not in CONTENT_MODELS:
        return
    if not instance.pk:
        instance._audit_before = None
        return
    try:
        previous = sender.objects.get(pk=instance.pk)
    except sender.DoesNotExist:  # pragma: no cover - race with a delete
        instance._audit_before = None
        return
    instance._audit_before = {f.attname: getattr(previous, f.attname) for f in previous._meta.concrete_fields}


@receiver(post_save)
def record_content_change(sender, instance, created, **kwargs):
    if sender not in CONTENT_MODELS:
        return
    changes = _diff(instance)
    if created or changes:
        AuditLog.objects.create(
            actor=get_current_user() if getattr(get_current_user(), "pk", None) else None,
            action="created" if created else "updated",
            model_label=sender._meta.label_lower,
            object_id=str(instance.pk),
            object_repr=str(instance)[:200],
            changes={k: v for k, v in changes.items()} if created else changes,
        )
    if not created:
        record_revision(instance, reason="save")
    else:
        record_revision(instance, reason="create")
    cache.invalidate()
    rebuild.schedule()


@receiver(post_delete)
def record_content_delete(sender, instance, **kwargs):
    if sender not in CONTENT_MODELS:
        return
    AuditLog.objects.create(
        actor=get_current_user() if getattr(get_current_user(), "pk", None) else None,
        action="deleted",
        model_label=sender._meta.label_lower,
        object_id=str(instance.pk),
        object_repr=str(instance)[:200],
        changes={},
    )
    cache.invalidate()
    rebuild.schedule()


def connect() -> None:  # pragma: no cover - kept for explicit use in tests
    for model in CONTENT_MODELS:
        pre_save.connect(capture_before_save, sender=model)
        post_save.connect(record_content_change, sender=model)
        post_delete.connect(record_content_delete, sender=model)


__all__ = [
    "CONTENT_MODELS",
    "capture_before_save",
    "record_content_change",
    "record_content_delete",
]
