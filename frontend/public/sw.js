// Pass-through fetch handler: koi offline-caching nahi, lekin iski maujoodgi
// "Add to Home Screen" ki eligibility ke liye zaroori hai
self.addEventListener("fetch", () => {});

// Naya service worker foran activate ho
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
      // App screen par visible hai to OS popup nahi, in-app notification (socket) already dikha rahi hai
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
      // Pehle se khuli window ho to usi ko focus karke sahi page par le jao, naya tab nahi
      for (const client of clientList) {
        if ("focus" in client) {
          await client.focus();
          if ("navigate" in client) {
            try {
              await client.navigate(target);
            } catch (e) {
              // navigate fail ho to bhi window focus ho chuki hai
            }
          }
          return;
        }
      }
      return self.clients.openWindow(target);
    })
  );
});