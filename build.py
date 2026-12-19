#!/usr/bin/env python3
"""Bundle src/*.js into one self-contained xenobrood.html and generate the Scriptable script XENOBROOD.js."""
import json, os, re, subprocess, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, 'src')
ORDER = ['00-globals.js', '00_core.js', '00b_mp.js', '01_sprites.js', '01b_art.js', '01c_hi.js', '01d_hi_brood.js', '01e_hi_vx.js', '01f_hi_bld.js', '01g_hi_world.js', '02_audio.js', '03_data.js', '04_world.js', '04b_nav.js', '05_ents.js',
         '06_fx.js', '07_director.js', '07b_human.js', '07c_vxai.js', '07d_brood.js', '07e_hiveai.js', '07f_fog.js', '07g_terra.js', '07h_build.js', '07i_elite.js', '07j_watch.js', '07k_under.js', '07s_space.js', '07u_campaign.js', '07v_front.js', '07w_view.js', '07y_planetfall.js', '07z_zero.js',
         '08_save.js', '08a_orders.js', '08b_mpnet.js', '09_ui.js', '09b_pad.js', '09c_ux.js', '09d_uiart.js', '09e_uititle.js', '09f_keys.js', '10_render.js', '11_screens.js', '11b_mpui.js', '12_main.js', '13_test.js']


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
    build_web(html)



def build_web(html):
    """Home Screen web app in docs/ (GitHub Pages serves this folder): full screen, own icon, offline."""
    import hashlib
    out = os.path.join(ROOT, 'docs')
    os.makedirs(out, exist_ok=True)
    tags = ('<title>XENOBROOD</title>\n'
            '<link rel="manifest" href="manifest.webmanifest">\n'
            '<link rel="apple-touch-icon" href="icon-180.png">\n'
            '<link rel="icon" type="image/png" href="icon-192.png">\n'
            '<meta name="mobile-web-app-capable" content="yes">\n'
            '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">\n'
            '<meta name="apple-mobile-web-app-title" content="XENOBROOD">\n'
            '<meta name="theme-color" content="#07030b">')
    assert html.count('<title>XENOBROOD</title>') == 1 and html.count('/*__XB_INJECT__*/') == 1
    # The Scriptable save marker is unused on the web: it registers the offline cache instead.
    sw = "try{if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js')}catch(e){}"
    page = html.replace('<title>XENOBROOD</title>', tags).replace('/*__XB_INJECT__*/', sw)
    open(os.path.join(out, 'index.html'), 'w', encoding='ascii', newline='\n').write(page)
    from PIL import Image
    src = Image.open(os.path.join(ROOT, 'xenobrood-icon.png')).convert('RGB')
    for n in (180, 192, 512):
        src.resize((n, n), Image.LANCZOS).save(os.path.join(out, 'icon-%d.png' % n))
    man = {'name': 'XENOBROOD', 'short_name': 'XENOBROOD', 'description': 'Human or monster? Lead the VERTX purge or raise the alien brood and devour the invaders.',
           'start_url': './', 'scope': './', 'display': 'fullscreen', 'orientation': 'any',
           'background_color': '#07030b', 'theme_color': '#07030b',
           'icons': [{'src': 'icon-192.png', 'sizes': '192x192', 'type': 'image/png'},
                     {'src': 'icon-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'any maskable'}]}
    open(os.path.join(out, 'manifest.webmanifest'), 'w', newline='\n').write(json.dumps(man, indent=2) + '\n')
    ver = hashlib.sha256(page.encode('ascii')).hexdigest()[:10]
    files = ['./', 'index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png']
    worker = """// XENOBROOD offline cache. The first visit stores the game; after that it runs with no internet.
const CACHE = 'xenobrood-%s';
const FILES = %s;
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Cached copy first, so it opens instantly and offline; a newer copy is fetched in the background for next time.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true }).then(hit => {
    const net = fetch(e.request).then(r => { if (r && r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  })));
});
""" % (ver, json.dumps(files))
    open(os.path.join(out, 'sw.js'), 'w', newline='\n').write(worker)
    open(os.path.join(out, '.nojekyll'), 'w').write('')
    print('docs/ web app built, cache version', ver)


if __name__ == '__main__':
    main()
