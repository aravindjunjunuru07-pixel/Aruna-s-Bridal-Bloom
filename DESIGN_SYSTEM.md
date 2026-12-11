# Design System & Theme Specification (Lamora Editorial Theme)

Reference inspiration: `https://wpbingo-lamora.myshopify.com/` (inspected 2026-12-03).  
Target project: **Makeup Slots Booking Web App** (HTML / CSS / JS + Python backend + Firebase).

---

## 1. Visual Identity & Core Principles
- **Aesthetic:** Quiet-luxury, editorial boutique — airy whitespace, restrained monochrome UI chrome (`#000000` / `#ffffff`), warm organic cream (`#F7F4EF`), classical serif display headings, and warm editorial photography.
- **Architectural Geometry:**
  - `border-radius: 0px` across cards, images, buttons, inputs, tabs, badges, and carousel progress bars.
  - `border-radius: 50%` reserved strictly for interactive hotspot pins, hero slide thumbnails, header count badges, and footer social icon buttons.
- **Depth & Separation:** Flat surfaces separated by generous whitespace (`95px–100px` vertical gaps on desktop) and crisp `1px solid #ededed` hairline dividers—avoid heavy drop shadows or rounded SaaS cards.

---

## 2. Color Palette & CSS Custom Properties

```css
:root {
  /* Backgrounds & Surfaces */
  --bg-page: #ffffff;
  --bg-warm-band: #F7F4EF;         /* Used exclusively for Testimonials / Social Proof band */
  --bg-surface-card: #ffffff;
  --bg-tab-active: #f0f0f0;
  --bg-studio-photo: #f7f7f5;      /* Soft warm off-white backdrop for studio shots */

  /* Ink & Text */
  --color-ink-primary: #000000;    /* Headings, solid buttons, active states */
  --color-ink-hover: #31373d;      /* Secondary dark hover */
  --color-ink-muted: #7e7e84;      /* Body copy, quotes, dates, dropdowns */
  --color-ink-footer: #878787;     /* Footer links (hover -> #000000) */
  --color-ink-inverse: #ffffff;    /* Overlay text & buttons on dark/photo hero */

  /* Borders & Dividers */
  --color-border: #ededed;         /* 1px horizontal/vertical hairlines, inputs */
  --color-progress-track: #d9d9d9; /* Inactive 65x2px carousel bar */

  /* Accents */
  --color-accent-gold: #E8A666;    /* Marquee 4-point sparkle stars */
  --color-accent-coral: #FF7B54;   /* 5-star review ratings */
  --color-accent-teal: #108474;    /* Verified / In-stock badge accent */
}
```

---

## 3. Typography

### Font Families
- **Display / Headings (`--font-display`):** `'Gilda Display', serif` (weight `400`)
- **Body / UI Sans (`--font-body`):** `'Jost', sans-serif` (weights `300`, `400`, `500`, `700`)
- **Accent Serif (`--font-accent`):** `'Cormorant', serif`

### Type Scale (Observed Desktop Sizes)
| Element | Font | Size | Weight | Line-Height | Casing / Notes |
|---|---|---|---|---|---|
| **Hero Headline** | `Gilda Display` | `55px` | `400` | `75px` | Capitalize, `#ffffff` on hero |
| **Marquee Ticker** | `Gilda Display` | `48px` | `400` | `50px` | `#000000` |
| **Section Headings** | `Gilda Display` | `45px` | `400` | `45px–58px` | Centered (or left on lookbook) |
| **4-Col Promo Titles** | `Gilda Display` | `30px` | `400` | `36px` | `#ffffff` overlay near card bottom |
| **Footer Column Titles** | `Gilda Display` | `25px` | `400` | `25px` | `#000000` |
| **Editorial / Review Titles** | `Gilda Display` | `24px` | `400` | `30px` | `#000000` |
| **Collection / Filter Tabs** | `Gilda Display` | `20px` | `400` | — | `UPPERCASE`, `#000000` |
| **Top Nav Links** | `Jost` | `14px` | `400` | `21px` | `UPPERCASE` |
| **Body Copy / Quotes / Dates** | `Jost` | `16px` | `400` | `24px` | `#7e7e84` |
| **Card / Service Title** | `Jost` | `16px` | `500` | `24px` | Capitalize, `#000000` |
| **Price / Key Detail** | `Jost` | `16px` (`22px` on detail) | `400` | `22px` | `#000000` |
| **Primary CTA Buttons** | `Jost` | `12px` (`14px` promo) | `400` | — | `UPPERCASE` (`Capitalize` on promo) |

---

## 4. Layout, Containers & Breakpoints
- **Wide Editorial Container:** `max-width: 1790px` (Header, 4-col Promo Grid, Tabbed Carousel, Split Showcase)
- **Standard Content Container:** `max-width: 1470px` (Testimonials, Journal, Gallery Strip, Footer)
- **Full-Bleed Bands:** Hero Slideshow, `1px solid #ededed` Dividers, Marquee Ticker, Interactive Lookbook
- **Section Rhythm:** `95px–100px` vertical margin between major bands on desktop; `50px–60px` on mobile (`<= 767px`).
- **Responsive Breakpoints:** `1199px` (tablet landscape / sticky mobile header switch), `991px` (2-col collapse), `767px` (1-col stack).

---

## 5. Signature UI Components

1. **Header (`95px` desktop):**
   - Transparent overlay over hero (`#ffffff` logo, nav, icons; active link bottom underline) -> transitions to sticky `#ffffff` bar with `#000000` ink on scroll.
   - 3-zone layout: Brand wordmark left, 5 centered uppercase nav items, utility icons right (Search overlay, Account, Saved/Wishlist badge, Booking Bag/Cart badge).
   - Mobile (`<= 767px`): Solid `#ffffff` bar (`~64px`), hamburger + search left, centered logo, saved + bag right.

2. **Buttons (`border-radius: 0px`):**
   - **Outline Hero CTA:** `height: 42px`, `padding: 0 30px`, `1px solid #ffffff` (or `#000000` on light backgrounds), transparent fill.
   - **Inverse Card CTA:** Solid `#ffffff` fill, `#000000` text, `padding: 0 30px`.
   - **Primary Action CTA:** Solid `#000000` fill, `#ffffff` text, `height: 46px–50px`, `padding: 0 25px–30px`.
   - **Square Icon Action:** `40x40px` (`0px` radius) — `#ffffff` on card hover, `#000000` on split Quick-View bar.

3. **Hero Pagination:**
   - 3 `60x60px` circular buttons (`border-radius: 50%`) — inactive buttons show slide image previews; active button displays a circular progress ring with index (`01`, `02`, `03`).

4. **Carousel Indicators:**
   - Thin rectangular progress bars (`65px × 2px`, `0px` radius): active `#000000`, inactive `#d9d9d9`.

5. **Cards & Interactive Patterns:**
   - **4:5 Portrait Cards:** Dual-image hover swap + `40x40px` square hover action buttons + optional bottom `#000000` promo ticker strip (`HOT SALE 20% OFF`) or top-left `#000000` badge.
   - **Interactive Hotspots:** `25x25px` circular white pins with black centers over editorial look photography -> opens crisp `#ffffff` rectangular horizontal mini-card (`thumbnail + title + price + CTA`).
   - **Testimonials (`#F7F4EF` band):** 2-column `#ffffff` split cards (`padding: 30px`) — coral `#FF7B54` 5-stars, `24px Gilda Display` headline, `16px Jost` quote, `Verified` label, vertical portrait photo right, and linked service/item bar below.
   - **Footer:** `1px solid #ededed` top/middle/bottom grid — Logo + 4 circular `50x50px` social icons -> Contact | Centered sharp Newsletter form (`46px` input + flush `#000000` `SUBSCRIBE`) | Two link columns -> Copyright bar.

---

## 6. Adaptation Map for the Makeup Slots Booking Project
- **Hero:** Full-bleed bridal/editorial makeup look + `"BOOK YOUR SLOT"` outline CTA + slide thumbnails for signature styles.
- **4-Col Promo Grid:** Core service categories (e.g., *Bridal Glam*, *Party & Occasion*, *Editorial / Shoot*, *Bridal Trial*).
- **Tabbed Carousel:** Filterable makeup packages / artists (`BRIDAL`, `PARTY GLAM`, `HD & AIRBRUSH`) with duration, price, and quick `"Book Slot"` action.
- **Marquee Ticker:** Studio trust highlights separated by `#E8A666` sparkles (*"Certified Artists"* ✦ *"Hygienic Pro Kits"* ✦ *"On-Time Guarantee"* ✦ *"Custom Skin Prep"*).
- **Interactive Lookbook:** Clickable hotspots on a signature makeup look showing each technique/add-on or direct package booking.
- **Happy Customers (`#F7F4EF`):** Real client reviews with their look photo + link to the exact makeup package they booked.
- **Booking Drawer / Detail View:** Sharp rectangular date picker, time-slot grid, artist selector, live slot availability indicator, and `Confirm Booking` `#000000` CTA.
