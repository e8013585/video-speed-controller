/**
 * Video Speed Controller \u2013 Background Service Worker (Manifest V3)
 *
 * Responsibilities:
 *  1. When a tab finishes loading, check if there is a saved speed for the
 *     tab's domain and send a setSpeed message to the content script.
 *  2. Install-time initialisation of default storage values.
 */

'use strict';

// \u2500\u2500\u2500 Default settings \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
const DEFAULTS = {
  stepSize:      0.25,
  rememberSpeed: false,
  keyBindings: {
    increase:    'D',
    decrease:    'S',
    reset:       'R',
    slowMotion:  'Z',
    fastForward: 'X',
  },
  domainSpeeds: {},
  hudCorners:   {},
};

// \u2500\u2500\u2500 Install: write defaults if not already present \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get(Object.keys(DEFAULTS), (existing) => {
    const toSet = {};
    for (const [key, val] of Object.entries(DEFAULTS)) {
      if (existing[key] === undefined) {
        toSet[key] = val;
      }
    }
    if (Object.keys(toSet).length > 0) {
      chrome.storage.local.set(toSet);
    }
  });
});

// \u2500\u2500\u2500 Tab update: re-apply saved per-domain speed \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  // Only act when the page has fully loaded
  if (changeInfo.status !== 'complete') return;
  // Skip chrome:// and other restricted URLs
  if (!tab.url || !tab.url.startsWith('http')) return;

  chrome.storage.local.get(['rememberSpeed', 'domainSpeeds'], (res) => {
    if (!res.rememberSpeed) return;

    let domain = '';
    try {
      domain = new URL(tab.url).hostname;
    } catch (_) {
      return;
    }

    const savedSpeed = (res.domainSpeeds || {})[domain];
    if (!savedSpeed) return;

    // Inject speed into the content script running in the main frame.
    // We use a small delay to allow the content script to finish setting up.
    setTimeout(() => {
      chrome.tabs.sendMessage(
        tabId,
        { action: 'setSpeedAll', value: savedSpeed },
        // Ignore errors (tab may have navigated away, no videos yet, etc.)
        () => { void chrome.runtime.lastError; }
      );
    }, 1200);
  });
});
