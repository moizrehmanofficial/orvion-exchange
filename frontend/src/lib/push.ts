import { apiClient } from "./apiClient";

const urlBase64ToUint8Array = (base64String: string) => {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const output = new Uint8Array(new ArrayBuffer(rawData.length));
  for (let i = 0; i < rawData.length; i++) output[i] = rawData.charCodeAt(i);
  return output;
};

export const isPushSupported = () =>
  typeof window !== "undefined" &&
  "serviceWorker" in navigator &&
  "PushManager" in window &&
  "Notification" in window;

const getRegistration = async () => {
  const existing = await navigator.serviceWorker.getRegistration();
  const registration = existing || (await navigator.serviceWorker.register("/sw.js"));
  await navigator.serviceWorker.ready;
  return registration;
};

// A subscription exists in the browser and the server also has a record for this device
export const isSubscribedOnThisDevice = async (): Promise<boolean> => {
  if (!isPushSupported() || Notification.permission !== "granted") return false;

  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  if (!subscription) return false;

  const { data } = await apiClient.get("/push/status", { params: { endpoint: subscription.endpoint } });
  return !!data.isSubscribed;
};

export const subscribeToPush = async (): Promise<void> => {
  if (!isPushSupported()) {
    throw new Error("Push notifications are not supported on this device or browser");
  }
  if (Notification.permission === "denied") {
    throw new Error("Notifications are blocked. Please allow them in your browser's site settings.");
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new Error("Notification permission was not granted");

  const registration = await getRegistration();
  const { data } = await apiClient.get("/push/vapid-public-key");

  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(data.publicKey),
    });
  }

  const json = subscription.toJSON();
  await apiClient.post("/push/subscribe", {
    endpoint: json.endpoint,
    keys: json.keys,
    device: navigator.userAgent.slice(0, 100),
  });
};

export const unsubscribeFromPush = async (): Promise<void> => {
  if (!isPushSupported()) return;

  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  if (!subscription) return;

  await apiClient.post("/push/unsubscribe", { endpoint: subscription.endpoint });
  await subscription.unsubscribe();
};