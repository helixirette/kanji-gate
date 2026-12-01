## Kanji Gate export

Writes `cards.json` into your kanji-gate folder. **Read only**: it never changes your collection.

- `outputFolder`: where your kanji-gate repo lives on this Mac.
- `knownIntervalDays`: a word counts as known once its best card has this interval or longer.
- `autoPush`: publish automatically after writing. If the push fails you get a notice; push from GitHub Desktop instead.
- `noteTypes`: which fields hold the word, its reading and its meaning, per note type.
- `collections`: each one is a name plus any Anki search. Examples: `note:Lapis`, `"deck:Kaishi 1.5k"`, `tag:gate`, `tag:week12`.
  `knownOnly` is the default for that collection; you can flip it on each device in the quiz page's settings.

To hand-pick kanji, tag those cards `gate` in Anki's browser. Add more collections by adding more entries.

Run it by hand with **Tools → Kanji Gate: export now**, which also reports how many notes each collection matched.
