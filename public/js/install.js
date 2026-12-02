// Tábula como app (PWA): registra o service worker e mostra "Instalar" quando o navegador oferece.
// Só funciona em endereço seguro (https, como o do online.sh, ou localhost); no IP da rede local o navegador não deixa.
const buttons = [document.getElementById('install-app'), document.getElementById('install-login')].filter(Boolean);
const iosHint = document.getElementById('install-ios');
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
let prompt = null;

if ('serviceWorker' in navigator && isSecureContext) {
  addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
// o link de jogo pela internet (trycloudflare) muda a cada sessão: um app instalado nele não abriria na próxima
const tempLink = /\.trycloudflare\.com$/.test(location.hostname);
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  if (tempLink) return;
  prompt = e;
  for (const b of buttons) b.hidden = false;
});
addEventListener('appinstalled', () => {
  prompt = null;
  for (const b of buttons) b.hidden = true;
});
for (const b of buttons) {
  b.addEventListener('click', async () => {
    if (!prompt) return;
    prompt.prompt();
    await prompt.userChoice.catch(() => null);
    prompt = null;
    for (const x of buttons) x.hidden = true;
  });
}
// iPhone/iPad não têm o botão: mostra como fazer pelo Safari
if (iosHint && !standalone && !tempLink && /iP(hone|ad|od)/.test(navigator.userAgent) && isSecureContext) iosHint.hidden = false;
document.documentElement.classList.toggle('standalone', standalone);
