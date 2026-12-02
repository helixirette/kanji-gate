// Runs on the quiz page. When the page announces an unlock, pass it on to whoever asked.
(() => {
  const app = new URLSearchParams(location.search).get('app');
  window.addEventListener('message', e => {
    if (e.source !== window || e.origin !== location.origin) return;
    const d = e.data;
    if (!d || d.kanjiGate !== 'unlock' || typeof d.until !== 'number') return;
    if (app === 'discord') {
      chrome.runtime.sendMessage({ type: 'discord', until: d.until });
    } else if (app === 'gmail') {
      chrome.storage.local.get(['returnUrl'], ({ returnUrl }) => {
        chrome.storage.local.set({ until: d.until }, () => {
          setTimeout(() => location.replace(returnUrl || 'https://mail.google.com/'), 1200);
        });
      });
    }
  });
})();
