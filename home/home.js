/* ==========================================================================
   Aruna's Bridal Bloom — Homepage Interactions & Dynamic CMS Rendering
   ========================================================================== */

(function () {
  "use strict";

  const API_BASE = window.ABBConfig ? window.ABBConfig.getApiBase() : "";

  function buildDetailHref(ref, isId = false) {
    return `../package/index.html?${isId ? "id" : "name"}=${encodeURIComponent(ref || "")}`;
  }

  function resolveAssetUrl(url) {
    if (!url) return "";
    if ((window.location.protocol === "file:" || API_BASE) && url.startsWith("/assets/")) {
      return ".." + url;
    }
    return url;
  }

  function escapeHtml(str) {
    return String(str ?? "").replace(/[&<>"']/g, (ch) => {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function imgFallbackAttrs(rawUrl, fallbackRel) {
    const fb = resolveAssetUrl(fallbackRel);
    const clean = resolveAssetUrl(rawUrl || "") || fb;
    return `src="${escapeHtml(clean)}" data-fallback="${escapeHtml(fb)}" onerror="if(!this.dataset.fbApplied){this.dataset.fbApplied='1';this.src=this.dataset.fallback||'';}"`;
  }

  function hydrateStaticFallbackImages() {
    document.querySelectorAll("img[data-fallback-src]").forEach((img) => {
      const fb = img.getAttribute("data-fallback-src");
      if (fb) img.setAttribute("src", resolveAssetUrl(fb));
    });
  }

  // ------------------------------------------------------------------
  // 1. Sticky Header on Scroll & Mobile Nav Drawer
  // ------------------------------------------------------------------
  const header = document.getElementById("site-header");
  function syncHeaderState() {
    if (!header) return;
    header.classList.toggle("is-sticky", window.scrollY > 40);
  }
  window.addEventListener("scroll", syncHeaderState, { passive: true });
  syncHeaderState();

  const mobileDrawer = document.getElementById("mobile-nav-drawer");
  const openMenuBtn = document.getElementById("mobile-menu-open");
  const closeMenuBtn = document.getElementById("mobile-menu-close");

  if (openMenuBtn && mobileDrawer) {
    openMenuBtn.addEventListener("click", () => mobileDrawer.classList.add("is-open"));
  }
  if (closeMenuBtn && mobileDrawer) {
    closeMenuBtn.addEventListener("click", () => mobileDrawer.classList.remove("is-open"));
  }
  if (mobileDrawer) {
    mobileDrawer.addEventListener("click", (e) => {
      if (e.target === mobileDrawer) mobileDrawer.classList.remove("is-open");
    });
    mobileDrawer.querySelectorAll("a").forEach((a) =>
      a.addEventListener("click", () => mobileDrawer.classList.remove("is-open"))
    );
  }

  // ------------------------------------------------------------------
  // 2. Verified Auth Session UI (Delegates to BridalSessionUI)
  // ------------------------------------------------------------------
  let currentUser = null;
  window.addEventListener("abb:session-updated", (e) => {
    currentUser = e.detail?.user || null;
  });

  function initVerifiedAuthSession() {
    if (window.BridalSessionUI) {
      window.BridalSessionUI.verifySession().then(() => {
        window.BridalBookingWidget?.syncMyBookingsBadge(bagBadge);
      });
    }
  }

  // ------------------------------------------------------------------
  // 3. State & Dynamic Content Store (Fallback -> Live /api/content)
  // ------------------------------------------------------------------
  let savedCount = 0;
  let bagCount = 0;
  const savedBadge = document.getElementById("saved-count");
  const bagBadge = document.getElementById("bag-count");

  let activePackageTab = "bridal";
  let currentSlide = 0;
  let slideTimer = null;

  const FALLBACK_PACKAGES = [
    {
      id: "pkg-bridal-1",
      tab: "bridal",
      title: "Muhurtham Luminous Bridal",
      meta: "3.5 Hrs · Saree & Floral Hair",
      price: "₹18,500",
      original_price: "₹21,000",
      badge: "BEST SELLER",
      ticker: "PEAK SEASON SLOTS OPEN",
      availability: "available",
      slots: ["06:30 AM", "10:00 AM", "03:30 PM"],
      img_main: { url: "../assets/images/pkg-1.png" },
      img_alt: { url: "../assets/images/cat-bridal.png" },
    },
    {
      id: "pkg-bridal-2",
      tab: "bridal",
      title: "South Indian Kanjeevaram Edit",
      meta: "4 Hrs · Temple Hair & Draping",
      price: "₹21,000",
      badge: "TOP RATED",
      ticker: "",
      availability: "available",
      slots: ["06:30 AM", "10:00 AM", "03:30 PM"],
      img_main: { url: "../assets/images/cat-bridal.png" },
      img_alt: { url: "../assets/images/pkg-1.png" },
    },
    {
      id: "pkg-bridal-3",
      tab: "bridal",
      title: "Nikah Soft Pearl Glam",
      meta: "3 Hrs · Dupatta Setting",
      price: "₹17,500",
      badge: "",
      ticker: "",
      availability: "available",
      slots: ["06:30 AM", "10:00 AM", "03:30 PM"],
      img_main: { url: "../assets/images/pkg-3.png" },
      img_alt: { url: "../assets/images/cat-trial.png" },
    },
    {
      id: "pkg-bridal-4",
      tab: "bridal",
      title: "Destination Full Bridal Suite",
      meta: "Full Day · Touch-Ups Included",
      price: "₹28,000",
      badge: "LIMITED",
      ticker: "2 SLOTS LEFT THIS MONTH",
      availability: "limited",
      slots: ["06:30 AM", "10:00 AM"],
      img_main: { url: "../assets/images/cat-trial.png" },
      img_alt: { url: "../assets/images/pkg-3.png" },
    },
    {
      id: "pkg-party-1",
      tab: "party",
      title: "Sangeet Champagne Shimmer",
      meta: "2 Hrs · Soft Waves & Lashes",
      price: "₹7,500",
      badge: "POPULAR",
      ticker: "GROUP BOOKING AVAILABLE",
      availability: "available",
      slots: ["10:00 AM", "03:30 PM", "06:00 PM"],
      img_main: { url: "../assets/images/cat-party.png" },
      img_alt: { url: "../assets/images/pkg-2.png" },
    },
    {
      id: "pkg-party-2",
      tab: "party",
      title: "Cocktail Velvet Smokey",
      meta: "2 Hrs · Sleek Updo Included",
      price: "₹8,500",
      badge: "",
      ticker: "",
      availability: "available",
      slots: ["10:00 AM", "03:30 PM", "06:00 PM"],
      img_main: { url: "../assets/images/pkg-2.png" },
      img_alt: { url: "../assets/images/cat-party.png" },
    },
    {
      id: "pkg-party-3",
      tab: "party",
      title: "Bridesmaid Dewy Glow",
      meta: "1.5 Hrs · Studio Express Slot",
      price: "₹5,500",
      badge: "",
      ticker: "",
      availability: "available",
      slots: ["08:00 AM", "11:30 AM", "04:00 PM"],
      img_main: { url: "../assets/images/bride-1.png" },
      img_alt: { url: "../assets/images/cat-editorial.png" },
    },
    {
      id: "pkg-party-4",
      tab: "party",
      title: "Engagement Rose Gold Look",
      meta: "2.5 Hrs · Draping Included",
      price: "₹11,000",
      badge: "NEW",
      ticker: "",
      availability: "available",
      slots: ["06:30 AM", "10:00 AM", "03:30 PM"],
      img_main: { url: "../assets/images/bride-2.png" },
      img_alt: { url: "../assets/images/pkg-4.png" },
    },
    {
      id: "pkg-airbrush-1",
      tab: "airbrush",
      title: "Reception Velvet Airbrush",
      meta: "3.5 Hrs · Sweat-Proof Finish",
      price: "₹22,000",
      badge: "SIGNATURE",
      ticker: "16-HOUR HUMIDITY SHIELD",
      availability: "available",
      slots: ["06:30 AM", "10:00 AM", "03:30 PM"],
      img_main: { url: "../assets/images/pkg-4.png" },
      img_alt: { url: "../assets/images/cat-editorial.png" },
    },
    {
      id: "pkg-airbrush-2",
      tab: "airbrush",
      title: "HD Glass-Skin Editorial",
      meta: "2.5 Hrs · Camera-Ready Finish",
      price: "₹14,000",
      badge: "",
      ticker: "",
      availability: "available",
      slots: ["06:30 AM", "10:00 AM", "03:30 PM"],
      img_main: { url: "../assets/images/cat-editorial.png" },
      img_alt: { url: "../assets/images/pkg-4.png" },
    },
    {
      id: "pkg-airbrush-3",
      tab: "airbrush",
      title: "Pre-Wedding Outdoor Shoot",
      meta: "3 Hrs · Two Look Changes",
      price: "₹15,500",
      badge: "TOP RATED",
      ticker: "",
      availability: "available",
      slots: ["06:00 AM", "01:00 PM"],
      img_main: { url: "../assets/images/hero-2.png" },
      img_alt: { url: "../assets/images/pkg-2.png" },
    },
    {
      id: "pkg-airbrush-4",
      tab: "airbrush",
      title: "Bridal Airbrush + Trial Bundle",
      meta: "Trial + Wedding Morning",
      price: "₹24,500",
      original_price: "₹27,000",
      badge: "-10% SET",
      ticker: "INCLUDES STUDIO TRIAL",
      availability: "available",
      slots: ["06:30 AM", "10:00 AM", "03:30 PM"],
      img_main: { url: "../assets/images/hero-3.png" },
      img_alt: { url: "../assets/images/cat-bridal.png" },
    },
  ];

  const FALLBACK_MARRIAGE_PACK = {
    id: "marriage-pack",
    visible: true,
    eyebrow: "Complete Bridal Suite · Marriage Pack",
    title: "Wedding Pack",
    subtitle: "Marriage Pack covering Pre-Wedding Shoot, Haldi, Engagement, Main Wedding Bridal & Reception",
    description:
      "Our all-in-one signature bridal journey tailored for every celebration from your pre-wedding shoot through the reception finale.",
    badge: "ALL-IN-ONE MARRIAGE PACK",
    price: "",
    original_price: "",
    availability: "available",
    duration_minutes: 240,
    slots: ["06:30 AM", "10:00 AM", "03:30 PM"],
    central_image: { url: "", public_id: "" },
    events: [
      {
        id: "prewedding",
        name: "Pre-Wedding Shoot",
        details: "Camera-ready editorial glam & effortless styling for outdoor or studio shoots.",
        rate: "",
        image: { url: "", public_id: "" },
      },
      {
        id: "haldi",
        name: "Haldi",
        details: "Fresh dewy glow, waterproof skin prep & floral-ready lightweight styling.",
        rate: "",
        image: { url: "", public_id: "" },
      },
      {
        id: "engagement",
        name: "Engagement",
        details: "Soft-focus luminous glam, sculpted eyes & pinned saree or lehenga drape.",
        rate: "",
        image: { url: "", public_id: "" },
      },
      {
        id: "main_bridal",
        name: "Main Wedding Bridal",
        details: "Signature Muhurtham bridal artistry, traditional hair & heirloom jewelry setting.",
        rate: "",
        image: { url: "", public_id: "" },
      },
      {
        id: "reception",
        name: "Reception",
        details: "Velvet HD / Airbrush evening glam, sculpted waves or sleek bun & touch-up kit.",
        rate: "",
        image: { url: "", public_id: "" },
      },
    ],
  };

  let siteContent = {
    packages: FALLBACK_PACKAGES,
    marriage_pack: FALLBACK_MARRIAGE_PACK,
    lookbook_hotspots: [
      {
        id: "hs-eyes",
        tag: "Signature Eye Focus",
        title: "Muhurtham Luminous Bridal",
        duration: "3.5 hrs",
        price: "₹18,500",
        x_percent: 56,
        y_percent: 34,
        availability: "available",
        image: { url: "../assets/images/pkg-1.png" },
      },
      {
        id: "hs-skin",
        tag: "Glass-Skin Airbrush",
        title: "Reception Velvet Airbrush",
        duration: "3.5 hrs",
        price: "₹22,000",
        x_percent: 61,
        y_percent: 49,
        availability: "available",
        image: { url: "../assets/images/pkg-4.png" },
      },
      {
        id: "hs-lips",
        tag: "Satin Rosewood Lip",
        title: "Sangeet Champagne Shimmer",
        duration: "2 hrs",
        price: "₹7,500",
        x_percent: 53,
        y_percent: 58,
        availability: "available",
        image: { url: "../assets/images/cat-party.png" },
      },
    ],
  };

  // ------------------------------------------------------------------
  // 4. Hero Slideshow Renderer
  // ------------------------------------------------------------------
  function bindHeroControls() {
    const slides = Array.from(document.querySelectorAll(".hero-slide"));
    const dotBtns = Array.from(document.querySelectorAll(".hero-dot-btn"));
    if (!slides.length) return;

    function goToSlide(idx) {
      currentSlide = idx % slides.length;
      slides.forEach((s, i) => s.classList.toggle("is-active", i === currentSlide));
      dotBtns.forEach((d, i) => d.classList.toggle("is-active", i === currentSlide));
    }

    dotBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-goto-slide") || 0);
        goToSlide(idx);
      });
    });

    clearInterval(slideTimer);
    if (slides.length > 1) {
      slideTimer = setInterval(() => goToSlide((currentSlide + 1) % slides.length), 6500);
    }
  }

  function renderHeroSlides(slidesData) {
    const hero = document.getElementById("hero");
    if (!hero || !Array.isArray(slidesData) || !slidesData.length) return;

    const slidesHtml = slidesData
      .map((s, idx) => {
        const desktopUrl = resolveAssetUrl(s.image?.url || s.mobile_image?.url || "../assets/images/hero-1.png");
        const mobileUrl = s.mobile_image?.url ? resolveAssetUrl(s.mobile_image.url) : "";
        const focal = s.focal_point || "center center";
        const activeCls = idx === 0 ? "is-active" : "";
        const HeadingTag = idx === 0 ? "h1" : "h2";

        let primaryCta = "";
        if (s.cta_label) {
          if (s.cta_type === "booking") {
            primaryCta = `<button type="button" class="btn btn-outline-light" data-open-booking="${escapeHtml(s.cta_target || s.title)}" data-price="${escapeHtml(s.cta_price || "")}">${escapeHtml(s.cta_label)}</button>`;
          } else {
            primaryCta = `<a href="${escapeHtml(s.cta_target || "#packages")}" class="btn btn-outline-light">${escapeHtml(s.cta_label)}</a>`;
          }
        }
        const secTarget = s.cta_secondary_target || "../authentication/register.html";
        const isProfileCta = secTarget.includes("register") || (s.cta_secondary_label || "").toLowerCase().includes("profile");
        const secondaryCta = s.cta_secondary_label
          ? `<a href="${escapeHtml(secTarget)}" class="btn btn-white" ${isProfileCta ? "data-auth-hero-cta" : ""}>${escapeHtml(s.cta_secondary_label)}</a>`
          : "";

        return `
          <article class="hero-slide ${activeCls}" data-slide="${idx}">
            <picture class="hero-slide__picture">
              ${mobileUrl ? `<source media="(max-width: 767px)" srcset="${escapeHtml(mobileUrl)}" />` : ""}
              <img ${imgFallbackAttrs(desktopUrl, "../assets/images/hero-1.png")} alt="${escapeHtml(s.title)}" class="hero-slide__bg" style="object-position:${escapeHtml(focal)};" />
            </picture>
            <div class="hero-slide__scrim"></div>
            <div class="container-wide hero-slide__content">
              ${s.eyebrow ? `<span class="hero-eyebrow">${escapeHtml(s.eyebrow)}</span>` : ""}
              <${HeadingTag} class="hero-title">${escapeHtml(s.title)}</${HeadingTag}>
              ${s.subtitle ? `<p class="hero-subtitle">${escapeHtml(s.subtitle)}</p>` : ""}
              <div class="hero-cta-group">${primaryCta}${secondaryCta}</div>
            </div>
          </article>
        `;
      })
      .join("");

    const dotsHtml = slidesData
      .map((s, idx) => {
        const imgSrc = resolveAssetUrl(s.image?.url || s.mobile_image?.url || "../assets/images/hero-1.png");
        const num = String(idx + 1).padStart(2, "0");
        return `
          <button type="button" class="hero-dot-btn ${idx === 0 ? "is-active" : ""}" data-goto-slide="${idx}" aria-label="Slide ${idx + 1}">
            <img src="${escapeHtml(imgSrc)}" alt="" />
            <span class="hero-dot-btn__num">${num}</span>
          </button>
        `;
      })
      .join("");

    hero.innerHTML = `${slidesHtml}<div class="hero-pagination" aria-label="Hero slide selector">${dotsHtml}</div>`;
    currentSlide = 0;
    bindHeroControls();
    bindBookingTriggers(hero);
    if (window.BridalSessionUI) {
      window.BridalSessionUI.applyToDocument(window.BridalSessionUI.getVerifiedUser());
    }
  }

  // ------------------------------------------------------------------
  // 5. Categories Promo Grid
  // ------------------------------------------------------------------
  function renderCategories(categories) {
    const grid = document.getElementById("categories-grid");
    if (!grid || !Array.isArray(categories)) return;
    const section = grid.closest("section");
    if (!categories.length) {
      grid.innerHTML = "";
      if (section) section.style.display = "none";
      return;
    }
    if (section) section.style.display = "";

    grid.innerHTML = categories
      .map((cat) => {
        const imgSrc = resolveAssetUrl(cat.image?.url || "../assets/images/cat-bridal.png");
        const unavail = cat.availability === "unavailable";
        let actionHtml = "";
        if (unavail) {
          actionHtml = `<button type="button" class="btn btn-white" disabled>Booked Out</button>`;
        } else if (cat.action_type === "booking") {
          actionHtml = `<button type="button" class="btn btn-white" data-open-booking="${escapeHtml(cat.target || cat.title)}" data-price="${escapeHtml(cat.price || "")}">${escapeHtml(cat.cta_label || "Reserve Now")}</button>`;
        } else {
          actionHtml = `<a href="#packages" class="btn btn-white" data-filter-tab="${escapeHtml(cat.target || "bridal")}">${escapeHtml(cat.cta_label || "Explore Slots")}</a>`;
        }

        return `
          <article class="promo-card">
            <img ${imgFallbackAttrs(imgSrc, "../assets/images/cat-bridal.png")} alt="${escapeHtml(cat.title)}" loading="lazy" />
            <div class="promo-card__overlay">
              <h2 class="promo-card__title">${escapeHtml(cat.title)}</h2>
              ${actionHtml}
            </div>
          </article>
        `;
      })
      .join("");

    bindTabTriggers(grid);
    bindBookingTriggers(grid);
  }

  // ------------------------------------------------------------------
  // 6. Tabbed Makeup Packages Carousel + Mobile Separate Category Sections
  // ------------------------------------------------------------------
  const packagesGrid = document.getElementById("packages-grid");
  const mobilePackagesWrap = document.getElementById("packages-mobile-sections");
  const MOBILE_PKG_PREVIEW_LIMIT = 3;
  const MOBILE_PACKAGE_SECTIONS = [
    { key: "bridal", label: "Bridal Signature" },
    { key: "party", label: "Party & Sangeet" },
    { key: "airbrush", label: "HD & Airbrush" },
  ];
  const mobileExpandedTabs = {};

  function buildPackageCardHtml(item, extraCls = "") {
    const mainUrl = resolveAssetUrl(item.img_main?.url || "../assets/images/pkg-1.png");
    const altUrl = resolveAssetUrl(item.img_alt?.url || "") || mainUrl;
    const avail = item.availability || "available";
    const isUnavail = avail === "unavailable";
    const badgeText = isUnavail ? "BOOKED OUT" : (item.badge || (avail === "limited" ? "LIMITED" : ""));
    const slotsAttr = escapeHtml(JSON.stringify(Array.isArray(item.slots) ? item.slots : []));
    const detailHref = buildDetailHref(item.id, true);

    return `
      <article class="package-card ${isUnavail ? "is-unavailable" : ""} ${extraCls}">
        <div class="package-card__media">
          <a href="${detailHref}" class="package-card__img-link" aria-label="View details for ${escapeHtml(item.title)}">
            <img ${imgFallbackAttrs(mainUrl, "../assets/images/pkg-1.png")} alt="${escapeHtml(item.title)}" class="package-card__img-main" loading="lazy" />
            <img ${imgFallbackAttrs(altUrl, "../assets/images/pkg-1.png")} alt="" class="package-card__img-alt" loading="lazy" />
          </a>
          ${badgeText ? `<span class="package-badge">${escapeHtml(badgeText)}</span>` : ""}
          ${item.ticker ? `<div class="package-ticker">⚡ ${escapeHtml(item.ticker)}</div>` : ""}
          <div class="package-card__actions">
            <button type="button" class="square-action-btn" data-save-pkg="${escapeHtml(item.title)}" aria-label="Save look">♡</button>
            <button
              type="button"
              class="square-action-btn"
              ${isUnavail ? "disabled" : ""}
              data-open-booking="${escapeHtml(item.title)}"
              data-price="${escapeHtml(item.price)}"
              data-meta="${escapeHtml(item.meta || "")}"
              data-slots="${slotsAttr}"
              aria-label="Book slot"
            >+</button>
          </div>
        </div>
        <div class="package-card__meta">${escapeHtml(item.meta || "")}</div>
        <h3 class="package-card__title"><a href="${detailHref}">${escapeHtml(item.title)}</a></h3>
        <div class="package-card__price-row">
          <span>
            ${item.original_price ? `<s class="package-price-orig">${escapeHtml(item.original_price)}</s>` : ""}
            ${escapeHtml(item.price || "")}
          </span>
          <button
            type="button"
            class="package-card__book-link"
            style="background:none;border:0;padding:0;"
            ${isUnavail ? "disabled" : ""}
            data-open-booking="${escapeHtml(item.title)}"
            data-price="${escapeHtml(item.price)}"
            data-meta="${escapeHtml(item.meta || "")}"
            data-slots="${slotsAttr}"
          >
            ${isUnavail ? "Unavailable" : "Book Slot"}
          </button>
        </div>
      </article>
    `;
  }

  function bindPackageCardInteractions(container) {
    if (!container) return;
    container.querySelectorAll("[data-save-pkg]").forEach((btn) => {
      if (btn.dataset.saveBound === "1") return;
      btn.dataset.saveBound = "1";
      btn.addEventListener("click", () => {
        savedCount += 1;
        if (savedBadge) savedBadge.textContent = String(savedCount);
        btn.textContent = "♥";
      });
    });
    bindBookingTriggers(container);
  }

  function renderMobilePackageSections() {
    if (!mobilePackagesWrap) return;
    const allPackages = siteContent.packages || [];

    mobilePackagesWrap.innerHTML = MOBILE_PACKAGE_SECTIONS.map((cat) => {
      const items = allPackages.filter((item) => (item.tab || "bridal") === cat.key);
      const isExpanded = Boolean(mobileExpandedTabs[cat.key]);
      const hasOverflow = items.length > MOBILE_PKG_PREVIEW_LIMIT;

      const cardsHtml = items.length
        ? items
            .map((item, idx) =>
              buildPackageCardHtml(
                item,
                !isExpanded && idx >= MOBILE_PKG_PREVIEW_LIMIT ? "is-mobile-collapsed" : ""
              )
            )
            .join("")
        : `<p class="mobile-pkg-empty">No packages currently listed in this category.</p>`;

      const btnHtml = hasOverflow
        ? `
          <div class="mobile-pkg-view-all-wrap">
            <button
              type="button"
              class="mobile-pkg-view-all-btn"
              data-mobile-view-all="${escapeHtml(cat.key)}"
              aria-expanded="${isExpanded ? "true" : "false"}"
            >
              <span>${isExpanded ? `Show Less` : `View All ${cat.label} (${items.length})`}</span>
              <span class="mobile-pkg-view-all-arrow" aria-hidden="true">${isExpanded ? "&#8593;" : "&#8594;"}</span>
            </button>
          </div>
        `
        : "";

      return `
        <div class="mobile-pkg-section" id="packages-mobile-${escapeHtml(cat.key)}" data-mobile-pkg-cat="${escapeHtml(cat.key)}">
          <div class="mobile-pkg-section__head">
            <h2 class="mobile-pkg-section__title">${escapeHtml(cat.label)}</h2>
            <span class="mobile-pkg-section__count">${items.length} Look${items.length === 1 ? "" : "s"}</span>
          </div>
          <div class="packages-grid packages-grid--mobile">
            ${cardsHtml}
          </div>
          ${btnHtml}
        </div>
      `;
    }).join("");

    mobilePackagesWrap.querySelectorAll("[data-mobile-view-all]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-mobile-view-all");
        const sec = document.getElementById(`packages-mobile-${key}`);
        if (!sec) return;
        const nextExpanded = !mobileExpandedTabs[key];
        mobileExpandedTabs[key] = nextExpanded;
        sec.querySelectorAll(".package-card").forEach((card, idx) => {
          card.classList.toggle("is-mobile-collapsed", !nextExpanded && idx >= MOBILE_PKG_PREVIEW_LIMIT);
        });
        const totalCards = sec.querySelectorAll(".package-card").length;
        const catMeta = MOBILE_PACKAGE_SECTIONS.find((c) => c.key === key);
        const label = catMeta ? catMeta.label : "Category";
        btn.setAttribute("aria-expanded", nextExpanded ? "true" : "false");
        btn.innerHTML = `
          <span>${nextExpanded ? "Show Less" : `View All ${escapeHtml(label)} (${totalCards})`}</span>
          <span class="mobile-pkg-view-all-arrow" aria-hidden="true">${nextExpanded ? "&#8593;" : "&#8594;"}</span>
        `;
      });
    });

    bindPackageCardInteractions(mobilePackagesWrap);
  }

  function renderPackages(tabKey) {
    activePackageTab = tabKey || "bridal";
    renderMobilePackageSections();
    if (!packagesGrid) return;

    const allPackages = siteContent.packages || [];
    const items = allPackages.filter((item) => (item.tab || "bridal") === activePackageTab);

    if (!items.length) {
      packagesGrid.innerHTML = `<p style="grid-column:1/-1;text-align:center;">No packages currently listed in this category.</p>`;
      return;
    }

    packagesGrid.innerHTML = items.map((item) => buildPackageCardHtml(item)).join("");
    bindPackageCardInteractions(packagesGrid);
  }

  function setActivePackageTab(tabKey) {
    document.querySelectorAll("[data-tab]").forEach((b) => {
      const active = b.getAttribute("data-tab") === tabKey;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-selected", active ? "true" : "false");
    });
    document.querySelectorAll("[data-bar-tab]").forEach((bar) => {
      bar.classList.toggle("is-active", bar.getAttribute("data-bar-tab") === tabKey);
    });
    renderPackages(tabKey);
  }

  function bindTabTriggers(root = document) {
    root.querySelectorAll("[data-filter-tab]").forEach((link) => {
      if (link.dataset.tabTriggerBound === "1") return;
      link.dataset.tabTriggerBound = "1";
      link.addEventListener("click", (e) => {
        const targetKey = link.getAttribute("data-filter-tab") || "bridal";
        setActivePackageTab(targetKey);
        if (window.matchMedia("(max-width: 767px)").matches) {
          const mobileTarget = document.getElementById(`packages-mobile-${targetKey}`);
          if (mobileTarget) {
            e.preventDefault();
            mobileTarget.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        }
      });
    });
  }

  document.querySelectorAll("[data-tab]").forEach((btn) => {
    btn.addEventListener("click", () => setActivePackageTab(btn.getAttribute("data-tab")));
  });
  document.querySelectorAll("[data-bar-tab]").forEach((btn) => {
    btn.addEventListener("click", () => setActivePackageTab(btn.getAttribute("data-bar-tab")));
  });
  bindTabTriggers(document);

  // ------------------------------------------------------------------
  // 7. Marquee, Lookbook, Split Showcase, Testimonials, Journal, Gallery
  // ------------------------------------------------------------------
  function renderMarquee(items) {
    const track = document.getElementById("marquee-track");
    if (!track || !Array.isArray(items)) return;
    const section = track.closest("section");
    if (!items.length) {
      track.innerHTML = "";
      if (section) section.style.display = "none";
      return;
    }
    if (section) section.style.display = "";
    const onePass = items
      .map((m) => `<span class="marquee-item">${escapeHtml(m.text)} <span class="marquee-star" aria-hidden="true">✦</span></span>`)
      .join("");
    track.innerHTML = onePass + onePass;
  }

  function bindHotspotInteractions() {
    const pins = document.querySelectorAll("[data-hotspot]");
    const hotspotCard = document.getElementById("hotspot-card");
    const hotspots = siteContent.lookbook_hotspots || [];

    if (!hotspots.length) {
      if (hotspotCard) hotspotCard.style.display = "none";
      return;
    }
    if (hotspotCard) hotspotCard.style.display = "flex";

    function selectHotspot(info, activePin) {
      pins.forEach((p) => p.classList.remove("is-active"));
      if (activePin) activePin.classList.add("is-active");

      document.getElementById("hotspot-tag").textContent = info.tag || "";
      const titleEl = document.getElementById("hotspot-title");
      titleEl.textContent = info.title || "";
      titleEl.style.cursor = "pointer";
      titleEl.onclick = () => {
        if (info.title) window.location.href = buildDetailHref(info.title);
      };
      document.getElementById("hotspot-price").textContent = [info.price, info.duration].filter(Boolean).join(" · ");
      const imgEl = document.getElementById("hotspot-img");
      imgEl.src = resolveAssetUrl(info.image?.url || "../assets/images/pkg-1.png");
      imgEl.style.cursor = "pointer";
      imgEl.onclick = () => {
        if (info.title) window.location.href = buildDetailHref(info.title);
      };

      const bookBtn = document.getElementById("hotspot-book-btn");
      if (bookBtn) {
        const unavail = info.availability === "unavailable";
        bookBtn.disabled = unavail;
        bookBtn.textContent = unavail ? "Unavailable" : "+ Book This Look";
        bookBtn.setAttribute("data-open-booking", info.title || "");
        bookBtn.setAttribute("data-price", info.price || "");
        bookBtn.setAttribute("data-meta", info.duration || "");
      }
    }

    pins.forEach((pin) => {
      pin.addEventListener("click", () => {
        const id = pin.getAttribute("data-hotspot");
        const info = hotspots.find((h) => h.id === id);
        if (info) selectHotspot(info, pin);
      });
    });

    if (pins[0]) {
      const firstId = pins[0].getAttribute("data-hotspot");
      const firstInfo = hotspots.find((h) => h.id === firstId) || hotspots[0];
      if (firstInfo) selectHotspot(firstInfo, pins[0]);
    }
  }

  function renderLookbook(meta, hotspots) {
    const picture = document.getElementById("lookbook-bg-picture");
    const bg = document.getElementById("lookbook-bg-img");
    const heading = document.getElementById("lookbook-heading");
    const desc = document.getElementById("lookbook-desc");
    const cta = document.getElementById("lookbook-cta");
    const pinsLayer = document.getElementById("lookbook-hotspots-layer");

    if (meta) {
      if (picture) {
        const existingSource = picture.querySelector("source[data-lb-mobile]");
        const mobileUrl = meta.mobile_image?.url ? resolveAssetUrl(meta.mobile_image.url) : "";
        if (mobileUrl) {
          if (existingSource) {
            existingSource.srcset = mobileUrl;
          } else {
            const srcEl = document.createElement("source");
            srcEl.setAttribute("data-lb-mobile", "1");
            srcEl.media = "(max-width: 767px)";
            srcEl.srcset = mobileUrl;
            picture.insertBefore(srcEl, bg);
          }
        } else if (existingSource) {
          existingSource.remove();
        }
      }
      if (bg) {
        const desktopUrl = meta.image?.url || meta.mobile_image?.url || "";
        if (desktopUrl) bg.src = resolveAssetUrl(desktopUrl);
        bg.style.objectPosition = meta.focal_point || "center center";
      }
      if (heading && meta.heading) heading.textContent = meta.heading;
      if (desc && meta.description) desc.textContent = meta.description;
      if (cta && meta.cta_label) cta.textContent = meta.cta_label;
    }

    if (pinsLayer && Array.isArray(hotspots)) {
      pinsLayer.innerHTML = hotspots
        .map((h, idx) => `
          <button
            type="button"
            class="hotspot-pin ${idx === 0 ? "is-active" : ""}"
            style="top:${Number(h.y_percent ?? 50)}%;left:${Number(h.x_percent ?? 50)}%;"
            data-hotspot="${escapeHtml(h.id)}"
            aria-label="${escapeHtml(h.tag || h.title)}"
          ></button>
        `)
        .join("");
    }
    bindHotspotInteractions();
  }

  function renderSplitShowcase(items) {
    const grid = document.getElementById("split-showcase-grid");
    if (!grid || !Array.isArray(items)) return;
    const section = grid.closest("section");
    if (!items.length) {
      grid.innerHTML = "";
      if (section) section.style.display = "none";
      return;
    }
    if (section) section.style.display = "";

    grid.innerHTML = items
      .map((item) => {
        const mainUrl = resolveAssetUrl(item.main_image?.url || "../assets/images/hero-2.png");
        const thumbUrl = resolveAssetUrl(item.thumb_image?.url || "../assets/images/pkg-1.png");
        const unavail = item.availability === "unavailable";
        const subLine = [item.subtitle, unavail ? "Booked Out" : item.price].filter(Boolean).join(" · ");
        const detailHref = buildDetailHref(item.title || item.id);
        return `
          <article class="split-feature-card">
            <a href="${detailHref}" class="split-feature-card__img-wrap" style="display:block;">
              <img ${imgFallbackAttrs(mainUrl, "../assets/images/hero-2.png")} alt="${escapeHtml(item.title)}" loading="lazy" />
            </a>
            <div class="split-feature-bar">
              <a href="${detailHref}" class="split-feature-bar__left">
                <img ${imgFallbackAttrs(thumbUrl, "../assets/images/pkg-1.png")} alt="" class="split-feature-bar__thumb" loading="lazy" />
                <div>
                  <div class="split-feature-bar__title">${escapeHtml(item.title)}</div>
                  <div class="split-feature-bar__sub">${escapeHtml(subLine)}</div>
                </div>
              </a>
              <button
                type="button"
                class="quick-view-black-btn"
                ${unavail ? "disabled" : ""}
                aria-label="Quick book ${escapeHtml(item.title)}"
                data-open-booking="${escapeHtml(item.title)}"
                data-price="${escapeHtml(item.price || "")}"
                data-meta="${escapeHtml(item.subtitle || "")}"
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">
                  <circle cx="11" cy="11" r="7"></circle>
                  <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
              </button>
            </div>
          </article>
        `;
      })
      .join("");
    bindBookingTriggers(grid);
  }

  function renderMarriagePack(mpInput) {
    const root = document.getElementById("marriage-pack-root");
    const section = document.getElementById("marriage-pack");
    if (!root || !section) return;

    const mp = mpInput && typeof mpInput === "object" ? mpInput : FALLBACK_MARRIAGE_PACK;
    if (mp.visible === false) {
      root.innerHTML = "";
      section.style.display = "none";
      return;
    }
    section.style.display = "";

    const title = mp.title || "Wedding Pack";
    const eyebrow = mp.eyebrow || "Complete Bridal Suite · Marriage Pack";
    const subtitle =
      mp.subtitle ||
      "Marriage Pack covering Pre-Wedding Shoot, Haldi, Engagement, Main Wedding Bridal & Reception";
    const description =
      mp.description ||
      "Our all-in-one signature bridal journey tailored for every celebration from your pre-wedding shoot through the reception finale.";
    const badge = mp.badge || "ALL-IN-ONE MARRIAGE PACK";
    const price = String(mp.price || "").trim();
    const originalPrice = String(mp.original_price || "").trim();
    const centralUrl = mp.central_image?.url ? resolveAssetUrl(mp.central_image.url) : "";
    const unavail = mp.availability === "unavailable";
    const numericPrice = window.BridalBookingWidget ? window.BridalBookingWidget.parsePriceRupees(price) : 0;
    const events = Array.isArray(mp.events) && mp.events.length ? mp.events : FALLBACK_MARRIAGE_PACK.events;

    const rateHtml = price
      ? `${originalPrice ? `<s>${escapeHtml(originalPrice)}</s> ` : ""}<strong>${escapeHtml(price)}</strong>`
      : `<span style="color:var(--color-ink-muted);font-weight:400;">Rate updated by studio</span>`;

    const centerVisualHtml = centralUrl
      ? `
        <img src="${escapeHtml(centralUrl)}" alt="${escapeHtml(title)}" class="marriage-pack-center__img" loading="lazy" />
        <div class="marriage-pack-center__scrim"></div>
        <div class="marriage-pack-center__overlay">
          ${badge ? `<span class="marriage-pack-center__badge">${escapeHtml(badge)}</span>` : ""}
          <h3 class="marriage-pack-center__name">${escapeHtml(title)}</h3>
          ${
            price
              ? `<div class="marriage-pack-center__rate">${originalPrice ? `<s>${escapeHtml(originalPrice)}</s>` : ""}${escapeHtml(price)}</div>`
              : ""
          }
        </div>
      `
      : `
        <div class="marriage-pack-center__placeholder">
          <span class="marriage-pack-center__placeholder-star" aria-hidden="true">✦</span>
          ${badge ? `<span class="marriage-pack-center__badge" style="margin-bottom:14px;">${escapeHtml(badge)}</span>` : ""}
          <h3 class="marriage-pack-center__placeholder-title">${escapeHtml(title)}</h3>
          <div class="marriage-pack-center__placeholder-sub">${events.length}-Ceremony Marriage Pack</div>
          <span class="marriage-pack-center__placeholder-note">Central Photo Slot · Dynamic Upload Ready</span>
        </div>
      `;

    const ctaHtml = unavail
      ? `<button type="button" class="btn btn-primary" disabled>Booked Out</button>`
      : numericPrice > 0
      ? `<button type="button" class="btn btn-primary" data-open-booking="${escapeHtml(title)}" data-price="${escapeHtml(price)}" data-meta="${escapeHtml(subtitle)}">Reserve Wedding Pack</button>
         <a href="../package/index.html?id=marriage-pack" class="btn btn-outline-dark">View Full Details</a>`
      : `<a href="../package/index.html?id=marriage-pack" class="btn btn-primary">View Wedding Pack</a>
         <a href="https://wa.me/919550201002?text=${encodeURIComponent("Hi Aruna's Bridal Bloom, I would like the quote for the Wedding Pack (Marriage Pack).")}" target="_blank" rel="noopener noreferrer" class="btn btn-outline-dark">Request Quote</a>`;

    const eventsHtml = events
      .map((ev, idx) => {
        const num = String(idx + 1).padStart(2, "0");
        const evImgUrl = ev.image?.url ? resolveAssetUrl(ev.image.url) : "";
        const evRate = String(ev.rate || "").trim();
        return `
          <article class="marriage-pack-event-card">
            <div class="marriage-pack-event-card__media">
              ${
                evImgUrl
                  ? `<img src="${escapeHtml(evImgUrl)}" alt="${escapeHtml(ev.name || "")}" loading="lazy" />`
                  : `<div class="marriage-pack-event-card__empty">
                      <span class="marriage-pack-event-card__empty-num">${num}</span>
                      <span class="marriage-pack-event-card__empty-name">${escapeHtml(ev.name || "")}</span>
                      <span class="marriage-pack-event-card__empty-hint">Photo Slot</span>
                    </div>`
              }
            </div>
            <div class="marriage-pack-event-card__body">
              <div class="marriage-pack-event-card__step">${num} &middot; Included Look</div>
              <h4 class="marriage-pack-event-card__title">${escapeHtml(ev.name || "")}</h4>
              <p class="marriage-pack-event-card__desc">${escapeHtml(ev.details || "")}</p>
              <div class="marriage-pack-event-card__rate ${evRate ? "" : "marriage-pack-event-card__rate--empty"}">
                <span>${evRate ? "Rate" : "Pack Inclusion"}</span>
                <span>${evRate ? escapeHtml(evRate) : "Rate TBD"}</span>
              </div>
            </div>
          </article>
        `;
      })
      .join("");

    root.innerHTML = `
      <div class="marriage-pack-head">
        <div class="marriage-pack-eyebrow">
          <span class="marriage-pack-eyebrow__star" aria-hidden="true">✦</span>
          <span>${escapeHtml(eyebrow)}</span>
        </div>
        <h2 class="section-heading">${escapeHtml(title)}</h2>
        <p class="marriage-pack-subtitle">${escapeHtml(subtitle)}</p>
      </div>

      <article class="marriage-pack-center">
        <div class="marriage-pack-center__stage">
          ${centerVisualHtml}
        </div>
        <div class="marriage-pack-center__body">
          <p class="marriage-pack-center__desc">${escapeHtml(description)}</p>
          <div class="marriage-pack-center__price-bar">
            <span class="marriage-pack-center__price-label">Marriage Pack Rate:</span>
            <span>${rateHtml}</span>
          </div>
          <div class="marriage-pack-center__actions">
            ${ctaHtml}
          </div>
        </div>
      </article>

      <div class="marriage-pack-inclusions-head">
        <h3 class="marriage-pack-inclusions-title">What ${escapeHtml(title)} Includes</h3>
        <p class="marriage-pack-inclusions-sub">Five dedicated bridal looks curated across every wedding celebration</p>
      </div>

      <div class="marriage-pack-events-grid">
        ${eventsHtml}
      </div>
    `;

    bindBookingTriggers(root);
  }

  function renderTestimonials(items) {
    const grid = document.getElementById("testimonials-grid");
    if (!grid || !Array.isArray(items)) return;
    const section = grid.closest("section");
    if (!items.length) {
      grid.innerHTML = "";
      if (section) section.style.display = "none";
      return;
    }
    if (section) section.style.display = "";

    grid.innerHTML = items
      .map((t) => {
        const portraitUrl = resolveAssetUrl(t.portrait_image?.url || "../assets/images/bride-1.png");
        const thumbUrl = resolveAssetUrl(t.linked_thumb?.url || "../assets/images/pkg-1.png");
        const starCount = Math.max(1, Math.min(5, Number(t.stars || 5)));
        const starsText = "★".repeat(starCount) + "☆".repeat(5 - starCount);
        const unavail = t.availability === "unavailable";

        return `
          <article class="testimonial-card">
            <div class="testimonial-card__top">
              <div>
                <div class="testimonial-stars" aria-label="${starCount} out of 5 stars">${starsText}</div>
                <h3 class="testimonial-card__title">${escapeHtml(t.headline)}</h3>
                <p class="testimonial-card__quote">${escapeHtml(t.quote)}</p>
                <div class="testimonial-author">${escapeHtml(t.author)}</div>
                <div class="testimonial-verified">${escapeHtml(t.location || "")}</div>
              </div>
              <img ${imgFallbackAttrs(portraitUrl, "../assets/images/bride-1.png")} alt="${escapeHtml(t.author)}" class="testimonial-portrait" />
            </div>
            <div class="testimonial-linked">
              <a href="${buildDetailHref(t.linked_package)}" class="testimonial-linked__left">
                <img ${imgFallbackAttrs(thumbUrl, "../assets/images/pkg-1.png")} alt="" class="testimonial-linked__thumb" />
                <div>
                  <div class="testimonial-linked__name">${escapeHtml(t.linked_package)}</div>
                  <div class="testimonial-linked__price">
                    ${t.original_price ? `<s>${escapeHtml(t.original_price)}</s>` : ""}
                    ${escapeHtml(t.price || "")}
                  </div>
                </div>
              </a>
              <button
                type="button"
                class="btn btn-outline-dark"
                style="height:36px;padding:0 16px;"
                ${unavail ? "disabled" : ""}
                data-open-booking="${escapeHtml(t.linked_package || "")}"
                data-price="${escapeHtml(t.price || "")}"
              >
                ${unavail ? "Unavailable" : "Book Slot"}
              </button>
            </div>
          </article>
        `;
      })
      .join("");
    bindBookingTriggers(grid);
  }

  function renderJournal(items) {
    const grid = document.getElementById("journal-grid");
    if (!grid || !Array.isArray(items)) return;
    const section = grid.closest("section");
    if (!items.length) {
      grid.innerHTML = "";
      if (section) section.style.display = "none";
      return;
    }
    if (section) section.style.display = "";

    grid.innerHTML = items
      .map((j) => {
        const imgUrl = resolveAssetUrl(j.image?.url || "../assets/images/journal-1.png");
        return `
          <article class="journal-card">
            <div class="journal-card__img-wrap">
              <img ${imgFallbackAttrs(imgUrl, "../assets/images/journal-1.png")} alt="${escapeHtml(j.title)}" loading="lazy" />
            </div>
            <h3 class="journal-card__title">${escapeHtml(j.title)}</h3>
            <div class="journal-card__date">${escapeHtml(j.date || "")}</div>
          </article>
        `;
      })
      .join("");
  }

  function renderInspiredGallery(items) {
    const grid = document.getElementById("inspired-grid");
    if (!grid || !Array.isArray(items)) return;
    const section = grid.closest("section");
    if (!items.length) {
      grid.innerHTML = "";
      if (section) section.style.display = "none";
      return;
    }
    if (section) section.style.display = "";

    grid.innerHTML = items
      .map((g) => {
        const imgUrl = resolveAssetUrl(g.image?.url || "../assets/images/cat-bridal.png");
        const targetRef = g.linked_package || g.caption;
        if (targetRef) {
          const href = buildDetailHref(targetRef);
          return `
            <a href="${href}" class="inspired-item inspired-item--interactive" title="View ${escapeHtml(targetRef)} details">
              <img ${imgFallbackAttrs(imgUrl, "../assets/images/cat-bridal.png")} alt="${escapeHtml(g.caption || "Bridal gallery look")}" loading="lazy" />
            </a>
          `;
        }
        return `
          <div class="inspired-item">
            <img ${imgFallbackAttrs(imgUrl, "../assets/images/cat-bridal.png")} alt="${escapeHtml(g.caption || "Bridal gallery look")}" loading="lazy" />
          </div>
        `;
      })
      .join("");
  }

  // ------------------------------------------------------------------
  // 8. Quick Slot Booking Modal (20% UPI QR + Single-Artist Slot Lock)
  // ------------------------------------------------------------------
  const bookingModal = document.getElementById("booking-modal");
  const bookingTitle = document.getElementById("booking-modal-title");
  const bookingMeta = document.getElementById("booking-modal__meta");
  const bookingWidgetRoot = document.getElementById("home-booking-widget-root");
  let activeBookingPackage = null;

  const homeCheckoutCtrl =
    bookingWidgetRoot && window.BridalBookingWidget
      ? window.BridalBookingWidget.createCheckoutController({
          containerEl: bookingWidgetRoot,
          getPackage: () => activeBookingPackage,
          getSettings: () => ({
            booking_settings: siteContent.booking_settings || {},
            venue_options: siteContent.detail_page_meta?.venue_options,
          }),
          onAuthChanged: (user) => {
            window.BridalSessionUI?.applyToDocument(user || null);
            window.BridalBookingWidget?.syncMyBookingsBadge(bagBadge);
          },
          onBooked: () => {
            window.BridalBookingWidget?.syncMyBookingsBadge(bagBadge);
          },
          onOpenMyBookings: () => {
            bookingModal?.classList.remove("is-open");
            window.BridalBookingWidget?.openMyBookingsModal();
          },
        })
      : null;

  document.getElementById("bag-btn")?.addEventListener("click", () => {
    window.BridalBookingWidget?.openMyBookingsModal();
  });
  document.querySelectorAll("[data-open-my-bookings]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      mobileDrawer?.classList.remove("is-open");
      window.BridalBookingWidget?.openMyBookingsModal();
    });
  });
  window.BridalBookingWidget?.syncMyBookingsBadge(bagBadge);

  function bindBookingTriggers(root = document) {
    root.querySelectorAll("[data-open-booking]").forEach((trigger) => {
      if (trigger.dataset.bookingBound === "1") return;
      trigger.dataset.bookingBound = "1";
      trigger.addEventListener("click", () => {
        if (trigger.disabled) return;
        const pkgName = trigger.getAttribute("data-open-booking");
        const price = trigger.getAttribute("data-price") || "";
        const meta = trigger.getAttribute("data-meta") || "";
        let customSlots = null;
        try {
          const raw = trigger.getAttribute("data-slots");
          if (raw) customSlots = JSON.parse(raw);
        } catch {
          customSlots = null;
        }
        const matchedPkg =
          (siteContent.packages || []).find((p) => p.title === pkgName) ||
          (siteContent.marriage_pack &&
          (siteContent.marriage_pack.title === pkgName ||
            pkgName === "Wedding Pack" ||
            pkgName === "Marriage Pack")
            ? {
                id: "marriage-pack",
                title: siteContent.marriage_pack.title || "Wedding Pack",
                price: siteContent.marriage_pack.price || price,
                meta: siteContent.marriage_pack.subtitle || meta,
                duration_minutes: siteContent.marriage_pack.duration_minutes || 240,
                availability: siteContent.marriage_pack.availability || "available",
                slots: siteContent.marriage_pack.slots || ["06:30 AM", "10:00 AM", "03:30 PM"],
              }
            : null);
        if (!customSlots && matchedPkg?.slots?.length) {
          customSlots = matchedPkg.slots;
        }

        activeBookingPackage = {
          id: matchedPkg?.id || "",
          title: matchedPkg?.title || pkgName || "Makeup Look",
          price: matchedPkg?.price || price,
          meta: matchedPkg?.meta || meta || "Doorstep or Venue",
          duration_minutes: matchedPkg?.duration_minutes || "",
          availability: matchedPkg?.availability || "available",
          slots: customSlots || ["06:30 AM", "10:00 AM", "03:30 PM"],
        };

        if (bookingTitle) bookingTitle.textContent = activeBookingPackage.title;
        if (bookingMeta) {
          bookingMeta.textContent = [activeBookingPackage.meta, activeBookingPackage.price]
            .filter(Boolean)
            .join(" · ");
        }
        homeCheckoutCtrl?.resetAndRefresh();
        bookingModal?.classList.add("is-open");
      });
    });
  }

  document.getElementById("close-booking-modal")?.addEventListener("click", () => {
    bookingModal?.classList.remove("is-open");
  });
  bookingModal?.addEventListener("click", (e) => {
    if (e.target === bookingModal) bookingModal.classList.remove("is-open");
  });

  // ------------------------------------------------------------------
  // 9. Newsletter Subscription (Connected to Python + Firebase RTDB)
  // ------------------------------------------------------------------
  const newsletterForm = document.getElementById("newsletter-form");
  const newsletterStatus = document.getElementById("newsletter-status");

  newsletterForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("newsletter-email")?.value.trim();
    if (!email) return;

    newsletterStatus.textContent = "Subscribing...";
    newsletterStatus.style.color = "var(--color-ink-muted)";

    try {
      const res = await fetch(API_BASE + "/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Unable to subscribe.");
      newsletterStatus.textContent = data.message;
      newsletterStatus.style.color = "var(--color-accent-teal)";
      newsletterForm.reset();
    } catch (err) {
      newsletterStatus.textContent = err.message;
      newsletterStatus.style.color = "var(--color-error)";
    }
  });

  // ------------------------------------------------------------------
  // 10. Hydrate All Sections from Live Admin CMS (/api/content)
  // ------------------------------------------------------------------
  async function loadDynamicContent() {
    bindHeroControls();
    bindHotspotInteractions();
    bindBookingTriggers(document);

    try {
      const res = await fetch(API_BASE + "/api/content", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!data.ok || !data.content) throw new Error("Invalid CMS response");

      siteContent = data.content;
      window.BridalSiteSearch?.setContent(siteContent);
      renderHeroSlides(siteContent.hero_slides);
      renderCategories(siteContent.categories);
      renderPackages(activePackageTab);
      renderMarriagePack(siteContent.marriage_pack);
      renderMarquee(siteContent.marquee);
      renderLookbook(siteContent.lookbook_meta, siteContent.lookbook_hotspots);
      renderSplitShowcase(siteContent.split_showcase);
      renderTestimonials(siteContent.testimonials);
      renderJournal(siteContent.journal);
      renderInspiredGallery(siteContent.inspired_gallery);
    } catch {
      hydrateStaticFallbackImages();
      renderPackages(activePackageTab);
      renderMarriagePack(FALLBACK_MARRIAGE_PACK);
    }
  }

  initVerifiedAuthSession();
  loadDynamicContent();
})();
