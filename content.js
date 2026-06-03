/**
 * Video Speed Controller \u2013 Content Script
 * Runs at document_idle in all frames.
 * Manages video detection, HUD injection, keyboard shortcuts,
 * and message handling from the popup and background service worker.
 */

(function () {
  'use strict';

  // \u2500\u2500\u2500 Guard: prevent double-injection in the same frame \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  if (window.__vscLoaded) return;
  window.__vscLoaded = true;

  // \u2500\u2500\u2500 Constants \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  const SPEED_MIN     = 0.1;
  const SPEED_MAX     = 16;
  const DEFAULT_STEP  = 0.25;
  const DEFAULT_SPEED = 1.0;
  const HUD_HIDE_DELAY = 2000; // ms after speed change before HUD fades

  // \u2500\u2500\u2500 State \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  // Map: video element \u2192 { hud wrapper element, hud index, hide timer }
  const videoMap = new Map();
  let   hudCounter   = 0;
  let   focusedVideo = null;  // the "active" video for keyboard shortcuts
  let   stepSize     = DEFAULT_STEP;
  let   rememberSpeed = false;
  let   isRTL        = false;

  // \u2500\u2500\u2500 i18n helpers \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  function msg(key, substitutions) {
    try {
      return chrome.i18n.getMessage(key, substitutions) || key;
    } catch (_) {
      return key;
    }
  }

  function detectRTL() {
    try {
      const lang = chrome.i18n.getUILanguage();
      return ['ar', 'he', 'fa', 'ur'].some(l => lang.startsWith(l));
    } catch (_) {
      return false;
    }
  }

  // \u2500\u2500\u2500 Speed formatting \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  function formatSpeed(n) {
    return parseFloat(n).toFixed(2) + msg('timesSymbol');
  }

  // \u2500\u2500\u2500 Clamp helper \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  function clamp(val, min, max) {
    return Math.min(Math.max(val, min), max);
  }

  // \u2500\u2500\u2500 Apply speed to a video element \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  function applySpeed(video, speed) {
    if (!video) return;
    const clamped = clamp(parseFloat(speed), SPEED_MIN, SPEED_MAX);
    video.playbackRate = clamped;
    updateHUDForVideo(video, clamped);

    if (rememberSpeed) {
      saveSpeedForDomain(clamped);
    }
  }

  // \u2500\u2500\u2500 Save speed for domain \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  function saveSpeedForDomain(speed) {
    const domain = location.hostname;
    if (!domain) return;
    chrome.storage.local.get('domainSpeeds', (res) => {
      const map = res.domainSpeeds || {};
      map[domain] = speed;
      chrome.storage.local.set({ domainSpeeds: map });
    });
  }

  // \u2500\u2500\u2500 Update HUD display for a specific video \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  function updateHUDForVideo(video, speed) {
    const entry = videoMap.get(video);
    if (!entry) return;
    const { wrapper } = entry;
    const speedEl = wrapper.querySelector('.vsc-hud-speed');
    if (speedEl) {
      const formatted = formatSpeed(speed);
      speedEl.textContent = formatted;
      speedEl.setAttribute(
        'aria-label',
        msg('hudSpeedAriaLabel', [formatted])
      );
    }
    // Flash animation
    const badge = wrapper.querySelector('.vsc-hud-badge');
    if (badge) {
      badge.classList.remove('vsc-flash');
      // Force reflow to restart animation
      void badge.offsetWidth;
      badge.classList.add('vsc-flash');
    }
    showHUD(video);
  }

  // \u2500\u2500\u2500 Show / hide HUD \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  function showHUD(video) {
    const entry = videoMap.get(video);
    if (!entry) return;
    const { wrapper } = entry;
    wrapper.classList.remove('vsc-hud-hidden');
    wrapper.classList.add('vsc-hud-visible');

    clearTimeout(entry.hideTimer);
    entry.hideTimer = setTimeout(() => {
      if (!entry.hovered) {
        wrapper.classList.remove('vsc-hud-visible');
        wrapper.classList.add('vsc-hud-hidden');
      }
    }, HUD_HIDE_DELAY);
  }

  function hideHUD(video) {
    const entry = videoMap.get(video);
    if (!entry || entry.hovered) return;
    const { wrapper } = entry;
    clearTimeout(entry.hideTimer);
    wrapper.classList.remove('vsc-hud-visible');
    wrapper.classList.add('vsc-hud-hidden');
  }

  // \u2500\u2500\u2500 Position HUD over its video \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  function positionHUD(video, wrapper, cornerPref) {
    const rect  = video.getBoundingClientRect();
    const scrollX = window.scrollX || window.pageXOffset;
    const scrollY = window.scrollY || window.pageYOffset;

    const top  = rect.top  + scrollY;
    const left = rect.left + scrollX;

    // Default corner: top-left, 8px inset
    const INSET = 8;
    const corner = cornerPref || 'top-left';

    let hudTop, hudLeft;

    if (corner === 'top-left') {
      hudTop  = top  + INSET;
      hudLeft = left + INSET;
    } else if (corner === 'top-right') {
      hudTop  = top  + INSET;
      // We'll set left, badge width is variable \u2014 use right via left offset
      // We'll set right as (left + rect.width - badge.offsetWidth - INSET)
      // but we don't know width yet \u2014 position absolutely and trust offsetWidth
      hudLeft = left + rect.width - (wrapper.offsetWidth || 120) - INSET;
    } else if (corner === 'bottom-left') {
      hudTop  = top  + rect.height - (wrapper.offsetHeight || 36) - INSET;
      hudLeft = left + INSET;
    } else if (corner === 'bottom-right') {
      hudTop  = top  + rect.height - (wrapper.offsetHeight || 36) - INSET;
      hudLeft = left + rect.width  - (wrapper.offsetWidth || 120) - INSET;
    } else {
      hudTop  = top  + INSET;
      hudLeft = left + INSET;
    }

    wrapper.style.top  = hudTop  + 'px';
    wrapper.style.left = hudLeft + 'px';
  }

  // \u2500\u2500\u2500 Load corner preference for domain \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  function getCornerPref(callback) {
    const domain = location.hostname;
    chrome.storage.local.get('hudCorners', (res) => {
      const map = res.hudCorners || {};
      callback(map[domain] || 'top-left');
    });
  }

  function saveCornerPref(corner) {
    const domain = location.hostname;
    chrome.storage.local.get('hudCorners', (res) => {
      const map = res.hudCorners || {};
      map[domain] = corner;
      chrome.storage.local.set({ hudCorners: map });
    });
  }

  // \u2500\u2500\u2500 Build HUD element \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  function buildHUD(video, index, corner) {
    const wrapper = document.createElement('div');
    wrapper.className  = 'vsc-hud-wrapper vsc-hud-hidden';
    wrapper.id         = 'vsc-hud-' + index;
    wrapper.setAttribute('role', 'region');
    wrapper.setAttribute('aria-label', msg('currentSpeedAriaLabel'));

    const badge = document.createElement('div');
    badge.className = 'vsc-hud-badge' + (isRTL ? ' vsc-rtl' : '');
    badge.setAttribute('data-dragging', 'false');

    // Decrease button
    const btnDecrease = document.createElement('button');
    btnDecrease.className  = 'vsc-hud-btn vsc-hud-btn-decrease';
    btnDecrease.textContent = msg('hudDecreaseLabel');
    btnDecrease.setAttribute('aria-label', msg('hudDecreaseAriaLabel'));
    btnDecrease.setAttribute('type', 'button');

    // Divider
    const div1 = document.createElement('span');
    div1.className = 'vsc-hud-divider';
    div1.setAttribute('aria-hidden', 'true');

    // Speed readout
    const speedEl = document.createElement('span');
    speedEl.className = 'vsc-hud-speed';
    const initialFormatted = formatSpeed(video.playbackRate || DEFAULT_SPEED);
    speedEl.textContent  = initialFormatted;
    speedEl.setAttribute('aria-label', msg('hudSpeedAriaLabel', [initialFormatted]));
    speedEl.setAttribute('aria-live', 'polite');

    // Divider
    const div2 = document.createElement('span');
    div2.className = 'vsc-hud-divider';
    div2.setAttribute('aria-hidden', 'true');

    // Increase button
    const btnIncrease = document.createElement('button');
    btnIncrease.className  = 'vsc-hud-btn vsc-hud-btn-increase';
    btnIncrease.textContent = msg('hudIncreaseLabel');
    btnIncrease.setAttribute('aria-label', msg('hudIncreaseAriaLabel'));
    btnIncrease.setAttribute('type', 'button');

    // Assemble badge
    badge.appendChild(btnDecrease);
    badge.appendChild(div1);
    badge.appendChild(speedEl);
    badge.appendChild(div2);
    badge.appendChild(btnIncrease);

    wrapper.appendChild(badge);

    // \u2500\u2500 Button click handlers \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
    btnDecrease.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      const newSpeed = clamp(
        parseFloat((video.playbackRate - stepSize).toFixed(10)),
        SPEED_MIN, SPEED_MAX
      );
      applySpeed(video, newSpeed);
      setFocusedVideo(video);
    });

    btnIncrease.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      const newSpeed = clamp(
        parseFloat((video.playbackRate + stepSize).toFixed(10)),
        SPEED_MIN, SPEED_MAX
      );
      applySpeed(video, newSpeed);
      setFocusedVideo(video);
    });

    // \u2500\u2500 Hover: show / hide HUD \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
    // We attach hover to the video element itself
    video.addEventListener('mouseenter', () => {
      const entry = videoMap.get(video);
      if (entry) entry.hovered = true;
      showHUD(video);
      setFocusedVideo(video);
    });

    video.addEventListener('mouseleave', () => {
      const entry = videoMap.get(video);
      if (entry) entry.hovered = false;
      // Delay hiding so the user can move cursor to the HUD badge
      setTimeout(() => hideHUD(video), 300);
    });

    badge.addEventListener('mouseenter', () => {
      const entry = videoMap.get(video);
      if (entry) entry.hovered = true;
    });

    badge.addEventListener('mouseleave', () => {
      const entry = videoMap.get(video);
      if (entry) entry.hovered = false;
      setTimeout(() => hideHUD(video), 300);
    });

    // \u2500\u2500 Drag logic \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
    makeDraggable(wrapper, badge, video);

    return wrapper;
  }

  // \u2500\u2500\u2500 Drag-to-reposition logic \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  function makeDraggable(wrapper, badge, video) {
    let dragging  = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let origTop    = 0;
    let origLeft   = 0;

    // Only the speed text acts as the drag handle (not the buttons)
    const handle = badge.querySelector('.vsc-hud-speed');
    if (!handle) return;

    handle.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return; // left click only
      dragging = true;
      badge.setAttribute('data-dragging', 'true');
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      origTop    = parseFloat(wrapper.style.top)  || 0;
      origLeft   = parseFloat(wrapper.style.left) || 0;
      e.preventDefault();
      e.stopPropagation();
    });

    document.addEventListener('mousemove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      wrapper.style.top  = (origTop  + dy) + 'px';
      wrapper.style.left = (origLeft + dx) + 'px';
    });

    document.addEventListener('mouseup', (e) => {
      if (!dragging) return;
      dragging = false;
      badge.setAttribute('data-dragging', 'false');

      // Determine which corner the user dropped the badge in, relative to video
      const videoRect  = video.getBoundingClientRect();
      const wrapperRect = wrapper.getBoundingClientRect();
      const cx = wrapperRect.left + wrapperRect.width  / 2;
      const cy = wrapperRect.top  + wrapperRect.height / 2;
      const videoCX = videoRect.left + videoRect.width  / 2;
      const videoCY = videoRect.top  + videoRect.height / 2;

      let corner = '';
      corner += cy < videoCY ? 'top' : 'bottom';
      corner += '-';
      corner += cx < videoCX ? 'left' : 'right';

      const entry = videoMap.get(video);
      if (entry) entry.corner = corner;
      saveCornerPref(corner);
    });
  }

  // \u2500\u2500\u2500 Register video \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  function registerVideo(video) {
    if (videoMap.has(video)) return;
    if (video.readyState === 0 && video.src === '' && !video.querySelector('source')) {
      // Likely a placeholder \u2013 still watch it
    }

    const index = hudCounter++;
    // Temporary entry while we load prefs
    const entry = {
      wrapper:   null,
      index:     index,
      hideTimer: null,
      hovered:   false,
      corner:    'top-left',
    };
    videoMap.set(video, entry);

    getCornerPref((corner) => {
      entry.corner = corner;
      const wrapper = buildHUD(video, index, corner);
      entry.wrapper = wrapper;
      document.body.appendChild(wrapper);
      positionHUD(video, wrapper, corner);

      // Listen for rate changes triggered externally
      video.addEventListener('ratechange', () => {
        updateHUDForVideo(video, video.playbackRate);
      });

      // Focus on play
      video.addEventListener('play', () => {
        setFocusedVideo(video);
      });

      // Apply remembered speed if feature is on
      if (rememberSpeed) {
        chrome.storage.local.get('domainSpeeds', (res) => {
          const map = res.domainSpeeds || {};
          const saved = map[location.hostname];
          if (saved) applySpeed(video, saved);
        });
      }
    });
  }

  // \u2500\u2500\u2500 Unregister video (removed from DOM) \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  function unregisterVideo(video) {
    const entry = videoMap.get(video);
    if (!entry) return;
    clearTimeout(entry.hideTimer);
    if (entry.wrapper && entry.wrapper.parentNode) {
      entry.wrapper.parentNode.removeChild(entry.wrapper);
    }
    videoMap.delete(video);
    if (focusedVideo === video) {
      focusedVideo = videoMap.size > 0 ? videoMap.keys().next().value : null;
    }
  }

  // \u2500\u2500\u2500 Set focused video \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  function setFocusedVideo(video) {
    focusedVideo = video;
  }

  // \u2500\u2500\u2500 Scan document for existing videos \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  function scanForVideos() {
    const videos = document.querySelectorAll('video');
    videos.forEach(registerVideo);
  }

  // \u2500\u2500\u2500 MutationObserver for dynamically added/removed videos \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  const observer = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      mutation.addedNodes.forEach((node) => {
        if (node.nodeType !== Node.ELEMENT_NODE) return;
        if (node.tagName === 'VIDEO') {
          registerVideo(node);
        }
        // Check descendants
        node.querySelectorAll && node.querySelectorAll('video').forEach(registerVideo);
      });

      mutation.removedNodes.forEach((node) => {
        if (node.nodeType !== Node.ELEMENT_NODE) return;
        if (node.tagName === 'VIDEO') {
          unregisterVideo(node);
        }
        node.querySelectorAll && node.querySelectorAll('video').forEach(unregisterVideo);
      });
    });
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree:   true,
  });

  // \u2500\u2500\u2500 Update all HUD positions (on resize / scroll) \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  let repositionTimer = null;
  function repositionAllHUDs() {
    videoMap.forEach((entry, video) => {
      if (entry.wrapper) {
        positionHUD(video, entry.wrapper, entry.corner);
      }
    });
  }

  function debouncedReposition() {
    clearTimeout(repositionTimer);
    repositionTimer = setTimeout(repositionAllHUDs, 80);
  }

  window.addEventListener('resize', debouncedReposition);
  window.addEventListener('scroll', debouncedReposition, { passive: true });

  // \u2500\u2500\u2500 Keyboard shortcuts \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  // Default key bindings (configurable keys stored in storage)
  const DEFAULT_KEYS = {
    increase:    'D',
    decrease:    'S',
    reset:       'R',
    slowMotion:  'Z',
    fastForward: 'X',
  };
  let keyBindings = { ...DEFAULT_KEYS };

  function isTypingContext(e) {
    const tag = (e.target || {}).tagName || '';
    const editable = (e.target || {}).isContentEditable;
    return ['INPUT', 'TEXTAREA', 'SELECT'].includes(tag.toUpperCase()) || editable;
  }

  document.addEventListener('keydown', (e) => {
    if (isTypingContext(e)) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    const key = e.key.toUpperCase();
    const video = focusedVideo;
    if (!video) return;

    if (key === keyBindings.increase.toUpperCase()) {
      e.preventDefault();
      applySpeed(video, clamp(
        parseFloat((video.playbackRate + stepSize).toFixed(10)),
        SPEED_MIN, SPEED_MAX
      ));
    } else if (key === keyBindings.decrease.toUpperCase()) {
      e.preventDefault();
      applySpeed(video, clamp(
        parseFloat((video.playbackRate - stepSize).toFixed(10)),
        SPEED_MIN, SPEED_MAX
      ));
    } else if (key === keyBindings.reset.toUpperCase()) {
      e.preventDefault();
      applySpeed(video, DEFAULT_SPEED);
    } else if (key === keyBindings.slowMotion.toUpperCase()) {
      e.preventDefault();
      applySpeed(video, 0.25);
    } else if (key === keyBindings.fastForward.toUpperCase()) {
      e.preventDefault();
      applySpeed(video, 2.0);
    }
  });

  // \u2500\u2500\u2500 Load settings from storage \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  function loadSettings(callback) {
    chrome.storage.local.get(['stepSize', 'rememberSpeed', 'keyBindings'], (res) => {
      stepSize      = parseFloat(res.stepSize)   || DEFAULT_STEP;
      rememberSpeed = !!res.rememberSpeed;
      keyBindings   = Object.assign({}, DEFAULT_KEYS, res.keyBindings || {});
      if (callback) callback();
    });
  }

  // Listen for storage changes (settings updated from popup)
  chrome.storage.onChanged.addListener((changes) => {
    if (changes.stepSize)      stepSize      = parseFloat(changes.stepSize.newValue)      || DEFAULT_STEP;
    if (changes.rememberSpeed) rememberSpeed = !!changes.rememberSpeed.newValue;
    if (changes.keyBindings)   keyBindings   = Object.assign({}, DEFAULT_KEYS, changes.keyBindings.newValue || {});
  });

  // \u2500\u2500\u2500 Message listener (from popup & background) \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || !message.action) {
      sendResponse({ error: 'no action' });
      return true;
    }

    switch (message.action) {

      case 'setSpeed': {
        const speed = parseFloat(message.value);
        if (isNaN(speed)) {
          sendResponse({ error: 'invalid speed' });
          break;
        }
        // Apply to focused video, or all videos if no focused one
        const target = focusedVideo || (videoMap.size > 0 ? videoMap.keys().next().value : null);
        if (target) {
          applySpeed(target, speed);
          setFocusedVideo(target);
          sendResponse({ ok: true, speed: target.playbackRate });
        } else {
          sendResponse({ error: 'no video' });
        }
        break;
      }

      case 'setSpeedAll': {
        const speed = parseFloat(message.value);
        if (isNaN(speed)) {
          sendResponse({ error: 'invalid speed' });
          break;
        }
        videoMap.forEach((_, v) => applySpeed(v, speed));
        sendResponse({ ok: true });
        break;
      }

      case 'resetSpeed': {
        const target = focusedVideo || (videoMap.size > 0 ? videoMap.keys().next().value : null);
        if (target) {
          applySpeed(target, DEFAULT_SPEED);
          sendResponse({ ok: true });
        } else {
          sendResponse({ error: 'no video' });
        }
        break;
      }

      case 'getStatus': {
        const count = videoMap.size;
        const speed = focusedVideo
          ? focusedVideo.playbackRate
          : (count > 0 ? videoMap.keys().next().value.playbackRate : DEFAULT_SPEED);
        sendResponse({
          videoCount:   count,
          currentSpeed: speed,
          hasFocus:     !!focusedVideo,
        });
        break;
      }

      default:
        sendResponse({ error: 'unknown action' });
    }

    return true; // keep message channel open for async sendResponse
  });

  // \u2500\u2500\u2500 Initialise \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
  isRTL = detectRTL();

  loadSettings(() => {
    scanForVideos();
  });

})();
