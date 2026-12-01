"""
Kanji Gate export — Anki side.

Writes cards.json into your kanji-gate folder so the quiz page can use your
words. Read only: it never changes your collection.

Runs when a profile opens, after each sync, and from Tools -> Kanji Gate.
Only the word, reading, a short meaning and a known/not-known flag are written.
"""
import json
import os
import shutil
import subprocess
import threading
import time

from aqt import gui_hooks, mw
from aqt.qt import QAction
from aqt.utils import showInfo, tooltip

from .snapshot import build

ADDON = __name__.split('.')[0]
DESKTOP_GIT = '/Applications/GitHub Desktop.app/Contents/Resources/app/git/bin/git'


def config():
    return mw.addonManager.getConfig(ADDON) or {}


def _collect(cfg):
    """Main thread only. Returns (rows, warnings, per-collection counts)."""
    types = cfg.get('noteTypes', [])
    collections = cfg.get('collections', [])
    warnings, by_nid, counts = [], {}, []

    fields = {}
    for t in types:
        nt = mw.col.models.by_name(t.get('noteType') or '')
        if nt is None:
            warnings.append('note type not found: %r' % t.get('noteType'))
            continue
        ords = {f['name']: f['ord'] for f in nt['flds']}
        roles = {}
        for role in ('expression', 'reading', 'meaning'):
            name = t.get(role)
            if name in ords:
                roles[role] = ords[name]
            elif name:
                warnings.append('%s: no field named %r' % (t['noteType'], name))
        if 'expression' in roles and 'reading' in roles:
            fields[nt['id']] = roles
        else:
            warnings.append('%s: skipped, needs expression and reading fields' % t['noteType'])
    if not fields:
        return [], warnings, counts

    type_filter = ' OR '.join('"note:%s"' % t['noteType'].replace('"', '\\"')
                              for t in types if mw.col.models.by_name(t.get('noteType') or ''))
    for index, c in enumerate(collections):
        query = '(%s) (%s) -is:suspended' % (c.get('search', ''), type_filter)
        try:
            nids = mw.col.find_notes(query)
        except Exception as exc:                                   # noqa: BLE001
            warnings.append('%s: bad search %r (%s)' % (c.get('name'), c.get('search'), exc))
            counts.append(0)
            continue
        counts.append(len(nids))
        for nid in nids:
            row = by_nid.get(nid)
            if row is None:
                note = mw.col.get_note(nid)
                roles = fields.get(note.mid)
                if roles is None:
                    continue
                best = 0
                for card in note.cards():
                    if card.queue >= 0:
                        best = max(best, card.ivl)
                f = note.fields
                row = by_nid[nid] = {
                    'expression': f[roles['expression']],
                    'reading': f[roles['reading']],
                    'meaning': f[roles['meaning']] if 'meaning' in roles else '',
                    'interval': best,
                    'collections': [],
                }
            row['collections'].append(index)
    return list(by_nid.values()), warnings, counts


def _git(folder):
    if shutil.which('git') and subprocess.call(['xcode-select', '-p'], stdout=subprocess.DEVNULL,
                                               stderr=subprocess.DEVNULL) == 0:
        return 'git'
    return DESKTOP_GIT if os.path.exists(DESKTOP_GIT) else None


def _push(folder, done):
    """Background thread. Commits cards.json alone and pushes; reports failure rather than hiding it."""
    def run():
        git = _git(folder)
        if not git or not os.path.isdir(os.path.join(folder, '.git')):
            return done('saved, but not pushed: open GitHub Desktop and push')
        env = dict(os.environ, GIT_TERMINAL_PROMPT='0')
        try:
            subprocess.run([git, '-C', folder, 'add', 'cards.json'], check=True, env=env, capture_output=True, timeout=30)
            changed = subprocess.run([git, '-C', folder, 'diff', '--cached', '--quiet', '--', 'cards.json'], env=env).returncode
            if not changed:
                return done('no change')
            subprocess.run([git, '-C', folder, 'commit', '-m', 'Update card snapshot', '--', 'cards.json'],
                           check=True, env=env, capture_output=True, timeout=30)
            subprocess.run([git, '-C', folder, 'push'], check=True, env=env, capture_output=True, timeout=90)
            done('published')
        except Exception:                                          # noqa: BLE001
            done('saved, but the push failed: open GitHub Desktop and push')
    threading.Thread(target=run, daemon=True).start()


def export(announce=False):
    if mw.col is None:
        return
    cfg = config()
    folder = os.path.expanduser(cfg.get('outputFolder') or '')
    if not folder or not os.path.isdir(folder):
        if announce:
            showInfo('Kanji Gate: the output folder does not exist:\n%s\n\nSet it in Tools -> Add-ons -> Kanji Gate export -> Config.' % folder)
        return
    rows, warnings, counts = _collect(cfg)
    snap = build(rows, cfg.get('collections', []), int(cfg.get('knownIntervalDays', 4)), time.time(),
                 int(cfg.get('meaningMaxChars', 60)))
    path = os.path.join(folder, 'cards.json')
    tmp = path + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(snap, f, ensure_ascii=False, separators=(',', ':'))
    os.replace(tmp, path)

    summary = '%d words written' % len(snap['cards'])

    def report(push_state):
        def show():
            if announce:
                lines = [summary, 'Push: ' + push_state, '']
                lines += ['%s: %d notes matched' % (c.get('name'), n) for c, n in zip(cfg.get('collections', []), counts)]
                lines += [''] + warnings if warnings else []
                showInfo('Kanji Gate\n\n' + '\n'.join(lines))
            elif push_state not in ('published', 'no change'):
                tooltip('Kanji Gate: ' + push_state, period=6000)
        mw.taskman.run_on_main(show)

    if cfg.get('autoPush', True):
        _push(folder, report)
    else:
        report('off (autoPush is false)')


def _menu():
    action = QAction('Kanji Gate: export now', mw)
    action.triggered.connect(lambda: export(announce=True))
    mw.form.menuTools.addAction(action)


gui_hooks.profile_did_open.append(lambda: export())
gui_hooks.sync_did_finish.append(lambda: export())
gui_hooks.main_window_did_init.append(_menu)
