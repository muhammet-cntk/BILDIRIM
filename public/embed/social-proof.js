(function () {
  'use strict';

  try {
    var scriptEl =
      document.currentScript ||
      document.querySelector('script[data-store-id][src*="social-proof.js"]');
    if (!scriptEl) return;

    var storeId = scriptEl.getAttribute('data-store-id');
    if (!storeId) return;

    var scriptSrc = scriptEl.getAttribute('src') || '';
    var apiBase = scriptEl.getAttribute('data-api-base');
    if (!apiBase) {
      try {
        apiBase = new URL(scriptSrc, window.location.href).origin;
      } catch (_err) {
        apiBase = window.location.origin;
      }
    }

    var DISMISS_KEY = 'sp_dismissed_' + storeId;
    var SHOWN_KEY = 'sp_shown_' + storeId;
    var SESSION_KEY = 'sp_session_' + storeId;

    if (window.sessionStorage && sessionStorage.getItem(DISMISS_KEY) === '1') {
      return;
    }

    var getSessionId = function () {
      if (!window.sessionStorage) {
        return 'ephemeral-' + Math.random().toString(36).slice(2, 12);
      }
      var existing = sessionStorage.getItem(SESSION_KEY);
      if (existing) return existing;
      var created =
        window.crypto && crypto.randomUUID
          ? crypto.randomUUID()
          : 'sess-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10);
      sessionStorage.setItem(SESSION_KEY, created);
      return created;
    };

    var getShownIds = function () {
      if (!window.sessionStorage) return [];
      try {
        var raw = sessionStorage.getItem(SHOWN_KEY);
        return raw ? JSON.parse(raw) : [];
      } catch (_err) {
        return [];
      }
    };

    var markShownId = function (id) {
      if (!window.sessionStorage) return;
      try {
        var list = getShownIds();
        if (list.indexOf(id) === -1) {
          list.push(id);
          sessionStorage.setItem(SHOWN_KEY, JSON.stringify(list));
        }
      } catch (_err) {
        // Ignore storage quota errors silently
      }
    };

    var isMobileViewport = function () {
      return window.innerWidth <= 640;
    };

    var prefersReducedMotion = function () {
      return (
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      );
    };

    var reportImpression = function (eventId, sessionId) {
      try {
        fetch(apiBase + '/api/public/stores/' + encodeURIComponent(storeId) + '/impressions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ eventId: eventId, sessionId: sessionId }),
          keepalive: true,
        }).catch(function () {});
      } catch (_err) {
        // Fail silently
      }
    };

    var initPlayer = function (payload) {
      if (!payload || !payload.settings || !payload.settings.enabled) return;
      var settings = payload.settings;
      if (!settings.showOnMobile && isMobileViewport()) return;

      var allItems = Array.isArray(payload.notifications) ? payload.notifications : [];
      if (allItems.length === 0) return;

      var shownIds = getShownIds();
      var queue = allItems.filter(function (item) {
        return shownIds.indexOf(item.id) === -1;
      });

      if (queue.length === 0) return;

      var sessionId = getSessionId();
      var maxCount = Math.min(settings.maxPerSession || 5, queue.length);
      var shownInRun = 0;
      var currentIndex = 0;
      var dismissed = false;
      var activeTimer = null;
      var nextTimer = null;

      var container = document.createElement('aside');
      container.setAttribute('role', 'status');
      container.setAttribute('aria-live', 'polite');
      container.setAttribute('aria-atomic', 'true');

      var theme = settings.theme || {};
      var isRight = settings.position === 'bottom_right';
      var reduced = prefersReducedMotion();

      container.style.position = 'fixed';
      container.style.bottom = '16px';
      container.style[isRight ? 'right' : 'left'] = '16px';
      container.style.zIndex = '2147483000';
      container.style.maxWidth = 'calc(100vw - 32px)';
      container.style.width = '340px';
      container.style.boxSizing = 'border-box';
      container.style.fontFamily =
        '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      container.style.backgroundColor = theme.backgroundColor || '#ffffff';
      container.style.color = theme.textColor || '#0f172a';
      container.style.border = '1px solid ' + (theme.borderColor || '#e2e8f0');
      container.style.borderRadius = (typeof theme.borderRadius === 'number' ? theme.borderRadius : 12) + 'px';
      container.style.boxShadow = '0 10px 25px -5px rgba(15, 23, 42, 0.14)';
      container.style.padding = '12px 14px';
      container.style.display = 'none';
      container.style.pointerEvents = 'auto';
      container.style.transition = reduced ? 'none' : 'opacity 180ms ease, transform 180ms ease';

      var cleanup = function () {
        dismissed = true;
        if (activeTimer) clearTimeout(activeTimer);
        if (nextTimer) clearTimeout(nextTimer);
        container.style.display = 'none';
        if (container.parentNode) {
          container.parentNode.removeChild(container);
        }
        if (window.sessionStorage) {
          try {
            sessionStorage.setItem(DISMISS_KEY, '1');
          } catch (_err) {}
        }
      };

      var renderItem = function (item) {
        while (container.firstChild) {
          container.removeChild(container.firstChild);
        }

        var row = document.createElement('div');
        row.style.display = 'flex';
        row.style.alignItems = 'flex-start';
        row.style.gap = '10px';

        if (settings.showProductImage && item.productImageUrl) {
          var img = document.createElement('img');
          img.src = item.productImageUrl;
          img.alt = item.productTitle || 'Ürün görseli';
          img.width = 44;
          img.height = 44;
          img.style.width = '44px';
          img.style.height = '44px';
          img.style.borderRadius = '8px';
          img.style.objectFit = 'cover';
          img.style.flexShrink = '0';
          img.onerror = function () {
            if (img.parentNode) img.parentNode.removeChild(img);
          };
          row.appendChild(img);
        }

        var content = document.createElement('div');
        content.style.flex = '1';
        content.style.minWidth = '0';

        var topLine = document.createElement('div');
        topLine.style.display = 'flex';
        topLine.style.alignItems = 'center';
        topLine.style.gap = '6px';
        topLine.style.marginBottom = '2px';

        var dot = document.createElement('span');
        dot.setAttribute('aria-hidden', 'true');
        dot.style.width = '7px';
        dot.style.height = '7px';
        dot.style.borderRadius = '9999px';
        dot.style.backgroundColor = theme.accentColor || '#0f766e';
        dot.style.flexShrink = '0';
        topLine.appendChild(dot);

        if (item.isDemo) {
          var badge = document.createElement('span');
          badge.textContent = 'Demo';
          badge.style.fontSize = '10px';
          badge.style.fontWeight = '600';
          badge.style.padding = '1px 6px';
          badge.style.borderRadius = '9999px';
          badge.style.backgroundColor = '#fef3c7';
          badge.style.color = '#92400e';
          topLine.appendChild(badge);
        }

        var headline = document.createElement('p');
        headline.textContent = item.headline || '';
        headline.style.margin = '0';
        headline.style.fontSize = '13px';
        headline.style.fontWeight = '600';
        headline.style.lineHeight = '1.35';
        headline.style.wordBreak = 'break-word';
        content.appendChild(topLine);
        content.appendChild(headline);

        if (item.subtext) {
          var sub = document.createElement('p');
          sub.textContent = item.subtext;
          sub.style.margin = '3px 0 0 0';
          sub.style.fontSize = '12px';
          sub.style.opacity = '0.82';
          sub.style.lineHeight = '1.35';
          sub.style.wordBreak = 'break-word';
          content.appendChild(sub);
        }

        var closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.textContent = '×';
        closeBtn.setAttribute('aria-label', 'Bildirimi kapat');
        closeBtn.style.background = 'transparent';
        closeBtn.style.border = 'none';
        closeBtn.style.color = theme.textColor || '#0f172a';
        closeBtn.style.opacity = '0.65';
        closeBtn.style.cursor = 'pointer';
        closeBtn.style.fontSize = '18px';
        closeBtn.style.lineHeight = '1';
        closeBtn.style.padding = '2px 4px';
        closeBtn.style.flexShrink = '0';
        closeBtn.onclick = cleanup;

        row.appendChild(content);
        row.appendChild(closeBtn);
        container.appendChild(row);
      };

      var handleKeyDown = function (e) {
        if (e.key === 'Escape' && container.style.display !== 'none') {
          cleanup();
        }
      };

      document.addEventListener('keydown', handleKeyDown);
      document.body.appendChild(container);

      var scheduleNext = function () {
        if (dismissed || shownInRun >= maxCount || currentIndex >= queue.length) {
          return;
        }

        var item = queue[currentIndex];
        currentIndex += 1;
        shownInRun += 1;

        renderItem(item);
        container.style.display = 'block';
        markShownId(item.id);
        reportImpression(item.id, sessionId);

        var durationMs = Math.max(2, settings.displayDurationSeconds || 6) * 1000;
        var intervalMs = Math.max(3, settings.intervalSeconds || 12) * 1000;

        activeTimer = setTimeout(function () {
          if (dismissed) return;
          container.style.display = 'none';
          if (shownInRun < maxCount && currentIndex < queue.length) {
            nextTimer = setTimeout(scheduleNext, intervalMs);
          }
        }, durationMs);
      };

      var initialDelayMs = Math.max(0, settings.initialDelaySeconds || 4) * 1000;
      nextTimer = setTimeout(scheduleNext, initialDelayMs);
    };

    fetch(apiBase + '/api/public/stores/' + encodeURIComponent(storeId) + '/notifications', {
      method: 'GET',
      mode: 'cors',
    })
      .then(function (res) {
        if (!res.ok) return null;
        return res.json();
      })
      .then(function (data) {
        if (data) initPlayer(data);
      })
      .catch(function () {
        // Fail silently on network or API errors
      });
  } catch (_err) {
    // Never disrupt host storefront
  }
})();
