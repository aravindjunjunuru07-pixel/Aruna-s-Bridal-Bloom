/* ==========================================================================
   Aruna's Bridal Bloom — Shared Verified Session & Dynamic Auth Navigation UI
   Ensures page-to-page security via /api/auth/me and removes Login/Register
   prompts from Header, Mobile Drawer, Hero CTAs & Footer once signed in.
   ========================================================================== */

(function (global) {
  "use strict";

  const API_BASE = global.ABBConfig ? global.ABBConfig.getApiBase() : "";

  let currentVerifiedUser = null;

  function escapeHtml(str) {
    return String(str ?? "").replace(/[&<>"']/g, (ch) => (
      { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]
    ));
  }

  function clearSession() {
    currentVerifiedUser = null;
    localStorage.removeItem("abb_token");
    localStorage.removeItem("abb_user");
  }

  function getCachedSession() {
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

  function handleSignOut({ onSignedOut } = {}) {
    clearSession();
    applyToDocument(null);
    if (typeof onSignedOut === "function") {
      onSignedOut();
      return;
    }
    if (window.location.pathname.includes("/profile")) {
      window.location.href = "../authentication/login.html";
      return;
    }
    window.location.reload();
  }

  function applyToDocument(user, options = {}) {
    const { token } = getCachedSession();
    const validUser = token && user && user.email ? user : null;
    currentVerifiedUser = validUser;

    // 1. Header session pill
    const authSlot = document.getElementById("auth-session-slot");
    if (authSlot) {
      if (validUser) {
        const firstName = validUser.first_name || "Bride";
        const tone = validUser.skin_tone ? ` (${validUser.skin_tone})` : "";
        const profileHref = "../profile/index.html";
        authSlot.innerHTML = `
          <a href="${profileHref}" class="header-profile-link" title="Beauty Profile${escapeHtml(tone)}">Hi, ${escapeHtml(firstName)}</a>
          <button type="button" id="header-my-bookings-btn" class="header-my-bookings-btn">My Bookings</button>
          <button type="button" id="logout-btn" class="header-user-pill__logout" data-auth-signout>Sign Out</button>
        `;
        document.getElementById("header-my-bookings-btn")?.addEventListener("click", () => {
          global.BridalBookingWidget?.openMyBookingsModal();
        });
      } else {
        authSlot.innerHTML = `
          <a href="../authentication/login.html" class="header-nav__link header-auth-link">Sign In</a>
          <span class="auth-sep" aria-hidden="true">/</span>
          <a href="../authentication/register.html" class="header-nav__link header-auth-link">Register</a>
        `;
      }
    }

    // 2. Toggle declarative [data-auth-visibility="guest"|"user"] blocks
    document.querySelectorAll("[data-auth-visibility]").forEach((el) => {
      const target = el.getAttribute("data-auth-visibility");
      const show = target === "user" ? Boolean(validUser) : !validUser;
      el.hidden = !show;
    });

    // 3. Hero secondary CTA ("Create Beauty Profile" -> "My Profile & Bookings")
    document.querySelectorAll("[data-auth-hero-cta]").forEach((el) => {
      if (validUser) {
        el.textContent = "My Profile & Bookings";
        el.setAttribute("href", "../profile/index.html");
      } else {
        el.textContent = "Create Beauty Profile";
        el.setAttribute("href", "../authentication/register.html");
      }
    });

    // 4. Mobile drawer dynamic auth block (handles pages without explicit markers too)
    const drawerLinks = document.querySelector(".mobile-nav-panel__links");
    if (drawerLinks) {
      drawerLinks.querySelectorAll('a[href*="authentication/login"], a[href*="authentication/register"]').forEach((a) => {
        a.hidden = Boolean(validUser);
      });
      drawerLinks.querySelectorAll("[data-auth-drawer-user]").forEach((el) => {
        el.hidden = !validUser;
      });
    }

    // 5. Footer Client Portal list (if rendered statically, swap links cleanly when signed in)
    const portalList = document.getElementById("footer-client-portal-links");
    if (portalList) {
      const journalHref = portalList.getAttribute("data-journal-href") || "#journal";
      if (validUser) {
        portalList.innerHTML = `
          <li><a href="../profile/index.html">My Beauty Profile</a></li>
          <li><a href="../profile/index.html#bookings">My Bookings &amp; Status</a></li>
          <li><a href="../profile/index.html#reviews">My Makeup Reviews</a></li>
          <li><a href="${escapeHtml(journalHref)}">Bridal Journal</a></li>
          <li><button type="button" class="footer-link-btn" data-auth-signout>Sign Out (${escapeHtml(validUser.first_name || "Account")})</button></li>
        `;
      } else {
        portalList.innerHTML = `
          <li><a href="../authentication/login.html">Sign In</a></li>
          <li><a href="../authentication/register.html">Create Beauty Profile</a></li>
          <li><a href="${escapeHtml(journalHref)}">Bridal Journal</a></li>
          <li><a href="../authentication/login.html">Forgot Password Help</a></li>
        `;
      }
    }

    // 6. Bind Sign Out triggers cleanly
    document.querySelectorAll("[data-auth-signout]").forEach((btn) => {
      if (btn.dataset.signoutBound === "1") return;
      btn.dataset.signoutBound = "1";
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        handleSignOut(options);
      });
    });

    window.dispatchEvent(new CustomEvent("abb:session-updated", { detail: { user: validUser } }));
    return validUser;
  }

  async function verifySession({ redirectIfGuest = false, loginPath = "../authentication/login.html" } = {}) {
    const { token, user: cachedUser } = getCachedSession();
    if (!token) {
      clearSession();
      applyToDocument(null);
      if (redirectIfGuest) {
        const nextUrl = encodeURIComponent(window.location.pathname + window.location.search + window.location.hash);
        window.location.replace(`${loginPath}?next=${nextUrl}`);
      }
      return null;
    }

    try {
      const res = await fetch(`${API_BASE}/api/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401 || res.status === 403 || res.status === 404) {
        clearSession();
        applyToDocument(null);
        if (redirectIfGuest) {
          const nextUrl = encodeURIComponent(window.location.pathname + window.location.search + window.location.hash);
          window.location.replace(`${loginPath}?next=${nextUrl}`);
        }
        return null;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.ok && data.user) {
        localStorage.setItem("abb_user", JSON.stringify(data.user));
        return applyToDocument(data.user);
      }
      return applyToDocument(cachedUser);
    } catch {
      // Backend unreachable; fail closed for strictly gated pages unless offline retry handled
      if (redirectIfGuest) return null;
      return applyToDocument(cachedUser);
    }
  }

  function getVerifiedUser() {
    return currentVerifiedUser;
  }

  global.BridalSessionUI = {
    API_BASE,
    clearSession,
    getCachedSession,
    getVerifiedUser,
    applyToDocument,
    verifySession,
    handleSignOut,
  };
})(window);
