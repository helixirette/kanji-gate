# Kanji Gate on the Mac

Two pieces: a Chrome extension (Gmail tab) and a Hammerspoon script (Discord app). The Discord part needs the extension too, so do the extension first. About 15 minutes.

On the Mac you type the reading of each word (romaji is fine) instead of writing it. Three correct gives one pass: one look at Gmail, or one open of Discord. Switching away and coming back needs a new pass.

## 0. Check the address

Open `mac/chrome-extension/config.js` and `mac/hammerspoon/kanjigate.lua` in TextEdit. Both have a line with `https://helixirette.github.io/kanji-gate/`. If your quiz page is at a different address, change it in both.

## 1. Chrome extension (Gmail)

1. In Chrome, go to `chrome://extensions`.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose the folder `kanji-gate/mac/chrome-extension` inside your repo folder.
4. Open Gmail. The tab should jump to the quiz. Type three readings; it returns to Gmail on its own.

Leave the folder where it is. Chrome loads the extension from that folder each time it starts.

## 2. Hammerspoon (Discord app)

1. Download Hammerspoon from hammerspoon.org, move it to Applications, and open it.
2. When it asks, grant **Accessibility** access (System Settings → Privacy & Security → Accessibility → Hammerspoon on).
3. Click the Hammerspoon icon in the menu bar → **Open Config**. A file called `init.lua` opens.
4. Copy `kanji-gate/mac/hammerspoon/kanjigate.lua` into the same folder as `init.lua` (menu bar icon → Open Config shows where; it is `~/.hammerspoon`).
5. Add this line to `init.lua` and save:

   ```
   kanjigate = require("kanjigate")
   ```

6. Menu bar icon → **Reload Config**.
7. In Hammerspoon's Preferences, turn on **Launch Hammerspoon at login**.
8. Click Discord. It should hide, and Chrome should open the quiz. Type three readings; Discord comes forward.

## If something is off

- **Gmail never gates:** check the extension is switched on at `chrome://extensions`, and that the address in `config.js` is right.
- **Discord hides but never comes back after the quiz:** the extension isn't reaching Hammerspoon. Check the extension is loaded in the same Chrome profile the quiz opened in, then Reload Config in Hammerspoon.
- **Discord doesn't hide at all:** Hammerspoon lacks Accessibility access, or the config has an error. Menu bar icon → Console shows any error in red; send it to me.
- **To pause the gate:** switch the extension off at `chrome://extensions`, and quit Hammerspoon.
