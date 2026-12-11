/* ==========================================================================
   Aruna's Bridal Bloom — Studio Admin CMS Client
   Controls Cloudinary media uploads, dynamic slots, pricing, & availability
   ========================================================================== */

(function () {
  "use strict";

  const API_BASE = window.ABBConfig ? window.ABBConfig.getApiBase() : "";

  const SECTION_CONFIG = {
    packages: {
      apiSection: "packages",
      title: "Makeup Packages",
      subtitle: "Edit names, details (duration & finish), prices, availability, time slots, and dual hover images.",
      addLabel: "+ Add Package Slot",
      fields: [
        { key: "tab", label: "Category Tab", type: "select", options: [
          { value: "bridal", label: "Bridal Signature" },
          { value: "party", label: "Party & Sangeet" },
          { value: "airbrush", label: "HD & Airbrush" },
        ]},
        { key: "availability", label: "Slot Availability", type: "select", options: [
          { value: "available", label: "Available" },
          { value: "limited", label: "Limited Slots" },
          { value: "unavailable", label: "Booked Out / Unavailable" },
        ]},
        { key: "title", label: "Package Name", type: "text", required: true, full: true, placeholder: "e.g., HD Glass-Skin Editorial" },
        { key: "meta", label: "Details / Duration", type: "text", full: true, placeholder: "e.g., 2.5 Hrs · Camera-Ready Finish" },
        { key: "duration_minutes", label: "Session Duration (Minutes Override)", type: "number", min: 15, max: 720, placeholder: "Auto-detected from Details above (e.g., 180)" },
        { key: "price", label: "Price", type: "text", placeholder: "e.g., ₹14,000" },
        { key: "original_price", label: "Original Price (optional strikethrough)", type: "text", placeholder: "e.g., ₹16,500" },
        { key: "badge", label: "Top Badge (optional)", type: "text", placeholder: "e.g., BEST SELLER" },
        { key: "ticker", label: "Bottom Ticker Strip (optional)", type: "text", placeholder: "e.g., PEAK SEASON SLOTS OPEN" },
        { key: "slots", label: "Available Time Slots (comma-separated)", type: "slots", full: true, placeholder: "06:30 AM, 10:00 AM, 03:30 PM" },
        {
          key: "pkg_detail_notice",
          type: "notice",
          full: true,
          title: "Separate Makeup Detail Page & Multi-Image Gallery",
          body: "Everything below populates this makeup's dedicated page (/package/). Add unlimited 4:5 photos in the Extra Gallery section.",
        },
        { key: "description", label: "Editorial Description (Detail Page)", type: "textarea", full: true },
        { key: "finish_notes", label: "Finish & Wear Notes", type: "text", full: true, placeholder: "e.g., Luminous HD finish · 14-hour humidity wear" },
        { key: "ideal_for", label: "Ideal For", type: "text", full: true, placeholder: "e.g., All undertones · Morning ceremonies" },
        { key: "inclusions", label: "Included Services (comma-separated)", type: "slots", full: true, placeholder: "Skin Prep, HD Base, Lashes, Saree Draping" },
        {
          key: "img_main",
          label: "Main Card Image",
          type: "image",
          full: true,
          ratioTag: "4:5 Portrait · 800×1000 px",
          ratioNote: "Single upload — 4:5 portrait ratio is preserved on both Desktop & Mobile.",
          cropSpec: { ratio: 4 / 5, maxW: 800, maxH: 1000, label: "4:5 Portrait · 800×1000 px" },
        },
        {
          key: "img_alt",
          label: "Hover Swap Image",
          type: "image",
          full: true,
          ratioTag: "4:5 Portrait · 800×1000 px",
          ratioNote: "Single upload — shown when hovering the card on Desktop.",
          cropSpec: { ratio: 4 / 5, maxW: 800, maxH: 1000, label: "4:5 Portrait · 800×1000 px" },
        },
        {
          key: "gallery_images",
          label: "Extra Detail-Page Gallery Photos",
          type: "image_gallery",
          full: true,
          ratioTag: "4:5 Portrait · 800×1000 px",
          ratioNote: "Upload additional angles/looks shown on this makeup's dedicated detail page.",
          cropSpec: { ratio: 4 / 5, maxW: 800, maxH: 1000, label: "4:5 Portrait · 800×1000 px" },
        },
        { key: "visible", label: "Show on Homepage", type: "checkbox" },
      ],
    },
    detail_page: {
      apiSection: "packages",
      title: "Makeup Detail Pages",
      subtitle: "Customize global labels/venues on /package/ pages, or edit any makeup look's details, extra images, and reviews below.",
      addLabel: "+ Add Makeup Package",
      fields: null,
    },
    hero_slides: {
      apiSection: "hero_slides",
      title: "Hero Slideshow",
      subtitle: "Full-bleed opening slides and 60x60px circular pagination thumbnails.",
      addLabel: "+ Add Hero Slide",
      fields: [
        { key: "eyebrow", label: "Eyebrow Tagline", type: "text", full: true, placeholder: "e.g., Bridal & Editorial Studio · 2026 Season" },
        { key: "title", label: "Hero Headline", type: "text", required: true, full: true },
        { key: "subtitle", label: "Subtitle", type: "textarea", full: true },
        { key: "cta_label", label: "Primary Button Text", type: "text", placeholder: "e.g., Book Your Slot" },
        { key: "cta_type", label: "Primary Button Action", type: "select", options: [
          { value: "scroll", label: "Scroll to Section (#packages)" },
          { value: "booking", label: "Open Booking Modal" },
          { value: "link", label: "Navigate to URL" },
        ]},
        { key: "cta_target", label: "Target (#section, Package Name, or URL)", type: "text", placeholder: "#packages or Bridal Trial Consultation" },
        { key: "cta_price", label: "Booking Price (if Action = Booking)", type: "text", placeholder: "e.g., ₹4,500" },
        { key: "cta_secondary_label", label: "Secondary Button Text (optional)", type: "text" },
        { key: "cta_secondary_target", label: "Secondary Button URL", type: "text" },
        {
          key: "hero_dual_notice",
          type: "notice",
          full: true,
          title: "2 Separate Uploads Supported (Desktop + Mobile)",
          body: "Hero banners adapt between Desktop (16:9 wide) and Mobile (~1:1). Upload a Desktop photo below, and optionally upload a dedicated Mobile photo so portrait subjects never get side-cropped on phones.",
        },
        {
          key: "image",
          label: "Desktop Hero Photo",
          type: "image",
          full: true,
          uploadLabel: "Upload Desktop",
          ratioTag: "16:9 Landscape · 1600×900 px",
          ratioNote: "Upload 1 of 2 (Desktop > 767px). Keep main subject centered or slightly right.",
          cropSpec: { ratio: 16 / 9, maxW: 1600, maxH: 900, label: "16:9 Landscape · 1600×900 px" },
        },
        {
          key: "mobile_image",
          label: "Mobile Hero Photo (Optional)",
          type: "image",
          full: true,
          uploadLabel: "Upload Mobile",
          ratioTag: "1:1 Square · 1000×1000 px",
          ratioNote: "Upload 2 of 2 (Mobile ≤ 767px, fixed 1:1 crop). Leave empty to reuse Desktop photo.",
          cropSpec: { ratio: 1, maxW: 1000, maxH: 1000, label: "1:1 Square · 1000×1000 px" },
        },
        { key: "focal_point", label: "Crop Focus (when using 1 photo)", type: "select", options: [
          { value: "center center", label: "Center" },
          { value: "center top", label: "Top / Face Focus" },
          { value: "70% center", label: "Right Subject" },
          { value: "30% center", label: "Left Subject" },
        ]},
        { key: "visible", label: "Show on Homepage", type: "checkbox" },
      ],
    },
    categories: {
      apiSection: "categories",
      title: "Service Categories",
      subtitle: "Promo grid cards (4 per row on desktop; wraps cleanly as you add extra slots).",
      addLabel: "+ Add Category Card",
      fields: [
        { key: "title", label: "Category Title", type: "text", required: true, full: true },
        { key: "cta_label", label: "Button Label", type: "text", placeholder: "Explore Slots" },
        { key: "action_type", label: "Button Action", type: "select", options: [
          { value: "tab", label: "Switch Package Tab" },
          { value: "booking", label: "Open Booking Modal" },
        ]},
        { key: "target", label: "Tab Key (bridal/party/airbrush) or Package Name", type: "text" },
        { key: "price", label: "Price (if Booking Modal)", type: "text", placeholder: "e.g., ₹4,500" },
        { key: "availability", label: "Availability", type: "select", options: [
          { value: "available", label: "Available" },
          { value: "limited", label: "Limited" },
          { value: "unavailable", label: "Unavailable" },
        ]},
        {
          key: "image",
          label: "Category Card Photo",
          type: "image",
          full: true,
          ratioTag: "4:5 Portrait · 800×1000 px",
          ratioNote: "Single upload — 4:5 portrait ratio is preserved on both Desktop & Mobile.",
          cropSpec: { ratio: 4 / 5, maxW: 800, maxH: 1000, label: "4:5 Portrait · 800×1000 px" },
        },
        { key: "description", label: "Detail Page Description (optional)", type: "textarea", full: true },
        { key: "finish_notes", label: "Finish & Wear Notes (optional)", type: "text", full: true },
        { key: "ideal_for", label: "Ideal For (optional)", type: "text", full: true },
        { key: "inclusions", label: "Included Services (comma-separated, optional)", type: "slots", full: true },
        { key: "slots", label: "Booking Time Slots (comma-separated)", type: "slots", full: true, placeholder: "06:30 AM, 10:00 AM, 03:30 PM" },
        {
          key: "gallery_images",
          label: "Extra Detail-Page Gallery Photos",
          type: "image_gallery",
          full: true,
          ratioTag: "4:5 Portrait · 800×1000 px",
          ratioNote: "Additional photos shown when clicking this look.",
          cropSpec: { ratio: 4 / 5, maxW: 800, maxH: 1000, label: "4:5 Portrait · 800×1000 px" },
        },
        { key: "visible", label: "Show on Homepage", type: "checkbox" },
      ],
    },
    lookbook: {
      apiSection: "lookbook_hotspots",
      title: "Interactive Lookbook & Hotspot Pins",
      subtitle: "Update the main lookbook portrait and manage clickable circular hotspot pins.",
      addLabel: "+ Add Hotspot Pin",
      fields: [
        { key: "tag", label: "Focus Tag", type: "text", required: true, placeholder: "e.g., Signature Eye Focus" },
        { key: "title", label: "Linked Package / Look Title", type: "text", required: true },
        { key: "duration", label: "Duration", type: "text", placeholder: "e.g., 3.5 hrs" },
        { key: "price", label: "Price", type: "text", placeholder: "e.g., ₹18,500" },
        { key: "availability", label: "Availability", type: "select", options: [
          { value: "available", label: "Available" },
          { value: "limited", label: "Limited" },
          { value: "unavailable", label: "Booked Out" },
        ]},
        { key: "visible", label: "Show Pin", type: "checkbox" },
        { key: "coords", label: "Pin Position (click image below to place)", type: "hotspot_picker", full: true },
        {
          key: "image",
          label: "Mini-Card Thumbnail",
          type: "image",
          full: true,
          ratioTag: "4:5 Portrait · 400×490 px",
          ratioNote: "Single upload — shown inside the floating Lookbook mini-card on Desktop & Mobile.",
          cropSpec: { ratio: 4 / 5, maxW: 600, maxH: 750, label: "4:5 Portrait · Thumbnail" },
        },
      ],
    },
    split_showcase: {
      apiSection: "split_showcase",
      title: "The Bridal Edit (Split Showcase)",
      subtitle: "Featured dual-column editorial showcases with quick-book bars.",
      addLabel: "+ Add Showcase Card",
      fields: [
        { key: "title", label: "Showcase Title", type: "text", required: true, full: true },
        { key: "subtitle", label: "Details / Inclusions", type: "text", full: true },
        { key: "price", label: "Price", type: "text", placeholder: "e.g., ₹18,500" },
        { key: "availability", label: "Availability", type: "select", options: [
          { value: "available", label: "Available" },
          { value: "limited", label: "Limited" },
          { value: "unavailable", label: "Booked Out" },
        ]},
        {
          key: "main_image",
          label: "Large Showcase Photo",
          type: "image",
          full: true,
          ratioTag: "4:3 Landscape · 1200×900 px",
          ratioNote: "Single upload — 4:3 landscape ratio is preserved on both Desktop & Mobile.",
          cropSpec: { ratio: 4 / 3, maxW: 1200, maxH: 900, label: "4:3 Landscape · 1200×900 px" },
        },
        {
          key: "thumb_image",
          label: "Bottom Bar Thumbnail",
          type: "image",
          full: true,
          ratioTag: "4:5 Portrait · 400×480 px",
          ratioNote: "Single upload — small preview thumbnail next to the title.",
          cropSpec: { ratio: 4 / 5, maxW: 480, maxH: 600, label: "4:5 Portrait · Thumbnail" },
        },
        {
          key: "split_detail_notice",
          type: "notice",
          full: true,
          title: "Dedicated Detail Page & Extra Gallery Photos",
          body: "Shown when clicking this Bridal Edit card on the homepage.",
        },
        { key: "description", label: "Editorial Description (Detail Page)", type: "textarea", full: true },
        { key: "finish_notes", label: "Finish & Wear Notes", type: "text", full: true },
        { key: "ideal_for", label: "Ideal For", type: "text", full: true },
        { key: "inclusions", label: "Included Services (comma-separated)", type: "slots", full: true },
        { key: "slots", label: "Available Time Slots (comma-separated)", type: "slots", full: true, placeholder: "06:30 AM, 10:00 AM, 03:30 PM" },
        {
          key: "gallery_images",
          label: "Extra Detail-Page Gallery Photos",
          type: "image_gallery",
          full: true,
          ratioTag: "4:5 Portrait · 800×1000 px",
          ratioNote: "Add extra 4:5 photos for this look's detail page.",
          cropSpec: { ratio: 4 / 5, maxW: 800, maxH: 1000, label: "4:5 Portrait · 800×1000 px" },
        },
        { key: "visible", label: "Show on Homepage", type: "checkbox" },
      ],
    },
    testimonials: {
      apiSection: "testimonials",
      title: "Happy Brides",
      subtitle: "Warm cream social proof cards with real client photos and linked packages.",
      addLabel: "+ Add Bride Review",
      fields: [
        { key: "author", label: "Bride / Client Name", type: "text", required: true },
        { key: "location", label: "Verification & City", type: "text", placeholder: "Verified Bride · Hyderabad" },
        { key: "stars", label: "Star Rating (1–5)", type: "select", options: [
          { value: "5", label: "★★★★★ (5 Stars)" },
          { value: "4", label: "★★★★☆ (4 Stars)" },
          { value: "3", label: "★★★☆☆ (3 Stars)" },
          { value: "2", label: "★★☆☆☆ (2 Stars)" },
          { value: "1", label: "★☆☆☆☆ (1 Star)" },
        ]},
        { key: "availability", label: "Linked Slot Availability", type: "select", options: [
          { value: "available", label: "Available" },
          { value: "limited", label: "Limited" },
          { value: "unavailable", label: "Booked Out" },
        ]},
        { key: "headline", label: "Quote Headline", type: "text", required: true, full: true },
        { key: "quote", label: "Full Review", type: "textarea", full: true },
        { key: "linked_package", label: "Linked Package Name", type: "text" },
        { key: "price", label: "Current Price", type: "text", placeholder: "e.g., ₹18,500" },
        { key: "original_price", label: "Original Price (optional strikethrough)", type: "text", placeholder: "e.g., ₹21,000" },
        {
          key: "portrait_image",
          label: "Client Portrait Photo",
          type: "image",
          full: true,
          ratioTag: "4:5 Portrait · 800×1000 px",
          ratioNote: "Single upload — vertical portrait photo on both Desktop & Mobile.",
          cropSpec: { ratio: 4 / 5, maxW: 800, maxH: 1000, label: "4:5 Portrait · 800×1000 px" },
        },
        {
          key: "linked_thumb",
          label: "Linked Package Thumbnail",
          type: "image",
          full: true,
          ratioTag: "4:5 Portrait · 400×480 px",
          ratioNote: "Single upload — small package thumbnail at the bottom of the review card.",
          cropSpec: { ratio: 4 / 5, maxW: 480, maxH: 600, label: "4:5 Portrait · Thumbnail" },
        },
        { key: "visible", label: "Show on Homepage", type: "checkbox" },
      ],
    },
    journal: {
      apiSection: "journal",
      title: "From The Journal",
      subtitle: "Editorial bridal beauty stories and skin-prep guides.",
      addLabel: "+ Add Journal Article",
      fields: [
        { key: "title", label: "Article Title", type: "text", required: true, full: true },
        { key: "date", label: "Publish Date", type: "text", placeholder: "November 18, 2026" },
        {
          key: "image",
          label: "Cover Photo",
          type: "image",
          full: true,
          ratioTag: "16:10 Landscape · 1280×800 px",
          ratioNote: "Single upload — 16:10 cover ratio is preserved on both Desktop & Mobile.",
          cropSpec: { ratio: 16 / 10, maxW: 1280, maxH: 800, label: "16:10 Landscape · 1280×800 px" },
        },
        { key: "visible", label: "Show on Homepage", type: "checkbox" },
      ],
    },
    inspired_gallery: {
      apiSection: "inspired_gallery",
      title: "Get Inspired Gallery",
      subtitle: "Add as many editorial look photos as you want; grid wraps responsively across devices.",
      addLabel: "+ Add Gallery Photo",
      fields: [
        { key: "caption", label: "Alt Text / Look Caption", type: "text", full: true },
        { key: "linked_package", label: "Linked Package Name (click to book, optional)", type: "text" },
        { key: "linked_price", label: "Linked Price (optional)", type: "text", placeholder: "e.g., ₹18,500" },
        {
          key: "image",
          label: "Gallery Portrait Photo",
          type: "image",
          full: true,
          ratioTag: "4:5 Portrait · 800×1000 px",
          ratioNote: "Single upload — 4:5 portrait tile on both Desktop & Mobile.",
          cropSpec: { ratio: 4 / 5, maxW: 800, maxH: 1000, label: "4:5 Portrait · 800×1000 px" },
        },
        { key: "visible", label: "Show on Homepage", type: "checkbox" },
      ],
    },
    marquee: {
      apiSection: "marquee",
      title: "Studio Marquee Ticker",
      subtitle: "Highlight phrases separated by gold sparkle stars across the mid-page ribbon.",
      addLabel: "+ Add Marquee Item",
      fields: [
        { key: "text", label: "Highlight Phrase", type: "text", required: true, full: true, placeholder: "e.g., Hygienic Pro Kits" },
        { key: "visible", label: "Show in Ticker", type: "checkbox" },
      ],
    },
    slots_schedule: {
      apiSection: "slots_schedule",
      title: "Slots with Users (Single-Artist Schedule)",
      subtitle: "See which client holds each time slot per date, check open vs blocked slots across all packages, and manually assign slots.",
      addLabel: "",
      fields: null,
    },
    bookings: {
      apiSection: "bookings",
      title: "Bookings & 20% Advance Verification",
      subtitle: "Verify submitted UPI Transaction IDs / UTRs, confirm or release single-artist slots, and mark 80% offline balance paid.",
      addLabel: "",
      fields: null,
    },
    users: {
      apiSection: "users",
      title: "Registered Users Directory",
      subtitle: "Browse client beauty profiles, skin tones, phone contacts, and every booked slot linked to each user.",
      addLabel: "",
      fields: null,
    },
    password_requests: {
      apiSection: "password_requests",
      title: "Client Password Help Requests",
      subtitle: "Review forgot-password requests from clients, reset account passwords directly, or mark tickets resolved.",
      addLabel: "",
      fields: null,
    },
    marriage_pack: {
      apiSection: "marriage_pack",
      title: "Marriage Pack (Wedding Pack)",
      subtitle: "Upload the central Wedding Pack photo, set overall pack rate, and manage pics & rates for Pre-Wedding Shoot, Haldi, Engagement, Main Wedding Bridal & Reception.",
      addLabel: "",
      fields: null,
    },
    qr_settings: {
      apiSection: "qr_settings",
      title: "UPI QR Code & Advance Rules",
      subtitle: "Configure Merchant UPI ID, custom static QR image, advance percentage, artist buffer time, and non-refundable policy notice.",
      addLabel: "",
      fields: null,
    },
  };

  let adminContent = null;
  let adminBookingsData = [];
  let adminBookingStats = null;
  let adminUsersData = [];
  let adminPasswordRequestsData = [];
  let adminPwReqStats = null;
  let adminScheduleData = null;
  let selectedScheduleDate = "";
  let bookingFilter = "all";
  let bookingSearchQuery = "";
  let bookingDateFilter = "";
  let userSearchQuery = "";
  let pwReqFilter = "all";
  let pwReqSearchQuery = "";
  let marriagePackEventsDraft = [];
  let activeTab = "packages";
  let pkgFilter = "all";
  let modalMode = "edit"; // 'edit' | 'create'
  let editingSection = null;
  let editingItemId = null;

  const els = {
    cloudPill: document.getElementById("cloudinary-status-pill"),
    envBanner: document.getElementById("cloudinary-env-banner"),
    toast: document.getElementById("admin-toast"),
    tabs: document.getElementById("admin-section-tabs"),
    title: document.getElementById("section-title"),
    subtitle: document.getElementById("section-subtitle"),
    pkgFilters: document.getElementById("package-filter-pills"),
    bookingFilters: document.getElementById("booking-filter-pills"),
    pwReqFilters: document.getElementById("pw-req-filter-pills"),
    slotsSchedulePanel: document.getElementById("slots-schedule-panel"),
    schedDateInput: document.getElementById("sched-date-input"),
    schedDateChips: document.getElementById("sched-dates-chips"),
    schedDateLabel: document.getElementById("sched-date-label"),
    schedTimelineList: document.getElementById("sched-timeline-list"),
    schedMatrixGrid: document.getElementById("sched-matrix-grid"),
    manualAssignForm: document.getElementById("manual-assign-form"),
    bookingsPanel: document.getElementById("bookings-admin-panel"),
    bookingStatsGrid: document.getElementById("booking-stats-grid"),
    bookingsList: document.getElementById("admin-bookings-list"),
    bookingsTabCount: document.getElementById("bookings-tab-count"),
    scheduleTabCount: document.getElementById("schedule-tab-count"),
    usersPanel: document.getElementById("users-admin-panel"),
    usersStatsGrid: document.getElementById("users-stats-grid"),
    usersList: document.getElementById("admin-users-list"),
    usersTabCount: document.getElementById("users-tab-count"),
    pwReqPanel: document.getElementById("password-requests-panel"),
    pwReqStatsGrid: document.getElementById("pw-req-stats-grid"),
    pwReqList: document.getElementById("admin-pw-requests-list"),
    pwReqTabCount: document.getElementById("pw-requests-tab-count"),
    marriagePackPanel: document.getElementById("marriage-pack-panel"),
    marriagePackForm: document.getElementById("marriage-pack-form"),
    marriagePackTabCount: document.getElementById("marriage-pack-tab-count"),
    qrSettingsPanel: document.getElementById("qr-settings-panel"),
    bookingSettingsForm: document.getElementById("booking-settings-form"),
    addBtn: document.getElementById("add-slot-btn"),
    grid: document.getElementById("admin-slots-grid"),
    lookbookPanel: document.getElementById("lookbook-meta-panel"),
    lookbookForm: document.getElementById("lookbook-meta-form"),
    lookbookPreview: document.getElementById("lookbook-meta-preview"),
    lookbookPins: document.getElementById("lookbook-stage-pins"),
    detailPagePanel: document.getElementById("detail-page-panel"),
    detailPageForm: document.getElementById("detail-page-meta-form"),
    loginScreen: document.getElementById("admin-login-screen"),
    loginForm: document.getElementById("admin-login-form"),
    loginAlert: document.getElementById("admin-login-alert"),
    loginBtn: document.getElementById("admin-login-btn"),
    adminUsernameInput: document.getElementById("admin-username"),
    adminPasswordInput: document.getElementById("admin-password"),
    adminPwToggle: document.getElementById("admin-pw-toggle"),
    adminShell: document.getElementById("admin-shell"),
    adminUserBadge: document.getElementById("admin-user-badge"),
    adminSignoutBtn: document.getElementById("admin-signout-btn"),
    refreshAdminBtn: document.getElementById("refresh-admin-btn"),
    modalBackdrop: document.getElementById("slot-modal-backdrop"),
    modalEyebrow: document.getElementById("slot-modal-eyebrow"),
    modalTitle: document.getElementById("slot-modal-title"),
    modalFields: document.getElementById("slot-form-fields"),
    modalError: document.getElementById("slot-form-error"),
    editorForm: document.getElementById("slot-editor-form"),
    saveBtn: document.getElementById("save-slot-btn"),
  };

  const EMPTY_IMG_SRC =
    "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

  function resolveAssetUrl(url) {
    if (!url) return "";
    if ((window.location.protocol === "file:" || API_BASE) && url.startsWith("/assets/")) {
      return ".." + url;
    }
    return url;
  }

  function escapeHtml(str) {
    return String(str ?? "").replace(/[&<>"']/g, (ch) => (
      { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]
    ));
  }

  const ADMIN_TOKEN_KEY = "abb_admin_token";
  const ADMIN_USER_KEY = "abb_admin_username";

  function getAdminToken() {
    return localStorage.getItem(ADMIN_TOKEN_KEY) || "";
  }

  function setAdminSession(token, username) {
    if (token) {
      localStorage.setItem(ADMIN_TOKEN_KEY, token);
      localStorage.setItem(ADMIN_USER_KEY, username || "Admin");
    } else {
      localStorage.removeItem(ADMIN_TOKEN_KEY);
      localStorage.removeItem(ADMIN_USER_KEY);
    }
  }

  function showLoginAlert(msg) {
    if (!els.loginAlert) return;
    if (!msg) {
      els.loginAlert.hidden = true;
      els.loginAlert.textContent = "";
      return;
    }
    els.loginAlert.textContent = msg;
    els.loginAlert.hidden = false;
  }

  function lockAdminPortal(alertMsg = "") {
    setAdminSession("", "");
    adminContent = null;
    adminBookingsData = [];
    adminUsersData = [];
    adminPasswordRequestsData = [];
    adminPwReqStats = null;
    adminScheduleData = null;
    if (els.adminShell) els.adminShell.hidden = true;
    if (els.envBanner) els.envBanner.hidden = true;
    if (els.statusPill) els.statusPill.hidden = true;
    if (els.refreshAdminBtn) els.refreshAdminBtn.hidden = true;
    if (els.adminUserBadge) els.adminUserBadge.hidden = true;
    if (els.adminSignoutBtn) els.adminSignoutBtn.hidden = true;
    if (els.loginScreen) els.loginScreen.hidden = false;
    showLoginAlert(alertMsg);
  }

  function unlockAdminPortal(username) {
    showLoginAlert("");
    if (els.loginScreen) els.loginScreen.hidden = true;
    if (els.adminShell) els.adminShell.hidden = false;
    if (els.statusPill) els.statusPill.hidden = false;
    if (els.refreshAdminBtn) els.refreshAdminBtn.hidden = false;
    if (els.adminUserBadge) {
      els.adminUserBadge.textContent = `Admin: ${username || "Studio Owner"}`;
      els.adminUserBadge.hidden = false;
    }
    if (els.adminSignoutBtn) els.adminSignoutBtn.hidden = false;
  }

  let toastTimer = null;
  function showToast(msg, isError = false) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.className = "admin-toast is-visible" + (isError ? " is-error" : "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.remove("is-visible");
    }, 3400);
  }

  async function apiJson(path, options = {}) {
    const fetchOpts = { ...options };
    const method = String(fetchOpts.method || "GET").toUpperCase();
    if (method === "GET" && !fetchOpts.cache) {
      fetchOpts.cache = "no-store";
    }
    const headers = new Headers(fetchOpts.headers || {});
    const token = getAdminToken();
    if (token && !headers.has("Authorization")) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    fetchOpts.headers = headers;

    let res;
    try {
      res = await fetch(API_BASE + path, fetchOpts);
    } catch {
      throw new Error(`Cannot reach backend server at ${API_BASE || window.location.origin}.`);
    }
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && path !== "/api/admin/auth/login") {
      lockAdminPortal(data.error || "Admin session expired. Please sign in again.");
      throw new Error(data.error || "Admin session expired. Please sign in again.");
    }
    if (!res.ok || data.ok === false) {
      throw new Error(data.error || `Request failed (${res.status}).`);
    }
    return data;
  }

  function validateRawImageFile(file) {
    const allowedTypes = ["image/png", "image/jpeg", "image/webp", "image/avif"];
    const validExt = /\.(png|jpe?g|webp|avif)$/i.test(file.name || "");
    if (!allowedTypes.includes(file.type) && !validExt) {
      throw new Error("Unsupported file format. Please choose PNG, JPG, WEBP, or AVIF.");
    }
    if (file.size > 25 * 1024 * 1024) {
      throw new Error("Source image exceeds 25 MB. Please choose a smaller file.");
    }
  }

  function openCropModal(file, cropSpec) {
    validateRawImageFile(file);

    const spec = cropSpec || { ratio: 4 / 5, maxW: 800, maxH: 1000, label: "4:5 Portrait" };
    const backdrop = document.getElementById("crop-modal-backdrop");
    const ratioPill = document.getElementById("crop-ratio-pill");
    const stage = document.getElementById("crop-stage");
    const canvas = document.getElementById("crop-canvas");
    const zoomInput = document.getElementById("crop-zoom");
    const zoomVal = document.getElementById("crop-zoom-val");
    const resetBtn = document.getElementById("crop-reset-btn");
    const confirmBtn = document.getElementById("crop-confirm-btn");
    const cancelBtn = document.getElementById("crop-cancel-btn");
    const closeBtn = document.getElementById("crop-close-btn");

    return new Promise((resolve, reject) => {
      const objUrl = URL.createObjectURL(file);
      const img = new Image();

      img.onerror = () => {
        URL.revokeObjectURL(objUrl);
        reject(new Error("Could not load this image for cropping."));
      };

      img.onload = () => {
        if (!img.naturalWidth || !img.naturalHeight) {
          URL.revokeObjectURL(objUrl);
          reject(new Error("Could not read image dimensions."));
          return;
        }
        ratioPill.textContent = `Fixed: ${spec.label}`;
        backdrop.classList.add("is-open");

        const maxW = Math.min(520, Math.max(240, window.innerWidth - 76));
        const maxH = Math.min(360, Math.max(200, window.innerHeight - 310));
        let viewW = maxW;
        let viewH = Math.round(viewW / spec.ratio);
        if (viewH > maxH) {
          viewH = maxH;
          viewW = Math.round(viewH * spec.ratio);
        }

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        stage.style.width = viewW + "px";
        stage.style.height = viewH + "px";
        canvas.width = Math.round(viewW * dpr);
        canvas.height = Math.round(viewH * dpr);
        canvas.style.width = viewW + "px";
        canvas.style.height = viewH + "px";

        const ctx = canvas.getContext("2d");
        const baseScale = Math.max(viewW / img.naturalWidth, viewH / img.naturalHeight);

        let zoom = 1;
        let offsetX = 0;
        let offsetY = 0;
        let dragging = false;
        let startX = 0;
        let startY = 0;
        let startOffX = 0;
        let startOffY = 0;

        function clampOffsets() {
          const drawW = img.naturalWidth * baseScale * zoom;
          const drawH = img.naturalHeight * baseScale * zoom;
          offsetX = Math.min(0, Math.max(viewW - drawW, offsetX));
          offsetY = Math.min(0, Math.max(viewH - drawH, offsetY));
        }

        function resetView() {
          zoom = 1;
          zoomInput.value = "1";
          zoomVal.textContent = "1.00×";
          const drawW = img.naturalWidth * baseScale;
          const drawH = img.naturalHeight * baseScale;
          offsetX = (viewW - drawW) / 2;
          offsetY = (viewH - drawH) / 2;
          clampOffsets();
          draw();
        }

        function draw() {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, viewW, viewH);
          const drawW = img.naturalWidth * baseScale * zoom;
          const drawH = img.naturalHeight * baseScale * zoom;
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = "high";
          ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
        }

        function applyZoom(newZoom) {
          const clampedZoom = Math.max(1, Math.min(3, newZoom));
          const prevScale = baseScale * zoom;
          const nextScale = baseScale * clampedZoom;
          const imgCx = (viewW / 2 - offsetX) / prevScale;
          const imgCy = (viewH / 2 - offsetY) / prevScale;
          zoom = clampedZoom;
          offsetX = viewW / 2 - imgCx * nextScale;
          offsetY = viewH / 2 - imgCy * nextScale;
          zoomInput.value = String(zoom);
          zoomVal.textContent = zoom.toFixed(2) + "×";
          clampOffsets();
          draw();
        }

        function onPointerDown(e) {
          dragging = true;
          startX = e.clientX;
          startY = e.clientY;
          startOffX = offsetX;
          startOffY = offsetY;
          stage.setPointerCapture?.(e.pointerId);
        }

        function onPointerMove(e) {
          if (!dragging) return;
          offsetX = startOffX + (e.clientX - startX);
          offsetY = startOffY + (e.clientY - startY);
          clampOffsets();
          draw();
        }

        function onPointerUp(e) {
          if (!dragging) return;
          dragging = false;
          stage.releasePointerCapture?.(e.pointerId);
        }

        function onWheel(e) {
          e.preventDefault();
          const delta = e.deltaY < 0 ? 0.08 : -0.08;
          applyZoom(zoom + delta);
        }

        function onZoomInput() {
          applyZoom(Number(zoomInput.value || 1));
        }

        function cleanup() {
          backdrop.classList.remove("is-open");
          stage.removeEventListener("pointerdown", onPointerDown);
          stage.removeEventListener("pointermove", onPointerMove);
          stage.removeEventListener("pointerup", onPointerUp);
          stage.removeEventListener("pointercancel", onPointerUp);
          stage.removeEventListener("wheel", onWheel);
          zoomInput.removeEventListener("input", onZoomInput);
          resetBtn.removeEventListener("click", resetView);
          cancelBtn.removeEventListener("click", onCancel);
          closeBtn.removeEventListener("click", onCancel);
          backdrop.removeEventListener("click", onBackdropClick);
          confirmBtn.removeEventListener("click", onConfirm);
          confirmBtn.disabled = false;
          confirmBtn.textContent = "Crop & Upload";
          URL.revokeObjectURL(objUrl);
        }

        function onCancel() {
          cleanup();
          resolve(null);
        }

        function onBackdropClick(e) {
          if (e.target === backdrop) onCancel();
        }

        function onConfirm() {
          confirmBtn.disabled = true;
          confirmBtn.textContent = "Processing...";

          try {
            const totalScale = baseScale * zoom;
            const sx = Math.max(0, -offsetX / totalScale);
            const sy = Math.max(0, -offsetY / totalScale);
            const sw = Math.min(img.naturalWidth - sx, viewW / totalScale);
            const sh = Math.min(img.naturalHeight - sy, viewH / totalScale);

            const outW = Math.max(1, Math.min(spec.maxW, Math.round(sw)));
            const outH = Math.max(1, Math.round(outW / spec.ratio));

            const outCanvas = document.createElement("canvas");
            outCanvas.width = outW;
            outCanvas.height = outH;
            const outCtx = outCanvas.getContext("2d");
            if (!outCtx) throw new Error("Canvas context unavailable.");
            outCtx.imageSmoothingEnabled = true;
            outCtx.imageSmoothingQuality = "high";
            outCtx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);

            const baseName = (file.name || "photo").replace(/\.[^.]+$/, "");
            outCanvas.toBlob(
              (blob) => {
                if (!blob) {
                  outCanvas.toBlob(
                    (jpgBlob) => {
                      if (!jpgBlob) {
                        cleanup();
                        reject(new Error("Browser could not export cropped image."));
                        return;
                      }
                      const outFile = new File([jpgBlob], `${baseName}.jpg`, { type: "image/jpeg" });
                      cleanup();
                      resolve(outFile);
                    },
                    "image/jpeg",
                    0.9
                  );
                  return;
                }
                const ext = blob.type === "image/webp" ? "webp" : "jpg";
                const outFile = new File([blob], `${baseName}.${ext}`, { type: blob.type });
                cleanup();
                resolve(outFile);
              },
              "image/webp",
              0.88
            );
          } catch (err) {
            cleanup();
            reject(err instanceof Error ? err : new Error("Failed to process cropped image."));
          }
        }

        stage.addEventListener("pointerdown", onPointerDown);
        stage.addEventListener("pointermove", onPointerMove);
        stage.addEventListener("pointerup", onPointerUp);
        stage.addEventListener("pointercancel", onPointerUp);
        stage.addEventListener("wheel", onWheel, { passive: false });
        zoomInput.addEventListener("input", onZoomInput);
        resetBtn.addEventListener("click", resetView);
        cancelBtn.addEventListener("click", onCancel);
        closeBtn.addEventListener("click", onCancel);
        backdrop.addEventListener("click", onBackdropClick);
        confirmBtn.addEventListener("click", onConfirm);

        resetView();
      };

      img.src = objUrl;
    });
  }

  async function uploadImageFile(file, section, oldPublicId = "") {
    const allowedTypes = ["image/png", "image/jpeg", "image/webp", "image/avif"];
    const validExt = /\.(png|jpe?g|webp|avif)$/i.test(file.name || "");
    if (!allowedTypes.includes(file.type) && !validExt) {
      throw new Error("Unsupported file format. Please choose PNG, JPG, WEBP, or AVIF.");
    }
    if (file.size > 8 * 1024 * 1024) {
      throw new Error("Image exceeds 8 MB. Please select a smaller file.");
    }

    const fd = new FormData();
    fd.append("file", file);
    fd.append("section", section);
    if (oldPublicId) fd.append("old_public_id", oldPublicId);

    return apiJson("/api/admin/upload", { method: "POST", body: fd });
  }

  let contentLoadSeq = 0;

  function applyAdminContent(content) {
    adminContent = content;
    updateStatusBanner();
    updateTabCounts();
    renderActiveSection();
  }

  async function reloadAdminContentOnly() {
    const seq = ++contentLoadSeq;
    const data = await apiJson("/api/admin/content");
    if (seq !== contentLoadSeq) return;
    applyAdminContent(data.content);
  }

  async function loadAdminContent() {
    const seq = ++contentLoadSeq;
    try {
      const data = await apiJson("/api/admin/content");
      if (seq !== contentLoadSeq) return;
      applyAdminContent(data.content);
      await Promise.all([loadAdminBookings(false), loadAdminUsers(false), loadAdminPasswordRequests(false)]);
      if (activeTab === "slots_schedule") {
        await loadAdminSchedule(false);
      }
      if (seq === contentLoadSeq) {
        renderActiveSection();
      }
    } catch (err) {
      showToast(err.message, true);
    }
  }

  function formatRupeesAdmin(val) {
    const num = Math.max(0, Math.round(Number(val || 0)));
    const s = String(num);
    if (s.length <= 3) return `₹${s}`;
    return `₹${s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",")},${s.slice(-3)}`;
  }

  function isValidImageUrlAdmin(url) {
    const u = String(url || "").trim();
    if (!u) return false;
    return /^(https?:\/\/|\/assets\/|\.\.\/assets\/|data:image\/)/i.test(u);
  }

  function formatDateTimeAdmin(iso) {
    const raw = String(iso || "").trim();
    if (!raw) return "—";
    const dt = new Date(raw);
    if (Number.isNaN(dt.getTime())) return raw.slice(0, 16).replace("T", " ");
    return dt.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  }

  function buildAdminGoogleMapsUrls(loc) {
    const lat = loc?.latitude;
    const lng = loc?.longitude;
    const hasCoords =
      lat !== null && lat !== undefined && lat !== "" &&
      lng !== null && lng !== undefined && lng !== "" &&
      Number.isFinite(Number(lat)) && Number.isFinite(Number(lng));
    if (hasCoords) {
      const c = `${Number(lat)},${Number(lng)}`;
      return {
        hasCoords: true,
        coordsText: `${Number(lat).toFixed(6)}, ${Number(lng).toFixed(6)}`,
        directionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${c}`,
        searchUrl: `https://www.google.com/maps/search/?api=1&query=${c}`,
        embedUrl: `https://maps.google.com/maps?q=${c}&z=16&output=embed`,
      };
    }
    const addr = String(loc?.address || "").trim();
    if (addr) {
      const q = encodeURIComponent(addr);
      return {
        hasCoords: false,
        coordsText: "",
        directionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${q}`,
        searchUrl: `https://www.google.com/maps/search/?api=1&query=${q}`,
        embedUrl: `https://maps.google.com/maps?q=${q}&z=15&output=embed`,
      };
    }
    return { hasCoords: false, coordsText: "", directionsUrl: "", searchUrl: "", embedUrl: "" };
  }

  function renderAdminLocationCardHtml(source, mapKey) {
    const p = source?.user_profile || source || {};
    const address = String(source?.service_address || p.full_address || source?.full_address || "").trim();
    const lat = source?.latitude ?? p.latitude;
    const lng = source?.longitude ?? p.longitude;
    const acc = source?.location_accuracy_m ?? p.location_accuracy_m;
    const maps = buildAdminGoogleMapsUrls({ address, latitude: lat, longitude: lng });

    if (!address && !maps.hasCoords) {
      return `
        <div class="admin-location-card admin-location-card--empty">
          <span class="admin-booking-cell-label" style="margin:0;">Doorstep Address &amp; Google Maps</span>
          <span style="font-size:12px;color:var(--color-ink-muted);">No home address saved on this client profile yet.</span>
        </div>
      `;
    }

    const gpsPill = maps.hasCoords
      ? `<span class="admin-gps-pill admin-gps-pill--verified">GPS: ${escapeHtml(maps.coordsText)}${acc ? ` (&plusmn;${escapeHtml(acc)}m)` : ""}</span>`
      : `<span class="admin-gps-pill">Manual Address</span>`;

    return `
      <div class="admin-location-card">
        <div class="admin-location-card__top">
          <div style="min-width:0;flex:1;">
            <span class="admin-booking-cell-label">Client Home / Visit Address</span>
            <div style="font-size:13px;line-height:19px;color:var(--color-ink-primary);word-break:break-word;">
              ${escapeHtml(address || "GPS Pin Only")}
            </div>
          </div>
          ${gpsPill}
        </div>
        <div class="admin-location-card__actions">
          ${
            maps.directionsUrl
              ? `<a href="${escapeHtml(maps.directionsUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline-dark admin-btn-sm">Google Maps Directions &#8599;</a>`
              : ""
          }
          ${
            maps.embedUrl
              ? `<button type="button" class="btn btn-outline-dark admin-btn-sm" data-admin-map-toggle="${escapeHtml(mapKey)}">Preview Google Map</button>`
              : ""
          }
        </div>
        ${
          maps.embedUrl
            ? `<div id="admin-map-wrap-${escapeHtml(mapKey)}" class="admin-map-embed-wrap" hidden>
                <iframe
                  class="admin-map-iframe"
                  data-map-src="${escapeHtml(maps.embedUrl)}"
                  title="Client Google Map pin"
                  loading="lazy"
                  referrerpolicy="no-referrer-when-downgrade"
                ></iframe>
              </div>`
            : ""
        }
      </div>
    `;
  }

  function bindAdminMapToggles(rootEl) {
    if (!rootEl) return;
    rootEl.querySelectorAll("[data-admin-map-toggle]").forEach((btn) => {
      if (btn.dataset.mapBound === "1") return;
      btn.dataset.mapBound = "1";
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-admin-map-toggle");
        const wrap = document.getElementById(`admin-map-wrap-${key}`);
        if (!wrap) return;
        const willShow = wrap.hidden;
        wrap.hidden = !willShow;
        btn.textContent = willShow ? "Hide Google Map" : "Preview Google Map";
        if (willShow) {
          const iframe = wrap.querySelector("iframe");
          if (iframe && !iframe.getAttribute("src")) {
            iframe.setAttribute("src", iframe.getAttribute("data-map-src") || "");
          }
        }
      });
    });
  }

  function renderBookingClientProfileHtml(bk) {
    const p = bk?.user_profile || null;
    const toneParts = [p?.skin_tone, p?.skin_undertone].filter(Boolean);
    const metaBadges = [];
    if (p) {
      if (p.date_of_birth) metaBadges.push(`DOB: ${escapeHtml(p.date_of_birth)}`);
      if (p.age !== undefined && p.age !== null && p.age !== "") metaBadges.push(`Age: ${escapeHtml(p.age)}`);
      if (p.gender) metaBadges.push(escapeHtml(p.gender));
      if (toneParts.length) metaBadges.push(`Skin: ${escapeHtml(toneParts.join(" · "))}`);
      if (p.city) metaBadges.push(`City: ${escapeHtml(p.city)}`);
      if (p.created_at) metaBadges.push(`Joined: ${escapeHtml(formatDateTimeAdmin(p.created_at))}`);
    } else {
      metaBadges.push("Walk-in / Admin Assigned");
    }
    return `
      <div class="admin-booking-profile-strip">
        ${metaBadges.map((item) => `<span class="admin-profile-chip">${item}</span>`).join("")}
      </div>
    `;
  }

  const BK_STATUS_LABELS = {
    pending_verification: "Pending Verification",
    processing: "Payment Processing",
    confirmed: "Confirmed (20% Paid)",
    completed: "Completed (80% Paid Offline)",
    failed: "Payment Failed / Slot Released",
    cancelled: "Cancelled / Slot Released",
    requested: "Pending Verification",
  };
  const BK_STATUS_CLS = {
    pending_verification: "booking-status-pill--pending",
    processing: "booking-status-pill--processing",
    confirmed: "booking-status-pill--confirmed",
    completed: "booking-status-pill--completed",
    failed: "booking-status-pill--failed",
    cancelled: "booking-status-pill--cancelled",
    requested: "booking-status-pill--pending",
  };

  async function loadAdminBookings(shouldRender = true) {
    try {
      const data = await apiJson("/api/admin/bookings");
      adminBookingsData = data.bookings || [];
      adminBookingStats = data.stats || null;
      adminScheduleData = null;
      if (data.booking_settings && adminContent) {
        adminContent.booking_settings = data.booking_settings;
      }
      if (els.bookingsTabCount) {
        const pendingCnt =
          (adminBookingStats?.pending_verification || 0) + (adminBookingStats?.processing || 0);
        els.bookingsTabCount.textContent =
          pendingCnt > 0 ? `${pendingCnt} Pending` : String(adminBookingsData.length);
      }
      if (els.scheduleTabCount) {
        const activeSlots =
          (adminBookingStats?.pending_verification || 0) +
          (adminBookingStats?.processing || 0) +
          (adminBookingStats?.confirmed || 0) +
          (adminBookingStats?.completed || 0);
        els.scheduleTabCount.textContent = String(activeSlots);
      }
      if (shouldRender && activeTab === "bookings") {
        renderBookingsTab();
      }
      if (shouldRender && activeTab === "slots_schedule") {
        await loadAdminSchedule(true);
      }
    } catch (err) {
      if (shouldRender && activeTab === "bookings") showToast(err.message, true);
    }
  }

  async function loadAdminUsers(shouldRender = true) {
    try {
      const data = await apiJson("/api/admin/users");
      adminUsersData = data.users || [];
      if (els.usersTabCount) {
        els.usersTabCount.textContent = String(adminUsersData.length);
      }
      if (shouldRender && activeTab === "users") {
        renderUsersTab();
      }
    } catch (err) {
      if (shouldRender && activeTab === "users") showToast(err.message, true);
    }
  }

  async function loadAdminPasswordRequests(shouldRender = true) {
    try {
      const data = await apiJson("/api/admin/password-requests");
      adminPasswordRequestsData = data.requests || [];
      adminPwReqStats = data.stats || null;
      if (els.pwReqTabCount) {
        const pending = adminPwReqStats?.pending ?? adminPasswordRequestsData.filter((r) => r.status === "pending").length;
        els.pwReqTabCount.textContent = pending > 0 ? `${pending} Pending` : String(adminPasswordRequestsData.length);
      }
      if (shouldRender && activeTab === "password_requests") {
        renderPasswordRequestsTab();
      }
    } catch (err) {
      if (shouldRender && activeTab === "password_requests") showToast(err.message, true);
    }
  }

  async function loadAdminSchedule(shouldRender = true) {
    try {
      const qs = selectedScheduleDate ? `?date=${encodeURIComponent(selectedScheduleDate)}` : "";
      const data = await apiJson(`/api/admin/schedule${qs}`);
      adminScheduleData = data;
      selectedScheduleDate = data.date || selectedScheduleDate;
      if (shouldRender && activeTab === "slots_schedule") {
        renderSlotsScheduleTab();
      }
    } catch (err) {
      if (shouldRender && activeTab === "slots_schedule") showToast(err.message, true);
    }
  }

  function isValidUpiIdAdmin(upi) {
    return /^[A-Za-z0-9._\-]{2,64}@[A-Za-z0-9]{2,64}$/.test(String(upi || "").trim());
  }

  function sanitizeUpiTextAdmin(str, fallback = "", maxLen = 50) {
    const cleaned = String(str || "")
      .replace(/['"]/g, "")
      .replace(/[^A-Za-z0-9 .\-]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return (cleaned || fallback).slice(0, maxLen).trim();
  }

  function getAutoSampleAdvance(pct) {
    return Math.round((18500 * pct) / 100);
  }

  function updateQrPreviewWidget() {
    const upiEl = document.getElementById("bs-upi-id");
    const advEl = document.getElementById("bs-advance-pct");
    const testAmtEl = document.getElementById("bs-test-qr-amount");
    const previewAmtEl = document.getElementById("bs-preview-qr-amount");
    const urlEl = document.getElementById("bs-qr-url");
    const imgEl = document.getElementById("admin-qr-preview-img");
    const upiTextEl = document.getElementById("admin-qr-preview-upi");
    const splitEl = document.getElementById("admin-qr-preview-split");
    const upiLinkEl = document.getElementById("admin-qr-upi-link");
    const overrideBadgeEl = document.getElementById("admin-qr-override-badge");
    const autoBtn = document.querySelector('[data-qr-preset="auto"]');
    if (!imgEl || !upiEl) return;

    const upiId = upiEl.value.trim() || "arunabloom@upi";
    const upiNameRaw = document.getElementById("bs-upi-name")?.value.trim() || "Arunas Bridal Bloom";
    const upiNameSafe = sanitizeUpiTextAdmin(upiNameRaw, "Arunas Bridal Bloom", 50);
    const pct = Math.max(1, Math.min(100, Number(advEl?.value || 20)));
    const autoSample = getAutoSampleAdvance(pct);
    if (autoBtn) autoBtn.textContent = `Auto ${pct}% (${formatRupeesAdmin(autoSample)})`;

    const manualPreviewVal = previewAmtEl ? Math.max(0, Math.round(Number(previewAmtEl.value || 0))) : 0;
    const savedOverride = Math.max(0, Math.round(Number(testAmtEl?.value || 0)));
    const qrAmount = manualPreviewVal > 0 ? manualPreviewVal : (savedOverride > 0 ? savedOverride : autoSample);
    const balSample = Math.max(0, 18500 - qrAmount);
    const uploadedUrl = urlEl?.value.trim();

    if (uploadedUrl && isValidImageUrlAdmin(uploadedUrl)) {
      imgEl.src = resolveAssetUrl(uploadedUrl);
    } else if (isValidUpiIdAdmin(upiId)) {
      const params = new URLSearchParams({
        preview: "1",
        upi_id: upiId,
        upi_name: upiNameSafe,
        amount: String(qrAmount),
      });
      imgEl.src = `${API_BASE}/api/bookings/qr.svg?${params.toString()}`;
    }
    if (upiTextEl) {
      upiTextEl.textContent = isValidUpiIdAdmin(upiId) ? upiId : `${upiId} (Check UPI format: name@bank)`;
      upiTextEl.style.color = isValidUpiIdAdmin(upiId) ? "" : "var(--color-error)";
    }
    if (splitEl) {
      splitEl.textContent =
        qrAmount !== autoSample
          ? `Adjustable Test QR: ${formatRupeesAdmin(qrAmount)} (vs normal ${pct}% = ${formatRupeesAdmin(autoSample)})`
          : `${pct}% Advance: ${formatRupeesAdmin(autoSample)} · ${100 - pct}% Offline: ${formatRupeesAdmin(balSample)}`;
    }
    if (upiLinkEl) {
      if (isValidUpiIdAdmin(upiId)) {
        upiLinkEl.href = `upi://pay?pa=${encodeURIComponent(upiId).replace(/%40/g, "@")}&pn=${encodeURIComponent(upiNameSafe)}&cu=INR&am=${qrAmount.toFixed(2)}&tn=${encodeURIComponent("Test Bridal Advance")}`;
        upiLinkEl.textContent = `Open UPI App (${formatRupeesAdmin(qrAmount)}) ↗`;
      } else {
        upiLinkEl.href = "#";
        upiLinkEl.textContent = "Enter Valid UPI ID First";
      }
    }
    if (overrideBadgeEl) {
      if (savedOverride > 0) {
        overrideBadgeEl.hidden = false;
        overrideBadgeEl.innerHTML = `Testing Mode Active: Live Checkout QR is locked to <strong>${formatRupeesAdmin(savedOverride)}</strong>. <button type="button" id="bs-restore-normal-btn" class="qr-restore-link">Restore ${pct}%</button>`;
        document.getElementById("bs-restore-normal-btn")?.addEventListener("click", async () => {
          if (testAmtEl) testAmtEl.value = "0";
          if (previewAmtEl) previewAmtEl.value = String(autoSample);
          await saveBookingTestOverride(0);
        });
      } else {
        overrideBadgeEl.hidden = true;
      }
    }
  }

  async function saveBookingTestOverride(val) {
    const cleanVal = Math.max(0, Math.round(Number(val || 0)));
    const testAmtEl = document.getElementById("bs-test-qr-amount");
    if (testAmtEl) testAmtEl.value = String(cleanVal);
    updateQrPreviewWidget();
    try {
      await apiJson("/api/admin/booking-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ test_qr_amount: cleanVal }),
      });
      showToast(cleanVal > 0 ? `Testing override active: Checkout QR set to ${formatRupeesAdmin(cleanVal)}.` : "Testing override cleared; normal % advance restored.");
      await loadAdminContent();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  function populateBookingSettingsForm() {
    const bs = adminContent?.booking_settings || {};
    const upiEl = document.getElementById("bs-upi-id");
    if (!upiEl) return;
    upiEl.value = bs.upi_id || "";
    document.getElementById("bs-upi-name").value = bs.upi_name || "";
    const pct = bs.advance_percent ?? 20;
    document.getElementById("bs-advance-pct").value = pct;
    document.getElementById("bs-buffer-mins").value = bs.buffer_minutes ?? 10;
    const testAmt = Number(bs.test_qr_amount || 0);
    const testAmtEl = document.getElementById("bs-test-qr-amount");
    if (testAmtEl) testAmtEl.value = testAmt;
    const previewAmtEl = document.getElementById("bs-preview-qr-amount");
    if (previewAmtEl) previewAmtEl.value = testAmt > 0 ? testAmt : getAutoSampleAdvance(pct);
    const rawQrUrl = String(bs.qr_image?.url || "").trim();
    document.getElementById("bs-qr-url").value = isValidImageUrlAdmin(rawQrUrl) ? rawQrUrl : "";
    document.getElementById("bs-qr-pid").value = isValidImageUrlAdmin(rawQrUrl) ? (bs.qr_image?.public_id || "") : "";
    document.getElementById("bs-nonref-note").value = bs.non_refundable_note || "";
    document.getElementById("bs-instructions").value = bs.booking_instructions || "";
    updateQrPreviewWidget();
  }

  function renderQrSettingsTab() {
    populateBookingSettingsForm();
  }

  function populateManualAssignSelectors(prefillUserId = "", prefillPkgId = "", prefillTime = "") {
    const userSel = document.getElementById("ma-user-select");
    const pkgSel = document.getElementById("ma-pkg-select");
    const dateEl = document.getElementById("ma-date");
    const timeEl = document.getElementById("ma-time");
    if (!userSel || !pkgSel) return;

    userSel.innerHTML =
      `<option value="">-- Enter Walk-in Client Manually --</option>` +
      (adminUsersData || [])
        .map((u) => {
          const name = `${u.first_name || ""} ${u.last_name || ""}`.trim() || u.email;
          return `<option value="${escapeHtml(u.user_id)}">${escapeHtml(name)} (${escapeHtml(u.mobile || u.email)})</option>`;
        })
        .join("");

    const pkgs = adminContent?.packages || [];
    pkgSel.innerHTML = pkgs
      .map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.title)} (${escapeHtml(p.price || "")})</option>`)
      .join("");

    if (dateEl) dateEl.value = selectedScheduleDate || new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    if (prefillPkgId) pkgSel.value = prefillPkgId;
    if (prefillTime && timeEl) timeEl.value = prefillTime;
    if (prefillUserId) {
      userSel.value = prefillUserId;
      userSel.dispatchEvent(new Event("change"));
    }
  }

  function renderSlotsScheduleTab() {
    if (!adminScheduleData) return;
    const sched = adminScheduleData;
    const activeDate = sched.date || "";
    if (els.schedDateInput) els.schedDateInput.value = activeDate;
    if (els.schedDateLabel) els.schedDateLabel.textContent = `${activeDate} (${sched.buffer_minutes ?? 10}m artist buffer)`;

    populateManualAssignSelectors();

    if (els.schedDateChips) {
      const chips = sched.dates_summary || [];
      els.schedDateChips.innerHTML = chips.length
        ? chips
            .map(
              (d) => `
              <button type="button" class="sched-date-chip ${d.date === activeDate ? "is-active" : ""}" data-sched-date="${escapeHtml(d.date)}">
                <span>${escapeHtml(d.date)}</span>
                <span class="tab-count">${d.active} active</span>
              </button>
            `
            )
            .join("")
        : `<span style="font-size:13px;color:var(--color-ink-muted);">No upcoming dates with bookings yet.</span>`;

      els.schedDateChips.querySelectorAll("[data-sched-date]").forEach((btn) => {
        btn.addEventListener("click", () => {
          selectedScheduleDate = btn.getAttribute("data-sched-date");
          loadAdminSchedule(true);
        });
      });
    }

    const timeline = sched.timeline_bookings || [];
    if (els.schedTimelineList) {
      if (!timeline.length) {
        els.schedTimelineList.innerHTML = `
          <div class="empty-state">
            <p style="margin:0;">Artist is completely free on <strong>${escapeHtml(activeDate)}</strong> — zero booked slots.</p>
          </div>
        `;
      } else {
        els.schedTimelineList.innerHTML = timeline
          .map((bk) => {
            const st = String(bk.status || "pending_verification").toLowerCase();
            return `
              <article class="admin-booking-card ${st === "confirmed" || st === "completed" ? "admin-booking-card--confirmed" : st === "failed" || st === "cancelled" ? "admin-booking-card--failed" : "admin-booking-card--pending"}">
                <div class="admin-booking-head">
                  <div>
                    <div class="admin-booking-ref">${escapeHtml(bk.time_slot)}${bk.end_time ? ` &ndash; ${escapeHtml(bk.end_time)}` : ""} &middot; ${escapeHtml(bk.booking_ref || bk.id)} &middot; Booked ${escapeHtml(formatDateTimeAdmin(bk.created_at))}</div>
                    <h3 class="admin-booking-pkg">${escapeHtml(bk.package_name)}</h3>
                  </div>
                  <span class="booking-status-pill ${BK_STATUS_CLS[st] || "booking-status-pill--pending"}">${escapeHtml(BK_STATUS_LABELS[st] || st)}</span>
                </div>
                <div class="admin-booking-grid">
                  <div>
                    <span class="admin-booking-cell-label">Assigned Client</span>
                    <strong>${escapeHtml(bk.client_name || "Client")}</strong><br/>
                    <a href="tel:${escapeHtml(bk.client_phone || "")}" style="text-decoration:underline;">${escapeHtml(bk.client_phone || "No phone")}</a><br/>
                    <span style="font-size:12px;color:var(--color-ink-muted);word-break:break-all;">${escapeHtml(bk.client_email || "")}</span>
                  </div>
                  <div>
                    <span class="admin-booking-cell-label">Venue &amp; Duration</span>
                    <strong>${escapeHtml(bk.venue || "Studio")}</strong><br/>
                    <span>${bk.duration_minutes || 180} mins (+${bk.buffer_minutes ?? 10}m buffer)</span>
                  </div>
                  <div>
                    <span class="admin-booking-cell-label">20% Advance / UTR</span>
                    <strong>${formatRupeesAdmin(bk.advance_amount)}</strong><br/>
                    <code>${escapeHtml(bk.transaction_id || "-")}</code>
                  </div>
                  <div>
                    <span class="admin-booking-cell-label">80% Offline Balance</span>
                    <strong>${formatRupeesAdmin(bk.balance_amount)}</strong><br/>
                    <span style="font-size:12px;">${bk.balance_payment_status === "paid_offline" ? "Settled Offline" : "Due at Studio/Venue"}</span>
                  </div>
                </div>
                ${renderBookingClientProfileHtml(bk)}
                ${renderAdminLocationCardHtml(bk, `sched-${bk.id}`)}
                <div class="admin-booking-btn-row">
                  <button type="button" class="btn admin-btn-teal admin-btn-sm" data-sched-status="confirmed" data-bk-id="${escapeHtml(bk.id)}">Confirm Slot</button>
                  <button type="button" class="btn admin-btn-danger admin-btn-sm" data-sched-status="failed" data-bk-id="${escapeHtml(bk.id)}">Reject / Free Slot</button>
                  <button type="button" class="btn btn-primary admin-btn-sm" data-sched-status="completed" data-bk-id="${escapeHtml(bk.id)}">80% Paid Offline</button>
                </div>
              </article>
            `;
          })
          .join("");

        els.schedTimelineList.querySelectorAll("[data-sched-status]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            const id = btn.getAttribute("data-bk-id");
            const st = btn.getAttribute("data-sched-status");
            const note = st === "failed" ? "Slot released from Schedule." : "";
            await patchBookingStatus(id, { status: st, ...(note ? { admin_note: note } : {}) }, `Slot status set to ${st}.`);
          });
        });
        bindAdminMapToggles(els.schedTimelineList);
      }
    }

    if (els.schedMatrixGrid) {
      const matrix = sched.package_matrix || [];
      els.schedMatrixGrid.innerHTML = matrix
        .map((pkg) => `
          <div class="sched-matrix-card">
            <div class="sched-matrix-card__head">
              <div>
                <span class="admin-booking-cell-label">${escapeHtml((pkg.tab || "").toUpperCase())} &middot; ${pkg.duration_minutes} mins</span>
                <h3 class="sched-matrix-card__title">${escapeHtml(pkg.title)}</h3>
              </div>
              <span style="font-size:14px;font-weight:500;">${escapeHtml(pkg.price || "")}</span>
            </div>
            <div class="sched-slot-list">
              ${(pkg.slots || [])
                .map((s) => {
                  if (s.available) {
                    return `
                      <div class="sched-slot-row sched-slot-row--open">
                        <div>
                          <strong>${escapeHtml(s.time_slot)}</strong> &ndash; ${escapeHtml(s.end_time)}
                          <span style="color:var(--color-accent-teal);font-size:12px;margin-left:6px;">Open</span>
                        </div>
                        <button type="button" class="sched-assign-quick" data-quick-assign-pkg="${escapeHtml(pkg.id)}" data-quick-assign-slot="${escapeHtml(s.time_slot)}">Assign User</button>
                      </div>
                    `;
                  }
                  const occ = s.occupied_by || {};
                  return `
                    <div class="sched-slot-row sched-slot-row--busy">
                      <div>
                        <strong>${escapeHtml(s.time_slot)}</strong> &ndash; ${escapeHtml(s.end_time)}<br/>
                        <span style="font-size:12px;color:#8c5a18;">
                          Held by <strong>${escapeHtml(occ.client_name || "Client")}</strong> (${escapeHtml(occ.package_name || "")} &middot; ${escapeHtml(occ.booking_ref || "")})
                        </span>
                      </div>
                      <span class="booking-status-pill ${BK_STATUS_CLS[occ.status] || "booking-status-pill--pending"}">${escapeHtml(occ.status === "confirmed" || occ.status === "completed" ? "Confirmed" : "Pending")}</span>
                    </div>
                  `;
                })
                .join("")}
            </div>
          </div>
        `)
        .join("");

      els.schedMatrixGrid.querySelectorAll("[data-quick-assign-pkg]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const pkgId = btn.getAttribute("data-quick-assign-pkg");
          const slotTime = btn.getAttribute("data-quick-assign-slot");
          populateManualAssignSelectors("", pkgId, slotTime);
          if (els.manualAssignForm) {
            els.manualAssignForm.hidden = false;
            els.manualAssignForm.scrollIntoView({ behavior: "smooth", block: "nearest" });
          }
        });
      });
    }
  }

  function renderUsersTab() {
    const users = adminUsersData || [];
    const withBookings = users.filter((u) => (u.bookings_count || 0) > 0);
    const totalAdvance = users.reduce((sum, u) => sum + Number(u.advance_verified_rupees || 0), 0);

    if (els.usersStatsGrid) {
      els.usersStatsGrid.innerHTML = `
        <div class="booking-stat-card">
          <div class="booking-stat-label">Registered Users</div>
          <div class="booking-stat-val">${users.length}</div>
        </div>
        <div class="booking-stat-card">
          <div class="booking-stat-label">Users With Bookings</div>
          <div class="booking-stat-val">${withBookings.length}</div>
        </div>
        <div class="booking-stat-card">
          <div class="booking-stat-label">Verified User Advances</div>
          <div class="booking-stat-val">${formatRupeesAdmin(totalAdvance)}</div>
        </div>
        <div class="booking-stat-card">
          <div class="booking-stat-label">Active / Confirmed Slots</div>
          <div class="booking-stat-val">${users.reduce((s, u) => s + (u.active_bookings_count || 0), 0)}</div>
        </div>
      `;
    }

    const q = userSearchQuery.trim().toLowerCase();
    const filtered = users.filter((u) => {
      if (!q) return true;
      const hay = [
        u.first_name,
        u.last_name,
        u.email,
        u.mobile,
        u.skin_tone,
        u.skin_undertone,
        u.gender,
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });

    if (!els.usersList) return;
    if (!filtered.length) {
      els.usersList.innerHTML = `
        <div class="empty-state" style="grid-column:1 / -1;">
          <p style="margin:0;">No registered users match this search.</p>
        </div>
      `;
      return;
    }

    els.usersList.innerHTML = filtered
      .map((u) => {
        const fullName = `${u.first_name || ""} ${u.last_name || ""}`.trim() || u.email;
        const toneLabel = [u.skin_tone, u.skin_undertone].filter(Boolean).join(" · ") || "Tone unset";
        const bks = u.bookings || [];
        return `
          <article class="admin-user-card">
            <div class="admin-user-head">
              <div>
                <div class="admin-booking-ref">Joined ${escapeHtml(formatDateTimeAdmin(u.created_at))} &middot; ${escapeHtml(u.gender || "Client")}</div>
                <h3 class="admin-user-name">${escapeHtml(fullName)}</h3>
              </div>
              <span class="admin-user-tone">${escapeHtml(toneLabel)}</span>
            </div>

            <div class="admin-user-meta">
              <div>
                <span class="admin-booking-cell-label">Date of Birth &amp; Age</span>
                <strong>${escapeHtml(u.date_of_birth || "Not set")}</strong> (${escapeHtml(u.age ?? "—")} yrs)
              </div>
              <div>
                <span class="admin-booking-cell-label">Mobile / WhatsApp</span>
                <a href="tel:${escapeHtml(u.mobile || "")}" style="text-decoration:underline;">${escapeHtml(u.mobile || "Not provided")}</a>
              </div>
              <div>
                <span class="admin-booking-cell-label">Email</span>
                <span style="word-break:break-all;">${escapeHtml(u.email || "")}</span>
              </div>
              <div>
                <span class="admin-booking-cell-label">Bookings &amp; Reviews</span>
                <strong>${u.bookings_count || 0} Bookings (${u.active_bookings_count || 0} Active) · ${u.reviews_count || 0} Reviews</strong>
              </div>
              <div>
                <span class="admin-booking-cell-label">20% Advance Verified</span>
                <strong>${formatRupeesAdmin(u.advance_verified_rupees || 0)}</strong>
              </div>
              <div>
                <span class="admin-booking-cell-label">Gender &amp; Beauty Tone</span>
                <span>${escapeHtml(u.gender || "—")} · ${escapeHtml(toneLabel)}</span>
              </div>
            </div>

            ${renderAdminLocationCardHtml(u, `user-${u.user_id}`)}

            ${
              bks.length
                ? `<div class="admin-user-bookings-mini">
                    <strong style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:var(--color-ink-muted);">Booked Slots</strong>
                    ${bks
                      .map((bk) => {
                        const st = String(bk.status || "pending_verification").toLowerCase();
                        return `
                          <div class="admin-user-bk-line">
                            <span><strong>${escapeHtml(bk.date)}</strong> ${escapeHtml(bk.time_slot)} &middot; ${escapeHtml(bk.package_name)}<br/><small style="color:var(--color-ink-muted);">Submitted ${escapeHtml(formatDateTimeAdmin(bk.created_at))} · UTR ${escapeHtml(bk.transaction_id || "—")}</small></span>
                            <span class="booking-status-pill ${BK_STATUS_CLS[st] || "booking-status-pill--pending"}">${escapeHtml(st)}</span>
                          </div>
                        `;
                      })
                      .join("")}
                  </div>`
                : `<div style="font-size:13px;color:var(--color-ink-muted);">No slots booked yet.</div>`
            }

            <div style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;margin-top:auto;">
              <button type="button" class="btn btn-outline-dark admin-btn-sm" data-assign-user-id="${escapeHtml(u.user_id)}">+ Assign Slot</button>
            </div>
          </article>
        `;
      })
      .join("");

    bindAdminMapToggles(els.usersList);

    els.usersList.querySelectorAll("[data-assign-user-id]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const uid = btn.getAttribute("data-assign-user-id");
        activeTab = "slots_schedule";
        els.tabs?.querySelectorAll("[data-section]").forEach((b) => {
          b.classList.toggle("is-active", b.getAttribute("data-section") === "slots_schedule");
        });
        await loadAdminSchedule(false);
        renderActiveSection();
        populateManualAssignSelectors(uid);
        if (els.manualAssignForm) els.manualAssignForm.hidden = false;
      });
    });
  }

  const PWR_STATUS_LABELS = {
    pending: "Pending Help",
    resolved: "Resolved",
    dismissed: "Dismissed",
  };
  const PWR_STATUS_CLS = {
    pending: "booking-status-pill--pending",
    resolved: "booking-status-pill--confirmed",
    dismissed: "booking-status-pill--cancelled",
  };

  function renderPasswordRequestsTab() {
    const reqs = adminPasswordRequestsData || [];
    const stats = adminPwReqStats || {
      total: reqs.length,
      pending: reqs.filter((r) => r.status === "pending").length,
      resolved: reqs.filter((r) => r.status === "resolved").length,
      dismissed: reqs.filter((r) => r.status === "dismissed").length,
    };

    if (els.pwReqStatsGrid) {
      els.pwReqStatsGrid.innerHTML = `
        <div class="booking-stat-card">
          <div class="booking-stat-label">Total Requests</div>
          <div class="booking-stat-val">${stats.total || 0}</div>
        </div>
        <div class="booking-stat-card">
          <div class="booking-stat-label">Pending Help</div>
          <div class="booking-stat-val">${stats.pending || 0}</div>
        </div>
        <div class="booking-stat-card">
          <div class="booking-stat-label">Resolved</div>
          <div class="booking-stat-val">${stats.resolved || 0}</div>
        </div>
        <div class="booking-stat-card">
          <div class="booking-stat-label">Dismissed</div>
          <div class="booking-stat-val">${stats.dismissed || 0}</div>
        </div>
      `;
    }

    const q = pwReqSearchQuery.trim().toLowerCase();
    const filtered = reqs.filter((r) => {
      if (pwReqFilter !== "all" && r.status !== pwReqFilter) return false;
      if (q) {
        const up = r.user_profile || {};
        const hay = [r.email, r.note, r.admin_note, up.first_name, up.last_name, up.mobile].join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (!els.pwReqList) return;
    if (!filtered.length) {
      els.pwReqList.innerHTML = `
        <div class="empty-state">
          <p style="margin:0;">No password help requests match this filter.</p>
        </div>
      `;
      return;
    }

    els.pwReqList.innerHTML = filtered
      .map((r) => {
        const st = r.status || "pending";
        const up = r.user_profile;
        const fullName = up ? `${up.first_name || ""} ${up.last_name || ""}`.trim() : "";
        const waDigits = String(up?.mobile || "").replace(/\D/g, "");
        return `
          <article class="admin-booking-card">
            <div class="admin-booking-card__top">
              <div>
                <div class="admin-booking-ref">Ticket ${escapeHtml(r.id)} &middot; Submitted ${escapeHtml(formatDateTimeAdmin(r.created_at))}</div>
                <h3 class="admin-booking-title">${escapeHtml(r.email)}${fullName ? ` &middot; ${escapeHtml(fullName)}` : ""}</h3>
              </div>
              <span class="booking-status-pill ${PWR_STATUS_CLS[st] || "booking-status-pill--pending"}">${escapeHtml(PWR_STATUS_LABELS[st] || st)}</span>
            </div>

            <div class="admin-booking-grid">
              <div>
                <span class="admin-booking-cell-label">Account Match</span>
                ${
                  up
                    ? `<strong>Registered Account</strong><br/><span>DOB: ${escapeHtml(up.date_of_birth || "—")}</span>`
                    : `<span style="color:var(--color-error);font-weight:500;">Unregistered Email</span>`
                }
              </div>
              <div>
                <span class="admin-booking-cell-label">Contact Mobile / WhatsApp</span>
                ${
                  up?.mobile
                    ? `<a href="tel:${escapeHtml(up.mobile)}" style="text-decoration:underline;">${escapeHtml(up.mobile)}</a>${
                        waDigits
                          ? ` &middot; <a href="https://wa.me/${escapeHtml(waDigits)}" target="_blank" rel="noopener" style="text-decoration:underline;color:var(--color-accent-teal);">WhatsApp</a>`
                          : ""
                      }`
                    : `<span>Not available</span>`
                }
              </div>
              <div>
                <span class="admin-booking-cell-label">Client Note</span>
                <span>${escapeHtml(r.note || "No note provided — requested password assistance.")}</span>
              </div>
              <div>
                <span class="admin-booking-cell-label">Resolved At</span>
                <span>${r.resolved_at ? escapeHtml(formatDateTimeAdmin(r.resolved_at)) : "Not resolved yet"}</span>
              </div>
            </div>

            <div class="admin-booking-actions">
              <div class="admin-booking-note-row">
                <input
                  type="text"
                  class="form-input"
                  data-pwr-note-input="${escapeHtml(r.id)}"
                  value="${escapeHtml(r.admin_note || "")}"
                  placeholder="Admin resolution note..."
                />
                <button type="button" class="btn btn-outline-dark admin-btn-sm" data-pwr-save-note="${escapeHtml(r.id)}">Save Note</button>
              </div>
              ${
                up
                  ? `<div class="pwr-card-reset-row">
                      <input
                        type="text"
                        class="form-input"
                        data-pwr-newpw-input="${escapeHtml(r.id)}"
                        placeholder="Set new / temporary password for client (min 6 chars)..."
                      />
                      <button type="button" class="btn btn-primary admin-btn-sm" data-pwr-reset-pw="${escapeHtml(r.id)}">Set Password &amp; Resolve</button>
                    </div>`
                  : ""
              }
              <div class="admin-booking-btn-row">
                ${
                  st !== "resolved"
                    ? `<button type="button" class="btn admin-btn-teal admin-btn-sm" data-pwr-status="resolved" data-pwr-id="${escapeHtml(r.id)}">Mark Resolved</button>`
                    : `<button type="button" class="btn btn-outline-dark admin-btn-sm" data-pwr-status="pending" data-pwr-id="${escapeHtml(r.id)}">Reopen</button>`
                }
                ${
                  st !== "dismissed"
                    ? `<button type="button" class="btn btn-outline-dark admin-btn-sm" data-pwr-status="dismissed" data-pwr-id="${escapeHtml(r.id)}">Dismiss</button>`
                    : ""
                }
                <button type="button" class="btn admin-btn-danger admin-btn-sm" data-pwr-delete="${escapeHtml(r.id)}">Delete</button>
              </div>
            </div>
          </article>
        `;
      })
      .join("");

    els.pwReqList.querySelectorAll("[data-pwr-save-note]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-pwr-save-note");
        const note = els.pwReqList.querySelector(`[data-pwr-note-input="${id}"]`)?.value.trim() || "";
        await patchPasswordRequest(id, { admin_note: note }, "Note saved.");
      });
    });

    els.pwReqList.querySelectorAll("[data-pwr-reset-pw]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-pwr-reset-pw");
        const newPw = els.pwReqList.querySelector(`[data-pwr-newpw-input="${id}"]`)?.value || "";
        const note = els.pwReqList.querySelector(`[data-pwr-note-input="${id}"]`)?.value.trim() || "";
        if (newPw.length < 6) {
          showToast("Temporary/new password must be at least 6 characters.", true);
          return;
        }
        await patchPasswordRequest(
          id,
          { new_password: newPw, ...(note ? { admin_note: note } : {}) },
          "Client password updated and ticket resolved."
        );
      });
    });

    els.pwReqList.querySelectorAll("[data-pwr-status]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-pwr-id");
        const nextStatus = btn.getAttribute("data-pwr-status");
        const note = els.pwReqList.querySelector(`[data-pwr-note-input="${id}"]`)?.value.trim() || "";
        await patchPasswordRequest(
          id,
          { status: nextStatus, ...(note ? { admin_note: note } : {}) },
          `Request marked ${nextStatus}.`
        );
      });
    });

    els.pwReqList.querySelectorAll("[data-pwr-delete]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-pwr-delete");
        if (!window.confirm("Delete this password help request permanently?")) return;
        try {
          await apiJson(`/api/admin/password-requests/${id}`, { method: "DELETE" });
          showToast("Password request deleted.");
          await loadAdminPasswordRequests(true);
        } catch (err) {
          showToast(err.message, true);
        }
      });
    });
  }

  async function patchPasswordRequest(id, body, successMsg) {
    try {
      await apiJson(`/api/admin/password-requests/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      showToast(successMsg);
      await loadAdminPasswordRequests(true);
    } catch (err) {
      showToast(err.message, true);
    }
  }

  function renderBookingsTab() {
    const stats = adminBookingStats || {};
    if (els.bookingStatsGrid) {
      els.bookingStatsGrid.innerHTML = `
        <div class="booking-stat-card">
          <div class="booking-stat-label">Pending Verification</div>
          <div class="booking-stat-val">${(stats.pending_verification || 0) + (stats.processing || 0)}</div>
        </div>
        <div class="booking-stat-card">
          <div class="booking-stat-label">Confirmed Slots</div>
          <div class="booking-stat-val">${(stats.confirmed || 0) + (stats.completed || 0)}</div>
        </div>
        <div class="booking-stat-card">
          <div class="booking-stat-label">20% Advance Verified</div>
          <div class="booking-stat-val">${formatRupeesAdmin(stats.advance_verified_rupees || 0)}</div>
        </div>
        <div class="booking-stat-card">
          <div class="booking-stat-label">80% Balance Due Offline</div>
          <div class="booking-stat-val">${formatRupeesAdmin(stats.offline_pending_rupees || 0)}</div>
        </div>
      `;
    }

    const q = bookingSearchQuery.trim().toLowerCase();
    const list = (adminBookingsData || []).filter((bk) => {
      const st = String(bk.status || "pending_verification").toLowerCase();
      if (bookingFilter === "closed") {
        if (st !== "failed" && st !== "cancelled") return false;
      } else if (bookingFilter !== "all" && st !== bookingFilter) {
        return false;
      }
      if (bookingDateFilter && String(bk.date || "") !== bookingDateFilter) return false;
      if (q) {
        const hay = [
          bk.booking_ref,
          bk.client_name,
          bk.client_email,
          bk.client_phone,
          bk.package_name,
          bk.transaction_id,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (!els.bookingsList) return;
    if (!list.length) {
      els.bookingsList.innerHTML = `
        <div class="empty-state">
          <p style="margin:0;">No bookings match this filter yet.</p>
        </div>
      `;
      return;
    }

    els.bookingsList.innerHTML = list
      .map((bk) => {
        const st = String(bk.status || "pending_verification").toLowerCase();
        const cardAccent =
          st === "pending_verification" || st === "processing"
            ? "admin-booking-card--pending"
            : st === "confirmed" || st === "completed"
            ? "admin-booking-card--confirmed"
            : st === "failed" || st === "cancelled"
            ? "admin-booking-card--failed"
            : "";
        const balPaid = bk.balance_payment_status === "paid_offline";
        return `
          <article class="admin-booking-card ${cardAccent}" data-bk-id="${escapeHtml(bk.id)}">
            <div class="admin-booking-head">
              <div>
                <div class="admin-booking-ref">
                  ${escapeHtml(bk.booking_ref || bk.id)} &middot; Booked ${escapeHtml(formatDateTimeAdmin(bk.created_at))}
                </div>
                <h3 class="admin-booking-pkg">${escapeHtml(bk.package_name)}</h3>
              </div>
              <span class="booking-status-pill ${BK_STATUS_CLS[st] || "booking-status-pill--pending"}">
                ${escapeHtml(BK_STATUS_LABELS[st] || st)}
              </span>
            </div>

            <div class="admin-booking-grid">
              <div>
                <span class="admin-booking-cell-label">Schedule &amp; Venue</span>
                <strong>${escapeHtml(bk.date)}</strong><br/>
                <span>${escapeHtml(bk.time_slot)}${bk.end_time ? ` &ndash; ${escapeHtml(bk.end_time)}` : ""} (+${bk.buffer_minutes ?? 10}m buffer)</span><br/>
                <span style="font-size:12px;color:var(--color-ink-muted);">${escapeHtml(bk.venue || "Studio")}</span>
              </div>
              <div>
                <span class="admin-booking-cell-label">Client Contact</span>
                <strong>${escapeHtml(bk.client_name || "Bride / Client")}</strong><br/>
                <a href="tel:${escapeHtml(bk.client_phone || "")}" style="text-decoration:underline;">${escapeHtml(bk.client_phone || "No phone")}</a><br/>
                <span style="font-size:12px;color:var(--color-ink-muted);word-break:break-all;">${escapeHtml(bk.client_email || "")}</span>
              </div>
              <div>
                <span class="admin-booking-cell-label">${bk.advance_percent || 20}% Online Advance</span>
                <strong>${formatRupeesAdmin(bk.advance_amount)}</strong>
                <span style="font-size:12px;color:var(--color-ink-muted);"> of ${formatRupeesAdmin(bk.total_amount)}</span><br/>
                <span class="admin-booking-utr" title="Click to copy UTR">UTR: ${escapeHtml(bk.transaction_id || "—")}</span>
              </div>
              <div>
                <span class="admin-booking-cell-label">80% Remaining Offline</span>
                <strong>${formatRupeesAdmin(bk.balance_amount)}</strong><br/>
                <span style="font-size:12px;color:${balPaid ? "var(--color-accent-teal)" : "var(--color-ink-muted)"};">
                  ${balPaid ? "Paid Offline (Settled)" : "Due Offline at Studio / Venue"}
                </span>
              </div>
            </div>

            ${renderBookingClientProfileHtml(bk)}
            ${renderAdminLocationCardHtml(bk, `bk-${bk.id}`)}

            ${
              bk.client_notes
                ? `<div style="font-size:13px;color:var(--color-ink-primary);background:var(--bg-warm-band);padding:8px 12px;"><strong>Client Note:</strong> ${escapeHtml(bk.client_notes)}</div>`
                : ""
            }

            <div class="admin-booking-controls">
              <div class="admin-booking-note-row">
                <input
                  type="text"
                  class="form-input"
                  data-bk-note-input="${escapeHtml(bk.id)}"
                  value="${escapeHtml(bk.admin_note || "")}"
                  placeholder="Admin note / failure reason shown to client..."
                />
                <button type="button" class="btn btn-outline-dark admin-btn-sm" data-bk-save-note="${escapeHtml(bk.id)}">Save Note</button>
              </div>
              <div class="admin-booking-btn-row">
                <button type="button" class="btn admin-btn-teal admin-btn-sm" data-bk-action="confirmed" data-bk-id="${escapeHtml(bk.id)}">Confirm (20% Verified)</button>
                <button type="button" class="btn btn-outline-dark admin-btn-sm" data-bk-action="processing" data-bk-id="${escapeHtml(bk.id)}">Mark Processing</button>
                <button type="button" class="btn admin-btn-danger admin-btn-sm" data-bk-action="failed" data-bk-id="${escapeHtml(bk.id)}">Reject / Payment Failed</button>
                <button type="button" class="btn btn-primary admin-btn-sm" data-bk-action="completed" data-bk-id="${escapeHtml(bk.id)}">80% Offline Paid (Complete)</button>
                <button type="button" class="btn btn-outline-dark admin-btn-sm" data-bk-delete="${escapeHtml(bk.id)}">Delete</button>
              </div>
            </div>
          </article>
        `;
      })
      .join("");

    bindAdminMapToggles(els.bookingsList);

    els.bookingsList.querySelectorAll("[data-bk-save-note]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-bk-save-note");
        const note = els.bookingsList.querySelector(`[data-bk-note-input="${id}"]`)?.value.trim() || "";
        await patchBookingStatus(id, { admin_note: note }, "Note saved.");
      });
    });

    els.bookingsList.querySelectorAll("[data-bk-action]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-bk-id");
        const nextStatus = btn.getAttribute("data-bk-action");
        let note = els.bookingsList.querySelector(`[data-bk-note-input="${id}"]`)?.value.trim() || "";
        if (nextStatus === "failed" && !note) {
          note = "Transaction ID not verified in bank. Slot released.";
        }
        await patchBookingStatus(
          id,
          { status: nextStatus, admin_note: note },
          `Booking updated to ${nextStatus.replace("_", " ")}.`
        );
      });
    });

    els.bookingsList.querySelectorAll("[data-bk-delete]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-bk-delete");
        if (!window.confirm("Delete this booking record permanently?")) return;
        try {
          await apiJson(`/api/admin/bookings/${id}`, { method: "DELETE" });
          showToast("Booking deleted.");
          await Promise.all([loadAdminBookings(true), loadAdminUsers(true)]);
        } catch (err) {
          showToast(err.message, true);
        }
      });
    });
  }

  async function patchBookingStatus(id, body, successMsg) {
    try {
      await apiJson(`/api/admin/bookings/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      showToast(successMsg);
      await Promise.all([loadAdminBookings(true), loadAdminUsers(true)]);
      if (activeTab === "slots_schedule") {
        await loadAdminSchedule(true);
      }
    } catch (err) {
      showToast(err.message, true);
    }
  }

  function updateStatusBanner() {
    const configured = Boolean(adminContent?.cloudinary_configured);
    if (els.cloudPill) {
      els.cloudPill.textContent = configured ? "Cloudinary Ready" : "Cloudinary Keys Empty";
      els.cloudPill.className = "status-pill " + (configured ? "status-pill--ok" : "status-pill--warn");
    }
    if (els.envBanner) {
      els.envBanner.hidden = configured;
    }
  }

  function updateTabCounts() {
    if (!adminContent) return;
    document.querySelectorAll("[data-count]").forEach((badge) => {
      const sec = badge.getAttribute("data-count");
      const list = adminContent[sec] || [];
      badge.textContent = String(list.length);
    });
    if (els.marriagePackTabCount) {
      const evs = adminContent.marriage_pack?.events || [];
      els.marriagePackTabCount.textContent = String(evs.length || 5);
    }
  }

  function renderActiveSection() {
    if (!adminContent) return;
    const cfg = SECTION_CONFIG[activeTab];
    if (!cfg) return;

    els.title.textContent = cfg.title;
    els.subtitle.textContent = cfg.subtitle;
    els.addBtn.textContent = cfg.addLabel;

    const cmsGridTabs = ["packages", "hero_slides", "categories", "lookbook", "split_showcase", "testimonials", "journal", "inspired_gallery", "marquee"];
    const showAddBtn = cmsGridTabs.includes(activeTab);
    els.addBtn.style.display = showAddBtn ? "inline-flex" : "none";
    els.pkgFilters.style.display = activeTab === "packages" ? "flex" : "none";
    if (els.bookingFilters) els.bookingFilters.style.display = activeTab === "bookings" ? "flex" : "none";
    if (els.pwReqFilters) els.pwReqFilters.style.display = activeTab === "password_requests" ? "flex" : "none";

    if (els.slotsSchedulePanel) els.slotsSchedulePanel.hidden = activeTab !== "slots_schedule";
    if (els.bookingsPanel) els.bookingsPanel.hidden = activeTab !== "bookings";
    if (els.usersPanel) els.usersPanel.hidden = activeTab !== "users";
    if (els.pwReqPanel) els.pwReqPanel.hidden = activeTab !== "password_requests";
    if (els.marriagePackPanel) els.marriagePackPanel.hidden = activeTab !== "marriage_pack";
    if (els.qrSettingsPanel) els.qrSettingsPanel.hidden = activeTab !== "qr_settings";
    if (els.detailPagePanel) els.detailPagePanel.hidden = activeTab !== "detail_page";
    els.lookbookPanel.hidden = activeTab !== "lookbook";
    els.grid.hidden = !cmsGridTabs.includes(activeTab);

    if (activeTab === "slots_schedule") {
      if (!adminScheduleData) {
        loadAdminSchedule(true);
      } else {
        renderSlotsScheduleTab();
      }
      return;
    }
    if (activeTab === "bookings") {
      renderBookingsTab();
      return;
    }
    if (activeTab === "users") {
      renderUsersTab();
      return;
    }
    if (activeTab === "password_requests") {
      renderPasswordRequestsTab();
      return;
    }
    if (activeTab === "marriage_pack") {
      populateMarriagePackPanel();
      return;
    }
    if (activeTab === "qr_settings") {
      renderQrSettingsTab();
      return;
    }
    if (activeTab === "detail_page") {
      populateDetailPageMetaPanel();
      return;
    }
    if (activeTab === "lookbook") {
      populateLookbookMetaPanel();
    }

    let items = adminContent[cfg.apiSection] || [];
    if (activeTab === "packages" && pkgFilter !== "all") {
      items = items.filter((item) => item.tab === pkgFilter);
    }

    if (!items.length) {
      els.grid.innerHTML = `
        <div class="empty-state">
          <p style="margin:0 0 14px;">No slots in this section yet.</p>
          <button type="button" class="btn btn-primary" id="empty-add-btn">${escapeHtml(cfg.addLabel)}</button>
        </div>
      `;
      document.getElementById("empty-add-btn")?.addEventListener("click", () => openCreateModal());
      return;
    }

    els.grid.innerHTML = items.map((item, idx) => renderSlotCard(cfg.apiSection, item, idx, items.length)).join("");
    bindSlotCardEvents(cfg.apiSection, items);
  }

  function getPrimaryImage(section, item) {
    if (section === "packages") return [item.img_main, item.img_alt];
    if (section === "split_showcase") return [item.main_image, item.thumb_image];
    if (section === "testimonials") return [item.portrait_image, item.linked_thumb];
    if (section === "hero_slides") return [item.image, item.mobile_image?.url ? item.mobile_image : null];
    return [item.image, null];
  }

  function isCloudImage(imgObj) {
    return Boolean(imgObj && imgObj.public_id);
  }

  function renderSlotCard(section, item, idx, total) {
    const [img1, img2] = getPrimaryImage(section, item);
    const hasCloud = isCloudImage(img1) || isCloudImage(img2);
    const visible = item.visible !== false;
    const avail = item.availability || "available";

    const url1 = img1?.url ? resolveAssetUrl(img1.url) : "";
    const url2 = img2?.url ? resolveAssetUrl(img2.url) : "";
    let mediaHtml = "";
    if (section === "marquee") {
      mediaHtml = "";
    } else if (url1 && url2) {
      mediaHtml = `
        <div class="slot-card__media slot-card__media--dual">
          <img src="${escapeHtml(url1)}" alt="" loading="lazy" onerror="this.classList.add('is-broken-img')" />
          <img src="${escapeHtml(url2)}" alt="" loading="lazy" onerror="this.classList.add('is-broken-img')" />
        </div>
      `;
    } else if (url1 || url2) {
      const singleUrl = url1 || url2;
      mediaHtml = `
        <div class="slot-card__media">
          <img src="${escapeHtml(singleUrl)}" alt="" loading="lazy" onerror="this.classList.add('is-broken-img')" />
        </div>
      `;
    } else {
      mediaHtml = `<div class="slot-card__media slot-card__media--empty"><span>No photo uploaded yet</span></div>`;
    }

    const availBadge = avail === "unavailable"
      ? `<span class="slot-tag slot-tag--avail-unavailable">Booked Out</span>`
      : avail === "limited"
      ? `<span class="slot-tag slot-tag--avail-limited">Limited</span>`
      : "";

    const hiddenBadge = !visible ? `<span class="slot-tag slot-tag--hidden">Hidden</span>` : "";
    const cloudBadge = hasCloud
      ? `<span class="slot-tag slot-tag--cloud">Cloudinary</span>`
      : `<span class="slot-tag">Local Asset</span>`;

    const metaLine = item.tab
      ? `${item.tab.toUpperCase()} · ${item.meta || ""}`
      : item.tag || item.date || item.location || (item.x_percent !== undefined ? `Pin ${Math.round(item.x_percent)}% × ${Math.round(item.y_percent)}%` : "");

    const extraGalleryCount = Array.isArray(item.gallery_images) ? item.gallery_images.length : 0;
    const totalPics = (img1?.url ? 1 : 0) + (img2?.url ? 1 : 0) + extraGalleryCount;
    const picCountTag =
      section === "packages" || section === "split_showcase"
        ? `<span class="slot-tag">${totalPics} Photo${totalPics === 1 ? "" : "s"}</span>`
        : "";

    const titleText = item.title || item.headline || item.author || item.caption || item.text || item.id;
    const descText = item.subtitle || item.quote || item.linked_package || (Array.isArray(item.slots) ? `Slots: ${item.slots.join(", ")}` : "");
    const priceLine = item.price || item.cta_price || item.linked_price || "";
    const hasDetailPage = section === "packages" || section === "split_showcase";
    const detailLinkHref = section === "packages"
      ? `/package/index.html?id=${encodeURIComponent(item.id)}`
      : `/package/index.html?name=${encodeURIComponent(item.title || item.id)}`;

    return `
      <article class="slot-card ${visible ? "" : "is-hidden-slot"}" data-item-id="${escapeHtml(item.id)}">
        ${mediaHtml ? `<div style="position:relative;">${mediaHtml}<div class="slot-card__badges"><div style="display:flex;gap:4px;">${section !== "marquee" ? cloudBadge : ""}${picCountTag}</div><div style="display:flex;gap:4px;">${availBadge}${hiddenBadge}</div></div></div>` : ""}
        <div class="slot-card__body">
          ${metaLine ? `<div class="slot-card__meta">${escapeHtml(metaLine)}</div>` : ""}
          <h3 class="slot-card__title">${escapeHtml(titleText)}</h3>
          ${descText ? `<div class="slot-card__desc">${escapeHtml(descText)}</div>` : ""}
          ${priceLine ? `<div class="slot-card__price">${item.original_price ? `<s style="color:var(--color-ink-muted);margin-right:6px;">${escapeHtml(item.original_price)}</s>` : ""}${escapeHtml(priceLine)}</div>` : ""}
        </div>
        <div class="slot-card__actions">
          <div class="slot-action-group">
            <button type="button" class="icon-sq-btn" data-move="up" data-id="${escapeHtml(item.id)}" title="Move up" ${idx === 0 ? "disabled" : ""}>&#8593;</button>
            <button type="button" class="icon-sq-btn" data-move="down" data-id="${escapeHtml(item.id)}" title="Move down" ${idx === total - 1 ? "disabled" : ""}>&#8595;</button>
            <button type="button" class="icon-sq-btn" data-toggle-vis="${escapeHtml(item.id)}" title="${visible ? "Hide from homepage" : "Show on homepage"}">${visible ? "👁" : "⊘"}</button>
          </div>
          <div class="slot-action-group">
            ${hasDetailPage ? `<a href="${detailLinkHref}" target="_blank" rel="noopener" class="icon-sq-btn" title="Open dedicated makeup page">&#8599;</a>` : ""}
            <button type="button" class="btn btn-outline-dark slot-edit-btn" data-edit-id="${escapeHtml(item.id)}">${hasDetailPage ? "Edit Details & Pics" : "Edit / Photo"}</button>
            <button type="button" class="icon-sq-btn icon-sq-btn--danger" data-delete-id="${escapeHtml(item.id)}" title="Delete slot">&times;</button>
          </div>
        </div>
      </article>
    `;
  }

  function bindSlotCardEvents(section, displayedItems) {
    els.grid.querySelectorAll("[data-edit-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-edit-id");
        const item = (adminContent[section] || []).find((x) => x.id === id);
        if (item) openEditModal(section, item);
      });
    });

    els.grid.querySelectorAll("[data-delete-id]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-delete-id");
        if (!window.confirm("Delete this slot permanently? Any linked Cloudinary image will also be removed.")) {
          return;
        }
        btn.disabled = true;
        try {
          await apiJson(`/api/admin/items/${section}/${id}`, { method: "DELETE" });
          await reloadAdminContentOnly();
          showToast("Slot deleted.");
        } catch (err) {
          btn.disabled = false;
          showToast(err.message, true);
        }
      });
    });

    els.grid.querySelectorAll("[data-toggle-vis]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-toggle-vis");
        const item = (adminContent[section] || []).find((x) => x.id === id);
        if (!item) return;
        btn.disabled = true;
        try {
          await apiJson(`/api/admin/items/${section}/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ visible: item.visible === false }),
          });
          await reloadAdminContentOnly();
          showToast(item.visible === false ? "Slot visible on homepage." : "Slot hidden from homepage.");
        } catch (err) {
          btn.disabled = false;
          showToast(err.message, true);
        }
      });
    });

    els.grid.querySelectorAll("[data-move]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-id");
        const dir = btn.getAttribute("data-move");
        const fullList = [...(adminContent[section] || [])];
        const subsetIdx = displayedItems.findIndex((x) => x.id === id);
        const swapTarget = dir === "up" ? displayedItems[subsetIdx - 1] : displayedItems[subsetIdx + 1];
        if (!swapTarget) return;

        const aIdx = fullList.findIndex((x) => x.id === id);
        const bIdx = fullList.findIndex((x) => x.id === swapTarget.id);
        [fullList[aIdx], fullList[bIdx]] = [fullList[bIdx], fullList[aIdx]];

        const moveBtns = els.grid.querySelectorAll("[data-move]");
        moveBtns.forEach((b) => { b.disabled = true; });
        try {
          await apiJson(`/api/admin/reorder/${section}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ordered_ids: fullList.map((x) => x.id) }),
          });
          await reloadAdminContentOnly();
        } catch (err) {
          moveBtns.forEach((b) => { b.disabled = false; });
          showToast(err.message, true);
        }
      });
    });
  }

  // ------------------------------------------------------------------
  // Detail Page Settings Panel Form
  // ------------------------------------------------------------------
  function populateDetailPageMetaPanel() {
    const dp = adminContent?.detail_page_meta || {};
    document.getElementById("dp-inclusions-heading").value = dp.inclusions_heading || "";
    document.getElementById("dp-book-cta").value = dp.book_cta_label || "";
    document.getElementById("dp-venue-options").value = Array.isArray(dp.venue_options)
      ? dp.venue_options.join(", ")
      : (dp.venue_options || "");
    document.getElementById("dp-booking-note").value = dp.booking_note || "";
    document.getElementById("dp-reviews-eyebrow").value = dp.reviews_eyebrow || "";
    document.getElementById("dp-reviews-heading").value = dp.reviews_heading || "";
    document.getElementById("dp-related-heading").value = dp.related_heading || "";
    document.getElementById("dp-allow-reviews").checked = dp.allow_reviews !== false;
  }

  els.detailPageForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await apiJson("/api/admin/detail-page", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inclusions_heading: document.getElementById("dp-inclusions-heading").value.trim(),
          book_cta_label: document.getElementById("dp-book-cta").value.trim(),
          venue_options: document.getElementById("dp-venue-options").value
            .split(",")
            .map((v) => v.trim())
            .filter(Boolean),
          booking_note: document.getElementById("dp-booking-note").value.trim(),
          reviews_eyebrow: document.getElementById("dp-reviews-eyebrow").value.trim(),
          reviews_heading: document.getElementById("dp-reviews-heading").value.trim(),
          related_heading: document.getElementById("dp-related-heading").value.trim(),
          allow_reviews: document.getElementById("dp-allow-reviews").checked,
        }),
      });
      showToast("Detail page settings updated.");
      await loadAdminContent();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  // ------------------------------------------------------------------
  // Lookbook Banner Meta Form
  // ------------------------------------------------------------------
  function populateLookbookMetaPanel() {
    const meta = adminContent?.lookbook_meta || {};
    document.getElementById("lb-heading").value = meta.heading || "";
    document.getElementById("lb-desc").value = meta.description || "";
    document.getElementById("lb-cta").value = meta.cta_label || "";
    document.getElementById("lb-img-url").value = meta.image?.url || "";
    document.getElementById("lb-img-pid").value = meta.image?.public_id || "";
    document.getElementById("lb-mob-url").value = meta.mobile_image?.url || "";
    document.getElementById("lb-mob-pid").value = meta.mobile_image?.public_id || "";
    const focalEl = document.getElementById("lb-focal-point");
    if (focalEl) focalEl.value = meta.focal_point || "center center";
    els.lookbookPreview.src = resolveAssetUrl(meta.image?.url || "/assets/images/lookbook-feature.png");

    const pins = adminContent?.lookbook_hotspots || [];
    els.lookbookPins.innerHTML = pins
      .map((p, idx) => `
        <span class="stage-pin" style="left:${p.x_percent}%;top:${p.y_percent}%;" title="${escapeHtml(p.tag)}">${idx + 1}</span>
      `)
      .join("");
  }

  async function handleLookbookUpload(fileInputId, fieldKey, urlInputId, pidInputId, updatePreview, cropSpec) {
    const input = document.getElementById(fileInputId);
    const rawFile = input?.files?.[0];
    if (!rawFile) return;
    try {
      const croppedFile = await openCropModal(rawFile, cropSpec);
      if (!croppedFile) return;

      showToast("Uploading Lookbook photo to Cloudinary...");
      const uploaded = await uploadImageFile(croppedFile, "lookbook");
      document.getElementById(urlInputId).value = uploaded.url;
      document.getElementById(pidInputId).value = uploaded.public_id;
      if (updatePreview) els.lookbookPreview.src = uploaded.url;
      await apiJson("/api/admin/lookbook", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          [fieldKey]: { url: uploaded.url, public_id: uploaded.public_id },
        }),
      });
      showToast("Lookbook photo cropped, uploaded & saved to live site.");
      await loadAdminContent();
    } catch (err) {
      showToast(err.message, true);
    } finally {
      if (input) input.value = "";
    }
  }

  document.getElementById("lb-img-file")?.addEventListener("change", () =>
    handleLookbookUpload("lb-img-file", "image", "lb-img-url", "lb-img-pid", true, {
      ratio: 16 / 9,
      maxW: 1600,
      maxH: 900,
      label: "16:9 Landscape · 1600×900 px",
    })
  );
  document.getElementById("lb-mob-file")?.addEventListener("change", () =>
    handleLookbookUpload("lb-mob-file", "mobile_image", "lb-mob-url", "lb-mob-pid", false, {
      ratio: 4 / 5,
      maxW: 800,
      maxH: 1000,
      label: "4:5 Portrait · 800×1000 px",
    })
  );

  async function handleLookbookClear(fieldKey, urlInputId, pidInputId, isDesktop) {
    if (!window.confirm("Remove this Lookbook photo from the site and Cloudinary?")) return;
    try {
      document.getElementById(urlInputId).value = "";
      document.getElementById(pidInputId).value = "";
      if (isDesktop) els.lookbookPreview.src = "";
      await apiJson("/api/admin/lookbook", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          [fieldKey]: { url: "", public_id: "" },
        }),
      });
      showToast("Lookbook photo removed from site and Cloudinary.");
      await loadAdminContent();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  document.getElementById("lb-clear-desktop")?.addEventListener("click", () =>
    handleLookbookClear("image", "lb-img-url", "lb-img-pid", true)
  );
  document.getElementById("lb-clear-mobile")?.addEventListener("click", () =>
    handleLookbookClear("mobile_image", "lb-mob-url", "lb-mob-pid", false)
  );

  els.lookbookForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await apiJson("/api/admin/lookbook", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          heading: document.getElementById("lb-heading").value.trim(),
          description: document.getElementById("lb-desc").value.trim(),
          cta_label: document.getElementById("lb-cta").value.trim(),
          focal_point: document.getElementById("lb-focal-point")?.value || "center center",
          image: {
            url: document.getElementById("lb-img-url").value.trim(),
            public_id: document.getElementById("lb-img-pid").value.trim(),
          },
          mobile_image: {
            url: document.getElementById("lb-mob-url").value.trim(),
            public_id: document.getElementById("lb-mob-pid").value.trim(),
          },
        }),
      });
      showToast("Lookbook banner updated.");
      await loadAdminContent();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  // ------------------------------------------------------------------
  // Modal Create / Edit Builder
  // ------------------------------------------------------------------
  function getModalFieldConfig(tabKey) {
    if (tabKey === "detail_page") return SECTION_CONFIG.packages;
    return SECTION_CONFIG[tabKey];
  }

  function openCreateModal() {
    const cfg = getModalFieldConfig(activeTab);
    modalMode = "create";
    editingSection = cfg.apiSection;
    editingItemId = null;

    const defaults = { visible: true, availability: "available", stars: 5 };
    if (activeTab === "packages" || activeTab === "detail_page") {
      defaults.tab = pkgFilter !== "all" ? pkgFilter : "bridal";
      defaults.slots = ["06:30 AM", "10:00 AM", "03:30 PM"];
    }
    if (activeTab === "lookbook") {
      defaults.x_percent = 50;
      defaults.y_percent = 50;
    }

    els.modalEyebrow.textContent = "ADD NEW SLOT";
    els.modalTitle.textContent = cfg.addLabel.replace(/^\+\s*/, "");
    renderModalFormFields(cfg, defaults);
    openModal();
  }

  function openEditModal(section, item) {
    const cfg = getModalFieldConfig(activeTab);
    modalMode = "edit";
    editingSection = section;
    editingItemId = item.id;

    els.modalEyebrow.textContent = "EDIT SLOT";
    els.modalTitle.textContent = item.title || item.author || item.caption || item.text || "Edit Slot";
    renderModalFormFields(cfg, item);
    openModal();
  }

  let galleryDrafts = {};

  function renderModalFormFields(cfg, item) {
    els.modalError.hidden = true;
    els.modalError.textContent = "";
    galleryDrafts = {};
    const cloudReady = Boolean(adminContent?.cloudinary_configured);

    els.modalFields.innerHTML = cfg.fields.map((f) => {
      const fullCls = f.full ? "field-full" : "";
      const val = item[f.key];

      if (f.type === "checkbox") {
        const checked = val !== false ? "checked" : "";
        return `
          <div class="field-group ${fullCls}">
            <label style="display:inline-flex;align-items:center;gap:10px;cursor:pointer;color:var(--color-ink-primary);font-size:14px;">
              <input type="checkbox" name="${f.key}" ${checked} style="width:18px;height:18px;accent-color:#000;" />
              <span>${escapeHtml(f.label)}</span>
            </label>
          </div>
        `;
      }

      if (f.type === "select") {
        const selectedVal = val !== undefined && val !== null ? String(val) : "";
        const opts = f.options.map((o) => `
          <option value="${escapeHtml(o.value)}" ${selectedVal === String(o.value) ? "selected" : ""}>${escapeHtml(o.label)}</option>
        `).join("");
        return `
          <div class="field-group ${fullCls}">
            <label class="form-label" for="fld-${f.key}">${escapeHtml(f.label)}</label>
            <select id="fld-${f.key}" name="${f.key}" class="form-select">${opts}</select>
          </div>
        `;
      }

      if (f.type === "textarea") {
        return `
          <div class="field-group ${fullCls}">
            <label class="form-label" for="fld-${f.key}">${escapeHtml(f.label)}</label>
            <textarea id="fld-${f.key}" name="${f.key}" class="form-input admin-textarea" rows="3">${escapeHtml(val || "")}</textarea>
          </div>
        `;
      }

      if (f.type === "slots") {
        const slotStr = Array.isArray(val) ? val.join(", ") : (val || "");
        return `
          <div class="field-group ${fullCls}">
            <label class="form-label" for="fld-${f.key}">${escapeHtml(f.label)}</label>
            <input id="fld-${f.key}" name="${f.key}" type="text" class="form-input" value="${escapeHtml(slotStr)}" placeholder="${escapeHtml(f.placeholder || "")}" />
          </div>
        `;
      }

      if (f.type === "hotspot_picker") {
        const x = item.x_percent ?? 50;
        const y = item.y_percent ?? 50;
        const bgUrl = resolveAssetUrl(adminContent?.lookbook_meta?.image?.url || "/assets/images/lookbook-feature.png");
        return `
          <div class="field-group ${fullCls}">
            <label class="form-label">${escapeHtml(f.label)}</label>
            <div class="hotspot-picker-wrap" id="hotspot-picker-wrap">
              <img src="${escapeHtml(bgUrl)}" alt="Click to place pin" />
              <span class="hotspot-picker-pin" id="hotspot-picker-pin" style="left:${x}%;top:${y}%;"></span>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:8px;">
              <div>
                <label class="form-label" for="fld-x_percent">X %</label>
                <input id="fld-x_percent" name="x_percent" type="number" step="0.5" min="5" max="95" class="form-input" value="${escapeHtml(x)}" />
              </div>
              <div>
                <label class="form-label" for="fld-y_percent">Y %</label>
                <input id="fld-y_percent" name="y_percent" type="number" step="0.5" min="5" max="95" class="form-input" value="${escapeHtml(y)}" />
              </div>
            </div>
          </div>
        `;
      }

      if (f.type === "notice") {
        return `
          <div class="field-group ${fullCls}">
            <div class="dual-upload-notice">
              <strong>${escapeHtml(f.title)}</strong>
              <span>${escapeHtml(f.body)}</span>
            </div>
          </div>
        `;
      }

      if (f.type === "image_gallery") {
        const list = Array.isArray(val) ? val.map((x) => (typeof x === "object" && x ? { ...x } : { url: String(x || ""), public_id: "" })).filter((x) => x.url) : [];
        galleryDrafts[f.key] = list;
        return `
          <div class="field-group ${fullCls}" data-gallery-field="${f.key}">
            <div class="field-label-row">
              <label class="form-label">${escapeHtml(f.label)}</label>
              ${f.ratioTag ? `<span class="ratio-badge">${escapeHtml(f.ratioTag)}</span>` : ""}
            </div>
            ${f.ratioNote ? `<p class="ratio-subnote">${escapeHtml(f.ratioNote)}</p>` : ""}
            <div class="image-uploader-box" style="grid-template-columns:1fr;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
                <span class="upload-status-text" id="gal-status-${f.key}">
                  ${list.length} extra gallery photo(s) attached.
                </span>
                <label class="btn btn-outline-dark admin-upload-btn ${cloudReady ? "" : "is-disabled"}">
                  + Add Gallery Photo
                  <input type="file" data-gallery-upload="${f.key}" accept="image/png,image/jpeg,image/webp,image/avif" hidden />
                </label>
              </div>
              <div class="admin-gallery-grid" id="gal-grid-${f.key}"></div>
            </div>
          </div>
        `;
      }

      if (f.type === "image") {
        const imgObj = typeof val === "object" && val !== null ? val : { url: val || "", public_id: "" };
        const previewSrc = resolveAssetUrl(imgObj.url || "");
        const hasPreview = Boolean(previewSrc);
        const btnLabel = f.uploadLabel || "Upload Pic";
        return `
          <div class="field-group ${fullCls}">
            <div class="field-label-row">
              <label class="form-label">${escapeHtml(f.label)}</label>
              ${f.ratioTag ? `<span class="ratio-badge">${escapeHtml(f.ratioTag)}</span>` : ""}
            </div>
            ${f.ratioNote ? `<p class="ratio-subnote">${escapeHtml(f.ratioNote)}</p>` : ""}
            <div class="image-uploader-box" data-img-field="${f.key}">
              <img class="image-uploader-thumb ${hasPreview ? "" : "is-empty"}" id="prev-${f.key}" src="${escapeHtml(hasPreview ? previewSrc : EMPTY_IMG_SRC)}" alt="" onerror="this.classList.add('is-broken-img')" />
              <div class="image-uploader-controls">
                <div class="upload-inline-row">
                  <input type="text" class="form-input" id="url-${f.key}" value="${escapeHtml(imgObj.url || "")}" placeholder="Image URL or upload via Cloudinary" />
                  <input type="hidden" id="pid-${f.key}" value="${escapeHtml(imgObj.public_id || "")}" />
                  <label class="btn btn-primary admin-upload-btn ${cloudReady ? "" : "is-disabled"}">
                    ${escapeHtml(btnLabel)}
                    <input type="file" data-upload-for="${f.key}" accept="image/png,image/jpeg,image/webp,image/avif" hidden />
                  </label>
                </div>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
                  <span class="upload-status-text" id="status-${f.key}">
                    ${imgObj.public_id ? "Hosted on Cloudinary CDN" : cloudReady ? "Ready for Cloudinary upload (auto-WebP compressed)" : "Add Cloudinary keys to .env to upload files"}
                  </span>
                  <button type="button" class="package-card__book-link" style="background:none;border:0;font-size:11px;cursor:pointer;" data-clear-img="${f.key}">Clear Image</button>
                </div>
              </div>
            </div>
          </div>
        `;
      }

      return `
        <div class="field-group ${fullCls}">
          <label class="form-label" for="fld-${f.key}">${escapeHtml(f.label)}</label>
          <input
            id="fld-${f.key}"
            name="${f.key}"
            type="${f.type === "number" ? "number" : "text"}"
            ${f.min !== undefined ? `min="${f.min}"` : ""}
            ${f.max !== undefined ? `max="${f.max}"` : ""}
            ${f.required ? "required" : ""}
            class="form-input"
            value="${escapeHtml(val ?? "")}"
            placeholder="${escapeHtml(f.placeholder || "")}"
          />
        </div>
      `;
    }).join("");

    // Gallery Multi-Image Renderer & Upload/Delete Handlers
    function renderGalleryDraftGrid(key) {
      const gridEl = document.getElementById(`gal-grid-${key}`);
      const statusEl = document.getElementById(`gal-status-${key}`);
      if (!gridEl) return;
      const list = galleryDrafts[key] || [];
      if (statusEl) {
        statusEl.textContent = `${list.length} extra gallery photo(s) attached.`;
      }
      gridEl.innerHTML = list
        .map((g, idx) => `
          <div class="admin-gallery-tile">
            <img src="${escapeHtml(resolveAssetUrl(g.url))}" alt="" />
            <button type="button" class="admin-gallery-remove" data-gal-remove="${key}" data-gal-idx="${idx}" title="Remove photo">&times;</button>
          </div>
        `)
        .join("");

      gridEl.querySelectorAll("[data-gal-remove]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const gKey = btn.getAttribute("data-gal-remove");
          const idx = Number(btn.getAttribute("data-gal-idx"));
          const target = galleryDrafts[gKey]?.[idx];
          if (!target) return;
          if (!window.confirm("Remove this gallery photo from this makeup and Cloudinary?")) return;

          const nextList = galleryDrafts[gKey].filter((_, i) => i !== idx);
          galleryDrafts[gKey] = nextList;
          renderGalleryDraftGrid(gKey);

          try {
            if (modalMode === "edit" && editingItemId) {
              await apiJson(`/api/admin/items/${editingSection}/${editingItemId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ [gKey]: nextList }),
              });
              await loadAdminContent();
            } else if (target.public_id) {
              await apiJson("/api/admin/media/delete", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ public_id: target.public_id }),
              });
            }
            showToast("Gallery photo removed from site and Cloudinary.");
          } catch (err) {
            showToast(err.message, true);
          }
        });
      });
    }

    Object.keys(galleryDrafts).forEach(renderGalleryDraftGrid);

    els.modalFields.querySelectorAll("[data-gallery-upload]").forEach((input) => {
      input.addEventListener("change", async (e) => {
        const key = input.getAttribute("data-gallery-upload");
        const rawFile = e.target.files?.[0];
        if (!rawFile) return;

        const fieldDef = cfg.fields.find((item) => item.key === key);
        const cropSpec = fieldDef?.cropSpec || { ratio: 4 / 5, maxW: 800, maxH: 1000, label: "4:5 Portrait" };
        const statusEl = document.getElementById(`gal-status-${key}`);

        try {
          const croppedFile = await openCropModal(rawFile, cropSpec);
          if (!croppedFile) {
            input.value = "";
            return;
          }
          if (statusEl) statusEl.textContent = "Uploading gallery photo...";
          els.saveBtn.disabled = true;

          const uploaded = await uploadImageFile(croppedFile, editingSection);
          galleryDrafts[key] = [...(galleryDrafts[key] || []), { url: uploaded.url, public_id: uploaded.public_id }];
          renderGalleryDraftGrid(key);

          if (modalMode === "edit" && editingItemId) {
            await apiJson(`/api/admin/items/${editingSection}/${editingItemId}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ [key]: galleryDrafts[key] }),
            });
            await reloadAdminContentOnly();
            showToast("Gallery photo cropped, uploaded & saved.");
          } else {
            showToast("Gallery photo added. Click Save Changes to create package.");
          }
        } catch (err) {
          showToast(err.message, true);
        } finally {
          els.saveBtn.disabled = false;
          input.value = "";
        }
      });
    });

    // Package Reviews Moderator & Admin Add Review inside Edit Modal
    if (modalMode === "edit" && (editingSection === "packages" || editingSection === "split_showcase") && editingItemId) {
      const revContainer = document.createElement("div");
      revContainer.className = "field-group field-full";
      revContainer.innerHTML = `
        <label class="form-label">Client Ratings &amp; Reviews (Detail Page)</label>
        <div id="admin-pkg-reviews" class="admin-reviews-box">Loading reviews...</div>
      `;
      els.modalFields.appendChild(revContainer);

      (async function loadPkgReviews() {
        const box = document.getElementById("admin-pkg-reviews");
        try {
          const data = await apiJson(`/api/packages/${encodeURIComponent(editingItemId)}`);
          const revs = data.reviews || [];
          const avg = data.rating_summary?.average ?? 5.0;
          const revHtml = revs.length
            ? revs.map((r) => `
              <div class="admin-review-row">
                <div>
                  <div class="admin-review-row__title">${"★".repeat(Number(r.stars || 5))} &mdash; ${escapeHtml(r.headline)}</div>
                  <div class="admin-review-row__meta">${escapeHtml(r.author)} · ${escapeHtml(r.quote)}</div>
                </div>
                <button type="button" class="icon-sq-btn icon-sq-btn--danger" data-del-review="${escapeHtml(r.id)}" title="Delete review">&times;</button>
              </div>
            `).join("")
            : `<span class="upload-status-text">No reviews yet.</span>`;

          box.innerHTML = `
            <div style="font-size:12px;color:var(--color-ink-primary);">Average Rating: <strong>${avg} ★</strong> (${revs.length} review${revs.length === 1 ? "" : "s"})</div>
            ${revHtml}
            <div class="admin-subform-box" style="margin-top:6px;">
              <input type="text" id="adm-rev-author" class="form-input" placeholder="Client Name (e.g., Kavya)" />
              <select id="adm-rev-stars" class="form-select">
                <option value="5">5 ★ Stars</option>
                <option value="4">4 ★ Stars</option>
                <option value="3">3 ★ Stars</option>
                <option value="2">2 ★ Stars</option>
                <option value="1">1 ★ Star</option>
              </select>
              <input type="text" id="adm-rev-location" class="form-input" placeholder="Verified Bride · City" />
              <input type="text" id="adm-rev-skin" class="form-input" placeholder="Skin Tone (optional)" />
              <input type="text" id="adm-rev-headline" class="form-input field-full" placeholder="Review Headline" />
              <input type="text" id="adm-rev-quote" class="form-input field-full" placeholder="Client Review Text" />
              <div class="field-full" style="display:flex;justify-content:flex-end;">
                <button type="button" id="adm-rev-add-btn" class="btn btn-outline-dark admin-btn-sm">+ Add Review</button>
              </div>
            </div>
          `;

          box.querySelectorAll("[data-del-review]").forEach((delBtn) => {
            delBtn.addEventListener("click", async () => {
              const revId = delBtn.getAttribute("data-del-review");
              if (!window.confirm("Delete this review?")) return;
              await apiJson(`/api/admin/packages/${encodeURIComponent(editingItemId)}/reviews/${encodeURIComponent(revId)}`, {
                method: "DELETE",
              });
              showToast("Review deleted.");
              loadPkgReviews();
            });
          });

          document.getElementById("adm-rev-add-btn")?.addEventListener("click", async () => {
            const author = document.getElementById("adm-rev-author")?.value.trim();
            const headline = document.getElementById("adm-rev-headline")?.value.trim();
            const quote = document.getElementById("adm-rev-quote")?.value.trim();
            if (!author || !headline || !quote) {
              showToast("Please enter client name, headline, and review text.", true);
              return;
            }
            try {
              await apiJson(`/api/packages/${encodeURIComponent(editingItemId)}/reviews`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  author,
                  stars: Number(document.getElementById("adm-rev-stars")?.value || 5),
                  location: document.getElementById("adm-rev-location")?.value.trim() || "Verified Client",
                  skin_tone: document.getElementById("adm-rev-skin")?.value.trim(),
                  headline,
                  quote,
                }),
              });
              showToast("Review added to makeup page.");
              loadPkgReviews();
            } catch (err) {
              showToast(err.message, true);
            }
          });
        } catch (err) {
          if (box) box.innerHTML = `<span class="upload-status-text">${escapeHtml(err.message)}</span>`;
        }
      })();
    }

    // Bind hotspot click picker
    const pickerWrap = document.getElementById("hotspot-picker-wrap");
    const pickerPin = document.getElementById("hotspot-picker-pin");
    if (pickerWrap && pickerPin) {
      pickerWrap.addEventListener("click", (e) => {
        const rect = pickerWrap.getBoundingClientRect();
        const x = Math.max(5, Math.min(95, ((e.clientX - rect.left) / rect.width) * 100));
        const y = Math.max(5, Math.min(95, ((e.clientY - rect.top) / rect.height) * 100));
        const rx = Math.round(x * 10) / 10;
        const ry = Math.round(y * 10) / 10;
        document.getElementById("fld-x_percent").value = rx;
        document.getElementById("fld-y_percent").value = ry;
        pickerPin.style.left = rx + "%";
        pickerPin.style.top = ry + "%";
      });
    }

    // Bind image upload inputs inside modal (opens Fixed-Ratio Cropper first)
    els.modalFields.querySelectorAll("[data-upload-for]").forEach((input) => {
      input.addEventListener("change", async (e) => {
        const key = input.getAttribute("data-upload-for");
        const rawFile = e.target.files?.[0];
        if (!rawFile) return;

        const fieldDef = cfg.fields.find((item) => item.key === key);
        const cropSpec = fieldDef?.cropSpec || { ratio: 4 / 5, maxW: 800, maxH: 1000, label: "4:5 Portrait" };

        const statusEl = document.getElementById(`status-${key}`);
        const urlInput = document.getElementById(`url-${key}`);
        const pidInput = document.getElementById(`pid-${key}`);
        const prevImg = document.getElementById(`prev-${key}`);

        try {
          const croppedFile = await openCropModal(rawFile, cropSpec);
          if (!croppedFile) {
            input.value = "";
            return;
          }

          statusEl.textContent = "Uploading cropped photo...";
          statusEl.style.color = "var(--color-ink-muted)";
          els.saveBtn.disabled = true;
          els.saveBtn.textContent = "Uploading...";
          els.modalError.hidden = true;

          const draftOldPid = modalMode === "create" ? pidInput.value.trim() : "";
          const uploaded = await uploadImageFile(croppedFile, editingSection, draftOldPid);
          urlInput.value = uploaded.url;
          pidInput.value = uploaded.public_id;
          prevImg.classList.remove("is-empty", "is-broken-img");
          prevImg.src = uploaded.url;
          const kb = uploaded.bytes ? ` (${Math.round(uploaded.bytes / 1024)} KB)` : "";

          if (modalMode === "edit" && editingItemId) {
            statusEl.textContent = "Saving photo to live site...";
            await apiJson(`/api/admin/items/${editingSection}/${editingItemId}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                [key]: { url: uploaded.url, public_id: uploaded.public_id },
              }),
            });
            await reloadAdminContentOnly();
            statusEl.textContent = `Cropped, uploaded & saved to live site${kb}.`;
            statusEl.style.color = "var(--color-accent-teal)";
            showToast("Photo cropped, uploaded & saved to live site.");
          } else {
            statusEl.textContent = `Cropped & uploaded to Cloudinary${kb}. Click Save Changes to create slot.`;
            statusEl.style.color = "var(--color-accent-teal)";
          }
        } catch (err) {
          statusEl.textContent = err.message;
          statusEl.style.color = "var(--color-error)";
          showToast(err.message, true);
        } finally {
          els.saveBtn.disabled = false;
          els.saveBtn.textContent = "Save Changes";
          input.value = "";
        }
      });
    });

    // Live URL paste preview + Clear & Remove from Cloudinary button
    els.modalFields.querySelectorAll("[data-img-field]").forEach((box) => {
      const key = box.getAttribute("data-img-field");
      const urlInput = document.getElementById(`url-${key}`);
      const pidInput = document.getElementById(`pid-${key}`);
      const prevImg = document.getElementById(`prev-${key}`);
      const statusEl = document.getElementById(`status-${key}`);
      urlInput?.addEventListener("input", () => {
        const trimmed = urlInput.value.trim();
        pidInput.value = "";
        prevImg.classList.remove("is-broken-img");
        if (!trimmed) {
          prevImg.classList.add("is-empty");
          prevImg.src = EMPTY_IMG_SRC;
          if (statusEl) {
            statusEl.textContent = "No image selected yet.";
            statusEl.style.color = "var(--color-ink-muted)";
          }
          return;
        }
        if (!isValidImageUrlAdmin(trimmed)) {
          prevImg.classList.add("is-empty");
          prevImg.src = EMPTY_IMG_SRC;
          if (statusEl) {
            statusEl.textContent = "Enter a valid https:// URL or use Upload Pic.";
            statusEl.style.color = "var(--color-error)";
          }
          return;
        }
        prevImg.classList.remove("is-empty");
        prevImg.src = resolveAssetUrl(trimmed);
        if (statusEl) {
          statusEl.textContent = "External / static URL preview.";
          statusEl.style.color = "var(--color-ink-muted)";
        }
      });
    });

    els.modalFields.querySelectorAll("[data-clear-img]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const key = btn.getAttribute("data-clear-img");
        const urlInput = document.getElementById(`url-${key}`);
        const pidInput = document.getElementById(`pid-${key}`);
        const prevImg = document.getElementById(`prev-${key}`);
        const statusEl = document.getElementById(`status-${key}`);
        const oldPid = pidInput?.value.trim() || "";

        if (!window.confirm("Remove this image from this slot and Cloudinary?")) return;

        btn.disabled = true;
        statusEl.textContent = "Removing image...";
        statusEl.style.color = "var(--color-ink-muted)";

        try {
          if (modalMode === "edit" && editingItemId) {
            await apiJson(`/api/admin/items/${editingSection}/${editingItemId}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ [key]: { url: "", public_id: "" } }),
            });
            await reloadAdminContentOnly();
          } else if (oldPid) {
            await apiJson("/api/admin/media/delete", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ public_id: oldPid }),
            });
          }

          urlInput.value = "";
          pidInput.value = "";
          prevImg.classList.add("is-empty");
          prevImg.classList.remove("is-broken-img");
          prevImg.src = EMPTY_IMG_SRC;
          statusEl.textContent = "Image removed from site and Cloudinary.";
          statusEl.style.color = "var(--color-accent-teal)";
          showToast("Image removed from site and Cloudinary.");
        } catch (err) {
          statusEl.textContent = err.message;
          statusEl.style.color = "var(--color-error)";
          showToast(err.message, true);
        } finally {
          btn.disabled = false;
        }
      });
    });
  }

  function openModal() {
    els.modalBackdrop.classList.add("is-open");
  }

  function closeModal() {
    els.modalBackdrop.classList.remove("is-open");
  }

  els.editorForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    els.modalError.hidden = true;
    const cfg = getModalFieldConfig(activeTab);
    const payload = {};

    for (const f of cfg.fields) {
      if (f.type === "notice") continue;
      if (f.type === "image_gallery") {
        payload[f.key] = galleryDrafts[f.key] || [];
      } else if (f.type === "checkbox") {
        const cb = els.editorForm.querySelector(`[name="${f.key}"]`);
        payload[f.key] = Boolean(cb?.checked);
      } else if (f.type === "image") {
        const imgUrl = document.getElementById(`url-${f.key}`)?.value.trim() || "";
        if (imgUrl && !isValidImageUrlAdmin(imgUrl)) {
          els.modalError.textContent = `Invalid URL for ${f.label}. Please upload an image via Upload Pic or enter a valid https:// URL.`;
          els.modalError.hidden = false;
          return;
        }
        payload[f.key] = {
          url: imgUrl,
          public_id: imgUrl ? (document.getElementById(`pid-${f.key}`)?.value.trim() || "") : "",
        };
      } else if (f.type === "hotspot_picker") {
        payload.x_percent = Number(document.getElementById("fld-x_percent")?.value || 50);
        payload.y_percent = Number(document.getElementById("fld-y_percent")?.value || 50);
      } else if (f.type === "slots") {
        const raw = document.getElementById(`fld-${f.key}`)?.value || "";
        payload[f.key] = raw.split(",").map((s) => s.trim()).filter(Boolean);
      } else {
        const el = els.editorForm.querySelector(`[name="${f.key}"]`);
        if (el) {
          const cleanVal = el.value.trim();
          payload[f.key] = f.key === "stars" ? Number(cleanVal || 5) : cleanVal;
        }
      }
    }

    els.saveBtn.disabled = true;
    els.saveBtn.textContent = "Saving...";

    try {
      let toastMsg = "Slot updated.";
      if (modalMode === "create") {
        await apiJson(`/api/admin/items/${editingSection}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        toastMsg = "New slot added to homepage.";
      } else {
        await apiJson(`/api/admin/items/${editingSection}/${editingItemId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      }
      await reloadAdminContentOnly();
      closeModal();
      showToast(toastMsg);
    } catch (err) {
      els.modalError.textContent = err.message;
      els.modalError.hidden = false;
    } finally {
      els.saveBtn.disabled = false;
      els.saveBtn.textContent = "Save Changes";
    }
  });

  // Tab & Filter Listeners
  els.tabs?.querySelectorAll("[data-section]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeTab = btn.getAttribute("data-section");
      els.tabs.querySelectorAll("[data-section]").forEach((b) => {
        b.classList.toggle("is-active", b === btn);
      });
      renderActiveSection();
    });
  });

  els.pkgFilters?.querySelectorAll("[data-pkg-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      pkgFilter = btn.getAttribute("data-pkg-filter");
      els.pkgFilters.querySelectorAll("[data-pkg-filter]").forEach((b) => {
        b.classList.toggle("is-active", b === btn);
      });
      renderActiveSection();
    });
  });

  // Booking Settings Form & QR Image Upload/Clear Handlers
  els.bookingSettingsForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const rawQrUrl = document.getElementById("bs-qr-url").value.trim();
    const rawUpiId = document.getElementById("bs-upi-id").value.trim();
    if (!isValidUpiIdAdmin(rawUpiId)) {
      showToast("Please enter a valid UPI ID (example: yourname@ybl or name@okicici).", true);
      return;
    }
    if (rawQrUrl && !isValidImageUrlAdmin(rawQrUrl)) {
      showToast("QR image URL must be an uploaded image URL or blank (not a UPI ID).", true);
      return;
    }
    try {
      await apiJson("/api/admin/booking-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          upi_id: document.getElementById("bs-upi-id").value.trim(),
          upi_name: document.getElementById("bs-upi-name").value.trim(),
          advance_percent: Number(document.getElementById("bs-advance-pct").value || 20),
          buffer_minutes: Number(document.getElementById("bs-buffer-mins").value ?? 10),
          test_qr_amount: Math.max(0, Math.round(Number(document.getElementById("bs-test-qr-amount")?.value || 0))),
          qr_image: {
            url: rawQrUrl,
            public_id: document.getElementById("bs-qr-pid").value.trim(),
          },
          non_refundable_note: document.getElementById("bs-nonref-note").value.trim(),
          booking_instructions: document.getElementById("bs-instructions").value.trim(),
        }),
      });
      showToast("Booking & QR settings updated.");
      await loadAdminContent();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  document.getElementById("bs-qr-file")?.addEventListener("change", async (e) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;
    try {
      const croppedFile = await openCropModal(rawFile, {
        ratio: 1,
        maxW: 600,
        maxH: 600,
        label: "1:1 Square · 600×600 px",
      });
      if (!croppedFile) return;
      showToast("Uploading QR image to Cloudinary...");
      const uploaded = await uploadImageFile(croppedFile, "qr_codes");
      document.getElementById("bs-qr-url").value = uploaded.url;
      document.getElementById("bs-qr-pid").value = uploaded.public_id;
      await apiJson("/api/admin/booking-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          qr_image: { url: uploaded.url, public_id: uploaded.public_id },
        }),
      });
      showToast("Merchant QR uploaded & saved.");
      await loadAdminContent();
    } catch (err) {
      showToast(err.message, true);
    } finally {
      e.target.value = "";
    }
  });

  document.getElementById("bs-qr-clear")?.addEventListener("click", async () => {
    if (!window.confirm("Remove uploaded QR image from Cloudinary? Site will auto-generate a dynamic UPI QR from your UPI ID.")) return;
    try {
      document.getElementById("bs-qr-url").value = "";
      document.getElementById("bs-qr-pid").value = "";
      await apiJson("/api/admin/booking-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qr_image: { url: "", public_id: "" } }),
      });
      showToast("QR image cleared; dynamic UPI QR active.");
      await loadAdminContent();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  els.bookingFilters?.querySelectorAll("[data-bk-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      bookingFilter = btn.getAttribute("data-bk-filter");
      els.bookingFilters.querySelectorAll("[data-bk-filter]").forEach((b) => {
        b.classList.toggle("is-active", b === btn);
      });
      renderBookingsTab();
    });
  });

  document.getElementById("booking-search-input")?.addEventListener("input", (e) => {
    bookingSearchQuery = e.target.value || "";
    renderBookingsTab();
  });
  document.getElementById("booking-date-filter")?.addEventListener("change", (e) => {
    bookingDateFilter = e.target.value || "";
    renderBookingsTab();
  });
  document.getElementById("clear-booking-filters-btn")?.addEventListener("click", () => {
    bookingFilter = "all";
    bookingSearchQuery = "";
    bookingDateFilter = "";
    const sEl = document.getElementById("booking-search-input");
    const dEl = document.getElementById("booking-date-filter");
    if (sEl) sEl.value = "";
    if (dEl) dEl.value = "";
    els.bookingFilters?.querySelectorAll("[data-bk-filter]").forEach((b) => {
      b.classList.toggle("is-active", b.getAttribute("data-bk-filter") === "all");
    });
    renderBookingsTab();
  });

  // QR Live Preview Input Reactivity & Adjustable Testing Amount Controls
  ["bs-upi-id", "bs-upi-name", "bs-qr-url", "bs-preview-qr-amount", "bs-test-qr-amount"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", updateQrPreviewWidget);
  });
  document.getElementById("bs-advance-pct")?.addEventListener("input", () => {
    const pct = Math.max(1, Math.min(100, Number(document.getElementById("bs-advance-pct")?.value || 20)));
    const override = Number(document.getElementById("bs-test-qr-amount")?.value || 0);
    const prevEl = document.getElementById("bs-preview-qr-amount");
    if (prevEl && override <= 0) prevEl.value = String(getAutoSampleAdvance(pct));
    updateQrPreviewWidget();
  });
  document.querySelectorAll("[data-qr-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const preset = btn.getAttribute("data-qr-preset");
      const pct = Math.max(1, Math.min(100, Number(document.getElementById("bs-advance-pct")?.value || 20)));
      const amt = preset === "auto" ? getAutoSampleAdvance(pct) : Math.max(1, Number(preset || 1));
      const prevEl = document.getElementById("bs-preview-qr-amount");
      if (prevEl) prevEl.value = String(amt);
      updateQrPreviewWidget();
    });
  });
  document.getElementById("bs-apply-test-override-btn")?.addEventListener("click", async () => {
    const amt = Math.max(0, Math.round(Number(document.getElementById("bs-preview-qr-amount")?.value || 0)));
    const testEl = document.getElementById("bs-test-qr-amount");
    if (testEl) testEl.value = String(amt);
    await saveBookingTestOverride(amt);
  });

  // Schedule Date Picker & Manual Slot Assignment Form
  els.schedDateInput?.addEventListener("change", (e) => {
    selectedScheduleDate = e.target.value || selectedScheduleDate;
    loadAdminSchedule(true);
  });

  document.getElementById("toggle-manual-assign-btn")?.addEventListener("click", () => {
    if (!els.manualAssignForm) return;
    populateManualAssignSelectors();
    els.manualAssignForm.hidden = !els.manualAssignForm.hidden;
  });
  document.getElementById("close-manual-assign-btn")?.addEventListener("click", () => {
    if (els.manualAssignForm) els.manualAssignForm.hidden = true;
  });

  document.getElementById("ma-user-select")?.addEventListener("change", (e) => {
    const uid = e.target.value;
    const u = (adminUsersData || []).find((x) => x.user_id === uid);
    if (!u) return;
    document.getElementById("ma-client-name").value = `${u.first_name || ""} ${u.last_name || ""}`.trim();
    document.getElementById("ma-client-phone").value = u.mobile || "";
    document.getElementById("ma-client-email").value = u.email || "";
  });

  els.manualAssignForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await apiJson("/api/admin/bookings/manual", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: document.getElementById("ma-user-select").value,
          package_id: document.getElementById("ma-pkg-select").value,
          date: document.getElementById("ma-date").value,
          time_slot: document.getElementById("ma-time").value.trim(),
          client_name: document.getElementById("ma-client-name").value.trim(),
          client_phone: document.getElementById("ma-client-phone").value.trim(),
          client_email: document.getElementById("ma-client-email").value.trim(),
          status: document.getElementById("ma-status").value,
          admin_note: document.getElementById("ma-note").value.trim(),
        }),
      });
      showToast("Slot manually assigned and locked.");
      selectedScheduleDate = document.getElementById("ma-date").value;
      els.manualAssignForm.hidden = true;
      els.manualAssignForm.reset();
      await Promise.all([loadAdminBookings(false), loadAdminUsers(false)]);
      await loadAdminSchedule(true);
    } catch (err) {
      showToast(err.message, true);
    }
  });

  // Registered Users Search Input
  document.getElementById("user-search-input")?.addEventListener("input", (e) => {
    userSearchQuery = e.target.value || "";
    renderUsersTab();
  });

  els.addBtn?.addEventListener("click", openCreateModal);
  document.getElementById("refresh-admin-btn")?.addEventListener("click", loadAdminContent);
  els.adminSignoutBtn?.addEventListener("click", () => {
    lockAdminPortal("You have signed out of the Studio Admin portal.");
  });
  els.adminPwToggle?.addEventListener("click", () => {
    if (!els.adminPasswordInput) return;
    const nextType = els.adminPasswordInput.type === "password" ? "text" : "password";
    els.adminPasswordInput.type = nextType;
    els.adminPwToggle.textContent = nextType === "password" ? "Show" : "Hide";
  });
  els.loginForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    showLoginAlert("");
    const username = (els.adminUsernameInput?.value || "").trim();
    const password = els.adminPasswordInput?.value || "";
    if (!username || !password) {
      showLoginAlert("Please enter both admin username and password.");
      return;
    }
    if (els.loginBtn) {
      els.loginBtn.disabled = true;
      els.loginBtn.textContent = "Verifying...";
    }
    try {
      const data = await apiJson("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      setAdminSession(data.token, data.admin?.username || username);
      if (els.adminPasswordInput) els.adminPasswordInput.value = "";
      unlockAdminPortal(data.admin?.username || username);
      await loadAdminContent();
    } catch (err) {
      showLoginAlert(err.message);
    } finally {
      if (els.loginBtn) {
        els.loginBtn.disabled = false;
        els.loginBtn.textContent = "Sign In to Studio CMS";
      }
    }
  });
  els.closeSlotModalBtn = document.getElementById("close-slot-modal");
  els.closeSlotModalBtn?.addEventListener("click", closeModal);
  document.getElementById("cancel-slot-btn")?.addEventListener("click", closeModal);
  els.modalBackdrop?.addEventListener("click", (e) => {
    if (e.target === els.modalBackdrop) closeModal();
  });

  async function bootAdminPortal() {
    const token = getAdminToken();
    if (!token) {
      lockAdminPortal("");
      return;
    }
    try {
      const data = await apiJson("/api/admin/auth/me");
      unlockAdminPortal(data.admin?.username || localStorage.getItem(ADMIN_USER_KEY) || "Admin");
      await loadAdminContent();
    } catch (err) {
      lockAdminPortal(err.message);
    }
  }

  bootAdminPortal();
})();
