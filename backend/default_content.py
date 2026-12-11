"""Default site_content seed structure matching the current homepage assets.

Used to auto-seed Firebase RTDB on first run (consuming zero Cloudinary quota until
the admin uploads replacements) and as an offline/local fallback structure.
"""

import copy
from typing import Any, Dict


def _img(filename: str) -> Dict[str, str]:
    return {"url": f"/assets/images/{filename}", "public_id": ""}


DEFAULT_SITE_CONTENT: Dict[str, Any] = {
    "package_tabs": {
        "bridal": {"id": "bridal", "key": "bridal", "label": "Bridal Signature", "order": 1, "visible": True},
        "party": {"id": "party", "key": "party", "label": "Party & Sangeet", "order": 2, "visible": True},
        "airbrush": {"id": "airbrush", "key": "airbrush", "label": "HD & Airbrush", "order": 3, "visible": True},
    },
    "hero_slides": {
        "hero-1": {
            "id": "hero-1",
            "order": 1,
            "visible": True,
            "eyebrow": "Bridal & Editorial Studio · 2026 Season",
            "title": "Timeless Bridal Radiance, Crafted For Your Moment",
            "subtitle": (
                "Bespoke skin-first bridal artistry, soft-focus HD glam, and doorstep home "
                "or wedding venue slots tailored to your undertone."
            ),
            "cta_label": "Book Your Slot",
            "cta_type": "scroll",
            "cta_target": "#packages",
            "cta_price": "",
            "cta_secondary_label": "Create Beauty Profile",
            "cta_secondary_target": "../authentication/register.html",
            "focal_point": "center center",
            "image": _img("hero-1.png"),
            "mobile_image": {"url": "", "public_id": ""},
        },
        "hero-2": {
            "id": "hero-2",
            "order": 2,
            "visible": True,
            "eyebrow": "Muhurtham & Reception Slots",
            "title": "Effortless Glow From Dawn Rituals To Midnight",
            "subtitle": (
                "Humidity-proof silk finishes, featherlight lashes, and shade-matched luxury "
                "formulas designed for photography."
            ),
            "cta_label": "Explore Packages",
            "cta_type": "scroll",
            "cta_target": "#packages",
            "cta_price": "",
            "cta_secondary_label": "",
            "cta_secondary_target": "",
            "focal_point": "center center",
            "image": _img("hero-2.png"),
            "mobile_image": {"url": "", "public_id": ""},
        },
        "hero-3": {
            "id": "hero-3",
            "order": 3,
            "visible": True,
            "eyebrow": "1-On-1 Studio Consultations",
            "title": "Reserve Your Private Bridal Trial Session",
            "subtitle": (
                "Preview your complete jewelry, saree drape, and makeup palette with Senior "
                "Artist Aruna before your wedding day."
            ),
            "cta_label": "Reserve Trial Slot",
            "cta_type": "booking",
            "cta_target": "Bridal Trial Consultation",
            "cta_price": "₹4,500",
            "cta_secondary_label": "",
            "cta_secondary_target": "",
            "focal_point": "center center",
            "image": _img("hero-3.png"),
            "mobile_image": {"url": "", "public_id": ""},
        },
    },
    "categories": {
        "cat-1": {
            "id": "cat-1",
            "order": 1,
            "visible": True,
            "availability": "available",
            "title": "Royal Bridal Glam",
            "cta_label": "Explore Slots",
            "action_type": "tab",
            "target": "bridal",
            "price": "",
            "image": _img("cat-bridal.png"),
        },
        "cat-2": {
            "id": "cat-2",
            "order": 2,
            "visible": True,
            "availability": "available",
            "title": "Sangeet & Party",
            "cta_label": "Explore Slots",
            "action_type": "tab",
            "target": "party",
            "price": "",
            "image": _img("cat-party.png"),
        },
        "cat-3": {
            "id": "cat-3",
            "order": 3,
            "visible": True,
            "availability": "available",
            "title": "Editorial & Shoot",
            "cta_label": "Explore Slots",
            "action_type": "tab",
            "target": "airbrush",
            "price": "",
            "image": _img("cat-editorial.png"),
        },
        "cat-4": {
            "id": "cat-4",
            "order": 4,
            "visible": True,
            "availability": "available",
            "title": "Bridal Trial Lounge",
            "cta_label": "Reserve Now",
            "action_type": "booking",
            "target": "Bridal Trial Lounge",
            "price": "₹4,500",
            "image": _img("cat-trial.png"),
        },
    },
    "packages": {
        "pkg-bridal-1": {
            "id": "pkg-bridal-1",
            "tab": "bridal",
            "order": 1,
            "visible": True,
            "title": "Muhurtham Luminous Bridal",
            "meta": "3.5 Hrs · Saree & Floral Hair",
            "price": "₹18,500",
            "original_price": "₹21,000",
            "badge": "BEST SELLER",
            "ticker": "PEAK SEASON SLOTS OPEN",
            "availability": "available",
            "slots": ["06:30 AM", "10:00 AM", "03:30 PM"],
            "description": (
                "Our signature South Indian & classic bridal ritual experience designed for early-morning "
                "muhurthams and outdoor mandaps. Layered skin hydration, undertone-matched luminous HD base, "
                "soft bronze sculpted eyes, and traditional jasmine floral hairstyling."
            ),
            "finish_notes": "Luminous silk-skin finish · Flashback-free · 14-hour humidity wear",
            "ideal_for": "All undertones · Kanjeevaram & Banarasi silk ceremonies",
            "inclusions": [
                "Luxury hydrating skin prep & barrier priming",
                "Custom undertone-matched HD complexion",
                "Soft sculpted eyes & individual featherlight lashes",
                "Traditional floral hairstyling & jasmine veni placement",
                "Precision saree pleating, pinning & jewelry setting",
            ],
            "img_main": _img("pkg-1.png"),
            "img_alt": _img("cat-bridal.png"),
            "gallery_images": [_img("hero-1.png"), _img("bride-1.png")],
        },
        "pkg-bridal-2": {
            "id": "pkg-bridal-2",
            "tab": "bridal",
            "order": 2,
            "visible": True,
            "title": "South Indian Kanjeevaram Edit",
            "meta": "4 Hrs · Temple Hair & Draping",
            "price": "₹21,000",
            "original_price": "",
            "badge": "TOP RATED",
            "ticker": "",
            "availability": "available",
            "slots": ["06:30 AM", "10:00 AM", "03:30 PM"],
            "description": (
                "Crafted specifically for traditional Kanjeevaram silk sarees and temple jewelry. "
                "Balances warm gold accents on the lids with a velvety breathable base and secure poola jadai "
                "or classic chignon hairstyling."
            ),
            "finish_notes": "Velvet-satin glow · Sweat & tear resistant · Zero oxidation",
            "ideal_for": "Warm, golden, and olive undertones · Traditional morning weddings",
            "inclusions": [
                "Cryo-soothing skin prep & hydrating essence",
                "Long-wear velvet HD complexion & subtle bronze contour",
                "Classic kohl-defined eyes & soft gold shimmer lid",
                "Temple hairstyling with jadai / fresh flowers",
                "Double-drape or classic madisar / Kanjeevaram draping",
            ],
            "img_main": _img("cat-bridal.png"),
            "img_alt": _img("pkg-1.png"),
            "gallery_images": [_img("lookbook-feature.png"), _img("hero-2.png")],
        },
        "pkg-bridal-3": {
            "id": "pkg-bridal-3",
            "tab": "bridal",
            "order": 3,
            "visible": True,
            "title": "Nikah Soft Pearl Glam",
            "meta": "3 Hrs · Dupatta Setting",
            "price": "₹17,500",
            "original_price": "",
            "badge": "",
            "ticker": "",
            "availability": "available",
            "slots": ["06:30 AM", "10:00 AM", "03:30 PM"],
            "description": (
                "Soft pearl-lit radiance paired with feathered brows, rosewood lips, and delicate smoked liner. "
                "Includes structured double-dupatta pinning and passam/jhoomar balance."
            ),
            "finish_notes": "Soft-focus pearl radiance · Featherlight coverage",
            "ideal_for": "Nikah, Walima, & pastel bridal trousseaus",
            "inclusions": [
                "Ceramide skin prep & luminous primer",
                "Soft-focus pearl highlight & skin-like foundation",
                "Rosewood or muted berry satin lip",
                "Passam / tikka placement & low textured bun",
                "Double-dupatta pinning & veil styling",
            ],
            "img_main": _img("pkg-3.png"),
            "img_alt": _img("cat-trial.png"),
            "gallery_images": [_img("hero-1.png"), _img("bride-2.png")],
        },
        "pkg-bridal-4": {
            "id": "pkg-bridal-4",
            "tab": "bridal",
            "order": 4,
            "visible": True,
            "title": "Destination Full Bridal Suite",
            "meta": "Full Day · Touch-Ups Included",
            "price": "₹28,000",
            "original_price": "",
            "badge": "LIMITED",
            "ticker": "2 SLOTS LEFT THIS MONTH",
            "availability": "limited",
            "slots": ["06:30 AM", "10:00 AM"],
            "description": (
                "Comprehensive full-day artistry with dedicated touch-ups from morning pheras through "
                "evening reception transition. Designed to withstand coastal humidity and outdoor flash."
            ),
            "finish_notes": "16-hour humidity shield · Two hair & lip transitions",
            "ideal_for": "Destination weddings & multi-ritual bridal days",
            "inclusions": [
                "Complete morning bridal look & luxury skin prep",
                "On-site touch-ups between ceremony & portraits",
                "Reception hair & lip/eye transition styling",
                "Draping assistance for 2 outfits + jewelry security",
                "Curated bridal touch-up pouch included",
            ],
            "img_main": _img("cat-trial.png"),
            "img_alt": _img("pkg-3.png"),
            "gallery_images": [_img("hero-3.png"), _img("pkg-1.png")],
        },
        "pkg-party-1": {
            "id": "pkg-party-1",
            "tab": "party",
            "order": 1,
            "visible": True,
            "title": "Sangeet Champagne Shimmer",
            "meta": "2 Hrs · Soft Waves & Lashes",
            "price": "₹7,500",
            "original_price": "",
            "badge": "POPULAR",
            "ticker": "GROUP BOOKING AVAILABLE",
            "availability": "available",
            "slots": ["10:00 AM", "03:30 PM", "06:00 PM"],
            "description": (
                "Lit-from-within champagne shimmer lids, sculpted cheek glow, and bouncy Hollywood waves built "
                "for high-energy sangeet spotlights and dance floors."
            ),
            "finish_notes": "High-shine champagne lid · Sweat-proof setting",
            "ideal_for": "Sangeet, Mehendi evening & cocktail guests",
            "inclusions": [
                "Illuminating skin prep & breathable base",
                "Champagne foil eye look & wispy lashes",
                "Effortless soft waves or braided half-updo",
                "Lehenga dupatta pinning",
            ],
            "img_main": _img("cat-party.png"),
            "img_alt": _img("pkg-2.png"),
            "gallery_images": [_img("bride-2.png"), _img("hero-2.png")],
        },
        "pkg-party-2": {
            "id": "pkg-party-2",
            "tab": "party",
            "order": 2,
            "visible": True,
            "title": "Cocktail Velvet Smokey",
            "meta": "2 Hrs · Sleek Updo Included",
            "price": "₹8,500",
            "original_price": "",
            "badge": "",
            "ticker": "",
            "availability": "available",
            "slots": ["10:00 AM", "03:30 PM", "06:00 PM"],
            "description": (
                "Modern editorial espresso-smokey eye with diffused edges, clean skin texture, and a sleek "
                "minimalist chignon or glass-hair blowout."
            ),
            "finish_notes": "Velvet-matte complexion · Diffused smokey eye",
            "ideal_for": "Evening receptions, cocktail nights & black-tie events",
            "inclusions": [
                "Pore-blurring skin prep & soft matte HD base",
                "Diffused espresso & bronze smokey eye",
                "Sleek editorial bun or polished blowout",
                "Gown or Indo-western drape pinning",
            ],
            "img_main": _img("pkg-2.png"),
            "img_alt": _img("cat-party.png"),
            "gallery_images": [_img("cat-editorial.png"), _img("hero-3.png")],
        },
        "pkg-party-3": {
            "id": "pkg-party-3",
            "tab": "party",
            "order": 3,
            "visible": True,
            "title": "Bridesmaid Dewy Glow",
            "meta": "1.5 Hrs · Studio Express Slot",
            "price": "₹5,500",
            "original_price": "",
            "badge": "",
            "ticker": "",
            "availability": "available",
            "slots": ["08:00 AM", "11:30 AM", "04:00 PM"],
            "description": (
                "Fresh, youthful, skin-first glam for bridesmaids and family members—soft rose blush, "
                "defined lashes, and effortless textured hair in 90 minutes."
            ),
            "finish_notes": "Fresh dewy skin · Lightweight natural coverage",
            "ideal_for": "Bridesmaids, sisters of the bride & daytime rituals",
            "inclusions": [
                "Express hydrating prep & sheer-to-medium base",
                "Soft wash of shimmer & fluttery lashes",
                "Messy low bun, waves, or sleek ponytail",
                "Quick saree/dupatta pin-up",
            ],
            "img_main": _img("bride-1.png"),
            "img_alt": _img("cat-editorial.png"),
            "gallery_images": [_img("pkg-1.png"), _img("cat-party.png")],
        },
        "pkg-party-4": {
            "id": "pkg-party-4",
            "tab": "party",
            "order": 4,
            "visible": True,
            "title": "Engagement Rose Gold Look",
            "meta": "2.5 Hrs · Draping Included",
            "price": "₹11,000",
            "original_price": "",
            "badge": "NEW",
            "ticker": "",
            "availability": "available",
            "slots": ["06:30 AM", "10:00 AM", "03:30 PM"],
            "description": (
                "Romantic rose-gold halo eyes, flushed petal cheeks, and petal-pink satin lips tailored "
                "for daylight or indoor engagement portraits."
            ),
            "finish_notes": "Luminous petal-skin finish · Portrait-ready",
            "ideal_for": "Engagements, Roka & pastel lehenga ceremonies",
            "inclusions": [
                "Multi-step hydration & rosewater priming",
                "Rose-gold shimmer eye & individual lashes",
                "Romantic floral half-updo or sculpted curls",
                "Full saree / lehenga draping & jewelry setting",
            ],
            "img_main": _img("bride-2.png"),
            "img_alt": _img("pkg-4.png"),
            "gallery_images": [_img("pkg-3.png"), _img("cat-bridal.png")],
        },
        "pkg-airbrush-1": {
            "id": "pkg-airbrush-1",
            "tab": "airbrush",
            "order": 1,
            "visible": True,
            "title": "Reception Velvet Airbrush",
            "meta": "3.5 Hrs · Sweat-Proof Finish",
            "price": "₹22,000",
            "original_price": "",
            "badge": "SIGNATURE",
            "ticker": "16-HOUR HUMIDITY SHIELD",
            "availability": "available",
            "slots": ["06:30 AM", "10:00 AM", "03:30 PM"],
            "description": (
                "Micro-mist silicone airbrush foundation delivering a weightless, poreless veil that "
                "resists humidity, stage lights, and high-resolution flash photography all evening."
            ),
            "finish_notes": "Airbrushed micro-veil · Transfer-proof · 16-hour wear",
            "ideal_for": "Grand receptions, humid venues & combination/oily skin",
            "inclusions": [
                "Mattifying & smoothing skin prep",
                "Pro silicone airbrush complexion & sculpted glow",
                "Dimensional winged liner or soft glam smokey eye",
                "Hollywood waves or structured reception updo",
                "Outfit draping & touch-up blotting kit",
            ],
            "img_main": _img("pkg-4.png"),
            "img_alt": _img("cat-editorial.png"),
            "gallery_images": [_img("hero-3.png"), _img("bride-2.png")],
        },
        "pkg-airbrush-2": {
            "id": "pkg-airbrush-2",
            "tab": "airbrush",
            "order": 2,
            "visible": True,
            "title": "HD Glass-Skin Editorial",
            "meta": "2.5 Hrs · Camera-Ready Finish",
            "price": "₹14,000",
            "original_price": "",
            "badge": "",
            "ticker": "",
            "availability": "available",
            "slots": ["06:30 AM", "10:00 AM", "03:30 PM"],
            "description": (
                "Quiet-luxury editorial look showcasing real skin translucency with strategic micro-concealing, "
                "brushed feathery brows, and monochromatic warm terracotta or rose accents."
            ),
            "finish_notes": "Glass-skin translucency · Zero heavy caking",
            "ideal_for": "Editorial shoots, modern minimalist brides & dry/normal skin",
            "inclusions": [
                "Lymphatic facial massage & glass-skin balm prep",
                "Ultra-thin HD skin tint & pinpoint concealing",
                "Monochromatic editorial eye & lip styling",
                "Sleek editorial hairstyling",
            ],
            "img_main": _img("cat-editorial.png"),
            "img_alt": _img("pkg-4.png"),
            "gallery_images": [_img("hero-1.png"), _img("pkg-2.png")],
        },
        "pkg-airbrush-3": {
            "id": "pkg-airbrush-3",
            "tab": "airbrush",
            "order": 3,
            "visible": True,
            "title": "Pre-Wedding Outdoor Shoot",
            "meta": "3 Hrs · Two Look Changes",
            "price": "₹15,500",
            "original_price": "",
            "badge": "TOP RATED",
            "ticker": "",
            "availability": "available",
            "slots": ["06:00 AM", "01:00 PM"],
            "description": (
                "Designed for golden-hour and sunrise outdoor shoots with 2 look transitions—from soft "
                "natural daylight glam to dramatic evening silhouettes."
            ),
            "finish_notes": "Sunlit natural finish · Water-resistant & UV-safe",
            "ideal_for": "Pre-wedding shoots & outdoor couple portraits",
            "inclusions": [
                "SPF-safe non-flashback hydrating prep",
                "Look 1 soft natural glam + hairstyle",
                "Look 2 bold lip/eye & hair restyle transition",
                "Touch-up lip & blotting essentials",
            ],
            "img_main": _img("hero-2.png"),
            "img_alt": _img("pkg-2.png"),
            "gallery_images": [_img("cat-editorial.png"), _img("pkg-3.png")],
        },
        "pkg-airbrush-4": {
            "id": "pkg-airbrush-4",
            "tab": "airbrush",
            "order": 4,
            "visible": True,
            "title": "Bridal Airbrush + Trial Bundle",
            "meta": "Trial + Wedding Morning",
            "price": "₹24,500",
            "original_price": "₹27,000",
            "badge": "-10% SET",
            "ticker": "INCLUDES STUDIO TRIAL",
            "availability": "available",
            "slots": ["06:30 AM", "10:00 AM", "03:30 PM"],
            "description": (
                "Pair a private 90-minute studio shade & jewelry trial before your wedding with our signature "
                "sweat-proof Bridal Airbrush session on your wedding morning."
            ),
            "finish_notes": "Customized airbrush formula locked during studio trial",
            "ideal_for": "Brides wanting complete peace of mind before the wedding day",
            "inclusions": [
                "Private 1-on-1 studio trial session with Aruna",
                "Undertone shade mapping & lash/lip testing",
                "Full wedding morning airbrush makeup",
                "Hairstyling, floral placement & saree draping",
            ],
            "img_main": _img("hero-3.png"),
            "img_alt": _img("cat-bridal.png"),
            "gallery_images": [_img("cat-trial.png"), _img("pkg-1.png")],
        },
    },
    "lookbook_meta": {
        "heading": "Curated Looks for You",
        "description": (
            "Tap any focal point on our signature bridal portrait to preview the artistry "
            "focus and reserve a matching slot."
        ),
        "cta_label": "See All Packages",
        "focal_point": "center center",
        "image": _img("lookbook-feature.png"),
        "mobile_image": {"url": "", "public_id": ""},
    },
    "lookbook_hotspots": {
        "hs-eyes": {
            "id": "hs-eyes",
            "order": 1,
            "visible": True,
            "tag": "Signature Eye Focus",
            "title": "Muhurtham Luminous Bridal",
            "duration": "3.5 hrs",
            "price": "₹18,500",
            "x_percent": 56,
            "y_percent": 34,
            "availability": "available",
            "image": _img("pkg-1.png"),
        },
        "hs-skin": {
            "id": "hs-skin",
            "order": 2,
            "visible": True,
            "tag": "Glass-Skin Airbrush",
            "title": "Reception Velvet Airbrush",
            "duration": "3.5 hrs",
            "price": "₹22,000",
            "x_percent": 61,
            "y_percent": 49,
            "availability": "available",
            "image": _img("pkg-4.png"),
        },
        "hs-lips": {
            "id": "hs-lips",
            "order": 3,
            "visible": True,
            "tag": "Satin Rosewood Lip",
            "title": "Sangeet Champagne Shimmer",
            "duration": "2 hrs",
            "price": "₹7,500",
            "x_percent": 53,
            "y_percent": 58,
            "availability": "available",
            "image": _img("cat-party.png"),
        },
    },
    "split_showcase": {
        "split-1": {
            "id": "split-1",
            "order": 1,
            "visible": True,
            "title": "Morning Muhurtham Suite",
            "subtitle": "Saree draping, floral hairstyling & HD base",
            "price": "₹18,500",
            "availability": "available",
            "main_image": _img("hero-2.png"),
            "thumb_image": _img("pkg-1.png"),
        },
        "split-2": {
            "id": "split-2",
            "order": 2,
            "visible": True,
            "title": "Reception Velvet Airbrush",
            "subtitle": "Sculpted glow, Hollywood waves & touch-up kit",
            "price": "₹22,000",
            "availability": "available",
            "main_image": _img("hero-3.png"),
            "thumb_image": _img("pkg-2.png"),
        },
    },
    "testimonials": {
        "test-1": {
            "id": "test-1",
            "order": 1,
            "visible": True,
            "stars": 5,
            "headline": "“Skin looked like pure silk for 14 hours.”",
            "quote": (
                "Aruna matched my olive undertone effortlessly during our trial. Zero flashback "
                "in outdoor morning photos and completely weightless."
            ),
            "author": "Kavya Krishnan",
            "location": "Verified Bride · Hyderabad",
            "portrait_image": _img("bride-1.png"),
            "linked_package": "Muhurtham Luminous Bridal",
            "linked_thumb": _img("pkg-1.png"),
            "price": "₹18,500",
            "original_price": "₹21,000",
            "availability": "available",
        },
        "test-2": {
            "id": "test-2",
            "order": 2,
            "visible": True,
            "stars": 5,
            "headline": "“Calm, punctual, and softly luminous.”",
            "quote": (
                "Booking our sangeet and reception slots online was seamless. My sister and I "
                "got ready ahead of schedule without feeling rushed."
            ),
            "author": "Meera Deshmukh",
            "location": "Verified Bride · Bengaluru",
            "portrait_image": _img("bride-2.png"),
            "linked_package": "Reception Velvet Airbrush",
            "linked_thumb": _img("pkg-2.png"),
            "price": "₹22,000",
            "original_price": "",
            "availability": "available",
        },
    },
    "journal": {
        "jour-1": {
            "id": "jour-1",
            "order": 1,
            "visible": True,
            "title": "6-Week Bridal Skin Prep Rituals",
            "date": "November 18, 2026",
            "image": _img("journal-1.png"),
        },
        "jour-2": {
            "id": "jour-2",
            "order": 2,
            "visible": True,
            "title": "Matching Golds & Rosewoods to Your Tone",
            "date": "November 09, 2026",
            "image": _img("journal-2.png"),
        },
        "jour-3": {
            "id": "jour-3",
            "order": 3,
            "visible": True,
            "title": "Airbrush vs. HD: Which Suits Morning Light?",
            "date": "October 27, 2026",
            "image": _img("journal-3.png"),
        },
    },
    "inspired_gallery": {
        "gal-1": {
            "id": "gal-1",
            "order": 1,
            "visible": True,
            "caption": "Royal Bridal Artistry",
            "linked_package": "Muhurtham Luminous Bridal",
            "linked_price": "₹18,500",
            "image": _img("cat-bridal.png"),
        },
        "gal-2": {
            "id": "gal-2",
            "order": 2,
            "visible": True,
            "caption": "Luminous Bridal Glow",
            "linked_package": "South Indian Kanjeevaram Edit",
            "linked_price": "₹21,000",
            "image": _img("pkg-1.png"),
        },
        "gal-3": {
            "id": "gal-3",
            "order": 3,
            "visible": True,
            "caption": "Sangeet Champagne Shimmer",
            "linked_package": "Sangeet Champagne Shimmer",
            "linked_price": "₹7,500",
            "image": _img("cat-party.png"),
        },
        "gal-4": {
            "id": "gal-4",
            "order": 4,
            "visible": True,
            "caption": "Cocktail Velvet Smokey",
            "linked_package": "Cocktail Velvet Smokey",
            "linked_price": "₹8,500",
            "image": _img("pkg-2.png"),
        },
        "gal-5": {
            "id": "gal-5",
            "order": 5,
            "visible": True,
            "caption": "HD Glass-Skin Editorial",
            "linked_package": "HD Glass-Skin Editorial",
            "linked_price": "₹14,000",
            "image": _img("cat-editorial.png"),
        },
        "gal-6": {
            "id": "gal-6",
            "order": 6,
            "visible": True,
            "caption": "Bridal Trial Lounge",
            "linked_package": "Bridal Trial Lounge",
            "linked_price": "₹4,500",
            "image": _img("cat-trial.png"),
        },
    },
    "marquee": {
        "marq-1": {"id": "marq-1", "order": 1, "visible": True, "text": "Bespoke Bridal Artistry"},
        "marq-2": {"id": "marq-2", "order": 2, "visible": True, "text": "Skin-First Luxury Prep"},
        "marq-3": {"id": "marq-3", "order": 3, "visible": True, "text": "Undertone Shade Matching"},
        "marq-4": {"id": "marq-4", "order": 4, "visible": True, "text": "Doorstep & Venue Slots"},
    },
    "detail_page_meta": {
        "inclusions_heading": "What's Included In This Session",
        "venue_options": ["At Your Home / Doorstep", "At Your Wedding / Event Venue"],
        "book_cta_label": "Reserve Makeup Slot",
        "booking_note": "On-location bridal trial & skin-prep consultation available on request.",
        "reviews_eyebrow": "Client Experiences",
        "reviews_heading": "Ratings & Reviews",
        "related_heading": "Explore More Makeup Looks",
        "allow_reviews": True,
    },
    "marriage_pack": {
        "id": "marriage-pack",
        "visible": True,
        "eyebrow": "Complete Bridal Suite · Marriage Pack",
        "title": "Wedding Pack",
        "subtitle": "Marriage Pack covering Pre-Wedding Shoot, Haldi, Engagement, Main Wedding Bridal & Reception",
        "description": (
            "Our all-in-one signature bridal journey tailored for every celebration from your "
            "pre-wedding shoot through the reception finale."
        ),
        "badge": "ALL-IN-ONE MARRIAGE PACK",
        "price": "",
        "original_price": "",
        "availability": "available",
        "duration_minutes": 240,
        "slots": ["06:30 AM", "10:00 AM", "03:30 PM"],
        "central_image": {"url": "", "public_id": ""},
        "events": [
            {
                "id": "prewedding",
                "name": "Pre-Wedding Shoot",
                "details": "Camera-ready editorial glam & effortless styling for outdoor or studio shoots.",
                "rate": "",
                "image": {"url": "", "public_id": ""},
            },
            {
                "id": "haldi",
                "name": "Haldi",
                "details": "Fresh dewy glow, waterproof skin prep & floral-ready lightweight styling.",
                "rate": "",
                "image": {"url": "", "public_id": ""},
            },
            {
                "id": "engagement",
                "name": "Engagement",
                "details": "Soft-focus luminous glam, sculpted eyes & pinned saree or lehenga drape.",
                "rate": "",
                "image": {"url": "", "public_id": ""},
            },
            {
                "id": "main_bridal",
                "name": "Main Wedding Bridal",
                "details": "Signature Muhurtham bridal artistry, traditional hair & heirloom jewelry setting.",
                "rate": "",
                "image": {"url": "", "public_id": ""},
            },
            {
                "id": "reception",
                "name": "Reception",
                "details": "Velvet HD / Airbrush evening glam, sculpted waves or sleek bun & touch-up kit.",
                "rate": "",
                "image": {"url": "", "public_id": ""},
            },
        ],
    },
    "booking_settings": {
        "advance_percent": 20,
        "buffer_minutes": 10,
        "test_qr_amount": 0,
        "upi_id": "arunabloom@upi",
        "upi_name": "Aruna's Bridal Bloom",
        "qr_image": {"url": "", "public_id": ""},
        "non_refundable_note": (
            "20% online advance via UPI is strictly non-refundable. "
            "Remaining 80% balance is payable offline at your home or event venue."
        ),
        "booking_instructions": (
            "On mobile, tap Open UPI App & Pay to pay the exact 20% advance, or scan the QR code from another phone. "
            "Then enter your 12-digit UPI Transaction ID / UTR below to hold your slot while Admin verifies payment."
        ),
    },
}


DEFAULT_PACKAGE_REVIEWS = {
    "pkg-bridal-1": [
        {
            "id": "rev-default-1",
            "author": "Kavya Krishnan",
            "location": "Verified Bride · Hyderabad",
            "skin_tone": "Olive Undertone",
            "stars": 5,
            "headline": "Skin looked like pure silk for 14 hours.",
            "quote": "Aruna matched my olive undertone effortlessly during our trial. Zero flashback in outdoor morning photos and completely weightless.",
            "created_at": "2026-11-12T08:00:00+00:00",
        },
        {
            "id": "rev-default-2",
            "author": "Divya Reddy",
            "location": "Verified Bride · Vijayawada",
            "skin_tone": "Warm Medium",
            "stars": 5,
            "headline": "Calm, punctual, and dreamy floral hair.",
            "quote": "We started at 5:30 AM and my saree pleating and jasmine veni stayed pristine through the entire ceremony.",
            "created_at": "2026-10-28T09:30:00+00:00",
        },
    ],
    "pkg-airbrush-1": [
        {
            "id": "rev-default-1",
            "author": "Meera Deshmukh",
            "location": "Verified Bride · Bengaluru",
            "skin_tone": "Neutral Light-Medium",
            "stars": 5,
            "headline": "Calm, punctual, and softly luminous.",
            "quote": "The airbrush finish felt weightless under warm reception spotlights and didn't crease around smile lines all night.",
            "created_at": "2026-11-05T14:00:00+00:00",
        },
    ],
}


def get_default_reviews_for_package(pkg_id: str, pkg_title: str = "") -> Dict[str, Any]:
    """Return initial verified reviews keyed by id for a makeup package."""
    specific = DEFAULT_PACKAGE_REVIEWS.get(pkg_id)
    if specific:
        return {r["id"]: copy.deepcopy(r) for r in specific}

    label = pkg_title or "this look"
    return {
        "rev-default-1": {
            "id": "rev-default-1",
            "author": "Ananya Rao",
            "location": "Verified Client · Hyderabad",
            "skin_tone": "Warm Medium",
            "stars": 5,
            "headline": "Skin-like glow that photographed effortlessly.",
            "quote": f"Booked {label} and loved how breathable the base felt from the first portrait until midnight.",
            "created_at": "2026-11-10T10:00:00+00:00",
        },
        "rev-default-2": {
            "id": "rev-default-2",
            "author": "Shruti Nair",
            "location": "Verified Client · Chennai",
            "skin_tone": "Tan Golden",
            "stars": 5,
            "headline": "Zero grey cast and super hygienic kit.",
            "quote": "Every brush was sanitized, shade matching was spot-on, and the studio schedule ran right on time.",
            "created_at": "2026-10-19T12:15:00+00:00",
        },
    }


def get_default_site_content() -> Dict[str, Any]:
    """Return a deep copy of default homepage content."""
    return copy.deepcopy(DEFAULT_SITE_CONTENT)
