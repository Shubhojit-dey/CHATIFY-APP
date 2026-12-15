import { useEffect, useState } from "react";
import {
  BellRingIcon,
  CheckCircle2Icon,
  LoaderIcon,
  ShareIcon,
  ShieldAlertIcon,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  isPushSupported,
  subscribeToPushNotifications,
  syncExistingPushSubscription,
} from "../lib/pushNotifications";

function NotificationPermissionModal() {
  const [status, setStatus] = useState("checking"); // checking | prompt | denied | ios-install | granted
  const [isRequesting, setIsRequesting] = useState(false);

  const evaluatePermission = async () => {
    const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
    const isIOS = /iPad|iPhone|iPod/.test(ua) && !window.MSStream;
    const isStandalone =
      typeof window !== "undefined" &&
      (window.matchMedia("(display-mode: standalone)").matches ||
        window.navigator.standalone === true);

    if (isIOS && !isStandalone) {
      setStatus("ios-install");
      return;
    }

    if (!isPushSupported()) {
      setStatus("granted");
      return;
    }

    if (Notification.permission === "granted") {
      await syncExistingPushSubscription();
      setStatus("granted");
      return;
    }

    if (Notification.permission === "denied") {
      setStatus("denied");
      return;
    }

    setStatus("prompt");
  };

  useEffect(() => {
    evaluatePermission();
  }, []);

  const handleEnableClick = async () => {
    setIsRequesting(true);
    try {
      await subscribeToPushNotifications();
      setStatus("granted");
      toast.success("Notifications enabled");
    } catch (error) {
      if (typeof Notification !== "undefined" && Notification.permission === "denied") {
        setStatus("denied");
      } else {
        toast.error(error.message || "Please tap Allow on your browser notification prompt");
      }
    } finally {
      setIsRequesting(false);
    }
  };

  if (status === "checking" || status === "granted") return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/95 flex items-center justify-center p-4 safe-top safe-bottom">
      <div className="w-full max-w-md bg-slate-900 border border-slate-700/80 rounded-2xl p-6 sm:p-7 shadow-2xl text-center space-y-5">
        {status === "ios-install" ? (
          <>
            <div className="size-14 rounded-full bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center mx-auto text-cyan-400">
              <ShareIcon className="size-7" />
            </div>
            <div className="space-y-2">
              <h2 className="text-lg font-semibold text-slate-100">
                Add Chatify to iPhone Home Screen
              </h2>
              <p className="text-slate-300 text-sm leading-relaxed">
                Apple iOS requires adding Chatify to your Home Screen from Safari to receive push notification alerts:
              </p>
            </div>
            <div className="bg-slate-800/80 border border-slate-700/70 rounded-xl p-4 text-left text-xs text-slate-200 space-y-2">
              <p>
                <strong>1.</strong> Open this link in <strong>Safari</strong> (if you are in Chrome or an in-app browser).
              </p>
              <p>
                <strong>2.</strong> Tap the <strong>Share</strong> icon at the bottom of Safari and choose <strong>Add to Home Screen</strong>.
              </p>
              <p>
                <strong>3.</strong> Open Chatify from your Home Screen and tap <strong>Allow Notifications</strong>.
              </p>
            </div>
          </>
        ) : status === "denied" ? (
          <>
            <div className="size-14 rounded-full bg-red-500/15 border border-red-500/30 flex items-center justify-center mx-auto text-red-400">
              <ShieldAlertIcon className="size-7" />
            </div>
            <div className="space-y-2">
              <h2 className="text-lg font-semibold text-slate-100">
                Notifications Blocked
              </h2>
              <p className="text-slate-300 text-sm leading-relaxed">
                Notification permission is required to receive incoming messages and connection requests.
              </p>
            </div>
            <div className="bg-slate-800/80 border border-slate-700/70 rounded-xl p-4 text-left text-xs text-slate-200 space-y-2">
              <p>
                <strong>1.</strong> Open <strong>Site Settings / Lock</strong> next to the URL bar (or iPhone <strong>Settings → Chatify → Notifications</strong>).
              </p>
              <p>
                <strong>2.</strong> Set <strong>Notifications</strong> to <strong>Allow</strong>, then tap below.
              </p>
            </div>
            <button
              type="button"
              onClick={evaluatePermission}
              className="w-full py-3 px-5 rounded-xl bg-gradient-to-r from-cyan-500 to-cyan-600 hover:from-cyan-600 hover:to-cyan-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <CheckCircle2Icon className="size-4" />
              <span>Verify Permission</span>
            </button>
          </>
        ) : (
          <>
            <div className="size-14 rounded-full bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center mx-auto text-cyan-400">
              <BellRingIcon className="size-7" />
            </div>
            <div className="space-y-2">
              <h2 className="text-lg font-semibold text-slate-100">
                Enable Notifications
              </h2>
              <p className="text-slate-300 text-sm leading-relaxed">
                Allow notifications to receive real-time alerts for incoming messages and connection requests.
              </p>
            </div>
            <button
              type="button"
              disabled={isRequesting}
              onClick={handleEnableClick}
              className="w-full py-3 px-5 rounded-xl bg-gradient-to-r from-cyan-500 to-cyan-600 hover:from-cyan-600 hover:to-cyan-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition disabled:opacity-50 cursor-pointer"
            >
              {isRequesting ? (
                <>
                  <LoaderIcon className="size-4 animate-spin" />
                  <span>Requesting Permission...</span>
                </>
              ) : (
                <>
                  <BellRingIcon className="size-4" />
                  <span>Allow Notifications</span>
                </>
              )}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export default NotificationPermissionModal;