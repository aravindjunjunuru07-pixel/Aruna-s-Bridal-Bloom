/* ==========================================================================
   Aruna's Bridal Bloom — Shared Address & Precise GPS Location Picker
   Requests browser Geolocation permission, reverse-geocodes coordinates via
   /api/geocode/reverse, and renders a live Google Maps embed preview.
   Reused across Registration & Customer Profile Portal.
   ========================================================================== */

(function (global) {
  "use strict";

  const DEFAULT_API_BASE = global.ABBConfig ? global.ABBConfig.getApiBase() : "";

  function toNum(v) {
    if (v === null || v === undefined || v === "") return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }

  function buildGoogleMapsSearchUrl(loc) {
    const lat = toNum(loc?.latitude);
    const lng = toNum(loc?.longitude);
    if (lat !== null && lng !== null) {
      return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
    }
    const q = [loc?.address_line, loc?.landmark, loc?.city, loc?.state, loc?.pincode]
      .map((x) => String(x || "").trim())
      .filter(Boolean)
      .join(", ");
    if (!q) return "";
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
  }

  function buildGoogleMapsDirectionsUrl(loc) {
    const lat = toNum(loc?.latitude);
    const lng = toNum(loc?.longitude);
    if (lat !== null && lng !== null) {
      return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
    }
    const q = [loc?.address_line, loc?.landmark, loc?.city, loc?.state, loc?.pincode]
      .map((x) => String(x || "").trim())
      .filter(Boolean)
      .join(", ");
    if (!q) return "";
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}`;
  }

  function buildGoogleMapsEmbedUrl(loc) {
    const lat = toNum(loc?.latitude);
    const lng = toNum(loc?.longitude);
    if (lat !== null && lng !== null) {
      return `https://maps.google.com/maps?q=${lat},${lng}&z=16&output=embed`;
    }
    const q = [loc?.address_line, loc?.landmark, loc?.city, loc?.state, loc?.pincode]
      .map((x) => String(x || "").trim())
      .filter(Boolean)
      .join(", ");
    if (!q) return "";
    return `https://maps.google.com/maps?q=${encodeURIComponent(q)}&z=15&output=embed`;
  }

  function attach(cfg) {
    const apiBase = cfg.apiBase ?? DEFAULT_API_BASE;
    const getEl = (id) => (id ? document.getElementById(id) : null);

    const addrEl = getEl(cfg.addressLineId);
    const landEl = getEl(cfg.landmarkId);
    const cityEl = getEl(cfg.cityId);
    const stateEl = getEl(cfg.stateId);
    const pinEl = getEl(cfg.pincodeId);
    const latEl = getEl(cfg.latId);
    const lngEl = getEl(cfg.lngId);
    const accEl = getEl(cfg.accuracyId);
    const gpsBtn = getEl(cfg.gpsBtnId);
    const clearGpsBtn = getEl(cfg.clearGpsBtnId);
    const statusEl = getEl(cfg.statusId);
    const previewBoxEl = getEl(cfg.previewBoxId);
    const coordTextEl = getEl(cfg.coordTextId);
    const mapLinkEl = getEl(cfg.mapLinkId);
    const mapFrameEl = getEl(cfg.mapFrameId);

    function setStatus(msg, tone = "muted") {
      if (!statusEl) return;
      statusEl.textContent = msg;
      statusEl.hidden = !msg;
      statusEl.style.color =
        tone === "error"
          ? "var(--color-error)"
          : tone === "ok"
          ? "var(--color-accent-teal)"
          : "var(--color-ink-muted)";
    }

    function readValues() {
      return {
        address_line: addrEl?.value.trim() || "",
        landmark: landEl?.value.trim() || "",
        city: cityEl?.value.trim() || "",
        state: stateEl?.value.trim() || "",
        pincode: pinEl?.value.trim() || "",
        latitude: toNum(latEl?.value),
        longitude: toNum(lngEl?.value),
        location_accuracy_m: toNum(accEl?.value),
      };
    }

    function syncPreview() {
      const vals = readValues();
      const hasCoords = vals.latitude !== null && vals.longitude !== null;
      const searchUrl = buildGoogleMapsSearchUrl(vals);
      const embedUrl = buildGoogleMapsEmbedUrl(vals);

      if (clearGpsBtn) clearGpsBtn.hidden = !hasCoords;
      if (previewBoxEl) previewBoxEl.hidden = !hasCoords && !searchUrl;

      if (coordTextEl) {
        if (hasCoords) {
          const accPart = vals.location_accuracy_m ? ` (±${Math.round(vals.location_accuracy_m)}m precise GPS)` : " (GPS pinned)";
          coordTextEl.textContent = `${vals.latitude.toFixed(6)}, ${vals.longitude.toFixed(6)}${accPart}`;
        } else if (searchUrl) {
          coordTextEl.textContent = "Address preview (tap GPS above for exact doorstep coordinates)";
        } else {
          coordTextEl.textContent = "";
        }
      }

      if (mapLinkEl) {
        if (searchUrl) {
          mapLinkEl.href = searchUrl;
          mapLinkEl.hidden = false;
        } else {
          mapLinkEl.hidden = true;
        }
      }

      if (mapFrameEl) {
        if (hasCoords && embedUrl) {
          if (mapFrameEl.getAttribute("src") !== embedUrl) {
            mapFrameEl.setAttribute("src", embedUrl);
          }
          mapFrameEl.hidden = false;
        } else {
          mapFrameEl.setAttribute("src", "about:blank");
          mapFrameEl.hidden = true;
        }
      }
    }

    function setValues(data = {}) {
      if (addrEl) addrEl.value = data.address_line || "";
      if (landEl) landEl.value = data.landmark || "";
      if (cityEl) cityEl.value = data.city || "";
      if (stateEl) stateEl.value = data.state || "";
      if (pinEl) pinEl.value = data.pincode || "";
      if (latEl) latEl.value = data.latitude !== null && data.latitude !== undefined ? String(data.latitude) : "";
      if (lngEl) lngEl.value = data.longitude !== null && data.longitude !== undefined ? String(data.longitude) : "";
      if (accEl) accEl.value = data.location_accuracy_m ? String(data.location_accuracy_m) : "";
      syncPreview();
    }

    gpsBtn?.addEventListener("click", () => {
      if (!navigator.geolocation) {
        setStatus("Your browser does not support GPS location. Please type your full address below.", "error");
        return;
      }

      const prevLabel = gpsBtn.textContent;
      gpsBtn.disabled = true;
      gpsBtn.textContent = "Requesting GPS Permission...";
      setStatus("Please allow browser location permission for accurate doorstep navigation.", "muted");

      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lat = Number(pos.coords.latitude.toFixed(6));
          const lng = Number(pos.coords.longitude.toFixed(6));
          const acc = pos.coords.accuracy ? Math.round(pos.coords.accuracy) : null;

          if (latEl) latEl.value = String(lat);
          if (lngEl) lngEl.value = String(lng);
          if (accEl) accEl.value = acc ? String(acc) : "";
          syncPreview();

          setStatus(`Precise location captured (${lat}, ${lng}). Detecting nearby street details...`, "ok");

          try {
            const res = await fetch(`${apiBase}/api/geocode/reverse?lat=${lat}&lon=${lng}`);
            const geo = await res.json().catch(() => ({}));
            if (res.ok && geo?.ok && geo.geocoded) {
              if (addrEl && !addrEl.value.trim() && geo.address_line) addrEl.value = geo.address_line;
              if (landEl && !landEl.value.trim() && geo.landmark) landEl.value = geo.landmark;
              if (cityEl && !cityEl.value.trim() && geo.city) cityEl.value = geo.city;
              if (stateEl && !stateEl.value.trim() && geo.state) stateEl.value = geo.state;
              if (pinEl && !pinEl.value.trim() && geo.pincode) pinEl.value = geo.pincode;
              syncPreview();
              setStatus("GPS pinned & street fields auto-filled. Please add/verify your flat or house number.", "ok");
            } else {
              setStatus("GPS pin saved! Please enter your house/flat number & street details below.", "ok");
            }
          } catch {
            setStatus("GPS pin saved! Please verify your street address, city & pincode below.", "ok");
          } finally {
            gpsBtn.disabled = false;
            gpsBtn.textContent = "Update GPS Pin";
          }
        },
        (err) => {
          let msg = "Unable to capture GPS location. You can still type your full address below.";
          if (err?.code === 1) {
            msg = "Location permission was denied. Please enable location access in browser settings or type your address manually.";
          } else if (err?.code === 2) {
            msg = "GPS signal unavailable. Please move near a window or enter your full address manually.";
          } else if (err?.code === 3) {
            msg = "Location request timed out. Please retry or fill your address below.";
          }
          setStatus(msg, "error");
          gpsBtn.disabled = false;
          gpsBtn.textContent = prevLabel;
        },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
      );
    });

    clearGpsBtn?.addEventListener("click", () => {
      if (latEl) latEl.value = "";
      if (lngEl) lngEl.value = "";
      if (accEl) accEl.value = "";
      if (gpsBtn) gpsBtn.textContent = "Use Precise Current Location (GPS)";
      setStatus("GPS coordinates cleared. Manual address remains.", "muted");
      syncPreview();
    });

    [addrEl, landEl, cityEl, stateEl, pinEl].forEach((el) => {
      el?.addEventListener("input", syncPreview);
    });

    syncPreview();
    return { readValues, setValues, syncPreview, setStatus };
  }

  global.BridalLocationPicker = {
    attach,
    buildGoogleMapsSearchUrl,
    buildGoogleMapsDirectionsUrl,
    buildGoogleMapsEmbedUrl,
  };
})(window);
