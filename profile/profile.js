/* ==========================================================================
   Aruna's Bridal Bloom — Customer Profile Portal Logic
   Strictly verified via GET /api/auth/me; allows editing Skin Tone, DOB,
   Personal Details, Password, and tracking Active/Past Bookings & Reviews.
   ========================================================================== */

(function () {
  "use strict";

  const SessionUI = window.BridalSessionUI;
  const BookingWidget = window.BridalBookingWidget;
  const API_BASE = window.ABBConfig ? window.ABBConfig.getApiBase() : (SessionUI?.API_BASE ?? "");

  let activeUser = null;
  let allBookings = [];
  let myReviews = [];
  let currentTab = "details";

  const gateSection = document.getElementById("profile-auth-check");
  const gateMsg = document.getElementById("profile-gate-msg");
  const gateActions = document.getElementById("profile-gate-actions");
  const retryBtn = document.getElementById("profile-retry-btn");
  const workspace = document.getElementById("profile-workspace");
  const mobileDrawer = document.getElementById("mobile-nav-drawer");

  const tabBtns = document.querySelectorAll("#profile-tabs [data-tab]");
  const panels = {
    details: document.getElementById("panel-details"),
    bookings: document.getElementById("panel-bookings"),
    past: document.getElementById("panel-past"),
    reviews: document.getElementById("panel-reviews"),
    security: document.getElementById("panel-security"),
  };

  function escapeHtml(str) {
    return String(str ?? "").replace(/[&<>"']/g, (ch) => (
      { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]
    ));
  }

  function formatDateTime(iso) {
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

  function computeAgeFromDob(dobStr) {
    if (!dobStr) return null;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dobStr);
    if (!m) return null;
    const dob = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const mDiff = today.getMonth() - dob.getMonth();
    if (mDiff < 0 || (mDiff === 0 && today.getDate() < dob.getDate())) age -= 1;
    return age;
  }

  // Mobile Menu & Bag
  document.getElementById("mobile-menu-open")?.addEventListener("click", () => {
    mobileDrawer?.classList.add("is-open");
  });
  document.getElementById("mobile-menu-close")?.addEventListener("click", () => {
    mobileDrawer?.classList.remove("is-open");
  });
  mobileDrawer?.addEventListener("click", (e) => {
    if (e.target === mobileDrawer) mobileDrawer.classList.remove("is-open");
  });
  document.getElementById("bag-btn")?.addEventListener("click", () => {
    switchTab("bookings");
  });

  function switchTab(tabName) {
    if (!panels[tabName]) tabName = "details";
    currentTab = tabName;
    tabBtns.forEach((btn) => {
      const isMatch = btn.getAttribute("data-tab") === tabName;
      btn.classList.toggle("is-active", isMatch);
      btn.setAttribute("aria-selected", isMatch ? "true" : "false");
    });
    Object.entries(panels).forEach(([key, panel]) => {
      if (panel) panel.hidden = key !== tabName;
    });
  }

  tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const t = btn.getAttribute("data-tab");
      window.history.replaceState(null, "", `#${t}`);
      switchTab(t);
    });
  });

  document.querySelectorAll("[data-profile-jump]").forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      const t = link.getAttribute("data-profile-jump");
      mobileDrawer?.classList.remove("is-open");
      window.history.replaceState(null, "", `#${t}`);
      switchTab(t);
    });
  });

  function getBookingBucket(bk) {
    const st = String(bk.status || "pending_verification").toLowerCase();
    if (st === "completed" || st === "failed" || st === "cancelled") {
      return "past";
    }
    return "active";
  }

  function renderProfileSummary() {
    if (!activeUser) return;
    const fullName = `${activeUser.first_name || ""} ${activeUser.last_name || ""}`.trim() || activeUser.email;
    const nameEl = document.getElementById("prof-hero-name");
    const subEl = document.getElementById("prof-hero-sub");
    const chipsEl = document.getElementById("prof-hero-chips");
    if (nameEl) nameEl.textContent = fullName;
    if (subEl) subEl.textContent = `${activeUser.email} · ${activeUser.mobile || "Mobile not set"}`;

    const age = activeUser.age ?? computeAgeFromDob(activeUser.date_of_birth);
    const chips = [];
    if (activeUser.skin_tone) chips.push(`Skin Tone: ${activeUser.skin_tone}`);
    if (activeUser.skin_undertone) chips.push(`Undertone: ${activeUser.skin_undertone}`);
    if (activeUser.date_of_birth) chips.push(`DOB: ${activeUser.date_of_birth}${age ? ` (${age} yrs)` : ""}`);
    if (activeUser.gender) chips.push(activeUser.gender);
    if (activeUser.city || activeUser.pincode) chips.push([activeUser.city, activeUser.pincode].filter(Boolean).join(" - "));
    if (activeUser.latitude !== null && activeUser.latitude !== undefined) chips.push("GPS Pinned");
    if (chipsEl) {
      chipsEl.innerHTML = chips
        .map((c) => `<span class="profile-hero-chip">${escapeHtml(c)}</span>`)
        .join("");
    }
  }

  const profLocationPicker = window.BridalLocationPicker?.attach({
    apiBase: API_BASE,
    addressLineId: "prof-address-line",
    landmarkId: "prof-landmark",
    cityId: "prof-city",
    stateId: "prof-state",
    pincodeId: "prof-pincode",
    latId: "prof-lat",
    lngId: "prof-lng",
    accuracyId: "prof-loc-acc",
    gpsBtnId: "prof-gps-btn",
    clearGpsBtnId: "prof-clear-gps-btn",
    statusId: "prof-gps-status",
    previewBoxId: "prof-map-preview-box",
    coordTextId: "prof-coord-text",
    mapLinkId: "prof-map-link",
    mapFrameId: "prof-map-frame",
  });

  function populateProfileForm() {
    if (!activeUser) return;
    document.getElementById("prof-first-name").value = activeUser.first_name || "";
    document.getElementById("prof-last-name").value = activeUser.last_name || "";
    document.getElementById("prof-dob").value = activeUser.date_of_birth || "";
    document.getElementById("prof-gender").value = activeUser.gender || "";
    document.getElementById("prof-mobile").value = activeUser.mobile || "";
    document.getElementById("prof-email").value = activeUser.email || "";

    profLocationPicker?.setValues({
      address_line: activeUser.address_line || "",
      landmark: activeUser.landmark || "",
      city: activeUser.city || "",
      state: activeUser.state || "",
      pincode: activeUser.pincode || "",
      latitude: activeUser.latitude,
      longitude: activeUser.longitude,
      location_accuracy_m: activeUser.location_accuracy_m,
    });

    updateDobAgeHint();

    const tone = String(activeUser.skin_tone || "").toLowerCase();
    document.querySelectorAll('input[name="prof_skin_tone"]').forEach((r) => {
      r.checked = r.value.toLowerCase() === tone;
    });
    const under = String(activeUser.skin_undertone || "").toLowerCase();
    document.querySelectorAll('input[name="prof_skin_undertone"]').forEach((r) => {
      r.checked = r.value.toLowerCase() === under;
    });
  }

  function updateDobAgeHint() {
    const dobVal = document.getElementById("prof-dob")?.value || "";
    const hint = document.getElementById("prof-dob-hint");
    if (!hint) return;
    if (!dobVal) {
      hint.textContent = "Required for password recovery & consultation records.";
      return;
    }
    const age = computeAgeFromDob(dobVal);
    if (age === null) {
      hint.textContent = "Enter a valid Date of Birth.";
    } else if (age < 13) {
      hint.textContent = `Computed age ${age} yrs — must be at least 13 years old.`;
    } else {
      hint.textContent = `Verified age: ${age} years (used for password reset recovery).`;
    }
  }

  document.getElementById("prof-dob")?.addEventListener("change", updateDobAgeHint);

  function renderBookingCardHtml(bk) {
    const st = String(bk.status || "pending_verification").toLowerCase();
    const label = BookingWidget?.STATUS_LABELS?.[st] || st;
    const cls = BookingWidget?.STATUS_CLASS?.[st] || "booking-status-pill--pending";
    const fmt = BookingWidget?.formatRupees || ((v) => `₹${v}`);
    const balPaid = bk.balance_payment_status === "paid_offline";
    const pkgHref = bk.package_id
      ? `../package/index.html?id=${encodeURIComponent(bk.package_id)}`
      : `../package/index.html?name=${encodeURIComponent(bk.package_name || "")}`;

    return `
      <article class="my-booking-item">
        <div class="my-booking-item__top">
          <div>
            <div class="my-booking-ref">${escapeHtml(bk.booking_ref || bk.id)} &middot; ${escapeHtml(bk.venue || "Studio")} &middot; Booked ${escapeHtml(formatDateTime(bk.created_at))}</div>
            <h3 class="my-booking-title">
              <a href="${pkgHref}" style="text-decoration:underline;text-underline-offset:4px;">${escapeHtml(bk.package_name)}</a>
            </h3>
          </div>
          <span class="booking-status-pill ${cls}">${escapeHtml(label)}</span>
        </div>

        <div class="my-booking-meta-grid">
          <div>
            <span class="my-booking-meta-label">Appointment Date &amp; Slot</span>
            <strong>${escapeHtml(bk.date)}</strong><br/>${escapeHtml(bk.time_slot)}${bk.end_time ? ` &ndash; ${escapeHtml(bk.end_time)}` : ""}
          </div>
          <div>
            <span class="my-booking-meta-label">${bk.advance_percent || 20}% Online Advance</span>
            <strong>${fmt(bk.advance_amount)}</strong><br/>
            <span style="font-size:12px;">UTR: <code>${escapeHtml(bk.transaction_id || "-")}</code></span>
          </div>
          <div>
            <span class="my-booking-meta-label">80% Offline Balance</span>
            <strong>${fmt(bk.balance_amount)}</strong><br/>
            <span style="font-size:12px;">${balPaid ? "Settled Offline" : "Due at Studio / Venue"}</span>
          </div>
        </div>

        ${
          bk.service_address
            ? `<div style="font-size:12px;color:var(--color-ink-primary);">
                <strong>Visit Address:</strong> ${escapeHtml(bk.service_address)}
                ${bk.maps_url ? ` · <a href="${escapeHtml(bk.maps_url)}" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;">Google Maps &#8599;</a>` : ""}
              </div>`
            : ""
        }
        ${
          bk.client_notes
            ? `<div style="font-size:12px;color:var(--color-ink-muted);"><strong>Your Note:</strong> ${escapeHtml(bk.client_notes)}</div>`
            : ""
        }
        ${
          bk.admin_note
            ? `<div class="my-booking-note"><strong>Studio Update:</strong> ${escapeHtml(bk.admin_note)}</div>`
            : ""
        }
      </article>
    `;
  }

  function renderBookingsLists() {
    const activeList = allBookings.filter((bk) => getBookingBucket(bk) === "active");
    const pastList = allBookings.filter((bk) => getBookingBucket(bk) === "past");

    document.getElementById("prof-stat-active").textContent = String(activeList.length);
    document.getElementById("tab-badge-active").textContent = String(activeList.length);
    document.getElementById("prof-stat-past").textContent = String(pastList.length);
    document.getElementById("tab-badge-past").textContent = String(pastList.length);

    const bagBadge = document.getElementById("bag-count");
    if (bagBadge) bagBadge.textContent = String(activeList.length);

    const activeEl = document.getElementById("active-bookings-list");
    const pastEl = document.getElementById("past-bookings-list");

    if (activeEl) {
      activeEl.innerHTML = activeList.length
        ? activeList.map(renderBookingCardHtml).join("")
        : `
          <div class="profile-empty-box">
            <p style="margin:0 0 12px;">You have no upcoming or pending bookings right now.</p>
            <a href="../home/index.html#packages" class="btn btn-primary">Explore Makeup Packages</a>
          </div>
        `;
    }

    if (pastEl) {
      pastEl.innerHTML = pastList.length
        ? pastList.map(renderBookingCardHtml).join("")
        : `
          <div class="profile-empty-box">
            <p style="margin:0;">No completed, rejected, or cancelled bookings on record yet.</p>
          </div>
        `;
    }
  }

  function renderReviewsList() {
    document.getElementById("prof-stat-reviews").textContent = String(myReviews.length);
    document.getElementById("tab-badge-reviews").textContent = String(myReviews.length);

    const el = document.getElementById("my-reviews-list");
    if (!el) return;
    if (!myReviews.length) {
      el.innerHTML = `
        <div class="profile-empty-box">
          <p style="margin:0 0 12px;">You haven't posted any package reviews yet. Visit any makeup package detail page after trying a look!</p>
          <a href="../home/index.html#packages" class="btn btn-outline-dark">Explore Looks</a>
        </div>
      `;
      return;
    }

    el.innerHTML = myReviews
      .map((r) => {
        const stars = "★".repeat(Math.max(1, Math.min(5, Number(r.stars || 5))));
        return `
          <article class="profile-review-card">
            <div class="profile-review-top">
              <div>
                <a href="../package/index.html?id=${encodeURIComponent(r.package_id)}" class="profile-review-pkg">${escapeHtml(r.package_title || r.package_id)}</a>
                <div style="font-size:12px;color:var(--color-ink-muted);margin-top:4px;">
                  Posted ${escapeHtml(formatDateTime(r.created_at))}${r.skin_tone ? ` · Tone: ${escapeHtml(r.skin_tone)}` : ""}
                </div>
              </div>
              <div style="display:flex;align-items:center;gap:12px;">
                <span class="profile-review-stars" aria-label="${r.stars} out of 5">${stars}</span>
                <button
                  type="button"
                  class="btn btn-outline-dark"
                  style="height:34px;padding:0 12px;font-size:11px;"
                  data-del-review="${escapeHtml(r.id)}"
                  data-del-pkg="${escapeHtml(r.package_id)}"
                >Delete</button>
              </div>
            </div>
            ${r.headline ? `<strong>${escapeHtml(r.headline)}</strong>` : ""}
            <p style="margin:0;font-size:14px;line-height:22px;color:var(--color-ink-primary);">${escapeHtml(r.quote)}</p>
          </article>
        `;
      })
      .join("");

    el.querySelectorAll("[data-del-review]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const pkgId = btn.getAttribute("data-del-pkg");
        const revId = btn.getAttribute("data-del-review");
        if (!window.confirm("Remove this review from the package page?")) return;
        const { token } = SessionUI.getCachedSession();
        if (!token) return;
        btn.disabled = true;
        try {
          const res = await fetch(`${API_BASE}/api/my-reviews/${encodeURIComponent(pkgId)}/${encodeURIComponent(revId)}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` },
          });
          const data = await res.json();
          if (!res.ok || !data.ok) throw new Error(data.error || "Could not delete review.");
          myReviews = myReviews.filter((x) => x.id !== revId);
          renderReviewsList();
        } catch (err) {
          alert(err.message);
          btn.disabled = false;
        }
      });
    });
  }

  async function loadBookingsAndReviews() {
    const { token } = SessionUI.getCachedSession();
    if (!token) return;
    try {
      const [bkRes, revRes] = await Promise.all([
        fetch(`${API_BASE}/api/my-bookings`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API_BASE}/api/my-reviews`, { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      if (bkRes.status === 401 || revRes.status === 401) {
        SessionUI.clearSession();
        window.location.replace("../authentication/login.html?next=../profile/index.html");
        return;
      }
      const bkData = await bkRes.json().catch(() => ({}));
      const revData = await revRes.json().catch(() => ({}));
      allBookings = bkData.bookings || [];
      myReviews = revData.reviews || [];
      renderBookingsLists();
      renderReviewsList();
    } catch {
      // Leave current lists as-is on network hiccup
    }
  }

  // Form: Update Beauty Profile & Skin Tone (PATCH /api/auth/me)
  document.getElementById("profile-edit-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const statusEl = document.getElementById("profile-save-status");
    const saveBtn = document.getElementById("profile-save-btn");
    const showStatus = (msg, isError = false) => {
      if (!statusEl) return;
      statusEl.textContent = msg;
      statusEl.className = "profile-feedback" + (isError ? " is-error" : "");
      statusEl.hidden = false;
    };

    const { token } = SessionUI.getCachedSession();
    if (!token) {
      window.location.replace("../authentication/login.html?next=../profile/index.html");
      return;
    }

    const skinTone = document.querySelector('input[name="prof_skin_tone"]:checked')?.value || "";
    const skinUndertone = document.querySelector('input[name="prof_skin_undertone"]:checked')?.value || "";
    const locVals = profLocationPicker ? profLocationPicker.readValues() : {};

    saveBtn.disabled = true;
    saveBtn.textContent = "Saving Profile...";
    try {
      const res = await fetch(`${API_BASE}/api/auth/me`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          first_name: document.getElementById("prof-first-name").value.trim(),
          last_name: document.getElementById("prof-last-name").value.trim(),
          date_of_birth: document.getElementById("prof-dob").value.trim(),
          gender: document.getElementById("prof-gender").value.trim(),
          mobile: document.getElementById("prof-mobile").value.trim(),
          skin_tone: skinTone,
          skin_undertone: skinUndertone,
          ...locVals,
        }),
      });
      const data = await res.json();
      if (res.status === 401) {
        SessionUI.clearSession();
        window.location.replace("../authentication/login.html?next=../profile/index.html");
        return;
      }
      if (!res.ok || !data.ok) throw new Error(data.error || "Unable to update profile.");

      activeUser = data.user;
      localStorage.setItem("abb_user", JSON.stringify(activeUser));
      SessionUI.applyToDocument(activeUser);
      renderProfileSummary();
      updateDobAgeHint();
      showStatus(data.message || "Beauty profile & skin tone updated.");
    } catch (err) {
      showStatus(err.message, true);
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = "Save Beauty Profile";
    }
  });

  // Form: Change Password (POST /api/auth/change-password)
  document.getElementById("change-password-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const statusEl = document.getElementById("pw-save-status");
    const saveBtn = document.getElementById("pw-save-btn");
    const showStatus = (msg, isError = false) => {
      if (!statusEl) return;
      statusEl.textContent = msg;
      statusEl.className = "profile-feedback" + (isError ? " is-error" : "");
      statusEl.hidden = false;
    };

    const { token } = SessionUI.getCachedSession();
    if (!token) return;

    saveBtn.disabled = true;
    saveBtn.textContent = "Updating...";
    try {
      const res = await fetch(`${API_BASE}/api/auth/change-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          current_password: document.getElementById("pw-current").value,
          new_password: document.getElementById("pw-new").value,
          confirm_password: document.getElementById("pw-confirm").value,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Password update failed.");

      document.getElementById("change-password-form").reset();
      showStatus(data.message || "Password updated cleanly.");
    } catch (err) {
      showStatus(err.message, true);
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = "Update Password";
    }
  });

  async function initProfilePage() {
    const user = await SessionUI.verifySession({
      redirectIfGuest: true,
      loginPath: "../authentication/login.html",
    });

    if (!user) {
      if (SessionUI.getCachedSession().token) {
        if (gateMsg) gateMsg.textContent = "Unable to verify session with server at " + (API_BASE || window.location.origin) + ". Please ensure the Flask studio server is running.";
        if (gateActions) gateActions.hidden = false;
      }
      return;
    }

    activeUser = user;
    if (gateSection) gateSection.hidden = true;
    if (workspace) workspace.hidden = false;

    const hashTab = window.location.hash.replace(/^#/, "");
    if (panels[hashTab]) switchTab(hashTab);

    renderProfileSummary();
    populateProfileForm();
    await loadBookingsAndReviews();
  }

  retryBtn?.addEventListener("click", initProfilePage);
  initProfilePage();
})();
