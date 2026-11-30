# Fotos das miniaturas da galeria: python3 tools/galeria/fotos.py (precisa do playwright)
# Sobe um servidor estático em public/, abre fotos.html e salva public/modelos/galeria/<id>.webp
import base64, os, subprocess, sys, time, shutil
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
PUB = os.path.normpath(os.path.join(HERE, '..', '..', 'public'))
shutil.copy(os.path.join(HERE, 'fotos.html'), os.path.join(PUB, '_fotos.html'))
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8977', '--directory', PUB], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    time.sleep(1)
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        pg = b.new_page()
        pg.goto('http://localhost:8977/_fotos.html')
        pg.wait_for_function('document.title == "pronto"', timeout=300000)
        fotos = pg.evaluate('window.fotos')
        for k, v in fotos.items():
            with open(os.path.join(PUB, 'modelos', 'galeria', k + '.webp'), 'wb') as f:
                f.write(base64.b64decode(v.split(',', 1)[1]))
        print(len(fotos), 'fotos')
        b.close()
finally:
    srv.terminate()
    os.remove(os.path.join(PUB, '_fotos.html'))
