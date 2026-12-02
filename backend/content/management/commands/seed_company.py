"""Seed the home page's content from this file, idempotently.

`python manage.py seed_company` is safe to run repeatedly: rows are matched on
their natural key and only created when missing. `--force` refreshes existing
rows, and `--reset` clears the content tables first, which is how the template's
placeholder copy was replaced with this site's own copy.

Honesty rules for this seed
---------------------------
There are no client logos, no metrics, no testimonials and no published prices
because the company cannot yet prove those facts. The Work rows are explicitly
marked as samples, and every price is "on request" until real prices exist.
"""

from __future__ import annotations

from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import transaction

from content.models import (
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
    SectionMicrocopy,
    SecurityPoint,
    Service,
    ShowcaseTab,
    SiteSettings,
    SocialLink,
    Stat,
    SuggestedQuestion,
    Testimonial,
)
from content.schema import FONT_FAMILIES, FONT_STACKS, SECTION_SPECS

# key, defaults
SECTIONS = [
    (
        "header",
        {"order": 0, "enabled": True, "cta_label": "Start a project", "cta_url": "#cta"},
    ),
    (
        "hero",
        {
            "order": 1,
            "enabled": True,
            "heading": "Software, built",
            "subheading": (
                "BuildLoop is an independent software company. We design, build and ship web "
                "products with the people who use them."
            ),
            "cta_label": "Start a project",
            "cta_url": "#cta",
            "background": "dark",
        },
    ),
    # No invented clients: the marquee stays off until real logos exist.
    ("clients", {"order": 20, "enabled": False, "eyebrow": ""}),
    (
        "services",
        {
            "order": 2,
            "enabled": True,
            "eyebrow": "What we do",
            "heading": "A small team, end to end",
            "subheading": (
                "Strategy, design and engineering in one loop, from the first sketch to a "
                "release people can use."
            ),
        },
    ),
    (
        "work",
        {
            "order": 3,
            "enabled": True,
            "eyebrow": "Selected work",
            "heading": "What we've been building",
            "subheading": (
                "The public portfolio is still being put together. The cards below are "
                "layout samples, not client engagements."
            ),
            "background": "raised",
        },
    ),
    (
        "process",
        {
            "order": 4,
            "enabled": True,
            "eyebrow": "How we work",
            "heading": "A short loop, run properly",
        },
    ),
    (
        "security",
        {
            "order": 5,
            "enabled": True,
            "eyebrow": "Secure by default",
            "heading": "Security is part of the build",
            "subheading": (
                "The practices we bring to every project. We do not claim certifications "
                "we have not earned."
            ),
            "background": "tint",
        },
    ),
    # Removed from the page: the template's product-tour block.
    ("showcase", {"order": 21, "enabled": False, "eyebrow": "", "heading": ""}),
    # Hidden until real, verifiable numbers exist.
    ("metrics", {"order": 22, "enabled": False}),
    (
        "testimonials",
        {
            "order": 7,
            "enabled": True,
            "eyebrow": "Testimonials",
            "heading": "What clients say",
        },
    ),
    (
        "pricing",
        {
            "order": 6,
            "enabled": True,
            "eyebrow": "Ways to work",
            "heading": "Every engagement is scoped first",
            "subheading": (
                "We agree the deliverables, the time and the price in writing before work starts."
            ),
        },
    ),
    (
        "faq",
        {"order": 8, "enabled": True, "eyebrow": "Questions", "heading": "Before we start"},
    ),
    (
        "cta",
        {
            "order": 9,
            "enabled": True,
            "heading": "Tell us what you're building",
            "subheading": (
                "A short note about the problem is enough. We'll reply with questions, "
                "not a sales deck."
            ),
            "cta_label": "Send a note",
            "background": "brand",
        },
    ),
    (
        "footer",
        {
            "order": 10,
            "enabled": True,
            "subheading": (
                "An independent software company. Design and engineering, from first sketch "
                "to production."
            ),
        },
    ),
]

# Small strings inside each block. Anything not listed keeps its schema default.
MICROCOPY = {
    "hero": {
        "heading_line_two": "properly.",
        "highlight": "properly",
        "secondary_label": "See how we work",
        "secondary_url": "#process",
        "footnote": "No sales sequence. Tell us what you're building and we'll reply.",
    },
    "work": {
        "badge_label": "Sample project",
        "link_label": "Read the case study",
    },
    "security": {
        "note": "Ask us for the current security notes for your project.",
    },
    "pricing": {
        "price_on_request_label": "Scoped with you",
    },
}

NAV_ITEMS = [
    ("Services", "#services"),
    ("Work", "#work"),
    ("Process", "#process"),
    ("Security", "#security"),
    ("Pricing", "#pricing"),
]

HERO_BADGES = [("Open for new projects", "#cta")]

SERVICES = [
    {
        "title": "Product engineering",
        "description": "Web applications designed, built and maintained by the same small team.",
        "visual": "collab",
        "span": 2,
        "highlights": [
            ("note", "Ship in small, reviewable steps.", "", ""),
        ],
    },
    {
        "title": "Platform and delivery",
        "description": "Environments, pipelines and monitoring that make releases uneventful.",
        "visual": "automation",
        "span": 1,
        "highlights": [
            ("flow", "Commit", "", "#ff7a45"),
            ("flow", "Test and review", "", "#ff4d6d"),
            ("flow", "Deploy", "", "#ffb547"),
        ],
    },
    {
        "title": "Product analytics",
        "description": "Instrument the product so decisions rest on evidence, not opinion.",
        "visual": "analytics",
        "span": 1,
        "highlights": [("stat", "We track", "outcomes", "")],
    },
    {
        "title": "Works with your stack",
        "description": "We work alongside the tools your team already uses, rather than replacing them.",
        "visual": "integrations",
        "span": 2,
        "highlights": [
            ("app", name, name[0], "")
            for name in (
                "GitHub",
                "Slack",
                "Figma",
                "Linear",
                "Notion",
                "Vercel",
                "Sentry",
                "Stripe",
                "Jira",
                "Drive",
                "Zoom",
                "Intercom",
            )
        ],
    },
]

PROJECTS = [
    {
        "title": "Inventory console",
        "summary": (
            "A sample internal tool: stock levels, reorder points and supplier notes on one "
            "screen, built for a warehouse team with no patience for spreadsheets."
        ),
    },
    {
        "title": "Booking flow",
        "summary": (
            "A sample booking product: availability, payment and confirmation in four steps, "
            "with an admin view for the people running the calendar."
        ),
    },
    {
        "title": "Reporting dashboard",
        "summary": (
            "A sample analytics view: weekly active use and cohort retention, readable by "
            "people who do not live in a BI tool."
        ),
    },
]

PROCESS_STEPS = [
    (
        "Understand the problem",
        "We start with your users, your constraints and the outcome you need. No boilerplate proposal.",
    ),
    (
        "Build in the open",
        "Short cycles, working software and something you can click at the end of every week.",
    ),
    (
        "Ship and stay",
        "You get documented code and a proper handover, and we stay available while your team takes it on.",
    ),
]

SECURITY_POINTS = [
    (
        "Least privilege",
        "Access is scoped to the task, reviewed, and removed when it is no longer needed.",
    ),
    (
        "Encrypted in transit",
        "HTTPS everywhere, with HSTS and secure cookies in production.",
    ),
    (
        "Dependencies kept current",
        "Automated update checks and a deliberately short list of third-party packages.",
    ),
    (
        "Backups you can restore",
        "Scheduled backups, with a restore tested before launch rather than after an incident.",
    ),
    (
        "Input treated as hostile",
        "Validation on the way in and escaping on the way out, on both sides of the API.",
    ),
    (
        "Audit trails",
        "Content changes are logged with who changed what, and previous versions can be restored.",
    ),
]

PRICING = [
    {
        "name": "Discovery sprint",
        "description": "A short, fixed piece of work to de-risk the build.",
        "popular": False,
        "features": [
            "Problem and user interviews",
            "Technical spike",
            "Written scope and estimate",
        ],
    },
    {
        "name": "Product build",
        "description": "A small team that ships working software every week.",
        "popular": True,
        "features": [
            "Design and engineering",
            "Weekly demo",
            "Tests and documentation",
            "Handover to your team",
        ],
    },
    {
        "name": "Ongoing support",
        "description": "Keep the product healthy after launch.",
        "popular": False,
        "features": [
            "Monitoring and fixes",
            "Small improvements",
            "A direct channel to the team",
        ],
    },
]

FAQS = [
    (
        "What kind of projects do you take on?",
        "Web products where design and engineering both matter: new builds, rebuilds, and "
        "ongoing work on a product that already has users.",
    ),
    (
        "How long does a project take?",
        "It depends on scope. A discovery sprint is short. A first usable release is usually "
        "measured in weeks, and we agree the milestones in writing before we start.",
    ),
    (
        "Do you work with our existing team?",
        "Yes. We can lead the build, join your team, or pair with your engineers. The working "
        "agreement is the same either way.",
    ),
    (
        "What do you need from us?",
        "Someone who can make product decisions, access to the people who use the product, and "
        "a way to review work each week.",
    ),
    (
        "How do you price work?",
        "Each engagement is scoped in writing. We agree the deliverables, the time and the "
        "price before work starts.",
    ),
    (
        "Who owns the code?",
        "You do. The repository, infrastructure and documentation are yours from the first commit.",
    ),
]

FOOTER_COLUMNS = [
    (
        "Site",
        [
            ("Services", "#services"),
            ("Work", "#work"),
            ("Process", "#process"),
            ("Security", "#security"),
        ],
    ),
    (
        "More",
        [
            ("Pricing", "#pricing"),
            ("FAQ", "#faq"),
            ("Start a project", "#cta"),
        ],
    ),
]

SUGGESTED_QUESTIONS = [
    "What do you build?",
    "How do you price work?",
    "Who owns the code?",
]

# Every content table this command owns. `--reset` clears these (and their
# children through cascade) so a changed seed cannot leave old copy behind.
CONTENT_MODELS = (
    Project,
    SecurityPoint,
    ClientLogo,
    Stat,
    Testimonial,
    Service,
    ProcessStep,
    ShowcaseTab,
    PricingPackage,
    FAQ,
    FooterColumn,
    SocialLink,
    NavItem,
    HeroBadge,
    SuggestedQuestion,
    ContactFormField,
    ContactFormSettings,
    SectionMicrocopy,
    HomeSection,
    PageSEO,
    SiteSettings,
)


class Command(BaseCommand):
    help = "Seed the home page's own content idempotently."

    def add_arguments(self, parser):
        parser.add_argument("--force", action="store_true", help="Overwrite existing rows with seed values.")
        parser.add_argument(
            "--reset",
            action="store_true",
            help="Delete the content tables first, then seed. Used when replacing template copy.",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        force: bool = options["force"]

        if options["reset"]:
            for model in CONTENT_MODELS:
                model.objects.all().delete()
            self.stdout.write("seed_company: content tables cleared.")

        created = updated = 0

        def upsert(queryset, lookup, defaults):
            nonlocal created, updated
            model = queryset.model
            row = model.objects.filter(**lookup).first()
            if row is None:
                row = model(**lookup, **defaults)
                row.save()
                created += 1
                return row
            if force:
                for key, value in defaults.items():
                    setattr(row, key, value)
                row.save()
                updated += 1
            return row

        # Site settings ------------------------------------------------------
        is_new_site = not SiteSettings.objects.exists()
        settings_row = SiteSettings.load()
        site_defaults = {
            "company_name": "BuildLoop",
            "tagline": (
                "An independent software company building web products from first sketch "
                "to production."
            ),
            "email": "",
            "phone": "",
            "location": "",
            "footer_legal_text": "© BuildLoop. All rights reserved.",
            "brand_primary": "#ff7a45",
            "brand_accent": "#ffb547",
            "font_choice": "google-sans",
            "seo_title": "BuildLoop — software design and engineering",
            "seo_description": (
                "BuildLoop is an independent software company. We design, build and ship web "
                "products with the teams who use them."
            ),
            "whatsapp_enabled": False,
            "whatsapp_number": "",
            "whatsapp_message": "Hi BuildLoop, I would like to talk about a project.",
            "announcement_enabled": False,
            "header_cta_label": "Start a project",
            "header_cta_url": "#cta",
            "header_secondary_label": "How we work",
            "header_secondary_url": "#process",
            "chat_enabled": False,
            "chat_title": "Ask us anything",
            "chat_greeting": "Thanks for stopping by. Leave a question and we will reply by email.",
        }
        if force or is_new_site:
            for key, value in site_defaults.items():
                setattr(settings_row, key, value)
            settings_row.save()

        # Sections and their microcopy ---------------------------------------
        for key, values in SECTIONS:
            spec = SECTION_SPECS[key]
            defaults = {
                "enabled": True,
                "layout_variant": spec["default_layout"],
                "background": "dark",
                "eyebrow": "",
                "heading": "",
                "subheading": "",
                "cta_label": "",
                "cta_url": "",
                **values,
            }
            section = upsert(HomeSection.objects, {"key": key}, defaults)
            overrides = MICROCOPY.get(key, {})
            for item in spec["microcopy"]:
                upsert(
                    SectionMicrocopy.objects,
                    {"section": section, "key": item["key"]},
                    {"value": overrides.get(item["key"], item["default"])},
                )

        # Header ------------------------------------------------------------
        for index, (label, url) in enumerate(NAV_ITEMS):
            upsert(NavItem.objects, {"label": label}, {"url": url, "order": index, "visible": True})

        # Hero --------------------------------------------------------------
        for index, (label, url) in enumerate(HERO_BADGES):
            upsert(HeroBadge.objects, {"label": label}, {"url": url, "order": index, "visible": True})

        # Services and their captions ----------------------------------------
        for index, data in enumerate(SERVICES):
            service = upsert(
                Service.objects,
                {"title": data["title"]},
                {
                    "description": data["description"],
                    "visual": data["visual"],
                    "span": data["span"],
                    "order": index,
                    "visible": True,
                },
            )
            for position, (kind, label, value, colour) in enumerate(data["highlights"]):
                upsert(
                    Highlight.objects,
                    {"service": service, "label": label},
                    {"kind": kind, "value": value, "colour": colour, "order": position, "visible": True},
                )

        # Work ---------------------------------------------------------------
        for index, data in enumerate(PROJECTS):
            upsert(
                Project.objects,
                {"title": data["title"]},
                {
                    "client": "",
                    "summary": data["summary"],
                    "case_study_url": "",
                    "is_sample": True,
                    "order": index,
                    "visible": True,
                },
            )

        # Process -----------------------------------------------------------
        for index, (title, description) in enumerate(PROCESS_STEPS):
            upsert(
                ProcessStep.objects,
                {"title": title},
                {"description": description, "order": index, "visible": True},
            )

        # Secure by default --------------------------------------------------
        for index, (title, description) in enumerate(SECURITY_POINTS):
            upsert(
                SecurityPoint.objects,
                {"title": title},
                {"description": description, "order": index, "visible": True},
            )

        # Pricing ------------------------------------------------------------
        for index, data in enumerate(PRICING):
            package = upsert(
                PricingPackage.objects,
                {"name": data["name"]},
                {
                    "description": data["description"],
                    "price_monthly": Decimal("0"),
                    "price_yearly": Decimal("0"),
                    "price_on_request": True,
                    "is_popular": data["popular"],
                    "cta_label": "Talk to us",
                    "cta_url": "#cta",
                    "order": index,
                    "visible": True,
                },
            )
            for position, feature in enumerate(data["features"]):
                upsert(
                    PricingFeature.objects,
                    {"package": package, "label": feature},
                    {"order": position, "visible": True},
                )

        # FAQ ---------------------------------------------------------------
        for index, (question, answer) in enumerate(FAQS):
            upsert(
                FAQ.objects,
                {"question": question},
                {"answer": answer, "order": index, "visible": True},
            )

        # Footer -------------------------------------------------------------
        for index, (title, links) in enumerate(FOOTER_COLUMNS):
            column = upsert(FooterColumn.objects, {"title": title}, {"order": index, "visible": True})
            for position, (label, url) in enumerate(links):
                upsert(
                    FooterLink.objects,
                    {"column": column, "label": label},
                    {"url": url, "order": position, "visible": True},
                )

        # Contact form --------------------------------------------------------
        is_new_form = not ContactFormSettings.objects.exists()
        form = ContactFormSettings.load()
        if force or is_new_form:
            form.submit_label = "Send a note"
            form.success_message = "Thanks. We will reply to the address you gave us."
            form.error_message = "Something went wrong. Please try again."
            form.save()

        upsert(
            ContactFormField.objects,
            {"key": "email"},
            {
                "label": "Email",
                "placeholder": "you@company.com",
                "input_type": "email",
                "required": True,
                "maps_to": "email",
                "order": 0,
                "visible": True,
            },
        )

        # Chat prompts (hidden while chat is off) ------------------------------
        for index, question in enumerate(SUGGESTED_QUESTIONS):
            upsert(
                SuggestedQuestion.objects,
                {"question": question},
                {"order": index, "visible": True},
            )

        # SEO -----------------------------------------------------------------
        upsert(
            PageSEO.objects,
            {"page": "home"},
            {
                "title": site_defaults["seo_title"],
                "description": site_defaults["seo_description"],
            },
        )

        self.stdout.write(self.style.SUCCESS(f"seed_company: {created} created, {updated} updated."))
        self.stdout.write(
            f"Font: {site_defaults['font_choice']} "
            f"({FONT_FAMILIES[site_defaults['font_choice']] or 'no webfont; ' + FONT_STACKS['google-sans']})"
        )
        self.stdout.write(
            self.style.WARNING(
                "No client logos, metrics or testimonials are seeded because the site cannot "
                "prove those facts yet. Work rows are marked as samples and all prices are "
                "'on request'. Add real rows in the admin when they exist."
            )
        )
