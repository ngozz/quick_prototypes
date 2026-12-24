/* Turns on sw.js, which keeps the site from showing old versions. Every page loads this. */
if ('serviceWorker' in navigator && location.protocol.startsWith('http'))
  navigator.serviceWorker.register(new URL('sw.js', document.currentScript.src)).catch(() => {});
