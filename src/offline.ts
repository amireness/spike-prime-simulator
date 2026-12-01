export function setupOffline(status: HTMLElement, update: HTMLButtonElement) {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const workers = navigator.serviceWorker;
  const initialController = workers.controller;
  update.onclick = () => location.reload();
  let pending: MessagePort | undefined;
  function check() {
    status.hidden = true;
    pending?.close();
    if (!workers.controller) return;
    const channel = new MessageChannel();
    pending = channel.port1;
    channel.port1.onmessage = event => {
      channel.port1.close();
      if (event.data === true) {
        status.textContent = 'Offline ready';
        status.hidden = false;
      }
    };
    workers.controller.postMessage('offline-status', [channel.port2]);
  }
  workers.addEventListener('controllerchange', () => {
    if (initialController && workers.controller !== initialController) update.hidden = false;
    check();
  });
  window.addEventListener('online', check);
  window.addEventListener('pageshow', check);
  void workers.register(new URL('./sw.js', document.baseURI), { updateViaCache: 'none' }).then(check, check);
}
