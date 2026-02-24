// Confluence Scroll Fix - content script
// Detects Confluence pages and injects the fix into page context

function isConfluence() {
  return (
    document.querySelector('meta[name="confluence-base-url"]') !== null ||
    document.querySelector('#com-atlassian-confluence') !== null ||
    document.getElementById('com-atlassian-confluence') !== null ||
    document.querySelector('meta[name="ajs-context-path"]') !== null
  );
}

function inject() {
  if (!isConfluence()) return;
  // Avoid double-injection
  if (document.querySelector('script[data-conffix]')) return;

  var script = document.createElement('script');
  script.src = chrome.runtime.getURL('injected.js');
  script.dataset.conffix = '1';
  script.onload = function () { script.remove(); };
  (document.head || document.documentElement).appendChild(script);
}

// Run on page load
inject();

// Also watch for SPA-style navigation in Confluence
var lastUrl = location.href;
new MutationObserver(function () {
  if (location.href !== lastUrl) {
    lastUrl = location.href;
    setTimeout(inject, 1000);
  }
}).observe(document.body || document.documentElement, { subtree: true, childList: true });
