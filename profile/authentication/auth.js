/* ==========================================================================
   Authentication Client Logic (Login, Register & Forgot Password Help)
   ========================================================================== */

(function () {
  "use strict";

  const API_BASE = window.ABBConfig ? window.ABBConfig.getApiBase() : "";

  // Preserve ?next=... across Sign In <-> Register links
  (function preserveNextLinks() {
    const params = new URLSearchParams(window.location.search);
    const next = (params.get("next") || "").trim();
    if (!next) return;
    document.querySelectorAll('a[href$="login.html"], a[href$="register.html"]').forEach((link) => {
      const base = link.getAttribute("href");
      if (base && !base.includes("?")) {
        link.setAttribute("href", `${base}?next=${encodeURIComponent(next)}`);
      }
    });
  })();

  function resolvePostAuthRedirect() {
    const params = new URLSearchParams(window.location.search);
    const next = (params.get("next") || "").trim();
    const safePrefixes = ["/home/", "/package/", "/profile/", "../home/", "../package/", "../profile/"];
    if (next && safePrefixes.some((p) => next.startsWith(p))) {
      return next;
    }
    return "../home/index.html";
  }

  // Already logged in? Verify session with backend and redirect automatically so login/register stay closed.
  (async function redirectIfAlreadyAuthenticated() {
    const existingToken = localStorage.getItem("abb_token");
    if (!existingToken) return;
    try {
      const res = await fetch(`${API_BASE}/api/auth/me`, {
        headers: { Authorization: `Bearer ${existingToken}` },
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok && data.user) {
        localStorage.setItem("abb_user", JSON.stringify(data.user));
        window.location.replace(resolvePostAuthRedirect());
      } else if (res.status === 401 || res.status === 404) {
        localStorage.removeItem("abb_token");
        localStorage.removeItem("abb_user");
      }
    } catch {
      // Offline backend: allow login/register page cleanly
    }
  })();

  function showAlert(el, message, type, mirrorEl = null) {
    [el, mirrorEl].filter(Boolean).forEach((box) => {
      box.textContent = message;
      box.className = "auth-alert is-visible " + (type === "success" ? "auth-alert--success" : "auth-alert--error");
    });
    const target = mirrorEl || el;
    if (target && type === "error") {
      target.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }

  function clearAlert(el, mirrorEl = null) {
    [el, mirrorEl].filter(Boolean).forEach((box) => {
      box.textContent = "";
      box.className = "auth-alert";
    });
  }

  function saveSession(token, user) {
    localStorage.setItem("abb_token", token);
    localStorage.setItem("abb_user", JSON.stringify(user));
  }

  async function apiPost(endpoint, payload) {
    let response;
    try {
      response = await fetch(API_BASE + endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    } catch {
      throw new Error(`Cannot connect to the studio backend server at ${API_BASE || window.location.origin}. Please ensure the backend service is running.`);
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.ok === false) {
      throw new Error(data.error || "Something went wrong. Please try again.");
    }
    return data;
  }

  // Password visibility toggles
  document.querySelectorAll("[data-toggle-password]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.getAttribute("data-toggle-password");
      const input = document.getElementById(targetId);
      if (!input) return;
      const isPassword = input.type === "password";
      input.type = isPassword ? "text" : "password";
      btn.setAttribute("aria-label", isPassword ? "Hide password" : "Show password");
    });
  });

  // ------------------------------------------------------------------
  // Login Page Logic + Forgot Password Help Modal
  // ------------------------------------------------------------------
  const loginForm = document.getElementById("login-form");
  const loginAlert = document.getElementById("login-alert");

  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      clearAlert(loginAlert);

      const email = document.getElementById("login-email").value.trim();
      const password = document.getElementById("login-password").value;
      const submitBtn = document.getElementById("login-submit");

      if (!email || !password) {
        showAlert(loginAlert, "Please enter both your email address and password.", "error");
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = "Signing In...";

      try {
        const result = await apiPost("/api/auth/login", { email, password });
        saveSession(result.token, result.user);
        showAlert(
          loginAlert,
          `Welcome back, ${result.user.first_name}! Redirecting to Aruna's Bridal Bloom...`,
          "success"
        );
        setTimeout(() => {
          window.location.href = resolvePostAuthRedirect();
        }, 700);
      } catch (err) {
        showAlert(loginAlert, err.message, "error");
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Sign In";
      }
    });
  }

  // Help Modal Controls
  const helpModal = document.getElementById("help-modal");
  const helpAlert = document.getElementById("help-alert");
  const openHelpTriggers = [
    document.getElementById("open-help-btn"),
    document.getElementById("open-help-inline"),
  ].filter(Boolean);
  const closeHelpBtn = document.getElementById("close-help-modal");

  function openHelpModal() {
    if (!helpModal) return;
    clearAlert(helpAlert);
    const loginEmailVal = document.getElementById("login-email")?.value.trim();
    if (loginEmailVal) {
      const resetEmail = document.getElementById("reset-email");
      const helpEmail = document.getElementById("help-email");
      if (resetEmail && !resetEmail.value) resetEmail.value = loginEmailVal;
      if (helpEmail && !helpEmail.value) helpEmail.value = loginEmailVal;
    }
    helpModal.classList.add("is-open");
  }

  function closeHelpModal() {
    if (!helpModal) return;
    helpModal.classList.remove("is-open");
  }

  openHelpTriggers.forEach((btn) => btn.addEventListener("click", openHelpModal));
  if (closeHelpBtn) closeHelpBtn.addEventListener("click", closeHelpModal);
  if (helpModal) {
    helpModal.addEventListener("click", (e) => {
      if (e.target === helpModal) closeHelpModal();
    });
  }

  // Help Modal Tabs
  document.querySelectorAll("[data-help-tab]").forEach((tabBtn) => {
    tabBtn.addEventListener("click", () => {
      const target = tabBtn.getAttribute("data-help-tab");
      clearAlert(helpAlert);
      document.querySelectorAll("[data-help-tab]").forEach((b) => {
        const active = b.getAttribute("data-help-tab") === target;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", active ? "true" : "false");
      });
      document.querySelectorAll("[data-help-panel]").forEach((panel) => {
        panel.classList.toggle("is-active", panel.getAttribute("data-help-panel") === target);
      });
    });
  });

  // Reset Password Form
  const resetForm = document.getElementById("reset-password-form");
  if (resetForm) {
    resetForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      clearAlert(helpAlert);

      const email = document.getElementById("reset-email").value.trim();
      const date_of_birth = document.getElementById("reset-dob").value.trim();
      const mobile = document.getElementById("reset-mobile").value.trim();
      const new_password = document.getElementById("reset-new-password").value;
      const confirm_password = document.getElementById("reset-confirm-password").value;
      const btn = document.getElementById("reset-submit-btn");

      if (!email || !date_of_birth || !mobile || !new_password || !confirm_password) {
        showAlert(helpAlert, "Please enter your email, date of birth, mobile number, and new password.", "error");
        return;
      }
      if (new_password !== confirm_password) {
        showAlert(helpAlert, "New password and confirmation do not match.", "error");
        return;
      }

      btn.disabled = true;
      btn.textContent = "Updating...";
      try {
        const res = await apiPost("/api/auth/forgot-password/reset", {
          email,
          date_of_birth,
          mobile,
          new_password,
          confirm_password,
        });
        showAlert(helpAlert, res.message, "success");
        resetForm.reset();
      } catch (err) {
        showAlert(helpAlert, err.message, "error");
      } finally {
        btn.disabled = false;
        btn.textContent = "Update Password";
      }
    });
  }

  // Concierge Help Ticket Form
  const conciergeForm = document.getElementById("concierge-help-form");
  if (conciergeForm) {
    conciergeForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      clearAlert(helpAlert);

      const email = document.getElementById("help-email").value.trim();
      const note = document.getElementById("help-note").value.trim();
      const btn = document.getElementById("concierge-submit-btn");

      if (!email) {
        showAlert(helpAlert, "Please enter your email address.", "error");
        return;
      }

      btn.disabled = true;
      btn.textContent = "Sending...";
      try {
        const res = await apiPost("/api/auth/forgot-password/help", { email, note });
        showAlert(helpAlert, res.message, "success");
        conciergeForm.reset();
      } catch (err) {
        showAlert(helpAlert, err.message, "error");
      } finally {
        btn.disabled = false;
        btn.textContent = "Request Studio Assistance";
      }
    });
  }

  // ------------------------------------------------------------------
  // Register Page Logic
  // ------------------------------------------------------------------
  const registerForm = document.getElementById("register-form");
  const registerAlert = document.getElementById("register-alert");
  const registerAlertBottom = document.getElementById("register-alert-bottom");
  const regPassword = document.getElementById("reg-password");
  const regConfirm = document.getElementById("reg-confirm-password");
  const matchHint = document.getElementById("password-match-hint");

  function updateMatchHint() {
    if (!regPassword || !regConfirm || !matchHint) return;
    if (!regConfirm.value) {
      matchHint.textContent = "";
      matchHint.className = "field-hint";
      return;
    }
    if (regPassword.value === regConfirm.value) {
      matchHint.textContent = "Passwords match";
      matchHint.className = "field-hint is-ok";
    } else {
      matchHint.textContent = "Passwords do not match";
      matchHint.className = "field-hint is-error";
    }
  }

  if (regPassword && regConfirm) {
    regPassword.addEventListener("input", updateMatchHint);
    regConfirm.addEventListener("input", updateMatchHint);
  }

  if (registerForm) {
    const dobEl = document.getElementById("reg-dob");
    const dobAgeHint = document.getElementById("reg-dob-age-hint");

    function computeAgeYears(dobStr) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dobStr || "")) return null;
      const [y, m, d] = dobStr.split("-").map(Number);
      const now = new Date();
      let age = now.getFullYear() - y;
      if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) age -= 1;
      return age;
    }

    if (dobEl) {
      const today = new Date();
      const maxDate = new Date(today.getFullYear() - 13, today.getMonth(), today.getDate()).toISOString().slice(0, 10);
      dobEl.max = maxDate;
      dobEl.addEventListener("change", () => {
        const ageVal = computeAgeYears(dobEl.value);
        if (!dobAgeHint) return;
        if (ageVal === null) {
          dobAgeHint.textContent = "Must be at least 13 years old.";
          dobAgeHint.className = "field-hint";
        } else if (ageVal < 13 || ageVal > 100) {
          dobAgeHint.textContent = "Age must be between 13 and 100 years.";
          dobAgeHint.className = "field-hint is-error";
        } else {
          dobAgeHint.textContent = `Age: ${ageVal} years`;
          dobAgeHint.className = "field-hint is-ok";
        }
      });
    }

    registerForm.querySelectorAll(".form-input, .form-select").forEach((inp) => {
      inp.addEventListener("input", () => inp.classList.remove("is-invalid"));
      inp.addEventListener("change", () => inp.classList.remove("is-invalid"));
    });

    const regLocationPicker = window.BridalLocationPicker?.attach({
      apiBase: API_BASE,
      addressLineId: "reg-address-line",
      landmarkId: "reg-landmark",
      cityId: "reg-city",
      stateId: "reg-state",
      pincodeId: "reg-pincode",
      latId: "reg-lat",
      lngId: "reg-lng",
      accuracyId: "reg-loc-acc",
      gpsBtnId: "reg-gps-btn",
      clearGpsBtnId: "reg-clear-gps-btn",
      statusId: "reg-gps-status",
      previewBoxId: "reg-map-preview-box",
      coordTextId: "reg-coord-text",
      mapLinkId: "reg-map-link",
      mapFrameId: "reg-map-frame",
    });

    registerForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      clearAlert(registerAlert, registerAlertBottom);
      registerForm.querySelectorAll(".is-invalid").forEach((el) => el.classList.remove("is-invalid"));

      const skinToneRadio = registerForm.querySelector('input[name="skin_tone"]:checked');
      const undertoneRadio = registerForm.querySelector('input[name="skin_undertone"]:checked');

      const firstNameEl = document.getElementById("reg-first-name");
      const lastNameEl = document.getElementById("reg-last-name");
      const genderEl = document.getElementById("reg-gender");
      const mobileEl = document.getElementById("reg-mobile");
      const emailEl = document.getElementById("reg-email");
      const addrLineEl = document.getElementById("reg-address-line");
      const cityEl = document.getElementById("reg-city");
      const pincodeEl = document.getElementById("reg-pincode");

      const locVals = regLocationPicker
        ? regLocationPicker.readValues()
        : {
            address_line: addrLineEl?.value.trim() || "",
            landmark: document.getElementById("reg-landmark")?.value.trim() || "",
            city: cityEl?.value.trim() || "",
            state: document.getElementById("reg-state")?.value.trim() || "",
            pincode: pincodeEl?.value.trim() || "",
            latitude: null,
            longitude: null,
            location_accuracy_m: null,
          };

      const payload = {
        first_name: firstNameEl.value.trim(),
        last_name: lastNameEl.value.trim(),
        date_of_birth: dobEl?.value.trim() || "",
        gender: genderEl.value,
        mobile: mobileEl.value.trim(),
        email: emailEl.value.trim(),
        skin_tone: skinToneRadio ? skinToneRadio.value : "",
        skin_undertone: undertoneRadio ? undertoneRadio.value : "",
        ...locVals,
        password: regPassword.value,
        confirm_password: regConfirm.value,
      };

      const failReg = (msg, elToFocus = null) => {
        if (elToFocus) {
          elToFocus.classList.add("is-invalid");
          elToFocus.focus();
        }
        showAlert(registerAlert, msg, "error", registerAlertBottom);
      };

      if (payload.first_name.length < 2) {
        return failReg("First name must be at least 2 characters.", firstNameEl);
      }
      if (!payload.last_name) {
        return failReg("Last name is required.", lastNameEl);
      }
      const ageNum = computeAgeYears(payload.date_of_birth);
      if (ageNum === null || ageNum < 13 || ageNum > 100) {
        return failReg("Please enter a valid date of birth (age 13–100).", dobEl);
      }
      if (!payload.gender) {
        return failReg("Please select your gender option.", genderEl);
      }
      const cleanMobile = payload.mobile.replace(/[\s\-().]/g, "");
      if (!/^\+?\d{8,15}$/.test(cleanMobile)) {
        return failReg("Please enter a valid 8–15 digit mobile number.", mobileEl);
      }
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(payload.email)) {
        return failReg("Please enter a valid email address.", emailEl);
      }
      if (!payload.skin_tone) {
        return failReg("Please select your skin tone card above.");
      }
      if (!payload.address_line || payload.address_line.length < 5) {
        return failReg("Please enter your full house / street address (at least 5 characters) for doorstep artist visits.", addrLineEl);
      }
      if (!payload.city || payload.city.length < 2) {
        return failReg("Please enter your city / town.", cityEl);
      }
      if (!/^[A-Za-z0-9\-]{4,12}$/.test(payload.pincode.replace(/\s+/g, ""))) {
        return failReg("Please enter a valid 4–12 character pincode / postal code.", pincodeEl);
      }
      if (payload.password.length < 6) {
        return failReg("Password must be at least 6 characters long.", regPassword);
      }
      if (payload.password !== payload.confirm_password) {
        return failReg("Password and confirm password do not match.", regConfirm);
      }

      const submitBtn = document.getElementById("register-submit");
      submitBtn.disabled = true;
      submitBtn.textContent = "Creating Account...";

      try {
        const result = await apiPost("/api/auth/register", payload);
        saveSession(result.token, result.user);
        showAlert(
          registerAlert,
          `Welcome, ${result.user.first_name}! Your profile is saved. Redirecting...`,
          "success",
          registerAlertBottom
        );
        setTimeout(() => {
          window.location.href = resolvePostAuthRedirect();
        }, 700);
      } catch (err) {
        showAlert(registerAlert, err.message, "error", registerAlertBottom);
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Create Account";
      }
    });
  }
})();
