/*
 * utils.js
 * Helper utilities for Smart DOM Cleaner
 * - marker lists
 * - scoring helpers
 * - selector generator
 */

const SDC_MARKERS = {
  text: ["Реклама", "Sponsored", "Advertisement", "Promo"],
  attr: ["advert", "advertisement", "ads", "ad", "banner", "promo", "sponsored"]
};

const SDC_SCORES = {
  text: {
    "реклама": 100,
    "sponsored": 100,
    "advertisement": 100,
    "promo": 80
  },
  attr: {
    "advert": 70,
    "advertisement": 70,
    "ads": 60,
    "ad": 40,
    "banner": 30,
    "promo": 30,
    "sponsored": 50
  }
};

// Case-insensitive contains
function containsMarkerText(text) {
  if (!text) return null;
  const t = text.toLowerCase();
  for (const m of SDC_MARKERS.text) {
    if (t.includes(m.toLowerCase())) return m;
  }
  return null;
}

function computeNodeScore(node) {
  let score = 0;
  try {
    const text = (node.textContent || "").toLowerCase();
    for (const [k, v] of Object.entries(SDC_SCORES.text)) {
      if (text.includes(k)) score += v;
    }
    // attributes: class, id, data-*
    const attrTarget = ((node.getAttribute && (node.getAttribute('class') || node.getAttribute('id'))) || "").toLowerCase();
    for (const [k, v] of Object.entries(SDC_SCORES.attr)) {
      if (attrTarget.includes(k)) score += v;
    }
    // data-* attributes scan
    if (node.attributes) {
      for (let i = 0; i < node.attributes.length; i++) {
        const an = node.attributes[i].name.toLowerCase();
        const av = (node.attributes[i].value || "").toLowerCase();
        for (const [k, v] of Object.entries(SDC_SCORES.attr)) {
          if (an.includes(k) || av.includes(k)) score += v;
        }
      }
    }
  } catch (e) {
    // defensive
    score = score;
  }
  return score;
}

// Generate a reasonably specific selector for a node
function generateCssSelector(el) {
  if (!(el instanceof Element)) return null;
  const parts = [];
  let current = el;
  while (current && current.nodeType === Node.ELEMENT_NODE && parts.length < 6) {
    let part = current.tagName.toLowerCase();
    if (current.id) {
      part += `#${CSS.escape(current.id)}`;
      parts.unshift(part);
      break; // id is unique enough
    }
    // add class names if available
    if (current.classList && current.classList.length > 0) {
      const cls = Array.from(current.classList).slice(0, 2).map(c => `.${CSS.escape(c)}`).join('');
      part += cls;
    }
    // add nth-child to increase specificity
    const parent = current.parentElement;
    if (parent) {
      const idx = Array.prototype.indexOf.call(parent.children, current) + 1;
      part += `:nth-child(${idx})`;
    }
    parts.unshift(part);
    current = current.parentElement;
  }
  return parts.join(' > ');
}

// Expose helpers to global scope for content scripts ordering
window.SDC = window.SDC || {};
window.SDC.utils = {
  containsMarkerText,
  computeNodeScore,
  generateCssSelector,
  SDC_MARKERS,
  SDC_SCORES
};
