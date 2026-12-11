/* ==========================================================================
   Aruna's Bridal Bloom — Makeup Detail Page Logic
   Multi-image gallery, inclusions, ratings & reviews, and slot booking
   ========================================================================== */

(function () {
  "use strict";

  const API_BASE = window.ABBConfig ? window.ABBConfig.getApiBase() : "";

  const TAB_LABELS = {
    bridal: "Bridal Signature",
    party: "Party & Sangeet",
    airbrush: "HD & Airbrush",
  };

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

  function formatDate(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString("en-IN", { year: "numeric", month: "long", day: "numeric" });
  }

  // Mobile Menu Drawer
  const mobileDrawer = document.getElementById("mobile-nav-drawer");
  document.getElementById("mobile-menu-open")?.addEventListener("click", () =>
    mobileDrawer?.classList.add("is-open")
  );
  document.getElementById("mobile-menu-close")?.addEventListener("click", () =>
    mobileDrawer?.classList.remove("is-open")
  );
  mobileDrawer?.addEventListener("click", (e) => {
    if (e.target === mobileDrawer) mobileDrawer.classList.remove("is-open");
  });

  // Verified Auth Session Pill (delegates to BridalSessionUI)
  let currentUser = null;
  window.addEventListener("abb:session-updated", (e) => {
    currentUser = e.detail?.user || null;
  });

  let savedCount = 0;
  const savedBadge = document.getElementById("saved-count");
  const bagBadge = document.getElementById("bag-count");

  let activePkg = null;
  let activeDetailMeta = {};
  let activeBookingSettings = {};
  let galleryUrls = [];
  let galleryIdx = 0;
  let selectedStars = 5;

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

  function renderGallery() {
    const mainImg = document.getElementById("detail-main-img");
    const thumbsEl = document.getElementById("detail-thumbs");
    const prevBtn = document.getElementById("gallery-prev");
    const nextBtn = document.getElementById("gallery-next");

    if (!galleryUrls.length) return;
    galleryIdx = (galleryIdx + galleryUrls.length) % galleryUrls.length;
    mainImg.src = galleryUrls[galleryIdx];

    const showArrows = galleryUrls.length > 1;
    if (prevBtn) prevBtn.hidden = !showArrows;
    if (nextBtn) nextBtn.hidden = !showArrows;

    thumbsEl.innerHTML = galleryUrls
      .map((url, idx) => `
        <button type="button" class="detail-thumb-btn ${idx === galleryIdx ? "is-active" : ""}" data-thumb-idx="${idx}" aria-label="View image ${idx + 1}">
          <img src="${escapeHtml(url)}" alt="" />
        </button>
      `)
      .join("");

    thumbsEl.querySelectorAll("[data-thumb-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        galleryIdx = Number(btn.getAttribute("data-thumb-idx") || 0);
        renderGallery();
      });
    });
  }

  document.getElementById("gallery-prev")?.addEventListener("click", () => {
    galleryIdx -= 1;
    renderGallery();
  });
  document.getElementById("gallery-next")?.addEventListener("click", () => {
    galleryIdx += 1;
    renderGallery();
  });

  function renderRatingSummary(summary) {
    const avg = Number(summary?.average ?? 5).toFixed(1);
    const count = Number(summary?.count ?? 0);
    const fullStars = Math.max(1, Math.min(5, Math.round(Number(summary?.average ?? 5))));
    const starsStr = "★".repeat(fullStars) + "☆".repeat(5 - fullStars);

    document.getElementById("detail-stars-inline").textContent = starsStr;
    document.getElementById("detail-rating-text").textContent = `${avg} (${count} Review${count === 1 ? "" : "s"})`;
    document.getElementById("summary-avg").textContent = avg;
    document.getElementById("summary-stars").textContent = starsStr;
    document.getElementById("summary-count").textContent = `Based on ${count} verified client review${count === 1 ? "" : "s"}`;

    const breakdown = summary?.breakdown || {};
    const barsEl = document.getElementById("rating-bars");
    barsEl.innerHTML = [5, 4, 3, 2, 1]
      .map((star) => {
        const n = Number(breakdown[String(star)] || 0);
        const pct = count ? Math.round((n / count) * 100) : 0;
        return `
          <div class="rating-bar-row">
            <span>${star} ★</span>
            <div class="rating-bar-track"><div class="rating-bar-fill" style="width:${pct}%;"></div></div>
            <span style="text-align:right;color:var(--color-ink-muted);">${n}</span>
          </div>
        `;
      })
      .join("");
  }

  function renderReviewsList(reviews) {
    const listEl = document.getElementById("reviews-list");
    if (!reviews || !reviews.length) {
      listEl.innerHTML = `<div class="review-card"><p style="margin:0;">No reviews yet. Be the first bride to review this look!</p></div>`;
      return;
    }

    listEl.innerHTML = reviews
      .map((r) => {
        const stars = Math.max(1, Math.min(5, Number(r.stars || 5)));
        const starsText = "★".repeat(stars) + "☆".repeat(5 - stars);
        const dateStr = formatDate(r.created_at);
        return `
          <article class="review-card">
            <div class="review-card__top">
              <div class="review-card__stars" aria-label="${stars} out of 5 stars">${starsText}</div>
              ${dateStr ? `<span class="review-card__date">${escapeHtml(dateStr)}</span>` : ""}
            </div>
            <h3 class="review-card__title">${escapeHtml(r.headline)}</h3>
            <p class="review-card__quote">${escapeHtml(r.quote)}</p>
            <div class="review-card__footer">
              <div>
                <span class="review-card__author">${escapeHtml(r.author)}</span>
                ${r.location ? `<span style="color:var(--color-ink-muted);"> &middot; ${escapeHtml(r.location)}</span>` : ""}
              </div>
              ${r.skin_tone ? `<span class="review-card__tone">${escapeHtml(r.skin_tone)}</span>` : ""}
            </div>
          </article>
        `;
      })
      .join("");
  }

  function renderRelatedPackages(related) {
    const grid = document.getElementById("related-grid");
    const section = document.getElementById("related-section");
    if (!grid || !related || !related.length) {
      if (section) section.style.display = "none";
      return;
    }

    grid.innerHTML = related
      .map((item) => {
        const mainUrl = resolveAssetUrl(item.img_main?.url || "../assets/images/pkg-1.png");
        const altUrl = resolveAssetUrl(item.img_alt?.url || "") || mainUrl;
        const detailHref = `./index.html?id=${encodeURIComponent(item.id)}`;
        const isUnavail = item.availability === "unavailable";
        const badgeText = isUnavail ? "BOOKED OUT" : (item.badge || (item.availability === "limited" ? "LIMITED" : ""));

        return `
          <article class="package-card ${isUnavail ? "is-unavailable" : ""}">
            <a href="${detailHref}" class="package-card__media" style="display:block;">
              <img src="${escapeHtml(mainUrl)}" alt="${escapeHtml(item.title)}" class="package-card__img-main" loading="lazy" />
              <img src="${escapeHtml(altUrl)}" alt="" class="package-card__img-alt" loading="lazy" />
              ${badgeText ? `<span class="package-badge">${escapeHtml(badgeText)}</span>` : ""}
              ${item.ticker ? `<div class="package-ticker">⚡ ${escapeHtml(item.ticker)}</div>` : ""}
            </a>
            <div class="package-card__meta">${escapeHtml(item.meta || "")}</div>
            <h3 class="package-card__title"><a href="${detailHref}">${escapeHtml(item.title)}</a></h3>
            <div class="package-card__price-row">
              <span>${escapeHtml(item.price || "")}</span>
              <a href="${detailHref}" class="package-card__book-link">View Details</a>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function applyDetailPageMeta(dp) {
    if (!dp) return;
    const incHead = document.getElementById("detail-inclusions-heading");
    if (incHead && dp.inclusions_heading) incHead.textContent = dp.inclusions_heading;

    const noteEl = document.getElementById("detail-booking-note");
    if (noteEl) noteEl.textContent = dp.booking_note || "";

    const revEyebrow = document.getElementById("detail-reviews-eyebrow");
    if (revEyebrow && dp.reviews_eyebrow) revEyebrow.textContent = dp.reviews_eyebrow;

    const revHead = document.getElementById("detail-reviews-heading");
    if (revHead && dp.reviews_heading) revHead.textContent = dp.reviews_heading;

    const relHead = document.getElementById("detail-related-heading");
    if (relHead && dp.related_heading) relHead.textContent = dp.related_heading;

    const writeBtn = document.getElementById("toggle-review-form-btn");
    const writeForm = document.getElementById("write-review-form");
    const allowReviews = dp.allow_reviews !== false;
    if (writeBtn) writeBtn.hidden = !allowReviews;
    if (writeForm && !allowReviews) writeForm.hidden = true;
  }

  function populatePackage(data) {
    const pkg = data.package;
    const dp = data.detail_page_meta || {};
    activeDetailMeta = dp;
    activeBookingSettings = data.booking_settings || {};
    applyDetailPageMeta(dp);
    activePkg = pkg;
    document.title = `${pkg.title} — Aruna's Bridal Bloom`;

    const tabLabel = TAB_LABELS[pkg.tab] || "Makeup Looks";
    document.getElementById("bc-category").textContent = tabLabel;
    document.getElementById("bc-title").textContent = pkg.title;
    document.getElementById("detail-category-tag").textContent = tabLabel.toUpperCase();
    document.getElementById("detail-title").textContent = pkg.title;
    document.getElementById("detail-price").textContent = pkg.price || "";

    const origEl = document.getElementById("detail-orig-price");
    if (pkg.original_price) {
      origEl.textContent = pkg.original_price;
      origEl.hidden = false;
    } else {
      origEl.hidden = true;
    }

    const avail = pkg.availability || "available";
    const availEl = document.getElementById("detail-avail-badge");
    if (avail === "unavailable") {
      availEl.textContent = "Booked Out";
      availEl.className = "avail-pill avail-pill--unavailable";
    } else if (avail === "limited") {
      availEl.textContent = "Limited Slots";
      availEl.className = "avail-pill avail-pill--limited";
    } else {
      availEl.textContent = "Slots Available";
      availEl.className = "avail-pill avail-pill--available";
    }

    const badgeEl = document.getElementById("detail-badge");
    if (avail === "unavailable" || pkg.badge) {
      badgeEl.textContent = avail === "unavailable" ? "BOOKED OUT" : pkg.badge;
      badgeEl.hidden = false;
    } else {
      badgeEl.hidden = true;
    }

    const tickerEl = document.getElementById("detail-ticker");
    if (pkg.ticker) {
      tickerEl.textContent = `⚡ ${pkg.ticker}`;
      tickerEl.hidden = false;
    } else {
      tickerEl.hidden = true;
    }

    document.getElementById("detail-meta-bar").textContent = pkg.meta || "Doorstep Bridal or Venue Session";
    document.getElementById("detail-description").textContent =
      pkg.description ||
      "Bespoke bridal and occasion makeup tailored to your skin undertone, outfit palette, and lighting.";

    const finishEl = document.getElementById("detail-finish");
    const idealEl = document.getElementById("detail-ideal");
    finishEl.textContent = pkg.finish_notes || "Luminous HD finish · Sweat & humidity resistant";
    idealEl.textContent = pkg.ideal_for || "All skin undertones · Doorstep home or venue appointments";

    const inclusions = Array.isArray(pkg.inclusions) && pkg.inclusions.length
      ? pkg.inclusions
      : ["Skin prep & hydration", "Undertone-matched complexion", "Eye artistry & lashes", "Hairstyling & draping"];
    document.getElementById("detail-inclusions").innerHTML = inclusions
      .map((inc) => `<li>${escapeHtml(inc)}</li>`)
      .join("");

    // Gallery images
    galleryUrls = (pkg.all_images || [])
      .map((img) => resolveAssetUrl(img.url))
      .filter(Boolean);
    if (!galleryUrls.length) galleryUrls = [resolveAssetUrl("../assets/images/pkg-1.png")];
    galleryIdx = 0;
    renderGallery();

    // Shared 20% Advance UPI QR Booking Widget
    const widgetRoot = document.getElementById("detail-booking-widget-root");
    if (widgetRoot && window.BridalBookingWidget) {
      const detailCheckoutCtrl = window.BridalBookingWidget.createCheckoutController({
        containerEl: widgetRoot,
        getPackage: () => activePkg,
        getSettings: () => ({
          booking_settings: activeBookingSettings,
          venue_options: activeDetailMeta.venue_options,
        }),
        onAuthChanged: (user) => {
          window.BridalSessionUI?.applyToDocument(user || null);
          window.BridalBookingWidget?.syncMyBookingsBadge(bagBadge);
        },
        onBooked: () => {
          window.BridalBookingWidget?.syncMyBookingsBadge(bagBadge);
        },
        onOpenMyBookings: () => {
          window.BridalBookingWidget?.openMyBookingsModal();
        },
      });
      detailCheckoutCtrl.resetAndRefresh();
    }

    renderRatingSummary(data.rating_summary);
    renderReviewsList(data.reviews);
    renderRelatedPackages(data.related);
  }

  // Save Look Button
  document.getElementById("detail-save-btn")?.addEventListener("click", (e) => {
    savedCount += 1;
    if (savedBadge) savedBadge.textContent = String(savedCount);
    e.currentTarget.textContent = "♥ Saved";
  });

  // Write Review Form & Interactive Star Picker
  const reviewForm = document.getElementById("write-review-form");
  const toggleReviewBtn = document.getElementById("toggle-review-form-btn");
  toggleReviewBtn?.addEventListener("click", () => {
    reviewForm.hidden = !reviewForm.hidden;
    if (!reviewForm.hidden && currentUser) {
      const authorEl = document.getElementById("rev-author");
      if (authorEl && !authorEl.value) {
        authorEl.value = `${currentUser.first_name || ""} ${currentUser.last_name || ""}`.trim();
      }
      const skinEl = document.getElementById("rev-skin");
      if (skinEl && !skinEl.value && currentUser.skin_tone) {
        skinEl.value = currentUser.skin_tone;
      }
    }
  });
  document.getElementById("cancel-review-btn")?.addEventListener("click", () => {
    reviewForm.hidden = true;
  });

  document.querySelectorAll("#rev-star-picker .star-pick-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      selectedStars = Number(btn.getAttribute("data-star") || 5);
      document.querySelectorAll("#rev-star-picker .star-pick-btn").forEach((b) => {
        b.classList.toggle("is-on", Number(b.getAttribute("data-star")) <= selectedStars);
      });
    });
  });

  reviewForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!activePkg) return;
    const statusEl = document.getElementById("rev-form-status");
    const submitBtn = document.getElementById("submit-review-btn");

    statusEl.style.color = "var(--color-ink-muted)";
    statusEl.textContent = "Submitting your review...";
    submitBtn.disabled = true;

    try {
      const token = localStorage.getItem("abb_token");
      const headers = { "Content-Type": "application/json" };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(`${API_BASE}/api/packages/${encodeURIComponent(activePkg.id)}/reviews`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          author: document.getElementById("rev-author").value.trim(),
          location: document.getElementById("rev-location").value.trim() || "Verified Client",
          skin_tone: document.getElementById("rev-skin").value.trim(),
          stars: selectedStars,
          headline: document.getElementById("rev-headline").value.trim(),
          quote: document.getElementById("rev-quote").value.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Unable to post review.");

      renderRatingSummary(data.rating_summary);
      renderReviewsList(data.reviews);
      reviewForm.reset();
      reviewForm.hidden = true;
      statusEl.textContent = "";
    } catch (err) {
      statusEl.style.color = "var(--color-error)";
      statusEl.textContent = err.message;
    } finally {
      submitBtn.disabled = false;
    }
  });

  // Load Makeup Detail on Startup
  async function initDetailPage() {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("id") || params.get("name") || "pkg-bridal-1";

    try {
      const res = await fetch(`${API_BASE}/api/packages/${encodeURIComponent(ref)}`);
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Makeup look not found.");
      populatePackage(data);
    } catch (err) {
      document.getElementById("detail-hero-grid").hidden = true;
      document.getElementById("reviews").hidden = true;
      document.getElementById("related-section").hidden = true;
      document.getElementById("detail-error-msg").textContent = err.message;
      document.getElementById("detail-error-box").hidden = false;
    }
  }

  window.BridalSessionUI?.verifySession().then(() => {
    window.BridalBookingWidget?.syncMyBookingsBadge(bagBadge);
  });
  initDetailPage();
})();
