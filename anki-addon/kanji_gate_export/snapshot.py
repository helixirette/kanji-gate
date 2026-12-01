"""Pure snapshot building. No Anki imports here, so it can be tested on its own."""
import re

KANJI = re.compile(r'[㐀-䶿一-鿿]')
TAG = re.compile(r'<[^>]+>')
BLOCK_END = re.compile(r'</(li|p|div|tr|h\d)\s*>|<br\s*/?>', re.I)
BRACKET = re.compile(r'\[[^\]]*\]')
ENTITY = {'&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'"}


def clean(text):
    """Anki field -> plain text. Block tags become separators so list items don't run together."""
    if not text:
        return ''
    text = BLOCK_END.sub('; ', text)
    text = TAG.sub('', text)
    text = BRACKET.sub('', text)
    for k, v in ENTITY.items():
        text = text.replace(k, v)
    text = re.sub(r'\s+', ' ', text)
    text = re.sub(r'\s*;\s*(;\s*)+', '; ', text)
    return text.strip(' ;\t\n')


def short_meaning(text, limit):
    text = clean(text)
    if len(text) <= limit:
        return text
    cut = text[:limit]
    for sep in ('; ', ', '):
        i = cut.rfind(sep)
        if i >= limit // 3:
            return cut[:i]
    return cut.rstrip() + '…'


def build(rows, collections, known_days, generated_at, meaning_limit=60):
    """rows: dicts with expression, reading, meaning, interval, collections (list of indexes).

    Only the word, its reading, a short meaning and a known flag leave the computer.
    The same word found in several note types is merged into one entry.
    """
    merged, order = {}, []
    for r in rows:
        w = clean(r.get('expression'))
        rd = clean(r.get('reading')).replace(' ', '')
        if not w or not rd or not KANJI.search(w):
            continue
        key = (w, rd)
        if key not in merged:
            merged[key] = {'w': w, 'r': rd, 'm': short_meaning(r.get('meaning'), meaning_limit),
                           'ivl': 0, 'c': set()}
            order.append(key)
        e = merged[key]
        e['ivl'] = max(e['ivl'], int(r.get('interval') or 0))
        e['c'].update(r.get('collections') or [])
        if not e['m']:
            e['m'] = short_meaning(r.get('meaning'), meaning_limit)
    cards = [{'w': e['w'], 'r': e['r'], 'm': e['m'], 'k': e['ivl'] >= known_days, 'c': sorted(e['c'])}
             for e in (merged[k] for k in order) if e['c']]
    return {
        'schema': 1,
        'generatedAt': int(generated_at),
        'knownIntervalDays': known_days,
        'collections': [{'name': c['name'], 'knownOnly': bool(c.get('knownOnly', True))} for c in collections],
        'cards': cards,
    }
