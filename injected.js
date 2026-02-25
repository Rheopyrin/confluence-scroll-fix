// Confluence Scroll Fix - injected into page context
// Workaround for CONFSERVER-100547: cursor/scroll jumps to top when clicking empty space

(function () {
  'use strict';

  var JUMP_THRESHOLD = 200;
  var patched = false;

  function patchIframe() {
    if (patched) return true;

    var iframe = document.getElementById('wysiwygTextarea_ifr');
    if (!iframe) return false;

    var contentDoc = iframe.contentDocument || (iframe.contentWindow && iframe.contentWindow.document);
    if (!contentDoc || !contentDoc.body) return false;

    // Fix 1: CSS height fix on both html and body inside the iframe
    contentDoc.documentElement.style.height = 'auto';
    contentDoc.body.style.height = 'auto';

    // Fix 2: Scroll-jump prevention
    var editorContainer = document.getElementById('editor-scrollbar-content')
      || document.getElementById('content-editor')
      || iframe.parentElement;

    var savedScroll = null;

    contentDoc.addEventListener('mousedown', function () {
      savedScroll = {
        outer: window.scrollY,
        container: editorContainer ? editorContainer.scrollTop : 0,
        iframe: contentDoc.documentElement.scrollTop
      };

      setTimeout(function () {
        if (savedScroll === null) return;

        var outerDelta = Math.abs(window.scrollY - savedScroll.outer);
        var containerDelta = editorContainer
          ? Math.abs(editorContainer.scrollTop - savedScroll.container)
          : 0;
        var iframeDelta = Math.abs(contentDoc.documentElement.scrollTop - savedScroll.iframe);

        if (outerDelta > JUMP_THRESHOLD) {
          window.scrollTo(0, savedScroll.outer);
        }
        if (containerDelta > JUMP_THRESHOLD && editorContainer) {
          editorContainer.scrollTop = savedScroll.container;
        }
        if (iframeDelta > JUMP_THRESHOLD) {
          contentDoc.documentElement.scrollTop = savedScroll.iframe;
        }

        savedScroll = null;
      }, 0);
    }, true);

    patched = true;
    console.log('[Confluence Scroll Fix] Applied CSS + scroll guard (CONFSERVER-100547)');
    return true;
  }

  // Strategy 1: Use Confluence's event system if available
  try {
    if (typeof require === 'function') {
      require('confluence/api/event').bind('rte-ready', function () {
        setTimeout(patchIframe, 50);
      });
    }
  } catch (e) {}

  // Strategy 2: Poll for the iframe (stops once patched or exhausted)
  (function poll(attempts) {
    if (attempts <= 0 || patchIframe()) return;
    setTimeout(function () { poll(attempts - 1); }, 500);
  })(30);

  // Strategy 3: Watch for iframe insertion, then stop observing
  var observer = new MutationObserver(function (mutations) {
    if (patched) { observer.disconnect(); return; }
    for (var i = 0; i < mutations.length; i++) {
      for (var j = 0; j < mutations[i].addedNodes.length; j++) {
        var node = mutations[i].addedNodes[j];
        if (node.nodeType !== 1) continue;
        if (
          node.id === 'wysiwygTextarea_ifr' ||
          (node.querySelector && node.querySelector('#wysiwygTextarea_ifr'))
        ) {
          var retries = 20;
          var interval = setInterval(function () {
            if (patchIframe() || --retries <= 0) {
              clearInterval(interval);
              observer.disconnect();
            }
          }, 200);
          return;
        }
      }
    }
  });
  observer.observe(document.documentElement, { subtree: true, childList: true });
})();
