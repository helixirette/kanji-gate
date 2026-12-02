// Runs inside Gmail tabs. Each time the tab comes into view it needs a pass.
// A pass is good for one look, and expires on its own after a few minutes if unused.
(() => {
  let busy = false;
  function check() {
    if (document.hidden || busy) return;
    busy = true;
    chrome.storage.local.get(['until'], ({ until }) => {
      if (until && until > Date.now()) {
        chrome.storage.local.set({ until: 0 }, () => { busy = false; });    // spend the pass, let her in
        return;
      }
      chrome.storage.local.set({ returnUrl: location.href }, () => {
        location.replace(KG_GATE + '?mode=type&app=gmail');
      });
    });
  }
  check();
  document.addEventListener('visibilitychange', check);
})();
