#!/usr/bin/env python3
"""Ouvre la vraie application en local et photographie ses écrans (vidéos, visuels).

  python3 outils/ecrans-video.py FEUILLE.csv DOSSIER --date 2027-01-09T10:00 nom '#/route' [nom+ '#/route' …]

FEUILLE.csv : export de l'onglet Matchs de la feuille « yanasports-donnees » (la feuille n'est pas lue en ligne).
--sans-photos : aucune photo de sportif, le motif vert de la charte prend leur place.
nom+ : page entière. Format téléphone 390 × 844, triple densité (1170 × 2532).
Pour filmer une page qui défile ou un appui, reprendre ouvrir() et piloter la page image par image.
"""
import argparse, functools, http.server, os, shutil, threading
from playwright.sync_api import sync_playwright

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Muet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


class Serveur(http.server.ThreadingHTTPServer):
    def handle_error(self, *a): pass  # page quittée avant la fin d'un chargement


def serveur():
    s = Serveur(('127.0.0.1', 0), functools.partial(Muet, directory=RACINE))
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s.server_address[1]


def ouvrir(p, csv, densite=3, sans_photos=False):
    """Navigateur, contexte téléphone et données locales. Rend (navigateur, page)."""
    texte = open(csv, encoding='utf-8').read()
    chrome = next((c for c in map(shutil.which, ('google-chrome', 'chromium', 'chromium-browser')) if c), None)
    nav = p.chromium.launch(executable_path=chrome, args=['--no-sandbox'])
    ctx = nav.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=densite, service_workers='block', is_mobile=True, has_touch=True)

    def route(r):
        u = r.request.url
        if 'docs.google' in u and 'gid=0' in u: r.fulfill(status=200, content_type='text/csv; charset=utf-8', body=texte)
        elif 'docs.google' in u: r.fulfill(status=404, body='')
        elif sans_photos and u.split('?')[0].endswith('photos/catalogue.json'): r.fulfill(status=200, content_type='application/json', body='{"photos":{}}')
        else: r.continue_()
    ctx.route('**/*', route)
    return nav, ctx.new_page()


def aller(page, port, date, chemin):
    page.goto(f'http://127.0.0.1:{port}/index.html?aujourdhui={date}{chemin}')
    page.reload()
    page.wait_for_timeout(1300)
    # Images chargées à la demande : on fait défiler une fois
    page.evaluate("async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); } scrollTo(0, 0); }")
    page.wait_for_timeout(400)


if __name__ == '__main__':
    a = argparse.ArgumentParser(); a.add_argument('csv'); a.add_argument('dossier'); a.add_argument('--date', default='2027-01-09T10:00'); a.add_argument('--sans-photos', action='store_true'); a.add_argument('ecrans', nargs='+')
    o = a.parse_args(); os.makedirs(o.dossier, exist_ok=True); port = serveur()
    with sync_playwright() as p:
        nav, page = ouvrir(p, o.csv, sans_photos=o.sans_photos)
        for nom, chemin in zip(o.ecrans[::2], o.ecrans[1::2]):
            aller(page, port, o.date, chemin)
            page.screenshot(path=os.path.join(o.dossier, nom.rstrip('+') + '.png'), full_page=nom.endswith('+'))
            print(nom.rstrip('+'))
        nav.close()
