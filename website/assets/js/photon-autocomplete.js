/**
 * Photon Autocomplete for BlackBOX
 * Uses the free Photon API (komoot.io) for address type-ahead suggestions.
 * No API key required.
 */
(function () {
  'use strict';

  var PHOTON_URL = 'https://photon.komoot.io/api/';
  var DEBOUNCE_MS = 300;
  var MAX_RESULTS = 5;
  var MIN_CHARS = 3;

  // ---- Utility ----
  function debounce(fn, ms) {
    var timer;
    return function () {
      var ctx = this, args = arguments;
      clearTimeout(timer);
      timer = setTimeout(function () { fn.apply(ctx, args); }, ms);
    };
  }

  // ---- Photon result parser ----
  function parseFeature(f) {
    var p = f.properties || {};
    var streetNumber = p.housenumber || '';
    var street = p.street || p.name || '';
    var city = p.city || p.county || '';
    var state = p.state || '';
    var zip = p.postcode || '';
    var country = p.country || '';

    var addressLine = (streetNumber ? streetNumber + ' ' : '') + street;
    var contextLine = [city, state, zip].filter(Boolean).join(', ');

    return {
      addressLine: addressLine.trim(),
      contextLine: contextLine,
      fullAddress: [addressLine.trim(), city, state, zip].filter(Boolean).join(', '),
      city: city,
      state: state,
      zip: zip,
      country: country,
      lat: f.geometry ? f.geometry.coordinates[1] : null,
      lon: f.geometry ? f.geometry.coordinates[0] : null
    };
  }

  // ---- Dropdown UI ----
  function createDropdown(input) {
    var dropdown = document.createElement('div');
    dropdown.className = 'photon-dropdown';
    dropdown.setAttribute('role', 'listbox');
    dropdown.setAttribute('aria-label', 'Address suggestions');
    dropdown.style.display = 'none';

    // Position relative to parent form
    var wrapper = input.parentElement;
    if (wrapper) {
      wrapper.style.position = 'relative';
    }

    // Insert after input
    input.parentNode.insertBefore(dropdown, input.nextSibling);
    return dropdown;
  }

  function renderResults(dropdown, results, onSelect) {
    dropdown.innerHTML = '';

    if (!results.length) {
      dropdown.style.display = 'none';
      return;
    }

    results.forEach(function (item, i) {
      var div = document.createElement('div');
      div.className = 'photon-item';
      div.setAttribute('role', 'option');
      div.setAttribute('data-index', i);
      div.innerHTML =
        '<div class="photon-item-icon"><svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M8 1a5 5 0 0 0-5 5c0 3.5 5 9 5 9s5-5.5 5-9a5 5 0 0 0-5-5zm0 7a2 2 0 1 1 0-4 2 2 0 0 1 0 4z"/></svg></div>' +
        '<div class="photon-item-text">' +
          '<div class="photon-item-address">' + escapeHtml(item.addressLine) + '</div>' +
          '<div class="photon-item-context">' + escapeHtml(item.contextLine) + '</div>' +
        '</div>';

      div.addEventListener('mousedown', function (e) {
        e.preventDefault(); // Prevent input blur
        onSelect(item);
      });

      dropdown.appendChild(div);
    });

    dropdown.style.display = 'block';
  }

  function escapeHtml(str) {
    var div = document.createElement('div');
    div.appendChild(document.createTextNode(str));
    return div.innerHTML;
  }

  // ---- Keyboard navigation ----
  function setupKeyboard(input, dropdown, onSelect, parsedResults) {
    var activeIndex = -1;

    input.addEventListener('keydown', function (e) {
      var items = dropdown.querySelectorAll('.photon-item');
      if (!items.length || dropdown.style.display === 'none') return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        activeIndex = Math.min(activeIndex + 1, items.length - 1);
        highlightItem(items, activeIndex);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        activeIndex = Math.max(activeIndex - 1, 0);
        highlightItem(items, activeIndex);
      } else if (e.key === 'Enter' && activeIndex >= 0) {
        e.preventDefault();
        var selected = parsedResults[activeIndex];
        if (selected) onSelect(selected);
      } else if (e.key === 'Escape') {
        dropdown.style.display = 'none';
        activeIndex = -1;
      }
    });

    // Reset index when results change
    return function resetIndex() { activeIndex = -1; };
  }

  function highlightItem(items, index) {
    for (var i = 0; i < items.length; i++) {
      items[i].classList.toggle('photon-item--active', i === index);
    }
  }

  // ---- Photon API fetch ----
  function fetchSuggestions(query, callback) {
    var params = '?q=' + encodeURIComponent(query) +
      '&limit=' + MAX_RESULTS +
      '&lang=en';

    var url = PHOTON_URL + params;

    fetch(url)
      .then(function (r) { return r.json(); })
      .then(function (data) {
        var features = (data && data.features) || [];
        // Filter to results that have a street (house-level addresses)
        var results = features.map(parseFeature).filter(function (r) {
          return r.addressLine.length > 0;
        });
        callback(results);
      })
      .catch(function (err) {
        console.warn('Photon API error:', err);
        callback([]);
      });
  }

  // ---- Selection handler ----
  function handleSelect(input, dropdown, item) {
    input.value = item.fullAddress;
    dropdown.style.display = 'none';

    // Store parsed data
    localStorage.setItem('blackbox_address', item.fullAddress);
    localStorage.setItem('blackbox_city', item.city);
    localStorage.setItem('blackbox_state', item.state);
    localStorage.setItem('blackbox_zip', item.zip);

    if (item.lat && item.lon) {
      localStorage.setItem('blackbox_coords', JSON.stringify({ lat: item.lat, lon: item.lon }));
    }

    // Store on the input for other scripts
    input.dataset.city = item.city;
    input.dataset.state = item.state;
    input.dataset.zip = item.zip;
    input.dataset.fullAddress = item.fullAddress;

    // Dispatch custom event
    input.dispatchEvent(new CustomEvent('photon:select', {
      bubbles: true,
      detail: item
    }));
  }

  // ---- Init per input ----
  function initInput(input) {
    if (input._photonInit) return;
    input._photonInit = true;

    var dropdown = createDropdown(input);
    var parsedResults = [];

    var onSelect = function (item) {
      handleSelect(input, dropdown, item);
    };

    var resetIndex = setupKeyboard(input, dropdown, onSelect, parsedResults);

    var search = debounce(function () {
      var val = input.value.trim();
      if (val.length < MIN_CHARS) {
        dropdown.style.display = 'none';
        return;
      }
      fetchSuggestions(val, function (results) {
        // Update the shared reference so keyboard handler can read it
        parsedResults.length = 0;
        results.forEach(function (r) { parsedResults.push(r); });
        resetIndex();
        renderResults(dropdown, results, onSelect);
      });
    }, DEBOUNCE_MS);

    input.addEventListener('input', search);

    input.addEventListener('focus', function () {
      if (parsedResults.length && input.value.trim().length >= MIN_CHARS) {
        dropdown.style.display = 'block';
      }
    });

    input.addEventListener('blur', function () {
      // Delay to allow mousedown on dropdown items
      setTimeout(function () { dropdown.style.display = 'none'; }, 200);
    });

    // Pre-populate from localStorage if the input is empty
    var saved = localStorage.getItem('blackbox_address');
    if (saved && !input.value) {
      input.value = saved;
    }
  }

  // ---- Bootstrap ----
  function init() {
    var selectors = ['#heroAddress', '#propertyAddress'];
    selectors.forEach(function (sel) {
      var el = document.querySelector(sel);
      if (el) initInput(el);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
