/*
 * storage.js
 * Thin wrapper around chrome.storage.local for domain rule storage.
 */

window.SDC = window.SDC || {};
window.SDC.storage = (function () {
  function getAll() {
    return new Promise((res) => chrome.storage.local.get(null, items => res(items || {})));
  }

  function getHostRules(host) {
    return new Promise((res) => {
      chrome.storage.local.get([host], (resObj) => {
        res((resObj && resObj[host] && resObj[host].rules) ? resObj[host].rules : []);
      });
    });
  }

  function saveRuleForHost(host, rule) {
    return new Promise((res) => {
      chrome.storage.local.get([host], (obj) => {
        const entry = obj[host] || { host, rules: [] };
        entry.rules.push(rule);
        const toSet = {};
        toSet[host] = entry;
        chrome.storage.local.set(toSet, () => res(entry));
      });
    });
  }

  function overwriteHostRules(host, rules) {
    const toSet = {};
    toSet[host] = { host, rules };
    return new Promise((res) => chrome.storage.local.set(toSet, () => res(true)));
  }

  function clearHost(host) {
    return new Promise((res) => {
      chrome.storage.local.remove([host], () => res(true));
    });
  }

  return {
    getAll,
    getHostRules,
    saveRuleForHost,
    overwriteHostRules,
    clearHost
  };
})();
