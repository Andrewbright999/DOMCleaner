/*
 * content.js
 * Main heuristic engine and UI selection logic
 */

(function () {
  const conf = {
    maxClimb: 30,
    hiddenClass: 'smart-dom-cleaner-hidden',
    debugKey: 'sdc_debug_mode'
  };

  // Ensure style for hiding is present
  function ensureStyle() {
    if (document.getElementById('sdc-style')) return;
    const s = document.createElement('style');
    s.id = 'sdc-style';
    s.textContent = `.${conf.hiddenClass} { display: none !important; }`;
    document.head.appendChild(s);
  }

  ensureStyle();

  const utils = window.SDC && window.SDC.utils;
  const storage = window.SDC && window.SDC.storage;
  const hostname = location.hostname;

  // History stacks for undo
  const actionHistory = [];

  // Track current selection mode
  let selecting = false;
  let lastHighlight = null;

  // debug
  let debug = false;
  chrome.storage.local.get([conf.debugKey], (res) => { debug = !!res[conf.debugKey]; });

  function log(...args) { if (debug) console.log('[SDC]', ...args); }

  // Apply saved rules for this host
  async function applySavedRulesThenAnalyze() {
    const rules = await storage.getHostRules(hostname);
    if (rules && rules.length) {
      log('Applying rules for host', hostname, rules);
      rules.forEach(r => {
        try {
          if (r.type === 'selector') {
            document.querySelectorAll(r.value).forEach(n => n.classList.add(conf.hiddenClass));
          }
        } catch (e) {
          console.warn('SDC: invalid selector', r.value);
        }
      });
    }
    // Then run heuristic analysis
    runHeuristics();
  }

  function runHeuristics() {
    log('Starting heuristic scan');
    const markerQuery = 'span,div,label';
    const nodes = Array.from(document.querySelectorAll(markerQuery));
    // Filter nodes that contain marker text
    const candidates = nodes.filter(n => {
      const m = utils.containsMarkerText(n.textContent);
      return !!m;
    });
    // For each candidate, process
    for (const node of candidates) {
      processMarkerNode(node);
    }
  }

  function processMarkerNode(node) {
    let current = node;
    let bestNode = node;
    let bestScore = utils.computeNodeScore(node);
    log('initial marker', node, 'score', bestScore);
    for (let i = 0; i < conf.maxClimb; i++) {
      if (!current) break;
      const score = utils.computeNodeScore(current);
      if (score > bestScore) {
        bestScore = score;
        bestNode = current;
      }
      current = current.parentElement;
      if (!current) break;
    }
    log('best node chosen', bestNode, 'score', bestScore);
    if (!bestNode) return;
    analyzeBestNode(bestNode);
  }

  function analyzeBestNode(bestNode) {
    const parent = bestNode.parentElement;
    if (!parent) {
      hideSingle(bestNode, 'heuristic');
      return;
    }
    const children = Array.from(parent.children);
    if (children.length === 0) { hideSingle(bestNode, 'heuristic'); return; }
    // compute adScore for each child
    let adCount = 0;
    const childScores = children.map(c => {
      const s = utils.computeNodeScore(c);
      if (s > 0) adCount++;
      return s;
    });
    const ratio = adCount / children.length;
    log('parent analysis', parent, 'children', children.length, 'adCount', adCount, 'ratio', ratio);
    if (ratio > 0.8) {
      // hide parent
      hideSingle(parent, 'parent-majority');
      return;
    }
    if (ratio >= 0.2) {
      // hide only ad children
      children.forEach((c, idx) => { if (childScores[idx] > 0) hideSingle(c, 'child-ad'); });
      return;
    }
    // else hide bestNode only
    hideSingle(bestNode, 'bestNode');
  }

  function hideSingle(node, reason) {
    if (!node || !(node instanceof Element)) return;
    node.classList.add(conf.hiddenClass);
    const selector = utils.generateCssSelector(node);
    actionHistory.push({ type: 'auto', node, selector, reason, timestamp: Date.now() });
    log('hide applied', { selector, reason });
  }

  // MutationObserver to watch for added nodes
  const mo = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (!m.addedNodes || m.addedNodes.length === 0) continue;
      for (const n of m.addedNodes) {
        if (!(n instanceof Element)) continue;
        // quick check inside this node for markers
        try {
          const found = Array.from(n.querySelectorAll('span,div,label')).filter(el => utils.containsMarkerText(el.textContent));
          if (utils.containsMarkerText(n.textContent)) found.push(n);
          found.forEach(el => processMarkerNode(el));
        } catch (e) {
          // ignore selector errors
        }
      }
    }
  });

  function startObserver() {
    try {
      mo.observe(document.documentElement || document.body, { childList: true, subtree: true });
      log('MutationObserver started');
    } catch (e) {
      console.warn('SDC: observer failed', e);
    }
  }

  // Selection mode for manual hiding
  function enableSelectionMode() {
    if (selecting) return;
    selecting = true;
    document.addEventListener('mousemove', onMouseMove, true);
    document.addEventListener('click', onClickSelect, true);
    document.body.style.cursor = 'crosshair';
    log('selection mode enabled');
  }

  function disableSelectionMode() {
    selecting = false;
    document.removeEventListener('mousemove', onMouseMove, true);
    document.removeEventListener('click', onClickSelect, true);
    if (lastHighlight) lastHighlight.remove();
    lastHighlight = null;
    document.body.style.cursor = '';
    log('selection mode disabled');
  }

  function onMouseMove(e) {
    const el = document.elementFromPoint(e.clientX, e.clientY);
    highlightElement(el);
  }

  function highlightElement(el) {
    if (lastHighlight) lastHighlight.remove();
    if (!el || !(el instanceof Element)) return;
    const rect = el.getBoundingClientRect();
    const o = document.createElement('div');
    o.style.position = 'fixed';
    o.style.left = rect.left + 'px';
    o.style.top = rect.top + 'px';
    o.style.width = rect.width + 'px';
    o.style.height = rect.height + 'px';
    o.style.pointerEvents = 'none';
    o.style.zIndex = 2147483647;
    o.style.outline = '3px solid rgba(255,0,0,0.8)';
    lastHighlight = o;
    document.documentElement.appendChild(o);
  }

  async function onClickSelect(e) {
    e.preventDefault();
    e.stopPropagation();
    const el = document.elementFromPoint(e.clientX, e.clientY);
    disableSelectionMode();
    if (!el) return;
    const confirmHide = confirm('Smart DOM Cleaner: скрыть выбранный элемент и сохранить правило для этого сайта?');
    const selector = utils.generateCssSelector(el);
    if (confirmHide) {
      el.classList.add(conf.hiddenClass);
      // save rule
      await storage.saveRuleForHost(hostname, { type: 'selector', value: selector });
      actionHistory.push({ type: 'manual', node: el, selector, savedRule: true, timestamp: Date.now() });
      log('manual hide saved', selector);
    } else {
      // just hide temporarily
      el.classList.add(conf.hiddenClass);
      actionHistory.push({ type: 'manual', node: el, selector: selector, savedRule: false, timestamp: Date.now() });
    }
  }

  // Undo last hide
  async function undoLast() {
    if (actionHistory.length === 0) return { success: false, message: 'History empty' };
    const last = actionHistory.pop();
    try {
      if (last.node && last.node instanceof Element) last.node.classList.remove(conf.hiddenClass);
    } catch (e) { /* node might be gone */ }
    if (last.type === 'manual' && last.savedRule) {
      // remove rule from storage
      await new Promise((res) => {
        chrome.runtime.sendMessage({ action: 'remove-host-rule', host: hostname, selector: last.selector }, (resp) => res(resp));
      });
    }
    return { success: true };
  }

  // Message handler from popup
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (!msg || !msg.action) return;
    if (msg.action === 'start-select') {
      enableSelectionMode();
      sendResponse({ success: true });
    }
    if (msg.action === 'undo-last') {
      undoLast().then(r => sendResponse(r));
      return true;
    }
    if (msg.action === 'get-stats') {
      const hidden = document.querySelectorAll('.' + conf.hiddenClass).length;
      storage.getHostRules(hostname).then(rules => sendResponse({ success: true, hiddenCount: hidden, rulesCount: (rules || []).length }));
      return true;
    }
    if (msg.action === 'clear-rules') {
      chrome.runtime.sendMessage({ action: 'clear-host-rules', host: hostname }, (resp) => {
        sendResponse(resp);
      });
      return true;
    }
  });

  // initialize
  applySavedRulesThenAnalyze();
  startObserver();

})();
