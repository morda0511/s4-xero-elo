// Minimaler Service Worker: nur damit Browser die Seite als App installieren lassen. Es wird nichts zwischengespeichert.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
