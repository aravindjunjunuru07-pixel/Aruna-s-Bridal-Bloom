/* ==========================================================================
   Aruna's Bridal Bloom — Environment & Hosting API Configuration
   ========================================================================== */

(function (global) {
  "use strict";

  // DEPLOYMENT CONFIGURATION (Cloudflare Pages Frontend + Render Python Backend):
  // - Keep API_BASE as "" for local Flask development (http://127.0.0.1:5000)
  //   or single-origin hosting.
  // - Before deploying static files to Cloudflare Pages, set API_BASE to your
  //   deployed Render Web Service URL (NO trailing slash), for example:
  //     API_BASE: "https://arunas-bridal-bloom-api.onrender.com"
  const HOSTING_CONFIG = {
    API_BASE: "",
  };

  function getApiBase() {
    const configured = String(HOSTING_CONFIG.API_BASE || "").trim().replace(/\/+$/, "");
    if (configured) return configured;

    const host = window.location.hostname || "";
    const isLocalHost = ["127.0.0.1", "localhost", ""].includes(host);
    if (window.location.protocol === "file:" || (isLocalHost && window.location.port && window.location.port !== "5000")) {
      return "http://127.0.0.1:5000";
    }
    return "";
  }

  global.ABBConfig = {
    HOSTING_CONFIG,
    getApiBase,
  };
})(window);
