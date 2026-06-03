/**
 * Video Speed Controller \u2013 Popup Script
 *
 * All user-visible strings are retrieved via chrome.i18n.getMessage().
 * No hardcoded display text anywhere in this file.
 */

'use strict';

// \u2500\u2500\u2500 i18n helper \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
function msg(key, substitutions) {
  try {
    return chrome.i18n.getMessage(key, substitutions) || key;
  } catch (_) {
    return key;
  }
}

// \u2500\u2500\u2500 RTL detection \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
(function applyRTL() {
  try {
    const lang = chrome.i18n.getUILanguage();
    if (['ar', 'he', 'fa', 'ur'].some(l => lang.startsWith(l))) {
      document.documentElement.setAttribute('dir', 'rtl');
      document.body.setAttribute('dir', 'rtl');
    }
  } catch (_) {}
})();

// \u2500\u2500\u2500 Constants \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
const PRESET_SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4];
const SPEED_MIN     = 0.1;
const SPEED_MAX     = 16;

const STEP_OPTIONS = [
  { value: '0.1',  labelKey: 'stepOption01'  },
  { value: '0.25', labelKey: 'stepOption025' },
  { value: '0.5',  labelKey: 'stepOption05'  },
];

const SHORTCUT_DEFS = [
  { action: 'increase',    labelKey: 'shortcutIncreaseSpeed', defaultKey: 'D' },
  { action: 'decrease',    labelKey: 'shortcutDecreaseSpeed', defaultKey: 'S' },
  { action: 'reset',       labelKey: 'shortcutResetSpeed',    defaultKey: 'R' },
  { action: 'slowMotion',  labelKey: 'shortcutSlowMotion',    defaultKey: 'Z' },
  { action: 'fastForward', labelKey: 'shortcutFastForward',   defaultKey: 'X' },
];

// \u2500\u2500\u2500 State \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
let videoCount    = 0;
let currentSpeed  = 1.0;
let hasVideos     = false;
let stepSize      = 0.25;
let rememberSpeed = false;
let keyBindings   = {
  increase:    'D',
  decrease:    'S',
  reset:       'R',
  slowMotion:  'Z',
  fastForward: 'X',
};
let activeTabId = null;

// \u2500\u2500\u2500 Element references \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
const el = {
  headerTitle:        document.getElementById('header-title'),
  statusDot:          document.getElementById('status-dot'),
  statusText:         document.getElementById('status-text'),
  currentSpeedLabel:  document.getElementById('current-speed-label'),
  currentSpeedDisplay:document.getElementById('current-speed-display'),
  presetLabel:        document.getElementById('preset-label'),
  presetGrid:         document.getElementById('preset-grid'),
  customSpeedLabel:   document.getElementById('custom-speed-label'),
  customSpeedInput:   document.getElementById('custom-speed-input'),
  customSpeedApply:   document.getElementById('custom-speed-apply'),
  customSpeedError:   document.getElementById('custom-speed-error'),
  settingsToggle:     document.getElementById('settings-toggle'),
  settingsPanel:      document.getElementById('settings-panel'),
  stepLabel:          document.getElementById('step-label'),
  stepSelect:         document.getElementById('step-size-select'),
  rememberLabel:      document.getElementById('remember-label'),
  rememberToggle:     document.getElementById('remember-speed-toggle'),
  rememberToggleLabel:document.getElementById('remember-toggle-label'),
  shortcutsLabel:     document.getElementById('shortcuts-label'),
  shortcutsList:      document.getElementById('shortcuts-list'),
  resetBtn:           document.getElementById('reset-btn'),
};

// \u2500\u2500\u2500 Localise static strings \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
function localiseStaticStrings() {
  el.headerTitle.textContent         = msg('popupTitle');
  el.currentSpeedLabel.textContent   = msg('currentSpeedLabel');
  el.currentSpeedDisplay.setAttribute('aria-label', msg('currentSpeedAriaLabel'));
  el.presetLabel.textContent         = msg('presetSpeedsLabel');
  el.customSpeedLabel.textContent    = msg('customSpeedLabel');
  el.customSpeedInput.placeholder    = msg('customSpeedPlaceholder');
  el.customSpeedInput.setAttribute('aria-label', msg('customSpeedInputAriaLabel'));
  el.customSpeedApply.textContent    = msg('customSpeedApplyButton');
  el.customSpeedApply.setAttribute('aria-label', msg('customSpeedApplyAriaLabel'));
  el.settingsToggle.textContent      = msg('settingsToggleButton');
  el.settingsToggle.setAttribute('aria-label', msg('settingsToggleAriaLabel'));
  el.stepLabel.textContent           = msg('stepSizeLabel');
  el.stepSelect.setAttribute('aria-label', msg('stepSizeAriaLabel'));
  el.rememberLabel.textContent       = msg('rememberSpeedLabel');
  el.rememberToggleLabel.setAttribute('aria-label', msg('rememberSpeedAriaLabel'));
  el.shortcutsLabel.textContent      = msg('shortcutsLabel');
  el.resetBtn.textContent            = msg('resetButton');
  el.resetBtn.setAttribute('aria-label', msg('resetButtonAriaLabel'));
}

// \u2500\u2500\u2500 Format speed for display \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
function formatSpeed(n) {
  return parseFloat(n).toFixed(2) + msg('timesSymbol');
}

// \u2500\u2500\u2500 Update status row \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
function updateStatus(count, speed) {
  videoCount   = count;
  currentSpeed = speed;
  hasVideos    = count > 0;

  // Status dot
  if (hasVideos) {
    el.statusDot.classList.add('has-videos');
  } else {
    el.statusDot.classList.remove('has-videos');
  }

  // Status text
  if (count === 0) {
    el.statusText.textContent = msg('statusNoVideos');
  } else if (count === 1) {
    el.statusText.textContent = msg('statusOneVideo');
  } else {
    el.statusText.textContent = msg('statusMultipleVideos', [String(count)]);
  }

  // Current speed display
  if (hasVideos) {
    el.currentSpeedDisplay.textContent = formatSpeed(speed);
    el.currentSpeedDisplay.classList.remove('no-video');
    el.currentSpeedDisplay.setAttribute(
      'aria-label',
      msg('currentSpeedAriaLabel') + ': ' + formatSpeed(speed)
    );
  } else {
    el.currentSpeedDisplay.textContent = msg('statusNoVideos');
    el.currentSpeedDisplay.classList.add('no-video');
  }

  updatePresetActiveState(speed);
  setControlsEnabled(hasVideos);
}

// \u2500\u2500\u2500 Enable/disable all controls based on video presence \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
function setControlsEnabled(enabled) {
  // Preset buttons
  el.presetGrid.querySelectorAll('.preset-btn').forEach(btn => {
    btn.disabled = !enabled;
  });
  // Custom input and apply
  el.customSpeedInput.disabled  = !enabled;
  el.customSpeedApply.disabled  = !enabled;
  // Reset button
  el.resetBtn.disabled          = !enabled;
}

// \u2500\u2500\u2500 Build preset speed buttons \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
function buildPresetButtons() {
  el.presetGrid.innerHTML = '';
  PRESET_SPEEDS.forEach(speed => {
    const btn = document.createElement('button');
    btn.type      = 'button';
    btn.className = 'preset-btn';
    btn.textContent = formatSpeed(speed);
    btn.setAttribute('aria-label', msg('presetButtonAriaLabel', [String(speed)]));
    btn.dataset.speed = String(speed);

    btn.addEventListener('click', () => {
      if (!hasVideos) return;
      sendSpeedToTab(speed);
    });

    el.presetGrid.appendChild(btn);
  });
}

// \u2500\u2500\u2500 Update which preset button appears active \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
function updatePresetActiveState(speed) {
  const rounded = parseFloat(parseFloat(speed).toFixed(10));
  el.presetGrid.querySelectorAll('.preset-btn').forEach(btn => {
    const btnSpeed = parseFloat(btn.dataset.speed);
    const isActive = Math.abs(btnSpeed - rounded) < 0.001;
    btn.classList.toggle('active', isActive);
  });
}

// \u2500\u2500\u2500 Build step size dropdown \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
function buildStepOptions() {
  el.stepSelect.innerHTML = '';
  STEP_OPTIONS.forEach(opt => {
    const option = document.createElement('option');
    option.value       = opt.value;
    option.textContent = msg(opt.labelKey);
    el.stepSelect.appendChild(option);
  });
}

// \u2500\u2500\u2500 Build shortcuts list \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
function buildShortcutsList() {
  el.shortcutsList.innerHTML = '';
  SHORTCUT_DEFS.forEach(def => {
    const li = document.createElement('li');
    li.className = 'shortcut-item';

    const actionSpan = document.createElement('span');
    actionSpan.className   = 'shortcut-action';
    actionSpan.textContent = msg(def.labelKey);

    const keySpan = document.createElement('span');
    keySpan.className   = 'shortcut-key';
    keySpan.textContent = (keyBindings[def.action] || def.defaultKey).toUpperCase();

    li.appendChild(actionSpan);
    li.appendChild(keySpan);
    el.shortcutsList.appendChild(li);
  });
}

// \u2500\u2500\u2500 Send speed to active tab \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
function sendSpeedToTab(speed) {
  if (!activeTabId) return;
  const clamped = Math.min(Math.max(parseFloat(speed), SPEED_MIN), SPEED_MAX);
  chrome.tabs.sendMessage(
    activeTabId,
    { action: 'setSpeed', value: clamped },
    (response) => {
      if (chrome.runtime.lastError) return;
      if (response && response.ok) {
        currentSpeed = clamped;
        el.currentSpeedDisplay.textContent = formatSpeed(clamped);
        el.currentSpeedDisplay.classList.remove('no-video');
        updatePresetActiveState(clamped);
      }
    }
  );
}

// \u2500\u2500\u2500 Custom speed apply \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
function applyCustomSpeed() {
  el.customSpeedError.textContent = '';
  const raw = el.customSpeedInput.value.trim();

  if (raw === '' || isNaN(parseFloat(raw))) {
    el.customSpeedError.textContent = msg('customSpeedErrorInvalid');
    return;
  }

  const val = parseFloat(raw);
  if (val < SPEED_MIN || val > SPEED_MAX) {
    el.customSpeedError.textContent = msg('customSpeedErrorRange');
    return;
  }

  sendSpeedToTab(val);
}

// \u2500\u2500\u2500 Settings toggle \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
function toggleSettings() {
  const expanded = el.settingsToggle.getAttribute('aria-expanded') === 'true';
  const nowExpanded = !expanded;
  el.settingsToggle.setAttribute('aria-expanded', String(nowExpanded));
  el.settingsPanel.hidden = !nowExpanded;
  el.settingsPanel.setAttribute('aria-hidden', String(!nowExpanded));
  el.settingsToggle.setAttribute(
    'aria-label',
    nowExpanded ? msg('settingsToggleAriaExpanded') : msg('settingsToggleAriaCollapsed')
  );
}

// \u2500\u2500\u2500 Persist step size \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
function onStepSizeChange() {
  stepSize = parseFloat(el.stepSelect.value);
  chrome.storage.local.set({ stepSize: stepSize });
}

// \u2500\u2500\u2500 Persist remember speed toggle \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
function onRememberSpeedChange() {
  rememberSpeed = el.rememberToggle.checked;
  chrome.storage.local.set({ rememberSpeed: rememberSpeed });
}

// \u2500\u2500\u2500 Reset speed \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
function resetSpeed() {
  if (!activeTabId || !hasVideos) return;
  chrome.tabs.sendMessage(
    activeTabId,
    { action: 'resetSpeed' },
    (response) => {
      if (chrome.runtime.lastError) return;
      if (response && response.ok) {
        currentSpeed = 1.0;
        el.currentSpeedDisplay.textContent = formatSpeed(1.0);
        updatePresetActiveState(1.0);
      }
    }
  );
}

// \u2500\u2500\u2500 Load stored settings and apply to UI \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
function loadSettings(callback) {
  chrome.storage.local.get(
    ['stepSize', 'rememberSpeed', 'keyBindings'],
    (res) => {
      stepSize      = parseFloat(res.stepSize)   || 0.25;
      rememberSpeed = !!res.rememberSpeed;
      keyBindings   = Object.assign(
        { increase: 'D', decrease: 'S', reset: 'R', slowMotion: 'Z', fastForward: 'X' },
        res.keyBindings || {}
      );

      // Apply to UI
      el.stepSelect.value       = String(stepSize);
      el.rememberToggle.checked = rememberSpeed;

      buildShortcutsList();

      if (callback) callback();
    }
  );
}

// \u2500\u2500\u2500 Query the active tab's content script for status \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
function queryTabStatus() {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (!tabs || tabs.length === 0) {
      updateStatus(0, 1.0);
      return;
    }

    const tab = tabs[0];
    activeTabId = tab.id;

    // Restricted pages (chrome://, extensions page, etc.)
    if (!tab.url || !tab.url.startsWith('http')) {
      updateStatus(0, 1.0);
      return;
    }

    chrome.tabs.sendMessage(
      tab.id,
      { action: 'getStatus' },
      (response) => {
        if (chrome.runtime.lastError || !response) {
          // Content script not ready (e.g. page not fully loaded)
          updateStatus(0, 1.0);
          return;
        }
        updateStatus(
          response.videoCount   || 0,
          response.currentSpeed || 1.0
        );
      }
    );
  });
}

// \u2500\u2500\u2500 Attach event listeners \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
function attachEventListeners() {
  el.customSpeedApply.addEventListener('click', applyCustomSpeed);

  el.customSpeedInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') applyCustomSpeed();
  });

  el.settingsToggle.addEventListener('click', toggleSettings);

  el.stepSelect.addEventListener('change', onStepSizeChange);

  el.rememberToggle.addEventListener('change', onRememberSpeedChange);

  el.resetBtn.addEventListener('click', resetSpeed);
}

// \u2500\u2500\u2500 Init \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
(function init() {
  localiseStaticStrings();
  buildPresetButtons();
  buildStepOptions();

  // Start with controls disabled until we know video count
  setControlsEnabled(false);

  loadSettings(() => {
    queryTabStatus();
  });

  attachEventListeners();
})();
