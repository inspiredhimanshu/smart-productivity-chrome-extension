// Background script for Smart Productivity & Screen Time Engine

// Helper to format date as YYYY-MM-DD in local time
function getTodayDateString() {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Helper to extract the domain name from a URL, stripping 'www.'
function getDomain(urlString) {
  try {
    if (!urlString) return '';
    const url = new URL(urlString);
    // Exclude internal pages or chrome protocols
    if (url.protocol.startsWith('chrome') || url.protocol === 'about:' || url.protocol.startsWith('edge')) {
      return '';
    }
    let hostname = url.hostname;
    if (hostname.startsWith('www.')) {
      hostname = hostname.substring(4);
    }
    return hostname;
  } catch (e) {
    return '';
  }
}

// Read current tracking state from storage
async function getCurrentTracking() {
  const data = await chrome.storage.local.get('currentTracking');
  return data.currentTracking || { url: '', title: '', domain: '', lastActiveTime: Date.now(), tabId: null };
}

// Save current tracking state to storage
async function setCurrentTracking(state) {
  await chrome.storage.local.set({ currentTracking: state });
}

// Flush accumulated time to the logs
async function flushTime() {
  const current = await getCurrentTracking();
  
  if (!current.url || !current.lastActiveTime) {
    // Reset start time to now and save
    current.lastActiveTime = Date.now();
    await setCurrentTracking(current);
    return;
  }

  const elapsedMs = Date.now() - current.lastActiveTime;
  const elapsedSeconds = Math.floor(elapsedMs / 1000);

  if (elapsedSeconds <= 0) {
    // Keep fractional milliseconds by NOT updating lastActiveTime, or just return
    return;
  }

  // Update lastActiveTime but adjust for the fractional seconds we are carrying over
  current.lastActiveTime = Date.now() - (elapsedMs % 1000);
  await setCurrentTracking(current);

  const domain = current.domain;
  const url = current.url;
  const title = current.title;

  if (!domain) return;

  // Retrieve settings and logs
  const data = await chrome.storage.local.get(['settings', 'logs']);
  const settings = data.settings || {};
  const domains = settings.domains || {};
  const classification = domains[domain];

  // We only track domains that are classified by the user (as per the "100% manual control" rule)
  if (!classification) return;

  const today = getTodayDateString();
  const logs = data.logs || {};
  
  if (!logs[today]) {
    logs[today] = {
      study: { total: 0, breakdown: {} },
      distraction: { total: 0, breakdown: {} },
      unclassified: { total: 0, breakdown: {} }
    };
  }

  const dayLog = logs[today];
  if (!dayLog.study) dayLog.study = { total: 0, breakdown: {} };
  if (!dayLog.distraction) dayLog.distraction = { total: 0, breakdown: {} };
  if (!dayLog.unclassified) dayLog.unclassified = { total: 0, breakdown: {} };

  if (classification === 'full_study') {
    dayLog.study.total += elapsedSeconds;
    dayLog.study.breakdown[domain] = (dayLog.study.breakdown[domain] || 0) + elapsedSeconds;
  } else if (classification === 'full_distraction') {
    dayLog.distraction.total += elapsedSeconds;
    dayLog.distraction.breakdown[domain] = (dayLog.distraction.breakdown[domain] || 0) + elapsedSeconds;
  } else if (classification === 'partial') {
    dayLog.unclassified.total += elapsedSeconds;
    if (!dayLog.unclassified.breakdown[url]) {
      dayLog.unclassified.breakdown[url] = { title: title || url, timeSpent: 0 };
    }
    dayLog.unclassified.breakdown[url].timeSpent += elapsedSeconds;
  }

  await chrome.storage.local.set({ logs });
}

// Update the current active tab details and begin tracking
async function updateActiveTab() {
  await flushTime();

  try {
    const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    if (tabs && tabs.length > 0) {
      const activeTab = tabs[0];
      const domain = getDomain(activeTab.url);

      if (domain) {
        await setCurrentTracking({
          url: activeTab.url,
          title: activeTab.title || '',
          domain: domain,
          lastActiveTime: Date.now(),
          tabId: activeTab.id
        });
        return;
      }
    }
  } catch (e) {
    console.error("Error updating active tab:", e);
  }

  // Clear tracking if tab is internal page or Chrome has no active tab in focus
  await setCurrentTracking({
    url: '',
    title: '',
    domain: '',
    lastActiveTime: Date.now(),
    tabId: null
  });
}

// Lifecycle Events

// 1. Install & Onboarding Trigger
chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === 'install') {
    // Set default website rules (which user can change during onboarding)
    const existingSettings = await chrome.storage.local.get('settings');
    if (!existingSettings.settings) {
      await chrome.storage.local.set({
        settings: {
          onboardingComplete: false,
          domains: {
            "instagram.com": "full_distraction",
            "facebook.com": "full_distraction",
            "youtube.com": "partial",
            "linkedin.com": "partial",
            "namastedev.com": "full_study",
            "github.com": "full_study",
            "twitter.com": "full_distraction",
            "reddit.com": "full_distraction"
          }
        },
        logs: {}
      });
    }

    // Set idle detection to 15 seconds (lowest possible)
    chrome.idle.setDetectionInterval(15);

    // Open the onboarding dashboard tab
    chrome.tabs.create({ url: 'src/dashboard/dashboard.html' });
  }
});

// Initialize Idle Settings
chrome.runtime.onStartup.addListener(() => {
  chrome.idle.setDetectionInterval(15);
});

// 2. Tab Activation (User switches tabs)
chrome.tabs.onActivated.addListener(async () => {
  await updateActiveTab();
});

// 3. Tab URL/Title Change
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (tab.active) {
    if (changeInfo.url || changeInfo.title) {
      await updateActiveTab();
    }
  }
});

// 4. Tab Close
chrome.tabs.onRemoved.addListener(async (tabId) => {
  const current = await getCurrentTracking();
  if (current.tabId === tabId) {
    await flushTime();
    await setCurrentTracking({
      url: '',
      title: '',
      domain: '',
      lastActiveTime: Date.now(),
      tabId: null
    });
  }
});

// 5. Window Focus Change (User minimizes browser, switches app, etc)
chrome.windows.onFocusChanged.addListener(async (windowId) => {
  if (windowId === chrome.windows.WINDOW_ID_NONE) {
    // Browser lost focus
    await flushTime();
    await setCurrentTracking({
      url: '',
      title: '',
      domain: '',
      lastActiveTime: Date.now(),
      tabId: null
    });
  } else {
    // Browser regained focus
    await updateActiveTab();
  }
});

// 6. Idle State Tracker (Inactivity detection)
chrome.idle.onStateChanged.addListener(async (state) => {
  if (state === 'idle' || state === 'locked') {
    await flushTime();
    await setCurrentTracking({
      url: '',
      title: '',
      domain: '',
      lastActiveTime: Date.now(),
      tabId: null
    });
  } else if (state === 'active') {
    await updateActiveTab();
  }
});

// Flush time periodically as a fail-safe (e.g. every 30 seconds) in case of unexpected crashes
chrome.alarms.create('periodicFlush', { periodInMinutes: 0.5 });
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'periodicFlush') {
    await flushTime();
  }
});

// 7. Message Listener (To trigger immediate updates on configuration changes)
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'checkTab') {
    updateActiveTab();
    sendResponse({ status: 'checking' });
  }
  return true;
});

