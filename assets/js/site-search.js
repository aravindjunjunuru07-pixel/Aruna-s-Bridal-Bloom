/* ==========================================================================
   Aruna's Bridal Bloom — Shared Top Search Box & Live CMS Search Drawer
   Searches Packages, Bridal Edit (Split Showcase), Categories, & Journal.
   ========================================================================== */

(function (global) {
  "use strict";

  const API_BASE = global.ABBConfig ? global.ABBConfig.getApiBase() : "";

  const TAB_LABELS = {
    bridal: "Bridal Signature",
    party: "Party & Sangeet",
    airbrush: "HD & Airbrush",
  };

  let cachedContent = null;
  let fetchPromise = null;
  let initialized = false;

  function escapeHtml(str) {
    return String(str ?? "").replace(/[&<>"']/g, (ch) => (
      { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]
    ));
  }

  function resolveAssetUrl(url) {
    if (!url) return "../assets/images/pkg-1.png";
    if ((window.location.protocol === "file:" || API_BASE) && url.startsWith("/assets/")) {
      return ".." + url;
    }
    return url;
  }

  function buildDetailHref(ref, isId = false) {
    return `../package/index.html?${isId ? "id" : "name"}=${encodeURIComponent(ref || "")}`;
  }

  function buildHomeAnchorHref(hash) {
    const isHome = window.location.pathname.includes("/home");
    return isHome ? hash : `../home/index.html${hash}`;
  }

  async function ensureContent() {
    if (cachedContent && Array.isArray(cachedContent.packages)) return cachedContent;
    if (!fetchPromise) {
      fetchPromise = fetch(API_BASE + "/api/content", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.ok && data.content) {
            cachedContent = data.content;
          }
          return cachedContent;
        })
        .catch(() => cachedContent)
        .finally(() => {
          fetchPromise = null;
        });
    }
    return fetchPromise;
  }

  function collectSearchIndex(content) {
    if (!content) return [];
    const items = [];

    (content.packages || []).forEach((p) => {
      const tabName = TAB_LABELS[p.tab] || p.tab || "Package";
      items.push({
        kind: tabName,
        title: p.title || "",
        subtitle: [p.meta, p.price].filter(Boolean).join(" · "),
        searchBlob: [
          p.title,
          tabName,
          p.meta,
          p.price,
          p.description,
          p.finish_notes,
          p.ideal_for,
          Array.isArray(p.inclusions) ? p.inclusions.join(" ") : "",
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase(),
        imgUrl: resolveAssetUrl(p.img_main?.url || "../assets/images/pkg-1.png"),
        href: buildDetailHref(p.id, true),
        unavail: p.availability === "unavailable",
      });
    });

    (content.split_showcase || []).forEach((s) => {
      items.push({
        kind: "The Bridal Edit",
        title: s.title || "",
        subtitle: [s.subtitle, s.price].filter(Boolean).join(" · "),
        searchBlob: [s.title, s.subtitle, s.price, s.description, "bridal edit"].filter(Boolean).join(" ").toLowerCase(),
        imgUrl: resolveAssetUrl(s.thumb_image?.url || s.main_image?.url || "../assets/images/hero-2.png"),
        href: buildDetailHref(s.title || s.id, false),
        unavail: s.availability === "unavailable",
      });
    });

    (content.categories || []).forEach((c) => {
      items.push({
        kind: "Category",
        title: c.title || "",
        subtitle: c.cta_label || "Explore Slots",
        searchBlob: [c.title, c.target, c.cta_label, "category service"].filter(Boolean).join(" ").toLowerCase(),
        imgUrl: resolveAssetUrl(c.image?.url || "../assets/images/cat-bridal.png"),
        href: buildHomeAnchorHref("#packages"),
        unavail: c.availability === "unavailable",
      });
    });

    const mp = content.marriage_pack;
    if (mp && mp.visible !== false) {
      const eventNames = (mp.events || []).map((e) => e.name).filter(Boolean).join(", ");
      items.push({
        kind: "Marriage Pack",
        title: mp.title || "Wedding Pack",
        subtitle: [mp.price || "5-Ceremony Bridal Suite", eventNames].filter(Boolean).join(" · "),
        searchBlob: [
          mp.title,
          "marriage pack wedding pack prewedding pre-wedding shoot haldi engagement main wedding bridal reception",
          mp.subtitle,
          mp.description,
          mp.price,
          ...(mp.events || []).flatMap((e) => [e.name, e.details, e.rate]),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase(),
        imgUrl: resolveAssetUrl(mp.central_image?.url || "../assets/images/cat-bridal.png"),
        href: buildHomeAnchorHref("#marriage-pack"),
        unavail: mp.availability === "unavailable",
      });
    }

    (content.journal || []).forEach((j) => {
      items.push({
        kind: "Bridal Journal",
        title: j.title || "",
        subtitle: j.date || "Editorial Guide",
        searchBlob: [j.title, j.date, "journal guide skin prep"].filter(Boolean).join(" ").toLowerCase(),
        imgUrl: resolveAssetUrl(j.image?.url || "../assets/images/journal-1.png"),
        href: buildHomeAnchorHref("#journal"),
        unavail: false,
      });
    });

    return items;
  }

  function renderPanelMarkup() {
    if (document.getElementById("site-search-backdrop")) return;
    const wrapper = document.createElement("div");
    wrapper.innerHTML = `
      <div id="site-search-backdrop" class="site-search-backdrop" aria-hidden="true">
        <div id="site-search-panel" class="site-search-panel" role="dialog" aria-modal="true" aria-label="Search makeup packages and looks">
          <div class="container-wide">
            <form id="site-search-form" class="site-search-bar" role="search">
              <svg class="site-search-bar__icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
                <circle cx="11" cy="11" r="7"></circle>
                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              </svg>
              <input
                id="site-search-input"
                type="search"
                class="site-search-input"
                placeholder="Search bridal makeup, airbrush, sangeet, trial, prices..."
                autocomplete="off"
                aria-label="Search makeup looks"
              />
              <button type="button" id="site-search-clear" class="site-search-clear" hidden>Clear</button>
              <button type="button" id="site-search-close" class="site-search-close" aria-label="Close search">&times;</button>
            </form>

            <div class="site-search-suggestions" aria-label="Popular searches">
              <span class="site-search-suggestions__label">Popular:</span>
              <button type="button" class="site-search-chip" data-search-chip="Bridal">Bridal</button>
              <button type="button" class="site-search-chip" data-search-chip="Muhurtham">Muhurtham</button>
              <button type="button" class="site-search-chip" data-search-chip="Airbrush">Airbrush</button>
              <button type="button" class="site-search-chip" data-search-chip="Sangeet">Sangeet</button>
              <button type="button" class="site-search-chip" data-search-chip="Trial">Trial</button>
              <button type="button" class="site-search-chip" data-search-chip="Reception">Reception</button>
            </div>

            <div id="site-search-results" class="site-search-results" aria-live="polite"></div>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(wrapper.firstElementChild);
  }

  function renderResults(query) {
    const resultsEl = document.getElementById("site-search-results");
    const clearBtn = document.getElementById("site-search-clear");
    if (!resultsEl) return;

    const q = String(query || "").trim();
    if (clearBtn) clearBtn.hidden = !q;

    if (!cachedContent) {
      resultsEl.innerHTML = `<div class="site-search-status">Loading makeup catalog...</div>`;
      return;
    }

    const index = collectSearchIndex(cachedContent);
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    const matches = terms.length
      ? index.filter((item) => terms.every((t) => item.searchBlob.includes(t)))
      : index.slice(0, 6);

    if (!matches.length) {
      resultsEl.innerHTML = `
        <div class="site-search-empty">
          No makeup looks matched <strong>"${escapeHtml(q)}"</strong>. Try searching "Bridal", "Airbrush", "Sangeet", or
          <a href="${buildHomeAnchorHref("#packages")}" class="site-search-empty__link">browse all packages</a>.
        </div>
      `;
      return;
    }

    const shown = matches.slice(0, 8);
    resultsEl.innerHTML = `
      <div class="site-search-meta">${terms.length ? `${matches.length} matching result${matches.length === 1 ? "" : "s"}` : "Featured Makeup Looks"}</div>
      <div class="site-search-grid">
        ${shown
          .map(
            (m) => `
              <a href="${escapeHtml(m.href)}" class="site-search-item">
                <img src="${escapeHtml(m.imgUrl)}" alt="" class="site-search-item__thumb" loading="lazy" />
                <div class="site-search-item__info">
                  <div class="site-search-item__kind">${escapeHtml(m.kind)}${m.unavail ? " · Booked Out" : ""}</div>
                  <div class="site-search-item__title">${escapeHtml(m.title)}</div>
                  ${m.subtitle ? `<div class="site-search-item__sub">${escapeHtml(m.subtitle)}</div>` : ""}
                </div>
                <span class="site-search-item__arrow" aria-hidden="true">&#8594;</span>
              </a>
            `
          )
          .join("")}
      </div>
    `;
  }

  function syncTopOffset() {
    const header = document.getElementById("site-header");
    const panel = document.getElementById("site-search-panel");
    if (header && panel) {
      const h = Math.round(header.getBoundingClientRect().height || 68);
      panel.style.marginTop = h + "px";
    }
  }

  async function openSearch(initialQuery = "") {
    renderPanelMarkup();
    syncTopOffset();
    const backdrop = document.getElementById("site-search-backdrop");
    const input = document.getElementById("site-search-input");
    const header = document.getElementById("site-header");
    const drawer = document.getElementById("mobile-nav-drawer");

    drawer?.classList.remove("is-open");
    header?.classList.add("is-search-open");
    backdrop?.classList.add("is-open");
    backdrop?.setAttribute("aria-hidden", "false");

    if (input) {
      if (initialQuery) input.value = initialQuery;
      setTimeout(() => input.focus(), 40);
    }

    renderResults(input?.value || "");
    if (!cachedContent) {
      await ensureContent();
      renderResults(input?.value || "");
    }
  }

  function closeSearch() {
    const backdrop = document.getElementById("site-search-backdrop");
    const header = document.getElementById("site-header");
    backdrop?.classList.remove("is-open");
    backdrop?.setAttribute("aria-hidden", "true");
    header?.classList.remove("is-search-open");
  }

  function init() {
    if (initialized) return;
    initialized = true;
    renderPanelMarkup();

    const triggerBtn = document.getElementById("header-search-btn");
    const drawerBtn = document.getElementById("drawer-search-btn");
    const backdrop = document.getElementById("site-search-backdrop");
    const form = document.getElementById("site-search-form");
    const input = document.getElementById("site-search-input");
    const clearBtn = document.getElementById("site-search-clear");
    const closeBtn = document.getElementById("site-search-close");

    triggerBtn?.addEventListener("click", () => {
      if (backdrop?.classList.contains("is-open")) {
        closeSearch();
      } else {
        openSearch();
      }
    });

    drawerBtn?.addEventListener("click", () => openSearch());

    backdrop?.addEventListener("click", (e) => {
      if (e.target === backdrop) closeSearch();
    });
    closeBtn?.addEventListener("click", closeSearch);

    clearBtn?.addEventListener("click", () => {
      if (!input) return;
      input.value = "";
      renderResults("");
      input.focus();
    });

    input?.addEventListener("input", () => {
      renderResults(input.value);
    });

    form?.addEventListener("submit", (e) => {
      e.preventDefault();
      const firstLink = document.querySelector("#site-search-results .site-search-item");
      if (firstLink) {
        window.location.href = firstLink.getAttribute("href");
      }
    });

    document.querySelectorAll("[data-search-chip]").forEach((chip) => {
      chip.addEventListener("click", () => {
        if (!input) return;
        input.value = chip.getAttribute("data-search-chip") || "";
        renderResults(input.value);
        input.focus();
      });
    });

    document.querySelectorAll("#site-search-results").forEach((resBox) => {
      resBox.addEventListener("click", (e) => {
        const link = e.target.closest("a.site-search-item");
        if (link && link.getAttribute("href")?.startsWith("#")) {
          closeSearch();
        }
      });
    });

    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && backdrop?.classList.contains("is-open")) {
        closeSearch();
      } else if (
        e.key === "/" &&
        !e.ctrlKey &&
        !e.metaKey &&
        !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)
      ) {
        e.preventDefault();
        openSearch();
      }
    });

    window.addEventListener("resize", () => {
      if (backdrop?.classList.contains("is-open")) syncTopOffset();
    });
  }

  document.addEventListener("DOMContentLoaded", init);
  if (document.readyState !== "loading") init();

  global.BridalSiteSearch = {
    open: openSearch,
    close: closeSearch,
    setContent: (content) => {
      if (content && typeof content === "object") {
        cachedContent = content;
        if (document.getElementById("site-search-backdrop")?.classList.contains("is-open")) {
          const input = document.getElementById("site-search-input");
          renderResults(input?.value || "");
        }
      }
    },
  };
})(window);
