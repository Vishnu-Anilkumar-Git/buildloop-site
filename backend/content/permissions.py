from rest_framework.permissions import SAFE_METHODS, BasePermission


class IsContentEditor(BasePermission):
    """Staff only, and only with the content permission for writes.

    Reads are allowed for any staff member (the admin SPA shows the dashboard);
    writes additionally require the `content.change_*` style permission granted
    by Django's model permissions.
    """

    message = "You do not have permission to edit site content."

    def has_permission(self, request, view) -> bool:
        user = request.user
        if not user or not user.is_authenticated or not user.is_active:
            return False
        if not user.is_staff:
            return False
        model = getattr(view, "model", None) if hasattr(view, "model") else None
        if request.method in SAFE_METHODS or model is None:
            return True
        opts = model._meta
        action = {True: "change", False: "add"}
        if request.method == "DELETE":
            return user.has_perm(f"{opts.app_label}.delete_{opts.model_name}")
        if request.method in {"PATCH", "PUT"}:
            return user.has_perm(f"{opts.app_label}.change_{opts.model_name}")
        return user.has_perm(f"{opts.app_label}.{action[True]}_{opts.model_name}") or user.has_perm(
            f"{opts.app_label}.add_{opts.model_name}"
        )


class IsStaffReader(BasePermission):
    message = "Staff access required."

    def has_permission(self, request, view) -> bool:
        user = request.user
        return bool(user and user.is_authenticated and user.is_active and user.is_staff)
