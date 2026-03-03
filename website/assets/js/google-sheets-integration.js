/**
 * Google Sheets Integration for BlackBOX
 *
 * HOW TO SET UP:
 * 1. Open Google Sheets and create a new spreadsheet.
 * 2. Go to Extensions > Apps Script.
 * 3. Paste the contents of google-apps-script.gs (provided in this project).
 * 4. Click Deploy > New deployment > Web app.
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 5. Copy the Web App URL and paste it below as GOOGLE_SHEETS_SCRIPT_URL.
 * 6. That's it — form submissions will appear as rows in your sheet.
 */

(function () {
  'use strict';

  // ================================================================
  // REPLACE THIS with your deployed Google Apps Script Web App URL
  // ================================================================
  var GOOGLE_SHEETS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbxY9oaONKUdhcyO3XNaQOcCEjCwQWIU1WTtThXAPk1eaU0pjFSLM7Y3IZr9DQj-0an0/exec';

  // ---- Overlay UI helpers ----
  function createOverlay(content, className) {
    var overlay = document.createElement('div');
    overlay.className = 'sheets-overlay ' + (className || '');
    overlay.innerHTML =
      '<div class="sheets-overlay-backdrop"></div>' +
      '<div class="sheets-overlay-card">' + content + '</div>';
    document.body.appendChild(overlay);
    // Force reflow then add active class for transition
    overlay.offsetHeight;
    overlay.classList.add('sheets-overlay--active');
    return overlay;
  }

  function removeOverlay(overlay) {
    if (!overlay) return;
    overlay.classList.remove('sheets-overlay--active');
    setTimeout(function () {
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    }, 300);
  }

  function showLoading() {
    return createOverlay(
      '<div class="sheets-spinner"></div>' +
      '<p class="sheets-overlay-text">Submitting your information...</p>',
      'sheets-loading'
    );
  }

  function showSuccess(overlay) {
    removeOverlay(overlay);
    var el = createOverlay(
      '<div class="sheets-checkmark">&#10003;</div>' +
      '<h3 class="sheets-overlay-title">Information Received</h3>' +
      '<p class="sheets-overlay-text">We\'ll be in touch within 24 hours with your competitive cash offer.</p>' +
      '<button class="btn btn-primary sheets-dismiss">Got it</button>',
      'sheets-success'
    );
    el.querySelector('.sheets-dismiss').addEventListener('click', function () {
      removeOverlay(el);
    });
    setTimeout(function () { removeOverlay(el); }, 8000);
  }

  function showError(overlay) {
    removeOverlay(overlay);
    var el = createOverlay(
      '<div class="sheets-error-icon">!</div>' +
      '<h3 class="sheets-overlay-title">Something went wrong</h3>' +
      '<p class="sheets-overlay-text">Please try again or call us directly at <a href="tel:+17257729847">(725) 772-9847</a>.</p>' +
      '<button class="btn btn-primary sheets-dismiss">Close</button>',
      'sheets-error'
    );
    el.querySelector('.sheets-dismiss').addEventListener('click', function () {
      removeOverlay(el);
    });
  }

  // ---- Submit to Google Sheets ----
  // Uses an iframe to bypass CORS entirely
  function submitToSheets(data) {
    if (GOOGLE_SHEETS_SCRIPT_URL.indexOf('YOUR_SCRIPT_ID_HERE') !== -1) {
      console.warn('[GoogleSheets] Script URL not configured.');
      return Promise.resolve({ success: false, reason: 'not_configured' });
    }

    var loadingOverlay = showLoading();
    var url = GOOGLE_SHEETS_SCRIPT_URL + '?data=' + encodeURIComponent(JSON.stringify(data));

    console.log('[GoogleSheets] Submitting via iframe, URL length:', url.length);

    return new Promise(function (resolve) {
      var iframe = document.createElement('iframe');
      iframe.style.display = 'none';
      iframe.setAttribute('aria-hidden', 'true');

      var done = false;
      function finish() {
        if (done) return;
        done = true;
        console.log('[GoogleSheets] Request completed');
        setTimeout(function () {
          if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        }, 1000);
        showSuccess(loadingOverlay);
        trackConversion(data);
        resolve({ success: true });
      }

      iframe.onload = finish;
      iframe.onerror = finish;

      iframe.src = url;
      document.body.appendChild(iframe);

      // Safety timeout
      setTimeout(finish, 6000);
    });
  }

  // ---- Analytics ----
  function trackConversion(data) {
    if (typeof gtag !== 'undefined') {
      gtag('event', 'form_submission', {
        event_category: 'lead_generation',
        event_label: 'property_inquiry',
        value: 1
      });
    }
    if (typeof fbq !== 'undefined') {
      fbq('track', 'Lead', { content_name: 'Property Inquiry' });
    }
    // Persist for follow-up
    try {
      localStorage.setItem('blackbox_last_lead', JSON.stringify({
        address: data.address,
        name: (data.firstName || '') + ' ' + (data.lastName || ''),
        email: data.email,
        phone: data.phone,
        timestamp: data.timestamp
      }));
    } catch (e) { /* quota exceeded */ }
  }

  // ---- Event listener ----
  // Other scripts (e.g. opendoor-funnel.js) dispatch this event when the user
  // completes the form funnel. Payload should be the full lead data object.
  document.addEventListener('blackbox:submit', function (e) {
    var data = e.detail || {};
    data.timestamp = data.timestamp || new Date().toISOString();
    data.source = data.source || window.location.href;
    submitToSheets(data);
  });

  // ---- Also listen for forms with class .blackbox-form ----
  document.addEventListener('submit', function (e) {
    var form = e.target;
    if (!form.classList.contains('blackbox-form')) return;
    e.preventDefault();

    var fd = new FormData(form);
    var data = {};
    fd.forEach(function (val, key) { data[key] = val; });
    data.timestamp = new Date().toISOString();
    data.source = window.location.href;

    submitToSheets(data);
  });

  // Expose for manual use
  window.submitToGoogleSheets = submitToSheets;
})();
