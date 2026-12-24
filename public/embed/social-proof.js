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

    var reportImpression = function (item, sessionId) {
      try {
        var payloadBody =
          item && item.isPromotion && item.productId
            ? { productId: item.productId, sessionId: sessionId }
            : { eventId: item.id, sessionId: sessionId };

        fetch(apiBase + '/api/public/stores/' + encodeURIComponent(storeId) + '/impressions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payloadBody),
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
      var loopPool = Boolean(settings.loopNotifications);
      var queue = loopPool
        ? allItems.slice()
        : allItems.filter(function (item) {
            return shownIds.indexOf(item.id) === -1;
          });

      if (queue.length === 0) return;

      var sessionId = getSessionId();
      var maxCount = loopPool
        ? settings.maxPerSession || 5
        : Math.min(settings.maxPerSession || 5, queue.length);
      var shownInRun = 0;
      var currentIndex = 0;
      var dismissed = false;
      var activeTimer = null;
      var nextTimer = null;

      var container = document.createElement('aside');
      container.setAttribute('data-sp-widget', storeId);
      container.setAttribute('role', 'status');
      container.setAttribute('aria-live', 'polite');
      container.setAttribute('aria-atomic', 'true');

      var theme = settings.theme || {};
      var preset =
        theme.preset === 'minimal' ||
        theme.preset === 'compact' ||
        theme.preset === 'adaptive'
          ? theme.preset
          : 'modern';
      var isAdaptive = preset === 'adaptive';
      var isMobile = isMobileViewport();
      var isRight = settings.position === 'bottom_right';
      var reduced = prefersReducedMotion();

      var hexToRgba = function (hex, alpha) {
        if (!hex || typeof hex !== 'string') return hex;
        var cleaned = hex.replace('#', '');
        if (cleaned.length !== 6) return hex;
        var r = parseInt(cleaned.slice(0, 2), 16);
        var g = parseInt(cleaned.slice(2, 4), 16);
        var b = parseInt(cleaned.slice(4, 6), 16);
        if (isNaN(r) || isNaN(g) || isNaN(b)) return hex;
        return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + alpha + ')';
      };

      var bgColor = theme.backgroundColor || '#14171a';
      var textColor = theme.textColor || '#f8fafc';
      var accentColor = theme.accentColor || '#10b981';
      var borderColor = theme.borderColor || '#2a2f36';
      var borderRadius = typeof theme.borderRadius === 'number' ? theme.borderRadius : 14;

      var presetShadow = isAdaptive
        ? '0 0 0 1px rgba(0, 0, 0, 0.25), 0 16px 38px -10px rgba(0, 0, 0, 0.45)'
        : preset === 'minimal'
          ? '0 4px 12px -2px rgba(15, 23, 42, 0.08)'
          : '0 14px 34px -10px rgba(0, 0, 0, 0.45)';
      var presetPadding =
        preset === 'compact' ? '10px 12px' : '12px 14px';
      var presetWidth =
        preset === 'compact' ? '316px' : preset === 'minimal' ? '348px' : '364px';

      container.style.position = 'fixed';
      container.style.bottom = isMobile ? '12px' : '16px';
      container.style[isRight ? 'right' : 'left'] = isMobile ? '12px' : '16px';
      container.style.zIndex = '2147483000';
      container.style.maxWidth = isMobile ? 'calc(100vw - 24px)' : 'calc(100vw - 32px)';
      container.style.width = isMobile ? 'calc(100vw - 24px)' : presetWidth;
      container.style.boxSizing = 'border-box';
      container.style.fontFamily =
        '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      container.style.backgroundColor = isAdaptive ? hexToRgba(bgColor, 0.84) : bgColor;
      container.style.color = textColor;
      container.style.border =
        '1px solid ' + (isAdaptive ? 'rgba(255, 255, 255, 0.16)' : borderColor);
      container.style.borderRadius = borderRadius + 'px';
      container.style.boxShadow = presetShadow;
      if (isAdaptive) {
        container.style.backdropFilter = 'blur(14px) saturate(160%)';
        container.style.webkitBackdropFilter = 'blur(14px) saturate(160%)';
      }
      container.style.overflow = 'hidden';
      container.style.display = 'none';
      container.style.pointerEvents = 'auto';
      container.style.opacity = reduced ? '1' : '0';
      container.style.transform = reduced ? 'none' : 'translateY(10px)';
      container.style.transition = reduced
        ? 'none'
        : 'opacity 220ms ease, transform 220ms ease';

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

      var createSvgElement = function (tag, attrs) {
        var el = document.createElementNS('http://www.w3.org/2000/svg', tag);
        for (var key in attrs) {
          if (Object.prototype.hasOwnProperty.call(attrs, key)) {
            el.setAttribute(key, attrs[key]);
          }
        }
        return el;
      };

      var renderItem = function (item, durationMs) {
        while (container.firstChild) {
          container.removeChild(container.firstChild);
        }

        var body = document.createElement('div');
        body.style.display = 'flex';
        body.style.alignItems = 'center';
        body.style.gap = '12px';
        body.style.padding = presetPadding;

        if (item.productUrl) {
          body.style.cursor = 'pointer';
          body.setAttribute('role', 'link');
          body.setAttribute('tabindex', '0');
          body.onclick = function (e) {
            if (e && e.target && e.target.tagName === 'BUTTON') return;
            window.open(item.productUrl, '_blank', 'noopener,noreferrer');
          };
          body.onkeydown = function (e) {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              window.open(item.productUrl, '_blank', 'noopener,noreferrer');
            }
          };
        }

        if (settings.showProductImage) {
          var imgSize = preset === 'compact' ? 44 : preset === 'minimal' ? 48 : 54;
          var thumbWrap = document.createElement('div');
          thumbWrap.style.position = 'relative';
          thumbWrap.style.flexShrink = '0';

          var thumbBox = document.createElement('div');
          thumbBox.style.width = imgSize + 'px';
          thumbBox.style.height = imgSize + 'px';
          thumbBox.style.borderRadius = '10px';
          thumbBox.style.border = '1px solid ' + borderColor;
          thumbBox.style.backgroundColor = 'rgba(148, 163, 184, 0.12)';
          thumbBox.style.display = 'flex';
          thumbBox.style.alignItems = 'center';
          thumbBox.style.justifyContent = 'center';
          thumbBox.style.overflow = 'hidden';

          var appendFallbackIcon = function () {
            while (thumbBox.firstChild) thumbBox.removeChild(thumbBox.firstChild);
            var bagSvg = createSvgElement('svg', {
              width: '20',
              height: '20',
              viewBox: '0 0 24 24',
              fill: 'none',
              stroke: textColor,
              'stroke-width': '1.8',
              'stroke-linecap': 'round',
              'stroke-linejoin': 'round',
              'aria-hidden': 'true',
            });
            bagSvg.style.opacity = '0.7';
            bagSvg.appendChild(
              createSvgElement('path', { d: 'M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z' }),
            );
            bagSvg.appendChild(createSvgElement('line', { x1: '3', y1: '6', x2: '21', y2: '6' }));
            bagSvg.appendChild(createSvgElement('path', { d: 'M16 10a4 4 0 0 1-8 0' }));
            thumbBox.appendChild(bagSvg);
          };

          if (item.productImageUrl) {
            var img = document.createElement('img');
            img.src = item.productImageUrl;
            img.alt = item.productTitle || 'Ürün görseli';
            img.width = imgSize;
            img.height = imgSize;
            img.style.width = '100%';
            img.style.height = '100%';
            img.style.objectFit = 'cover';
            img.onerror = appendFallbackIcon;
            thumbBox.appendChild(img);
          } else {
            appendFallbackIcon();
          }

          var verifiedBadge = document.createElement('span');
          verifiedBadge.setAttribute('aria-hidden', 'true');
          verifiedBadge.style.position = 'absolute';
          verifiedBadge.style.bottom = '-3px';
          verifiedBadge.style.right = '-3px';
          verifiedBadge.style.width = '18px';
          verifiedBadge.style.height = '18px';
          verifiedBadge.style.borderRadius = '9999px';
          verifiedBadge.style.backgroundColor = accentColor;
          verifiedBadge.style.boxShadow = '0 0 0 2px ' + bgColor;
          verifiedBadge.style.display = 'flex';
          verifiedBadge.style.alignItems = 'center';
          verifiedBadge.style.justifyContent = 'center';

          var checkSvg = createSvgElement('svg', {
            width: '10',
            height: '10',
            viewBox: '0 0 24 24',
            fill: 'none',
            stroke: '#ffffff',
            'stroke-width': '3',
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round',
          });
          checkSvg.appendChild(createSvgElement('polyline', { points: '20 6 9 17 4 12' }));
          verifiedBadge.appendChild(checkSvg);

          thumbWrap.appendChild(thumbBox);
          thumbWrap.appendChild(verifiedBadge);
          body.appendChild(thumbWrap);
        }

        var content = document.createElement('div');
        content.style.flex = '1';
        content.style.minWidth = '0';

        var headerRow = document.createElement('div');
        headerRow.style.display = 'flex';
        headerRow.style.alignItems = 'center';
        headerRow.style.justifyContent = 'space-between';
        headerRow.style.gap = '8px';

        var titleGroup = document.createElement('div');
        titleGroup.style.display = 'flex';
        titleGroup.style.alignItems = 'center';
        titleGroup.style.gap = '6px';
        titleGroup.style.minWidth = '0';

        var actorEl = document.createElement('span');
        actorEl.textContent = item.actorName || item.headline || '';
        actorEl.style.fontSize = preset === 'compact' ? '12px' : '13px';
        actorEl.style.fontWeight = '600';
        actorEl.style.lineHeight = '1.25';
        actorEl.style.whiteSpace = 'nowrap';
        actorEl.style.overflow = 'hidden';
        actorEl.style.textOverflow = 'ellipsis';
        titleGroup.appendChild(actorEl);

        if (item.city) {
          var cityEl = document.createElement('span');
          cityEl.textContent = '• ' + item.city;
          cityEl.style.fontSize = preset === 'compact' ? '11px' : '12px';
          cityEl.style.opacity = '0.65';
          cityEl.style.whiteSpace = 'nowrap';
          cityEl.style.overflow = 'hidden';
          cityEl.style.textOverflow = 'ellipsis';
          titleGroup.appendChild(cityEl);
        }

        if (item.isDemo) {
          var badge = document.createElement('span');
          badge.textContent = 'Demo';
          badge.style.fontSize = '10px';
          badge.style.fontWeight = '600';
          badge.style.padding = '1px 6px';
          badge.style.borderRadius = '9999px';
          badge.style.backgroundColor = 'rgba(245, 158, 11, 0.18)';
          badge.style.color = '#f59e0b';
          badge.style.flexShrink = '0';
          titleGroup.appendChild(badge);
        }

        var closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.textContent = '×';
        closeBtn.setAttribute('aria-label', 'Bildirimi kapat');
        closeBtn.style.background = 'transparent';
        closeBtn.style.border = 'none';
        closeBtn.style.color = textColor;
        closeBtn.style.opacity = '0.55';
        closeBtn.style.cursor = 'pointer';
        closeBtn.style.fontSize = '16px';
        closeBtn.style.lineHeight = '1';
        closeBtn.style.padding = '2px';
        closeBtn.style.flexShrink = '0';
        closeBtn.onclick = function (e) {
          if (e && e.stopPropagation) e.stopPropagation();
          cleanup();
        };

        headerRow.appendChild(titleGroup);
        headerRow.appendChild(closeBtn);
        content.appendChild(headerRow);

        var productText = item.productTitle || item.subtext || '';
        if (productText) {
          var prodEl = document.createElement('p');
          prodEl.textContent = productText;
          prodEl.style.margin = '2px 0 0 0';
          prodEl.style.fontSize = preset === 'compact' ? '11px' : '12px';
          prodEl.style.opacity = '0.9';
          prodEl.style.lineHeight = '1.35';
          prodEl.style.whiteSpace = 'nowrap';
          prodEl.style.overflow = 'hidden';
          prodEl.style.textOverflow = 'ellipsis';
          content.appendChild(prodEl);
        }

        var metaRow = document.createElement('div');
        metaRow.style.display = 'flex';
        metaRow.style.alignItems = 'center';
        metaRow.style.gap = '6px';
        metaRow.style.marginTop = '5px';
        metaRow.style.fontSize = preset === 'compact' ? '10px' : '11px';

        var dot = document.createElement('span');
        dot.setAttribute('aria-hidden', 'true');
        dot.style.width = '6px';
        dot.style.height = '6px';
        dot.style.borderRadius = '9999px';
        dot.style.backgroundColor = accentColor;
        dot.style.boxShadow = '0 0 0 3px ' + accentColor + '28';
        dot.style.flexShrink = '0';
        metaRow.appendChild(dot);

        var actionEl = document.createElement('span');
        actionEl.textContent = item.actionLabel || 'Satın alındı';
        actionEl.style.color = accentColor;
        actionEl.style.fontWeight = '600';
        metaRow.appendChild(actionEl);

        if (item.relativeTime) {
          var timeEl = document.createElement('span');
          timeEl.textContent = '• ' + item.relativeTime;
          timeEl.style.opacity = '0.65';
          metaRow.appendChild(timeEl);
        }

        content.appendChild(metaRow);
        body.appendChild(content);
        container.appendChild(body);

        var progressTrack = document.createElement('div');
        progressTrack.style.height = '3px';
        progressTrack.style.width = '100%';
        progressTrack.style.backgroundColor = 'rgba(148, 163, 184, 0.16)';

        var progressBar = document.createElement('div');
        progressBar.style.height = '100%';
        progressBar.style.width = '100%';
        progressBar.style.background =
          'linear-gradient(90deg, ' + accentColor + ', ' + accentColor + 'cc)';
        progressBar.style.transition = reduced
          ? 'none'
          : 'width ' + durationMs + 'ms linear';
        progressTrack.appendChild(progressBar);
        container.appendChild(progressTrack);

        if (!reduced) {
          requestAnimationFrame(function () {
            requestAnimationFrame(function () {
              progressBar.style.width = '0%';
            });
          });
        }
      };

      var handleKeyDown = function (e) {
        if (e.key === 'Escape' && container.style.display !== 'none') {
          cleanup();
        }
      };

      document.addEventListener('keydown', handleKeyDown);
      document.body.appendChild(container);

      var isHovered = false;
      var hideNotification = function () {
        if (dismissed) return;
        container.style.display = 'none';
        var hasMore = loopPool ? queue.length > 0 : currentIndex < queue.length;
        if (shownInRun < maxCount && hasMore) {
          nextTimer = setTimeout(scheduleNext, Math.max(3, settings.intervalSeconds || 12) * 1000);
        }
      };

      container.addEventListener('mouseenter', function () {
        isHovered = true;
        if (activeTimer) {
          clearTimeout(activeTimer);
          activeTimer = null;
        }
      });

      container.addEventListener('mouseleave', function () {
        isHovered = false;
        if (!dismissed && container.style.display !== 'none') {
          activeTimer = setTimeout(hideNotification, 2000);
        }
      });

      var scheduleNext = function () {
        if (dismissed || shownInRun >= maxCount || queue.length === 0) {
          return;
        }
        if (currentIndex >= queue.length) {
          if (!loopPool) return;
          currentIndex = 0;
        }

        var item = queue[currentIndex];
        currentIndex += 1;
        shownInRun += 1;

        var durationMs = Math.max(2, settings.displayDurationSeconds || 6) * 1000;

        renderItem(item, durationMs);
        container.style.display = 'block';
        if (!reduced) {
          container.style.opacity = '0';
          container.style.transform = 'translateY(10px)';
          requestAnimationFrame(function () {
            container.style.opacity = '1';
            container.style.transform = 'translateY(0)';
          });
        }
        markShownId(item.id);
        reportImpression(item, sessionId);

        if (!isHovered) {
          activeTimer = setTimeout(hideNotification, durationMs);
        }
      };

      var initialDelayMs = Math.max(0, settings.initialDelaySeconds || 4) * 1000;
      nextTimer = setTimeout(scheduleNext, initialDelayMs);
    };

    fetch(apiBase + '/api/public/stores/' + encodeURIComponent(storeId) + '/notifications', {
      method: 'GET',
      mode: 'cors',
      cache: 'no-store',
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
