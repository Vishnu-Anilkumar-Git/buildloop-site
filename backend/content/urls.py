from django.urls import path

from . import views

urlpatterns = [
    # Public
    path("site/", views.SitePayloadView.as_view(), name="site-payload"),
    path("leads/", views.LeadCreateView.as_view(), name="lead-create"),
    path("chat/", views.ChatMessageView.as_view(), name="chat-message"),
    # Admin: fixed routes first, the generic resource routes last.
    path("admin/schema/", views.SchemaView.as_view(), name="admin-schema"),
    path("admin/settings/", views.SiteSettingsView.as_view(), name="admin-settings"),
    path("admin/contact-settings/", views.ContactFormSettingsView.as_view(), name="admin-contact-settings"),
    path("admin/health/", views.HealthView.as_view(), name="admin-health"),
    path("admin/summary/", views.DashboardSummaryView.as_view(), name="admin-summary"),
    path("admin/preview-token/", views.PreviewTokenView.as_view(), name="admin-preview-token"),
    path("admin/contrast/", views.ContrastCheckView.as_view(), name="admin-contrast"),
    path("admin/uploads/", views.UploadView.as_view(), name="admin-uploads"),
    path("admin/audit/", views.AuditLogView.as_view(), name="admin-audit"),
    path("admin/revisions/", views.RevisionListView.as_view(), name="admin-revisions"),
    path("admin/revisions/<int:pk>/restore/", views.RevisionRestoreView.as_view(), name="admin-revision-restore"),
    path("admin/<str:resource>/reorder/", views.ResourceReorderView.as_view(), name="admin-reorder"),
    path("admin/<str:resource>/", views.ResourceListCreateView.as_view(), name="admin-resource-list"),
    path("admin/<str:resource>/<int:pk>/", views.ResourceDetailView.as_view(), name="admin-resource-detail"),
]
