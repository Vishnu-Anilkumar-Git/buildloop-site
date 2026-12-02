"""The single source of truth for what the home page can contain.

Every block key, layout variant, background, copy limit and microcopy label is
declared here. The models, serializers, admin API and admin UI all read from
these declarations, so adding a field is one edit rather than six.

Nothing in this module imports Django, so it stays safe to import from the
front-end parity tests.
"""

from __future__ import annotations

from typing import Final, TypedDict


class MicrocopySpec(TypedDict):
    key: str
    label: str
    max_length: int
    default: str


class SectionSpec(TypedDict):
    key: str
    label: str
    description: str
    layout_variants: tuple[tuple[str, str], ...]
    default_layout: str
    backgrounds: tuple[str, ...]
    show_eyebrow: bool
    show_heading: bool
    show_subheading: bool
    show_cta: bool
    heading_max_length: int
    chrome: bool
    microcopy: tuple[MicrocopySpec, ...]


BACKGROUNDS: Final = ("dark", "tint", "raised", "brand")
BACKGROUND_LABELS: Final = {
    "dark": "Dark (page default)",
    "tint": "Tinted surface",
    "raised": "Raised charcoal",
    "brand": "Brand glow",
}

FONT_CHOICES: Final = (
    ("google-sans", "Google Sans (template default, system fallback)"),
    ("inter", "Inter"),
    ("manrope", "Manrope"),
    ("dm-sans", "DM Sans"),
    ("plus-jakarta-sans", "Plus Jakarta Sans"),
    ("geist", "Geist"),
    ("system-ui", "System UI"),
)

# Google Fonts family names, keyed by font_choice. Empty means "do not load a
# webfont": the template's own stack already handles the fallback.
FONT_FAMILIES: Final = {
    "google-sans": "",
    "inter": "Inter:wght@400;500;600;700",
    "manrope": "Manrope:wght@400;500;600;700",
    "dm-sans": "DM+Sans:wght@400;500;600;700",
    "plus-jakarta-sans": "Plus+Jakarta+Sans:wght@400;500;600;700",
    "geist": "Geist:wght@400;500;600;700",
    "system-ui": "",
}

# CSS stacks for each approved font, so the front end never has to know them.
FONT_STACKS: Final = {
    "google-sans": "'Google Sans', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif",
    "inter": "'Inter', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif",
    "manrope": "'Manrope', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif",
    "dm-sans": "'DM Sans', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif",
    "plus-jakarta-sans": "'Plus Jakarta Sans', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif",
    "geist": "'Geist', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif",
    "system-ui": "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif",
}

# WCAG 2.1 AA for normal text.
MIN_CONTRAST_RATIO: Final = 4.5

MAX_IMAGE_ALT: Final = 160


def _micro(key: str, label: str, max_length: int, default: str) -> MicrocopySpec:
    return {"key": key, "label": label, "max_length": max_length, "default": default}


SECTION_SPECS: Final[dict[str, SectionSpec]] = {
    "header": {
        "key": "header",
        "label": "Header & navigation",
        "description": "The floating pill navigation above every block.",
        "layout_variants": (("floating-pill", "Floating pill"),),
        "default_layout": "floating-pill",
        "backgrounds": ("dark",),
        "show_eyebrow": False,
        "show_heading": False,
        "show_subheading": False,
        "show_cta": True,
        "heading_max_length": 0,
        "chrome": True,
        "microcopy": (),
    },
    "hero": {
        "key": "hero",
        "label": "Hero",
        "description": "Badge, two-line headline with a highlighted word, two buttons and the product mock.",
        "layout_variants": (("centered", "Centered"),),
        "default_layout": "centered",
        "backgrounds": ("dark", "tint", "brand"),
        "show_eyebrow": True,
        "show_heading": True,
        "show_subheading": True,
        "show_cta": True,
        "heading_max_length": 120,
        "chrome": False,
        "microcopy": (
            _micro("heading_line_two", "Second headline line", 60, "from one calm place"),
            _micro("secondary_label", "Second button label", 40, "See how it works"),
            _micro("secondary_url", "Second button link", 500, "#process"),
            _micro("footnote", "Footnote under the buttons", 120, "Free for up to 10 people. No card required."),
            _micro("highlight", "Highlighted word in the headline", 24, "calm"),
            _micro("image_alt", "Hero image alt text", MAX_IMAGE_ALT, ""),
        ),
    },
    "clients": {
        "key": "clients",
        "label": "Client logos",
        "description": "The scrolling logo marquee.",
        "layout_variants": (("marquee", "Marquee"),),
        "default_layout": "marquee",
        "backgrounds": ("dark",),
        "show_eyebrow": True,
        "show_heading": False,
        "show_subheading": False,
        "show_cta": False,
        "heading_max_length": 0,
        "chrome": False,
        "microcopy": (),
    },
    "services": {
        "key": "services",
        "label": "Services",
        "description": "The bento grid of service cards.",
        "layout_variants": (("bento", "Bento grid"),),
        "default_layout": "bento",
        "backgrounds": ("dark", "tint", "raised"),
        "show_eyebrow": True,
        "show_heading": True,
        "show_subheading": True,
        "show_cta": False,
        "heading_max_length": 120,
        "chrome": False,
        "microcopy": (),
    },
    "work": {
        "key": "work",
        "label": "Work",
        "description": "Project cards. Sample projects are labelled in the card.",
        "layout_variants": (("case-grid", "Case study grid"),),
        "default_layout": "case-grid",
        "backgrounds": ("dark", "tint", "raised"),
        "show_eyebrow": True,
        "show_heading": True,
        "show_subheading": True,
        "show_cta": False,
        "heading_max_length": 120,
        "chrome": False,
        "microcopy": (
            _micro("badge_label", "Badge on sample projects", 32, "Sample project"),
            _micro("link_label", "Case study link label", 40, "Read the case study"),
        ),
    },
    "process": {
        "key": "process",
        "label": "Process",
        "description": "Numbered steps. The number is generated from order.",
        "layout_variants": (("numbered-row", "Numbered row"),),
        "default_layout": "numbered-row",
        "backgrounds": ("dark", "tint"),
        "show_eyebrow": True,
        "show_heading": True,
        "show_subheading": False,
        "show_cta": False,
        "heading_max_length": 120,
        "chrome": False,
        "microcopy": (),
    },
    "security": {
        "key": "security",
        "label": "Secure by default",
        "description": "Editable security practices, shown as a point grid.",
        "layout_variants": (("point-grid", "Point grid"),),
        "default_layout": "point-grid",
        "backgrounds": ("dark", "tint", "raised"),
        "show_eyebrow": True,
        "show_heading": True,
        "show_subheading": True,
        "show_cta": False,
        "heading_max_length": 120,
        "chrome": False,
        "microcopy": (_micro("note", "Small note under the points", 160, ""),),
    },
    "showcase": {
        "key": "showcase",
        "label": "Showcase",
        "description": "Tab list on the left, product panel on the right.",
        "layout_variants": (("tabs-left", "Tabs on the left"),),
        "default_layout": "tabs-left",
        "backgrounds": ("dark", "tint"),
        "show_eyebrow": True,
        "show_heading": True,
        "show_subheading": False,
        "show_cta": False,
        "heading_max_length": 120,
        "chrome": False,
        "microcopy": (),
    },
    "metrics": {
        "key": "metrics",
        "label": "Metrics",
        "description": "Count-up statistics. Every number is a row in the admin, never typed in code.",
        "layout_variants": (("four-up", "Four across"),),
        "default_layout": "four-up",
        "backgrounds": ("dark", "tint"),
        "show_eyebrow": False,
        "show_heading": False,
        "show_subheading": False,
        "show_cta": False,
        "heading_max_length": 0,
        "chrome": False,
        "microcopy": (),
    },
    "testimonials": {
        "key": "testimonials",
        "label": "Testimonials",
        "description": "Only visible rows with confirmed permission are published.",
        "layout_variants": (("three-column", "Three columns"),),
        "default_layout": "three-column",
        "backgrounds": ("dark", "tint", "raised"),
        "show_eyebrow": True,
        "show_heading": True,
        "show_subheading": False,
        "show_cta": False,
        "heading_max_length": 120,
        "chrome": False,
        "microcopy": (),
    },
    "pricing": {
        "key": "pricing",
        "label": "Pricing",
        "description": "Package cards with a monthly/yearly toggle.",
        "layout_variants": (("three-card-toggle", "Three cards with toggle"),),
        "default_layout": "three-card-toggle",
        "backgrounds": ("dark", "tint"),
        "show_eyebrow": True,
        "show_heading": True,
        "show_subheading": True,
        "show_cta": False,
        "heading_max_length": 120,
        "chrome": False,
        "microcopy": (
            _micro("monthly_label", "Monthly toggle label", 24, "Monthly"),
            _micro("yearly_label", "Yearly toggle label", 24, "Yearly"),
            _micro("yearly_note", "Yearly saving note", 40, "Two months free"),
            _micro("popular_label", "Popular badge label", 20, "Popular"),
            _micro("currency_symbol", "Currency symbol", 4, "$"),
            _micro("price_free_note", "Billing note for a zero price", 40, "forever"),
            _micro("price_unit_note", "Billing note for a paid price", 40, "per person, per month"),
            _micro("price_on_request_label", "Shown when a package has no published price", 40, "Scoped with you"),
            _micro("features_heading", "Features list label (screen readers)", 40, "What is included"),
        ),
    },
    "faq": {
        "key": "faq",
        "label": "FAQ",
        "description": "Accordion of questions and answers.",
        "layout_variants": (("accordion", "Accordion"),),
        "default_layout": "accordion",
        "backgrounds": ("dark", "tint"),
        "show_eyebrow": True,
        "show_heading": True,
        "show_subheading": False,
        "show_cta": False,
        "heading_max_length": 120,
        "chrome": False,
        "microcopy": (),
    },
    "cta": {
        "key": "cta",
        "label": "Closing call to action",
        "description": "The final panel with the lead form.",
        "layout_variants": (("centered-form", "Centered form"),),
        "default_layout": "centered-form",
        "backgrounds": ("dark", "tint", "raised", "brand"),
        "show_eyebrow": True,
        "show_heading": True,
        "show_subheading": True,
        "show_cta": True,
        "heading_max_length": 120,
        "chrome": False,
        "microcopy": (
            _micro("placeholder", "Email field placeholder", 60, "you@company.com"),
            _micro("input_label", "Email field label (screen readers)", 40, "Email"),
            _micro("success_message", "Message after a successful submit", 140, "Thanks. We will be in touch shortly."),
            _micro("disclaimer", "Small print under the form", 160, "We only use your details to reply. No newsletter."),
            _micro("error_message", "Fallback error message", 140, "Something went wrong. Please try again."),
            _micro("sending_label", "Submit button label while sending", 40, "Sending"),
        ),
    },
    "footer": {
        "key": "footer",
        "label": "Footer",
        "description": "Columns, legal line and social links.",
        "layout_variants": (("four-column", "Four columns"),),
        "default_layout": "four-column",
        "backgrounds": ("dark",),
        "show_eyebrow": False,
        "show_heading": False,
        "show_subheading": True,
        "show_cta": False,
        "heading_max_length": 0,
        "chrome": True,
        "microcopy": (),
    },
}

# Render order used when seeding and as a tie-breaker for equal `order` values.
SECTION_ORDER: Final = tuple(SECTION_SPECS.keys())

PAGE_SECTION_KEYS: Final = tuple(key for key, spec in SECTION_SPECS.items() if not spec["chrome"])

# Which item table belongs to which block. Used by the admin to render the
# in-place item editor and by the serializer to attach items.
SECTION_ITEMS: Final = {
    "header": "nav_items",
    "hero": "hero_badges",
    "clients": "client_logos",
    "services": "services",
    "work": "projects",
    "process": "process_steps",
    "security": "security_points",
    "showcase": "showcase_tabs",
    "metrics": "stats",
    "testimonials": "testimonials",
    "pricing": "pricing_packages",
    "faq": "faqs",
    "cta": "contact_fields",
    "footer": "footer_columns",
}

# Legacy/aspirational models from the brief that this template has no block
# for. They are defined, editable and addressable, but nothing renders them
# until a matching block is added to the public site.
UNUSED_TABLES_NOTE = (
    "team_members, projects, security_points and suggested_questions have models and admin "
    "endpoints but no home-page block in this template; they are not rendered."
)

MAX_FOOTER_COLUMNS: Final = 4
MAX_NAV_ITEMS: Final = 6
MAX_SERVICES: Final = 6
MAX_PRICING_PACKAGES: Final = 4
MAX_STATS: Final = 4
MAX_PROJECTS: Final = 6
MAX_SECURITY_POINTS: Final = 8
MAX_SOCIAL_LINKS: Final = 6
