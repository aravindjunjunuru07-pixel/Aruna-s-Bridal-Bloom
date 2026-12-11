/* ==========================================================================
   Aruna's Bridal Bloom — Progressive Web App (PWA) Registration & Install Menu
   Registers /sw.js, captures beforeinstallprompt, and wires all
   [data-pwa-install] menu items to native install or editorial install guide.
   ========================================================================== */

(function (global) {
  "use strict";

  let deferredPrompt = null;
  let isInstalled = false;
  let modalEl = null;
  let toastTimer = null;

  function isStandaloneMode() {
    return (
      (global.matchMedia && global.matchMedia("(display-mode: standalone)").matches) ||
      global.navigator.standalone === true ||
      (document.referrer || "").startsWith("android-app://")
    );
  }

  function detectPlatform() {
    const ua = navigator.userAgent || "";
    const isIOS =
      /iPad|iPhone|iPod/i.test(ua) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const isAndroid = /Android/i.test(ua);
    const isEdge = /Edg\//i.test(ua);
    const isSafari = /Safari/i.test(ua) && !/Chrome|CriOS|FxiOS|Edg/i.test(ua);
    const isFirefox = /Firefox|FxiOS/i.test(ua);
    return { isIOS, isAndroid, isEdge, isSafari, isFirefox };
  }

  function resolveIconUrl() {
    const link = document.querySelector('link[rel="icon"][sizes="192x192"], link[rel="apple-touch-icon"]');
    if (link && link.getAttribute("href")) {
      return link.getAttribute("href");
    }
    return "../assets/images/icon-192.png";
  }

  function registerServiceWorker() {
    if (!("serviceWorker" in navigator)) return;
    const isSecure =
      global.location.protocol === "https:" ||
      global.location.hostname === "localhost" ||
      global.location.hostname === "127.0.0.1";
    if (!isSecure) return;

    const swUrl = "/sw.js";
    navigator.serviceWorker
      .register(swUrl, { scope: "/" })
      .catch(() => {
        // Fallback relative registration for subpath hosting
        navigator.serviceWorker.register("../sw.js").catch(() => {});
      });
  }

  function showToast(message) {
    let toast = document.getElementById("abb-pwa-toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "abb-pwa-toast";
      toast.className = "pwa-toast";
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add("is-visible");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove("is-visible");
    }, 3800);
  }

  function syncInstallButtons() {
    const installedNow = isInstalled || isStandaloneMode();
    document.querySelectorAll("[data-pwa-install]").forEach((btn) => {
      btn.hidden = installedNow;
      btn.classList.toggle("is-native-ready", Boolean(deferredPrompt));
      const labelEl = btn.querySelector("[data-pwa-install-label]");
      if (labelEl) {
        labelEl.textContent = "Download App";
      }
    });
  }

  function buildPlatformStepsHtml() {
    const { isIOS, isAndroid, isEdge, isSafari } = detectPlatform();

    if (isIOS) {
      return `
        <p class="pwa-modal__intro">
          Install <strong>Aruna's Bridal Bloom</strong> on your iPhone or iPad for one-tap booking and instant offline access:
        </p>
        <ol class="pwa-steps">
          <li><strong>1.</strong> Tap the <strong>Share</strong> button (<span aria-hidden="true">&#9744;&uarr;</span>) in Safari's toolbar.</li>
          <li><strong>2.</strong> Scroll down and select <strong>Add to Home Screen</strong>.</li>
          <li><strong>3.</strong> Tap <strong>Add</strong> in the top-right corner to place the app icon on your Home Screen.</li>
        </ol>
      `;
    }

    if (isAndroid) {
      return `
        <p class="pwa-modal__intro">
          Install <strong>Aruna's Bridal Bloom</strong> on your Android device for a full-screen app experience:
        </p>
        <ol class="pwa-steps">
          <li><strong>1.</strong> Open your browser menu (<strong>&#8942;</strong> in the top-right corner).</li>
          <li><strong>2.</strong> Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
          <li><strong>3.</strong> Confirm <strong>Install</strong> to add Bridal Bloom to your apps drawer.</li>
        </ol>
      `;
    }

    if (isSafari) {
      return `
        <p class="pwa-modal__intro">
          Save <strong>Aruna's Bridal Bloom</strong> to your Mac Dock for instant standalone access:
        </p>
        <ol class="pwa-steps">
          <li><strong>1.</strong> In Safari's menu bar, click <strong>File &rarr; Add to Dock...</strong> (or click the <strong>Share</strong> icon).</li>
          <li><strong>2.</strong> Click <strong>Add</strong> to install it as a standalone app.</li>
        </ol>
      `;
    }

    const browserLabel = isEdge ? "Microsoft Edge" : "Chrome / Desktop Browser";
    return `
      <p class="pwa-modal__intro">
        Install <strong>Aruna's Bridal Bloom</strong> on your computer for quick standalone access from your desktop or taskbar:
      </p>
      <ol class="pwa-steps">
        <li><strong>1.</strong> Look for the <strong>Install app</strong> icon in the right side of your ${browserLabel} address bar.</li>
        <li><strong>2.</strong> Or open the browser menu (<strong>&#8942;</strong>) &rarr; <strong>Cast, save, and share / Apps</strong> &rarr; <strong>Install Aruna's Bridal Bloom</strong>.</li>
      </ol>
    `;
  }

  function ensureModal() {
    if (modalEl) return modalEl;

    modalEl = document.createElement("div");
    modalEl.id = "pwa-install-modal";
    modalEl.className = "pwa-modal-backdrop";
    modalEl.setAttribute("role", "dialog");
    modalEl.setAttribute("aria-modal", "true");
    modalEl.setAttribute("aria-labelledby", "pwa-modal-title");
    modalEl.hidden = true;

    const iconUrl = resolveIconUrl();
    modalEl.innerHTML = `
      <div class="pwa-modal">
        <button type="button" class="pwa-modal__close" data-pwa-modal-close aria-label="Close download dialog">&times;</button>
        <div class="pwa-modal__brand">
          <img src="${iconUrl}" alt="Aruna's Bridal Bloom App Icon" class="pwa-modal__icon" width="52" height="52" />
          <div>
            <div class="pwa-modal__eyebrow">Progressive Web App</div>
            <h2 id="pwa-modal-title" class="pwa-modal__title">Download Bridal Bloom</h2>
          </div>
        </div>
        <div id="pwa-modal-body" class="pwa-modal__body"></div>
        <div class="pwa-modal__actions">
          <button type="button" id="pwa-modal-native-btn" class="btn btn-primary" hidden>Install App Now</button>
          <button type="button" class="btn btn-outline-dark" data-pwa-modal-close>Got It</button>
        </div>
      </div>
    `;

    document.body.appendChild(modalEl);

    modalEl.addEventListener("click", (e) => {
      if (e.target === modalEl || e.target.closest("[data-pwa-modal-close]")) {
        closeModal();
      }
    });

    const nativeBtn = modalEl.querySelector("#pwa-modal-native-btn");
    nativeBtn?.addEventListener("click", async () => {
      if (!deferredPrompt) return;
      const promptEvent = deferredPrompt;
      deferredPrompt = null;
      syncInstallButtons();
      closeModal();
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice && choice.outcome === "accepted") {
          showToast("Installing Aruna's Bridal Bloom...");
        }
      } catch {
        // Ignore if prompt failed
      }
    });

    return modalEl;
  }

  function openModal() {
    const modal = ensureModal();
    const bodyEl = modal.querySelector("#pwa-modal-body");
    const nativeBtn = modal.querySelector("#pwa-modal-native-btn");
    if (bodyEl) {
      bodyEl.innerHTML = buildPlatformStepsHtml();
    }
    if (nativeBtn) {
      nativeBtn.hidden = !deferredPrompt;
    }
    modal.hidden = false;
    modal.classList.add("is-open");
  }

  function closeModal() {
    if (!modalEl) return;
    modalEl.classList.remove("is-open");
    modalEl.hidden = true;
  }

  async function triggerInstall() {
    const mobileDrawer = document.getElementById("mobile-nav-drawer");
    if (mobileDrawer) {
      mobileDrawer.classList.remove("is-open");
    }

    if (isStandaloneMode()) {
      showToast("Aruna's Bridal Bloom is already installed.");
      return;
    }

    if (deferredPrompt) {
      const promptEvent = deferredPrompt;
      deferredPrompt = null;
      syncInstallButtons();
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice && choice.outcome === "accepted") {
          showToast("Installing Aruna's Bridal Bloom...");
        }
      } catch {
        openModal();
      }
      return;
    }

    openModal();
  }

  function init() {
    registerServiceWorker();
    syncInstallButtons();

    document.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-pwa-install]");
      if (!btn) return;
      e.preventDefault();
      triggerInstall();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modalEl && !modalEl.hidden) {
        closeModal();
      }
    });
  }

  global.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    syncInstallButtons();
  });

  global.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    isInstalled = true;
    syncInstallButtons();
    closeModal();
    showToast("Aruna's Bridal Bloom app installed!");
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  global.BridalPWA = {
    triggerInstall,
    openModal,
    closeModal,
    isStandaloneMode,
    canPromptNative: () => Boolean(deferredPrompt),
  };
})(window);
