#!/usr/bin/env python3
"""Bundle src/*.js into one self-contained xenobrood.html and generate the Scriptable script XENOBROOD.js."""
import json, os, re, subprocess, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, 'src')
ORDER = ['00-globals.js', '00_core.js', '01_sprites.js', '02_audio.js', '03_data.js', '04_world.js', '05_ents.js',
         '06_fx.js', '07_director.js', '08_save.js', '09_ui.js', '10_render.js', '11_screens.js', '12_main.js', '13_test.js']


def js_bundle():
    out = []
    for name in ORDER:
        for line in open(os.path.join(SRC, name), encoding='utf-8').read().split('\n'):
            s = line.strip()
            if not s or s.startswith('//') or s == "'use strict';":
                continue
            out.append(s)
    # The try/catch shows the real error on the loading screen: WebKit hides the message of an
    # uncaught error from pages loaded the way Scriptable loads them ("Script error.").
    return ("(function(){'use strict';try{\n" + '\n'.join(out) +
            "\n}catch(e){try{window.__xbFail(String(e&&e.message||e)+(e&&e.line?' (LINE '+e.line+')':''))}catch(e2){}}})();")


def main():
    js = js_bundle()
    assert '</script' not in js.lower(), 'script close tag inside JS'
    head = open(os.path.join(SRC, 'head.html'), encoding='utf-8').read()
    assert head.count('/*__GAME__*/') == 1 and head.count('/*__XB_INJECT__*/') == 1
    html = head.replace('/*__GAME__*/', js)
    bad = [(i, c) for i, c in enumerate(html) if ord(c) > 126 or (ord(c) < 32 and c not in '\n\t')]
    assert not bad, 'non-ASCII in HTML: %r' % bad[:5]
    tmp = os.path.join(ROOT, 'test', '_bundle_check.js')
    open(tmp, 'w').write(js)
    r = subprocess.run(['node', '--check', tmp], capture_output=True, text=True)
    if r.returncode:
        print(r.stderr)
        sys.exit(1)
    open(os.path.join(ROOT, 'xenobrood.html'), 'w', encoding='ascii', newline='\n').write(html)

    lines = html.split('\n')
    arr = ',\n'.join(json.dumps(l, ensure_ascii=True) for l in lines)
    tpl = open(os.path.join(SRC, 'scriptable.tpl.js'), encoding='utf-8').read()
    assert tpl.count('/*__HTML_LINES__*/') == 1
    script = tpl.replace('/*__HTML_LINES__*/', arr)
    assert all(ord(c) < 127 for c in script), 'non-ASCII in Scriptable script'
    open(os.path.join(ROOT, 'XENOBROOD.js'), 'w', encoding='ascii', newline='\n').write(script)
    chk = os.path.join(ROOT, 'test', '_script_check.js')
    open(chk, 'w').write('(async function(){\n' + script + '\n})();')  # Scriptable allows top-level await
    r = subprocess.run(['node', '--check', chk], capture_output=True, text=True)
    if r.returncode:
        print(r.stderr)
        sys.exit(1)
    print('xenobrood.html %d bytes, XENOBROOD.js %d bytes, %d html lines' % (len(html), len(script), len(lines)))


if __name__ == '__main__':
    main()
