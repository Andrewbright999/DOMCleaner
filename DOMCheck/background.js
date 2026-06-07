// background.js - service worker for Smart DOM Cleaner
// Handles storage management and commands coming from popup

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  const { action } = msg || {};
  if (action === 'clear-host-rules') {
    const host = msg.host;
    if (!host) return sendResponse({ success: false });
    chrome.storage.local.remove([host], () => sendResponse({ success: true }));
    return true; // keep channel open
  }
  if (action === 'get-host-rules') {
    const host = msg.host;
    chrome.storage.local.get([host], (obj) => {
      const rules = (obj && obj[host] && obj[host].rules) ? obj[host].rules : [];
      sendResponse({ success: true, rules });
    });
    return true;
  }
  if (action === 'add-host-rule') {
    const host = msg.host;
    const rule = msg.rule;
    chrome.storage.local.get([host], (obj) => {
      const entry = obj[host] || { host, rules: [] };
      entry.rules.push(rule);
      const toSet = {};
      toSet[host] = entry;
      chrome.storage.local.set(toSet, () => sendResponse({ success: true, rule }));
    });
    return true;
  }
  if (action === 'remove-host-rule') {
    const host = msg.host;
    const selector = msg.selector;
    chrome.storage.local.get([host], (obj) => {
      const entry = obj[host] || { host, rules: [] };
      entry.rules = entry.rules.filter(r => !(r.type === 'selector' && r.value === selector));
      const toSet = {};
      toSet[host] = entry;
      chrome.storage.local.set(toSet, () => sendResponse({ success: true }));
    });
    return true;
  }
});
