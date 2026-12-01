# Kanji Gate setup

Three parts, about 25 minutes. Do them in order. Replace `USERNAME` with your GitHub username everywhere.

## 1. Put the page online (Mac, 5 min)

1. On github.com, create a new **public** repository named `kanji-gate`. Don't add a README.
2. In GitHub Desktop: File → Clone Repository → `kanji-gate`. Keep the default location (`Documents/GitHub/kanji-gate`).
3. Copy everything from this folder into that one (including the hidden `.nojekyll` file; press Cmd+Shift+. in Finder to see it).
4. In GitHub Desktop: commit, then Push origin. The first push is about 25 MB of stroke data, so give it a minute.
5. On github.com: the repo → Settings → Pages → Source: **Deploy from a branch** → Branch: `main`, folder `/ (root)` → Save.
6. After a minute or two, open `https://USERNAME.github.io/kanji-gate/` on your phone. You should get a quiz using the sample words.

## 2. Send your own cards (Mac, 5 min)

1. Copy the folder `anki-addon/kanji_gate_export` into `~/Library/Application Support/Anki2/addons21/`.
2. Restart Anki.
3. Tools → **Kanji Gate: export now**. It reports how many notes each collection matched and whether the push worked.
   - If it says the push failed, open GitHub Desktop and push. Everything else still works; you just push by hand when you want fresh cards.
4. Reload the page on your phone and open the gear icon: your collections and word counts should be there.

To change collections: Anki → Tools → Add-ons → Kanji Gate export → Config. Each collection is a name plus any Anki search (`note:Lapis`, `tag:week12`, `"deck:Some Deck"`). To hand-pick words, tag those cards `gate`.

After this, the export runs by itself whenever Anki opens or syncs.

## 3. Gate Discord and Gmail (iPhone, 15 min)

All in the Shortcuts app. Names must match exactly.

### Shortcut 1: `Kanji Unlock`

1. New shortcut, name it `Kanji Unlock`.
2. Add action **Save File**.
   - Set what it saves to **Shortcut Input**.
   - Expand the action: turn **Ask Where to Save** off, choose the **Shortcuts** folder, set Subpath to `kanjigate.txt`, turn **Overwrite If File Exists** on.

### Shortcut 2: `Kanji Gate`

1. New shortcut, name it `Kanji Gate`.
2. **Get File from Folder**: Shortcuts folder, path `kanjigate.txt`, turn **Error If Not Found** off.
3. **Get Dates from Input**: input is the File from step 2.
4. **If**: `Dates` **is after** `Current Date`.
   - Leave the first branch empty.
   - Under **Otherwise**, add **Text** containing `https://USERNAME.github.io/kanji-gate/?app=` followed by the **Shortcut Input** variable, then **Open URLs** on that Text.

### Automations (make two)

1. Automation tab → New Automation → **App** → choose **Discord** → **Is Opened** → **Run Immediately**, Notify When Run off.
2. Actions: **Text** containing `discord`, then **Run Shortcut** → `Kanji Gate`, with the Text as its input.
3. Repeat for **Gmail** with the text `gmail`.

### Try it

Open Discord. Safari should open the quiz. Write three words, tap **Open Discord**, and allow the prompt to open Shortcuts. Discord should open and stay open. Close and reopen it within 5 minutes: it should open directly.

If Discord sends you back to the quiz right after unlocking, the date isn't being read. Open the Files app → Shortcuts → `kanjigate.txt` and check it holds something like `Dec 1, 2026 at 11:50 AM`, then tell me what you see.

## What to know

- 3 clean words unlock both apps for 5 minutes. A word where the hint appeared, or where you tapped Show me, doesn't count and comes back.
- Emergency skip: 30-second countdown, then 15 minutes. Skips are counted on the unlock screen.
- The gate only fires when an app is opened. If your 5 minutes run out while you're inside Discord, you stay in until you leave.
- The page works offline after its first load, so no signal doesn't lock you out.
- Numbers (3 words, 5 min, 15 min, 30 s) are at the top of `app.js`.

## Credits

Stroke data: AnimCJK (Arphic Public License / LGPL). Stroke checking: Hanzi Writer (MIT). Licence texts are in `licenses/`.
