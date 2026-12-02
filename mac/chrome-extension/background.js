// Tells the Hammerspoon script on this Mac that Discord has earned a pass.
// The values go in the path itself (not after a "?"), so nothing is lost on the way.
chrome.runtime.onMessage.addListener(msg => {
  if (msg && msg.type === 'discord' && typeof msg.until === 'number') {
    fetch('http://127.0.0.1:8771/unlock/discord/' + msg.until).catch(() => {});
  }
});
