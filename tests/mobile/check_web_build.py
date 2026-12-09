"""Check that the existing web entry still uses the GitHub Pages base."""

from html.parser import HTMLParser
from pathlib import Path

BASE = '/gestion_docente/'


class Assets(HTMLParser):
    def __init__(self):
        super().__init__()
        self.paths = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'script' and attrs.get('type') == 'module':
            self.paths.append(attrs['src'])
        if tag == 'link' and attrs.get('rel') == 'stylesheet':
            self.paths.append(attrs['href'])


root = Path('dist')
assets = Assets()
assets.feed((root / 'index.html').read_text())
assert assets.paths, 'Falta la entrada compilada'
for url in assets.paths:
    assert url.startswith(BASE) and (root / url.removeprefix(BASE)).is_file(), url
assert (root / 'assets/ueeh-logo.webp').is_file()
print('Base web, estilos, JavaScript y logo institucional verificados')
