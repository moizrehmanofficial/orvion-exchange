// Pass-through fetch handler: no offline caching, but its presence
// is required for "Add to Home Screen" eligibility
self.addEventListener("fetch", () => {});

// Activate the new service worker immediately
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = {};
  }

  const title = data.title || "Orvion Exchange";
  const options = {
    body: data.body || "",
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    data: { url: data.url || "/notifications" },
  };

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      // If the app is visible on screen, skip the OS popup; the in-app notification (socket) already shows it
      const appIsVisible = clientList.some((c) => c.visibilityState === "visible");
      if (appIsVisible) return;
      return self.registration.showNotification(title, options);
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/", self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (clientList) => {
      // If a window is already open, focus it and go to the right page instead of opening a new tab
      for (const client of clientList) {
        if ("focus" in client) {
          await client.focus();
          if ("navigate" in client) {
            try {
              await client.navigate(target);
            } catch (e) {
              // Even if navigate fails, the window is already focused
            }
          }
          return;
        }
      }
      return self.clients.openWindow(target);
    })
  );
});