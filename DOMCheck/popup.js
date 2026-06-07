// popup.js - connects popup UI with content script and background
document.addEventListener('DOMContentLoaded', () => {
  const selectBtn = document.getElementById('selectBtn');
  const undoBtn = document.getElementById('undoBtn');
  const clearRulesBtn = document.getElementById('clearRulesBtn');
  const hiddenCount = document.getElementById('hiddenCount');
  const rulesCount = document.getElementById('rulesCount');
  const debugToggle = document.getElementById('debugToggle');

  function queryActiveTab(callback) {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => callback(tabs[0]));
  }

  function updateStats() {
    queryActiveTab((tab) => {
      if (!tab) return;
      chrome.tabs.sendMessage(tab.id, { action: 'get-stats' }, (resp) => {
        if (!resp) return;
        hiddenCount.textContent = resp.hiddenCount;
        rulesCount.textContent = resp.rulesCount;
      });
    });
  }

  selectBtn.addEventListener('click', () => {
    queryActiveTab((tab) => {
      chrome.tabs.sendMessage(tab.id, { action: 'start-select' });
      window.close();
    });
  });

  undoBtn.addEventListener('click', () => {
    queryActiveTab((tab) => {
      chrome.tabs.sendMessage(tab.id, { action: 'undo-last' }, (resp) => {
        updateStats();
      });
    });
  });

  clearRulesBtn.addEventListener('click', () => {
    queryActiveTab((tab) => {
      if (!tab) return;
      const url = new URL(tab.url || '');
      const host = url.hostname;
      chrome.runtime.sendMessage({ action: 'clear-host-rules', host }, (resp) => {
        updateStats();
      });
    });
  });

  debugToggle.addEventListener('change', (e) => {
    const key = 'sdc_debug_mode';
    chrome.storage.local.set({ [key]: !!e.target.checked }, () => {
      updateStats();
    });
  });

  // initialize state
  chrome.storage.local.get(['sdc_debug_mode'], (res) => {
    debugToggle.checked = !!res['sdc_debug_mode'];
  });
  updateStats();
});
