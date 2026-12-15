/* "Get the app": one button that knows which phone or computer it is on. Where the browser can install in one tap it does;
   everywhere else it shows the exact steps. Hidden when the app is already installed and open. */
(() => {
  const buttons = document.querySelectorAll('[data-install]'); if (!buttons.length) return;
  const name = buttons[0].dataset.install, ua = navigator.userAgent;
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) { buttons.forEach((b) => { b.hidden = true; }); return; }
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1), android = /Android/.test(ua);
  const inApp = /FBAN|FBAV|Instagram|TikTok|musical_ly|Snapchat|Line\//i.test(ua), iosOther = ios && /CriOS|FxiOS|EdgiOS/.test(ua), mac = /Mac/.test(ua) && !ios, safari = /Safari/.test(ua) && !/Chrome|Chromium|Edg/.test(ua);
  let ready = null; addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ready = e; });
  const share = 'M12 3v12M8 7l4-4 4 4M6 11H5v9h14v-9h-1', plus = 'M5 5h14v14H5zM12 9v6M9 12h6', dots = 'M12 5.5v.01M12 12v.01M12 18.5v.01', check = 'M5 12l4 4 10-10';
  const WAYS = {
    ios: ['On your iPhone or iPad', [[share, iosOther ? 'Tap the Share button, at the top right beside the address.' : 'Tap the Share button, at the bottom of Safari. If you only see three dots, tap those first.'], [plus, 'Scroll down and tap Add to Home Screen.'], [check, 'Tap Add. It opens like any other app.']]],
    android: ['On your Android phone', [[dots, 'Tap the three dots at the top right of Chrome.'], [plus, 'Tap Install app, or Add to Home screen.'], [check, 'Tap Install. It opens like any other app.']]],
    computer: ['On your computer', mac && safari ? [[share, 'In the menu bar, click File.'], [plus, 'Click Add to Dock.'], [check, 'Click Add.']] : [[plus, 'Click the install icon at the right end of the address bar. In Chrome you can also open the three dots, then Cast, save and share.'], [check, 'Click Install.']]],
  };
  const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x) n.textContent = x; return n; };
  const icon = (d) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); s.append(p); return s; };
  const box = el('dialog', 'getapp'); box.setAttribute('aria-labelledby', 'getapp-h'); document.body.append(box);
  const here = ios ? 'ios' : android ? 'android' : 'computer';
  function show(which) {
    const [title, steps] = WAYS[which], h = el('h2', '', `Get ${name}`), tabs = el('div', 'getapp__tabs'), list = el('ol', 'getapp__steps'), close = el('button', 'btn', 'Done'); h.id = 'getapp-h'; close.type = 'button'; close.onclick = () => box.close(); tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', 'Which device?');
    for (const [k, t] of [['ios', 'iPhone'], ['android', 'Android'], ['computer', 'Computer']]) { const b = el('button', '', t); b.type = 'button'; b.setAttribute('aria-pressed', String(k === which)); b.onclick = () => { show(k); box.querySelector('[aria-pressed="true"]').focus(); }; tabs.append(b); }
    for (const [d, t] of steps) { const li = el('li'); li.append(icon(d), el('span', '', t)); list.append(li); }
    const bits = [h, el('p', '', 'It is free, there is no app store, and it takes about ten seconds.')];
    if (inApp) bits.push(el('p', 'getapp__warn', 'You are inside another app right now. Open this page in Safari or Chrome first, then follow the steps.'));
    const sub = el('h3', '', title); box.replaceChildren(...bits, tabs, sub, list, close);
  }
  buttons.forEach((b) => { b.hidden = false; b.addEventListener('click', async () => { if (ready) { const p = ready; ready = null; p.prompt(); await p.userChoice; return; } show(here); box.showModal(); }); });
  addEventListener('appinstalled', () => buttons.forEach((b) => { b.hidden = true; }));
  box.addEventListener('click', (e) => { if (e.target === box) box.close(); });
})();
