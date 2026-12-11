/* ==========================================================================
   Aruna's Bridal Bloom — Shared 20% Advance QR Booking & My Bookings Widget
   Reused across Homepage Modal & Dedicated /package/ Detail Page
   ========================================================================== */

(function (global) {
  "use strict";

  const API_BASE = global.ABBConfig ? global.ABBConfig.getApiBase() : "";

  const STATUS_LABELS = {
    pending_verification: "Pending Verification",
    processing: "Payment Processing",
    confirmed: "Confirmed (20% Paid)",
    completed: "Completed (80% Settled)",
    failed: "Payment Failed / Rejected",
    cancelled: "Cancelled",
    requested: "Pending Verification",
  };

  const STATUS_CLASS = {
    pending_verification: "booking-status-pill--pending",
    processing: "booking-status-pill--processing",
    confirmed: "booking-status-pill--confirmed",
    completed: "booking-status-pill--completed",
    failed: "booking-status-pill--failed",
    cancelled: "booking-status-pill--cancelled",
    requested: "booking-status-pill--pending",
  };

  function escapeHtml(str) {
    return String(str ?? "").replace(/[&<>"']/g, (ch) => (
      { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]
    ));
  }

  function resolveAssetUrl(url) {
    if (!url) return "";
    if ((window.location.protocol === "file:" || API_BASE) && url.startsWith("/assets/")) {
      return ".." + url;
    }
    return url;
  }

  function parsePriceRupees(val) {
    if (typeof val === "number" && !Number.isNaN(val)) return Math.max(0, Math.round(val));
    const cleaned = String(val ?? "").replace(/,/g, "");
    const m = cleaned.match(/(\d+(?:\.\d+)?)/);
    return m ? Math.max(0, Math.round(Number(m[1]))) : 0;
  }

  function formatRupees(amount) {
    const val = parsePriceRupees(amount);
    const s = String(val);
    if (s.length <= 3) return `₹${s}`;
    const last3 = s.slice(-3);
    const rest = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
    return `₹${rest},${last3}`;
  }

  function computeBreakdown(priceStr, advancePercent = 20, testOverrideAmount = 0) {
    const pct = Math.max(1, Math.min(100, Number(advancePercent || 20)));
    const total = parsePriceRupees(priceStr);
    const override = Math.max(0, Math.round(Number(testOverrideAmount || 0)));
    if (override > 0) {
      const advance = total > 0 ? Math.min(total, override) : override;
      const balance = Math.max(0, total - advance);
      return { total, advance, balance, pct, balancePct: Math.max(0, 100 - pct), isTestOverride: true };
    }
    const advance = total > 0 ? Math.round((total * pct) / 100) : 0;
    const balance = Math.max(0, total - advance);
    return { total, advance, balance, pct, balancePct: Math.max(0, 100 - pct), isTestOverride: false };
  }

  function isValidUpiId(upi) {
    return /^[A-Za-z0-9._\-]{2,64}@[A-Za-z0-9]{2,64}$/.test(String(upi || "").trim());
  }

  function sanitizeUpiText(str, fallback = "", maxLen = 50) {
    const cleaned = String(str || "")
      .replace(/['"]/g, "")
      .replace(/[^A-Za-z0-9 .\-]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return (cleaned || fallback).slice(0, maxLen).trim();
  }

  function buildUpiIntentUrl(settings, amount, note) {
    const pa = String(settings?.upi_id || "arunabloom@upi").trim();
    if (!isValidUpiId(pa)) return "#";
    const pn = encodeURIComponent(sanitizeUpiText(settings?.upi_name, "Arunas Bridal Bloom", 50));
    const tn = encodeURIComponent(sanitizeUpiText(note, "Advance Bridal Makeup", 50));
    const amtNum = Math.max(0, Number(amount || 0));
    const parts = [`pa=${encodeURIComponent(pa).replace(/%40/g, "@")}`, `pn=${pn}`, "cu=INR"];
    if (amtNum > 0) parts.push(`am=${amtNum.toFixed(2)}`);
    if (tn) parts.push(`tn=${tn}`);
    return `upi://pay?${parts.join("&")}`;
  }

  function isValidImageUrl(url) {
    const u = String(url || "").trim();
    if (!u) return false;
    return /^(https?:\/\/|\/assets\/|\.\.\/assets\/|data:image\/)/i.test(u);
  }

  function formatDateTime(iso) {
    const raw = String(iso || "").trim();
    if (!raw) return "";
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

  function getQrSource(settings, amount, note, pkg = null) {
    const qs = new URLSearchParams({
      amount: String(Math.max(0, Math.round(Number(amount || 0)))),
      note: sanitizeUpiText(note, "Advance Bridal Makeup", 50),
    });
    if (pkg?.id) qs.set("package_id", String(pkg.id).trim());
    else if (pkg?.title) qs.set("package_name", String(pkg.title).trim());
    const autoSrc = `${API_BASE}/api/bookings/qr.svg?${qs.toString()}`;

    const customUrl = settings?.qr_image?.url;
    if (isValidImageUrl(customUrl)) {
      return { src: resolveAssetUrl(customUrl), fallbackSrc: autoSrc, isUploaded: true };
    }
    return { src: autoSrc, fallbackSrc: "", isUploaded: false };
  }

  function clearSession() {
    localStorage.removeItem("abb_token");
    localStorage.removeItem("abb_user");
  }

  function getSession() {
    const token = localStorage.getItem("abb_token");
    const rawUser = localStorage.getItem("abb_user");
    if (!token || !rawUser) return { token: null, user: null };
    try {
      const parsed = JSON.parse(rawUser);
      if (!parsed || typeof parsed !== "object" || !parsed.email) {
        clearSession();
        return { token: null, user: null };
      }
      return { token, user: parsed };
    } catch {
      clearSession();
      return { token: null, user: null };
    }
  }

  async function verifySessionWithServer() {
    if (global.BridalSessionUI?.verifySession) {
      return await global.BridalSessionUI.verifySession();
    }
    const { token } = getSession();
    if (!token) return null;
    try {
      const res = await fetch(`${API_BASE}/api/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        clearSession();
        return null;
      }
      const data = await res.json().catch(() => ({}));
      if (data?.ok && data.user) {
        localStorage.setItem("abb_user", JSON.stringify(data.user));
        return data.user;
      }
      clearSession();
      return null;
    } catch {
      return getSession().user;
    }
  }

  async function fetchAvailability(dateStr, pkgId, pkgName, durationMinutes) {
    const params = new URLSearchParams({ date: dateStr });
    if (pkgId) params.set("package_id", pkgId);
    if (pkgName) params.set("package_name", pkgName);
    if (durationMinutes) params.set("duration_minutes", String(durationMinutes));
    try {
      const res = await fetch(`${API_BASE}/api/bookings/availability?${params.toString()}`);
      const data = await res.json();
      if (res.ok && data.ok) return data;
    } catch {
      // Offline fallback
    }
    return { ok: false, slot_states: {}, buffer_minutes: 10, booked_intervals: [] };
  }

  function createCheckoutController(config) {
    const {
      containerEl,
      getPackage,
      getSettings,
      onAuthChanged,
      onBooked,
      onOpenMyBookings,
    } = config;

    let step = "slot"; // "slot" | "pay" | "receipt"
    let chosenDate = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    let chosenVenue = "At Your Home / Doorstep";
    let selectedSlot = "";
    let availabilityData = null;
    let lastReceipt = null;
    let clientPhoneDraft = "";
    let txnIdDraft = "";
    let notesDraft = "";

    function getVenuesList() {
      const settings = getSettings?.() || {};
      const opts = settings.venue_options;
      if (Array.isArray(opts) && opts.length) return opts;
      return ["At Your Home / Doorstep", "At Your Wedding / Event Venue"];
    }

    function getBookingSettings() {
      const s = getSettings?.() || {};
      return s.booking_settings || s || {};
    }

    function renderSlotPillsHtml(slots, slotStates) {
      const list = Array.isArray(slots) && slots.length ? slots : ["06:30 AM", "10:00 AM", "03:30 PM"];
      const availSlots = list.filter((s) => slotStates?.[s]?.available !== false);
      if (!selectedSlot || !list.includes(selectedSlot) || slotStates?.[selectedSlot]?.available === false) {
        selectedSlot = availSlots[0] || "";
      }
      return list
        .map((slot) => {
          const st = slotStates?.[slot];
          const isAvail = !st || st.available !== false;
          const isSelected = isAvail && selectedSlot === slot;
          const subLabel = !isAvail
            ? st.reason || "Booked"
            : st?.end_time
            ? `Ends ${st.end_time}`
            : "";
          return `
            <button
              type="button"
              class="slot-pill ${isSelected ? "is-selected" : ""} ${!isAvail ? "slot-pill--unavailable" : ""}"
              data-slot="${escapeHtml(slot)}"
              ${!isAvail ? "disabled" : ""}
              title="${!isAvail && st?.blocked_by ? `Conflicts with ${escapeHtml(st.blocked_by)}` : escapeHtml(slot)}"
            >
              <span>${escapeHtml(slot)}</span>
              ${subLabel ? `<span class="slot-pill-sub">${escapeHtml(subLabel)}</span>` : ""}
            </button>
          `;
        })
        .join("");
    }

    async function refreshAvailability() {
      const pkg = getPackage();
      if (!pkg || !chosenDate) return;
      availabilityData = await fetchAvailability(
        chosenDate,
        pkg.id || "",
        pkg.title || "",
        pkg.duration_minutes || ""
      );
      if (step === "slot") render();
    }

    function render() {
      const pkg = getPackage();
      if (!pkg || !containerEl) return;

      const bs = getBookingSettings();
      const advPct = Number(bs.advance_percent || 20);
      const bufMins = Number(bs.buffer_minutes ?? 10);
      const testOverrideAmt = Number(bs.test_qr_amount || 0);
      const breakdown = computeBreakdown(pkg.price, advPct, testOverrideAmt);
      const slots = Array.isArray(pkg.slots) && pkg.slots.length ? pkg.slots : ["06:30 AM", "10:00 AM", "03:30 PM"];
      const slotStates = availabilityData?.slot_states || {};
      const venues = getVenuesList();
      if (!venues.includes(chosenVenue)) chosenVenue = venues[0];

      const { token, user } = getSession();
      if (!clientPhoneDraft && user?.mobile) clientPhoneDraft = user.mobile;

      const isUnavailablePkg = pkg.availability === "unavailable";
      const minDate = new Date().toISOString().slice(0, 10);

      if (step === "receipt" && lastReceipt) {
        const bk = lastReceipt;
        containerEl.innerHTML = `
          <div class="booking-receipt-card">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
              <span class="my-booking-ref">Ref: ${escapeHtml(bk.booking_ref || bk.id)}</span>
              <span class="booking-status-pill booking-status-pill--pending">Pending Admin Verification</span>
            </div>
            <h3 class="booking-receipt-title">${escapeHtml(bk.package_name)}</h3>
            <div style="font-size:14px;color:var(--color-ink-primary);">
              <div><strong>Date &amp; Slot:</strong> ${escapeHtml(bk.date)} &middot; ${escapeHtml(bk.time_slot)}${bk.end_time ? ` &ndash; ${escapeHtml(bk.end_time)}` : ""}</div>
              <div><strong>Venue:</strong> ${escapeHtml(bk.venue)}</div>
              <div><strong>20% Advance Sent:</strong> ${formatRupees(bk.advance_amount)} &middot; <strong>UTR/ID:</strong> <code>${escapeHtml(bk.transaction_id)}</code></div>
              <div><strong>80% Remaining Offline:</strong> ${formatRupees(bk.balance_amount)}</div>
            </div>
            <p style="margin:0;font-size:13px;color:var(--color-ink-muted);">
              Your slot is held now while Admin verifies your Transaction ID. You can check status updates anytime under <strong>My Bookings</strong>.
            </p>
            <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:4px;">
              <button type="button" class="btn btn-primary" data-bw-action="open-my-bookings">View My Bookings</button>
              <a href="../profile/index.html#bookings" class="btn btn-outline-dark">Open Profile Tracker &rarr;</a>
              <button type="button" class="btn btn-outline-dark" data-bw-action="book-another">Book Another Date</button>
            </div>
          </div>
        `;
        bindHandlers();
        return;
      }

      if (step === "pay") {
        const upiNote = `${pkg.title} ${chosenDate}`.slice(0, 50);
        const upiUrl = buildUpiIntentUrl(bs, breakdown.advance, upiNote);
        const qrInfo = getQrSource(bs, breakdown.advance, upiNote, pkg);
        const nonRefText =
          bs.non_refundable_note ||
          `${breakdown.pct}% online advance via UPI is strictly non-refundable. Remaining ${breakdown.balancePct}% balance is payable offline.`;
        const nextUrl = encodeURIComponent(window.location.pathname + window.location.search);

        containerEl.innerHTML = `
          <div class="booking-step-panel">
            <button type="button" class="booking-back-link" data-bw-action="back-to-slot">&larr; Change Date / Time (${escapeHtml(chosenDate)} &middot; ${escapeHtml(selectedSlot)})</button>

            <div class="booking-breakdown-card">
              <div class="booking-breakdown-row">
                <span>Package Total (${escapeHtml(pkg.title)})</span>
                <strong>${breakdown.total > 0 ? formatRupees(breakdown.total) : escapeHtml(pkg.price || "Custom")}</strong>
              </div>
              <div class="booking-breakdown-row booking-breakdown-row--highlight">
                <span>${breakdown.isTestOverride ? "Testing QR Amount (Override)" : `${breakdown.pct}% Advance Payable Now (UPI)`}</span>
                <strong>${formatRupees(breakdown.advance)}</strong>
              </div>
              <div class="booking-breakdown-row">
                <span>${breakdown.balancePct}% Remaining Offline Balance</span>
                <span>${formatRupees(breakdown.balance)} (Doorstep / Event)</span>
              </div>
            </div>

            ${!token || !user ? `
              <div class="booking-auth-gate">
                <div class="booking-auth-gate__head">
                  <span class="booking-auth-gate__title">Registered Account Required</span>
                  <span class="booking-status-pill booking-status-pill--pending">No Guest Bookings</span>
                </div>
                <p style="margin:0;font-size:13px;color:var(--color-ink-muted);">
                  Guest bookings are not permitted. Please sign in or create a Beauty Profile with your Date of Birth &amp; Mobile to unlock the 20% UPI QR payment and track Admin confirmation.
                </p>
                <div class="detail-booking-row">
                  <div>
                    <label class="form-label" for="bw-login-email">Email</label>
                    <input id="bw-login-email" type="email" class="form-input" placeholder="bride@example.com" />
                  </div>
                  <div>
                    <label class="form-label" for="bw-login-password">Password</label>
                    <input id="bw-login-password" type="password" class="form-input" placeholder="Password" />
                  </div>
                </div>
                <div id="bw-auth-error" style="font-size:13px;color:var(--color-error);"></div>
                <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
                  <button type="button" class="btn btn-primary" data-bw-action="inline-login">Sign In &amp; Unlock QR</button>
                  <a href="../authentication/register.html?next=${nextUrl}" class="btn btn-outline-dark">Create Account</a>
                  <a href="../authentication/login.html?next=${nextUrl}" style="font-size:12px;color:var(--color-ink-muted);text-decoration:underline;">Full Sign In / Reset Password</a>
                </div>
              </div>
            ` : `
              <div class="booking-qr-card">
                <div class="booking-qr-frame">
                  <img
                    src="${escapeHtml(qrInfo.src)}"
                    data-fallback="${escapeHtml(qrInfo.fallbackSrc)}"
                    onerror="this.onerror=null;if(this.dataset.fallback && this.src!==this.dataset.fallback){this.src=this.dataset.fallback;}"
                    alt="UPI QR Code for 20% Advance"
                    class="booking-qr-img"
                  />
                  <span class="booking-qr-caption">${qrInfo.isUploaded ? "Merchant QR Code" : `Scan to Pay ${formatRupees(breakdown.advance)}`}</span>
                </div>
                <div class="booking-upi-actions">
                  <a href="${escapeHtml(upiUrl)}" class="btn btn-primary" style="width:100%;" data-bw-action="open-upi-app">
                    Open UPI App &amp; Pay ${formatRupees(breakdown.advance)} &#8599;
                  </a>
                  <div class="booking-upi-id-row">
                    <span class="booking-upi-id-text">${escapeHtml(bs.upi_id || "arunabloom@upi")}</span>
                    <button type="button" class="booking-copy-btn" data-bw-action="copy-upi" data-upi="${escapeHtml(bs.upi_id || "arunabloom@upi")}">Copy ID</button>
                  </div>
                  <p style="margin:0;font-size:12px;line-height:17px;color:var(--color-ink-muted);">
                    ${escapeHtml(bs.booking_instructions || "Pay the 20% advance in your UPI app, then enter the Transaction ID / UTR below.")}
                  </p>
                </div>
              </div>

              <div class="booking-nonref-callout">${escapeHtml(nonRefText)}</div>

              <div class="detail-booking-row">
                <div>
                  <label class="form-label" for="bw-phone">Your Mobile / WhatsApp Number</label>
                  <input id="bw-phone" type="tel" class="form-input" value="${escapeHtml(clientPhoneDraft)}" placeholder="+91 98765 43210" required />
                </div>
                <div>
                  <label class="form-label" for="bw-txn-id">UPI Transaction ID / UTR *</label>
                  <input id="bw-txn-id" type="text" class="form-input" value="${escapeHtml(txnIdDraft)}" placeholder="e.g., 432198765432" required />
                </div>
              </div>

              <div>
                <label class="form-label" for="bw-notes">Notes for Artist (Optional)</label>
                <input id="bw-notes" type="text" class="form-input" value="${escapeHtml(notesDraft)}" placeholder="Saree colour, draping preference, gate code..." />
              </div>

              <div class="booking-address-summary">
                <div class="booking-address-summary__top">
                  <span class="booking-address-summary__title">Doorstep / Client Address on File</span>
                  <a href="../profile/index.html" target="_blank" rel="noopener noreferrer" class="booking-address-summary__edit">Update Address / GPS &#8599;</a>
                </div>
                <div style="font-size:13px;line-height:19px;color:var(--color-ink-primary);">
                  ${
                    user.full_address
                      ? escapeHtml(user.full_address)
                      : '<span style="color:var(--color-error);">No home address saved yet — click Update Address / GPS so the artist has your location.</span>'
                  }
                </div>
                ${
                  user.latitude !== null && user.latitude !== undefined
                    ? `<div style="font-size:11px;color:var(--color-accent-teal);">GPS Pinned (${escapeHtml(user.latitude)}, ${escapeHtml(user.longitude)}) &middot; ${user.maps_url ? `<a href="${escapeHtml(user.maps_url)}" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;">View Pin &#8599;</a>` : ""}</div>`
                    : ""
                }
              </div>

              <label class="booking-policy-check">
                <input id="bw-nonref-check" type="checkbox" />
                <span>I confirm I have paid the <strong>${breakdown.isTestOverride ? `test advance (${formatRupees(breakdown.advance)})` : `${breakdown.pct}% non-refundable advance (${formatRupees(breakdown.advance)})`}</strong> and will pay the remaining balance (${formatRupees(breakdown.balance)}) offline.</span>
              </label>

              <div id="bw-submit-feedback" class="detail-booking-feedback"></div>

              <button type="button" id="bw-submit-btn" class="btn btn-primary" style="width:100%;" data-bw-action="submit-booking">
                Send Booking &amp; Transaction ID to Admin
              </button>
            `}
          </div>
        `;
        bindHandlers();
        return;
      }

      // Step 1: Slot selection + 20%/80% Breakdown
      const allBlocked = slots.every((s) => slotStates?.[s]?.available === false);
      const anyBlocked = slots.some((s) => slotStates?.[s]?.available === false);

      containerEl.innerHTML = `
        <div class="booking-step-panel">
          <div class="detail-booking-row">
            <div>
              <label for="bw-date" class="form-label">Preferred Date</label>
              <input id="bw-date" type="date" class="form-input" min="${minDate}" value="${escapeHtml(chosenDate)}" required />
            </div>
            <div>
              <label for="bw-venue" class="form-label">Session Location</label>
              <select id="bw-venue" class="form-select">
                ${venues.map((v) => `<option value="${escapeHtml(v)}" ${v === chosenVenue ? "selected" : ""}>${escapeHtml(v)}</option>`).join("")}
              </select>
            </div>
          </div>

          <div>
            <label class="form-label">Select Time Slot <span style="font-weight:300;text-transform:none;letter-spacing:0;">(${bufMins}-min artist buffer enforced)</span></label>
            <div id="bw-slots-grid" class="slot-pill-grid">
              ${renderSlotPillsHtml(slots, slotStates)}
            </div>
            <div class="slot-availability-hint ${allBlocked ? "is-warn" : ""}">
              ${
                allBlocked
                  ? "All slots on this date conflict with existing single-artist bookings. Please pick another date."
                  : anyBlocked
                  ? "Crossed-out slots already have a confirmed or pending-verification booking."
                  : "Single makeup artist schedule — selected slot locks immediately once Transaction ID is submitted."
              }
            </div>
          </div>

          <div class="booking-breakdown-card">
            <div class="booking-breakdown-row">
              <span>Package Total</span>
              <strong>${breakdown.total > 0 ? formatRupees(breakdown.total) : escapeHtml(pkg.price || "On Consultation")}</strong>
            </div>
            <div class="booking-breakdown-row booking-breakdown-row--highlight">
              <span>${breakdown.isTestOverride ? "Testing QR Advance (Override)" : `${breakdown.pct}% Online Advance (UPI App / QR)`}</span>
              <strong>${formatRupees(breakdown.advance)}</strong>
            </div>
            <div class="booking-breakdown-row">
              <span>${breakdown.balancePct}% Remaining Offline</span>
              <span>${formatRupees(breakdown.balance)}</span>
            </div>
          </div>

          ${
            !token || !user
              ? `<div class="booking-nonref-callout" style="background:var(--bg-warm-band);border-color:var(--color-border);color:var(--color-ink-primary);">
                  <strong>Registered Account Required:</strong> Guest bookings are not allowed. You will sign in on the next step to reveal the 20% UPI QR &amp; lock your slot.
                </div>`
              : ""
          }

          <button
            type="button"
            id="bw-proceed-btn"
            class="btn btn-primary"
            style="width:100%;"
            data-bw-action="proceed-pay"
            ${isUnavailablePkg || allBlocked || !selectedSlot ? "disabled" : ""}
          >
            ${
              isUnavailablePkg
                ? "Currently Booked Out"
                : allBlocked || !selectedSlot
                ? "No Slot Available On This Date"
                : !token || !user
                ? `Sign In &amp; Pay ${breakdown.isTestOverride ? "Test Amount" : `${breakdown.pct}% Advance`} (${formatRupees(breakdown.advance)})`
                : `Pay ${breakdown.isTestOverride ? "Test Amount" : `${breakdown.pct}% Advance`} (${formatRupees(breakdown.advance)}) & Book`
            }
          </button>
        </div>
      `;
      bindHandlers();
    }

    function bindHandlers() {
      const dateEl = containerEl.querySelector("#bw-date");
      if (dateEl) {
        dateEl.addEventListener("change", () => {
          chosenDate = dateEl.value || chosenDate;
          refreshAvailability();
        });
      }

      const venueEl = containerEl.querySelector("#bw-venue");
      if (venueEl) {
        venueEl.addEventListener("change", () => {
          chosenVenue = venueEl.value;
        });
      }

      containerEl.querySelectorAll("#bw-slots-grid .slot-pill").forEach((pill) => {
        pill.addEventListener("click", () => {
          if (pill.disabled) return;
          selectedSlot = pill.getAttribute("data-slot") || "";
          containerEl.querySelectorAll("#bw-slots-grid .slot-pill").forEach((p) => {
            p.classList.toggle("is-selected", p === pill);
          });
        });
      });

      const phoneEl = containerEl.querySelector("#bw-phone");
      if (phoneEl) phoneEl.addEventListener("input", () => { clientPhoneDraft = phoneEl.value; });
      const txnEl = containerEl.querySelector("#bw-txn-id");
      if (txnEl) txnEl.addEventListener("input", () => { txnIdDraft = txnEl.value; });
      const notesEl = containerEl.querySelector("#bw-notes");
      if (notesEl) notesEl.addEventListener("input", () => { notesDraft = notesEl.value; });

      containerEl.querySelectorAll("[data-bw-action]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const action = btn.getAttribute("data-bw-action");
          if (action === "proceed-pay") {
            if (!selectedSlot) return;
            await verifySessionWithServer();
            step = "pay";
            render();
          } else if (action === "back-to-slot") {
            step = "slot";
            render();
          } else if (action === "copy-upi") {
            const upi = btn.getAttribute("data-upi") || "";
            if (navigator.clipboard?.writeText) {
              await navigator.clipboard.writeText(upi).catch(() => {});
            }
            const prev = btn.textContent;
            btn.textContent = "Copied!";
            setTimeout(() => { btn.textContent = prev; }, 1600);
          } else if (action === "inline-login") {
            const email = containerEl.querySelector("#bw-login-email")?.value.trim();
            const password = containerEl.querySelector("#bw-login-password")?.value || "";
            const errEl = containerEl.querySelector("#bw-auth-error");
            if (!email || !password) {
              if (errEl) errEl.textContent = "Please enter your email and password.";
              return;
            }
            btn.disabled = true;
            btn.textContent = "Signing In...";
            try {
              const res = await fetch(`${API_BASE}/api/auth/login`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, password }),
              });
              const data = await res.json();
              if (!res.ok || !data.ok) throw new Error(data.error || "Sign in failed.");
              localStorage.setItem("abb_token", data.token);
              localStorage.setItem("abb_user", JSON.stringify(data.user));
              if (data.user?.mobile) clientPhoneDraft = data.user.mobile;
              global.BridalSessionUI?.applyToDocument?.(data.user);
              onAuthChanged?.(data.user);
              render();
            } catch (err) {
              if (errEl) errEl.textContent = err.message;
              btn.disabled = false;
              btn.textContent = "Sign In & Unlock QR";
            }
          } else if (action === "submit-booking") {
            await handleSubmitBooking(btn);
          } else if (action === "open-my-bookings") {
            onOpenMyBookings?.();
          } else if (action === "book-another") {
            lastReceipt = null;
            txnIdDraft = "";
            notesDraft = "";
            step = "slot";
            await refreshAvailability();
            render();
          }
        });
      });
    }

    async function handleSubmitBooking(submitBtn) {
      const pkg = getPackage();
      const fb = containerEl.querySelector("#bw-submit-feedback");
      const phone = containerEl.querySelector("#bw-phone")?.value.trim() || "";
      const txnId = containerEl.querySelector("#bw-txn-id")?.value.trim() || "";
      const notes = containerEl.querySelector("#bw-notes")?.value.trim() || "";
      const nonRefChecked = Boolean(containerEl.querySelector("#bw-nonref-check")?.checked);
      const { token, user: sessionUser } = getSession();

      const showError = (msg) => {
        if (!fb) return;
        fb.style.color = "var(--color-error)";
        fb.textContent = msg;
      };

      if (!token) {
        render();
        return;
      }
      if (!phone || phone.replace(/[^\d]/g, "").length < 8) {
        showError("Please enter a valid phone / WhatsApp number.");
        return;
      }
      if (!txnId || !/^[A-Za-z0-9\-_]{6,40}$/.test(txnId)) {
        showError("Please enter a valid UPI Transaction ID / UTR (6–40 letters/digits, no spaces).");
        return;
      }
      if (!nonRefChecked) {
        showError("Please check the confirmation box acknowledging the 20% advance is non-refundable.");
        return;
      }

      if (fb) {
        fb.style.color = "var(--color-ink-muted)";
        fb.textContent = "Locking slot and sending details to Admin...";
      }
      submitBtn.disabled = true;

      try {
        const res = await fetch(`${API_BASE}/api/bookings`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            package_id: pkg.id || "",
            package_name: pkg.title || "",
            price: pkg.price || "",
            duration_minutes: pkg.duration_minutes || "",
            venue: chosenVenue,
            date: chosenDate,
            time_slot: selectedSlot,
            client_phone: phone,
            transaction_id: txnId,
            client_notes: notes,
            address_line: sessionUser?.address_line || "",
            landmark: sessionUser?.landmark || "",
            city: sessionUser?.city || "",
            state: sessionUser?.state || "",
            pincode: sessionUser?.pincode || "",
            latitude: sessionUser?.latitude ?? null,
            longitude: sessionUser?.longitude ?? null,
            location_accuracy_m: sessionUser?.location_accuracy_m ?? null,
            accepted_non_refundable: true,
          }),
        });
        const data = await res.json();
        if (res.status === 401) {
          clearSession();
          global.BridalSessionUI?.applyToDocument?.(null);
          onAuthChanged?.(null);
          render();
          return;
        }
        if (!res.ok || !data.ok) throw new Error(data.error || "Unable to complete booking.");

        lastReceipt = data.booking;
        step = "receipt";
        await refreshAvailability();
        render();
        onBooked?.(data);
      } catch (err) {
        showError(err.message);
      } finally {
        submitBtn.disabled = false;
      }
    }

    return {
      resetAndRefresh() {
        step = "slot";
        lastReceipt = null;
        render();
        refreshAvailability();
      },
      refreshAvailability,
      render,
    };
  }

  function ensureMyBookingsModalDom() {
    let backdrop = document.getElementById("my-bookings-backdrop");
    if (backdrop) return backdrop;

    backdrop = document.createElement("div");
    backdrop.id = "my-bookings-backdrop";
    backdrop.className = "booking-modal-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.setAttribute("aria-labelledby", "my-bookings-title");
    backdrop.innerHTML = `
      <div class="booking-modal my-bookings-modal">
        <button type="button" id="close-my-bookings" class="booking-modal__close" aria-label="Close my bookings">&times;</button>
        <div class="auth-card__eyebrow" style="margin-bottom:8px;">
          <span style="color:var(--color-accent-gold);">✦</span>
          <span>Client Reservation Tracker</span>
        </div>
        <h2 id="my-bookings-title" class="booking-modal__title">My Bookings</h2>
        <p id="my-bookings-sub" class="booking-modal__meta">
          Track 20% advance verification, confirmed dates &amp; remaining 80% offline balance.
          <a href="../profile/index.html" style="text-decoration:underline;margin-left:6px;color:var(--color-ink-primary);">Open Profile, Past Bookings &amp; Reviews &rarr;</a>
        </p>
        <div id="my-bookings-list" class="my-bookings-list"></div>
      </div>
    `;
    document.body.appendChild(backdrop);

    document.getElementById("close-my-bookings")?.addEventListener("click", () => {
      backdrop.classList.remove("is-open");
    });
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) backdrop.classList.remove("is-open");
    });
    return backdrop;
  }

  async function openMyBookingsModal() {
    const backdrop = ensureMyBookingsModalDom();
    const listEl = document.getElementById("my-bookings-list");
    backdrop.classList.add("is-open");

    const { token } = getSession();
    if (!token) {
      const nextUrl = encodeURIComponent(window.location.pathname + window.location.search);
      listEl.innerHTML = `
        <div class="booking-auth-gate">
          <p style="margin:0;font-size:14px;color:var(--color-ink-primary);">Sign in to view your submitted bookings and payment verification status.</p>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <a href="../authentication/login.html?next=${nextUrl}" class="btn btn-primary">Sign In</a>
            <a href="../authentication/register.html?next=${nextUrl}" class="btn btn-outline-dark">Register</a>
          </div>
        </div>
      `;
      return;
    }

    listEl.innerHTML = `<p style="margin:8px 0;color:var(--color-ink-muted);">Loading your bookings...</p>`;
    try {
      const res = await fetch(`${API_BASE}/api/my-bookings`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        clearSession();
        global.BridalSessionUI?.applyToDocument?.(null);
        openMyBookingsModal();
        return;
      }
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Unable to load bookings.");

      const bookings = data.bookings || [];
      if (!bookings.length) {
        listEl.innerHTML = `
          <div class="my-booking-item">
            <p style="margin:0;font-size:15px;">You have no bookings yet. Pick any makeup package to reserve a slot with 20% advance.</p>
          </div>
        `;
        return;
      }

      listEl.innerHTML = bookings
        .map((bk) => {
          const st = String(bk.status || "pending_verification").toLowerCase();
          const label = STATUS_LABELS[st] || st;
          const cls = STATUS_CLASS[st] || "booking-status-pill--pending";
          const balPaid = bk.balance_payment_status === "paid_offline";
          const bookedAt = formatDateTime(bk.created_at);
          return `
            <article class="my-booking-item">
              <div class="my-booking-item__top">
                <div>
                  <div class="my-booking-ref">${escapeHtml(bk.booking_ref || bk.id)} &middot; ${escapeHtml(bk.venue || "Doorstep / Venue")}${bookedAt ? ` &middot; Booked ${escapeHtml(bookedAt)}` : ""}</div>
                  <h3 class="my-booking-title">${escapeHtml(bk.package_name)}</h3>
                </div>
                <span class="booking-status-pill ${cls}">${escapeHtml(label)}</span>
              </div>
              <div class="my-booking-meta-grid">
                <div>
                  <span class="my-booking-meta-label">Date &amp; Time</span>
                  <strong>${escapeHtml(bk.date)}</strong><br/>${escapeHtml(bk.time_slot)}${bk.end_time ? ` &ndash; ${escapeHtml(bk.end_time)}` : ""}
                </div>
                <div>
                  <span class="my-booking-meta-label">${bk.advance_percent || 20}% Online Advance</span>
                  <strong>${formatRupees(bk.advance_amount)}</strong><br/>
                  <span style="font-size:12px;">UTR: <code>${escapeHtml(bk.transaction_id || "-")}</code></span>
                </div>
                <div>
                  <span class="my-booking-meta-label">80% Offline Balance</span>
                  <strong>${formatRupees(bk.balance_amount)}</strong><br/>
                  <span style="font-size:12px;">${balPaid ? "Settled Offline" : "Payable at Doorstep / Venue"}</span>
                </div>
              </div>
              ${
                bk.admin_note
                  ? `<div class="my-booking-note"><strong>Artist Note:</strong> ${escapeHtml(bk.admin_note)}</div>`
                  : ""
              }
            </article>
          `;
        })
        .join("");
    } catch (err) {
      listEl.innerHTML = `<p style="color:var(--color-error);margin:8px 0;">${escapeHtml(err.message)}</p>`;
    }
  }

  async function syncMyBookingsBadge(badgeEl) {
    if (!badgeEl) return;
    const { token } = getSession();
    if (!token) {
      badgeEl.textContent = "0";
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/api/my-bookings`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        clearSession();
        badgeEl.textContent = "0";
        return;
      }
      const data = await res.json();
      if (res.ok && data.ok) {
        badgeEl.textContent = String(data.active_count ?? (data.bookings || []).length);
      }
    } catch {
      // Ignore network hiccup
    }
  }

  global.BridalBookingWidget = {
    parsePriceRupees,
    formatRupees,
    computeBreakdown,
    fetchAvailability,
    createCheckoutController,
    openMyBookingsModal,
    syncMyBookingsBadge,
    STATUS_LABELS,
    STATUS_CLASS,
  };
})(window);
