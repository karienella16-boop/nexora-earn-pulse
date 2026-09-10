// Browser-side helpers for admin push registration. No permission is requested
// until the admin deliberately taps the enable button.

export type PushRegistration = {
  endpoint: string;
  p256dh: string;
  auth: string;
  deviceName: string;
  platform: string;
};

export function isIos() {
  if (typeof navigator === "undefined") return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

export function isHomeScreenApp() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(display-mode: standalone)").matches || (window.navigator as any).standalone === true;
}

export function pushSupported() {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

export function permissionState(): NotificationPermission | "unsupported" {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return Notification.permission;
}

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}

function describeDevice() {
  const ua = typeof navigator === "undefined" ? "" : navigator.userAgent;
  if (/iPhone/.test(ua)) return "iPhone";
  if (/iPad/.test(ua)) return "iPad";
  if (/Android/.test(ua)) return "Android phone";
  if (/Macintosh/.test(ua)) return "Mac";
  if (/Windows/.test(ua)) return "Windows PC";
  return "Admin device";
}

export async function registerAdminPush(publicKey: string): Promise<PushRegistration> {
  if (!publicKey) throw new Error("Push notifications are not configured on the server yet.");
  if (!pushSupported()) {
    throw new Error(
      isIos() && !isHomeScreenApp()
        ? "On iPhone, add Nexora Earnings to your Home Screen first, then open it from the Home Screen icon."
        : "This browser does not support push notifications.",
    );
  }
  if (isIos() && !isHomeScreenApp()) {
    throw new Error("Open Nexora Earnings from your iPhone Home Screen icon, then tap Enable again.");
  }

  const registration = await navigator.serviceWorker.register("/push-sw.js", { scope: "/" });
  await navigator.serviceWorker.ready;

  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new Error("Notification permission was not granted on this device.");

  let subscription = await registration.pushManager.getSubscription();
  if (subscription) {
    // A stale subscription from an older key must be replaced, or delivery fails silently.
    await subscription.unsubscribe().catch(() => undefined);
  }
  subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
  });

  const json = subscription.toJSON();
  const p256dh = json.keys?.["p256dh"];
  const auth = json.keys?.["auth"];
  if (!json.endpoint || !p256dh || !auth) throw new Error("This device returned an incomplete subscription.");

  return {
    endpoint: json.endpoint,
    p256dh,
    auth,
    deviceName: describeDevice(),
    platform: typeof navigator === "undefined" ? "unknown" : navigator.userAgent.slice(0, 120),
  };
}
