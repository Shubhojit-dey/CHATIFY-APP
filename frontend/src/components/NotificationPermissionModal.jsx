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

  const checkAndTrigger = async (autoTrigger = false) => {
    const isIOS =
      typeof navigator !== "undefined" &&
      /iPad|iPhone|iPod/.test(navigator.userAgent) &&
      !window.MSStream;
    const isStandalone =
      typeof window !== "undefined" &&
      (window.matchMedia("(display-mode: standalone)").matches ||
        window.navigator.standalone === true);

    if (isIOS && !isStandalone && !isPushSupported()) {
      setStatus("ios-install");
      return;
    }

    if (!isPushSupported()) {
      // Non-push-capable legacy browser: do not lock user out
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

    if (autoTrigger) {
      setIsRequesting(true);
      try {
        await subscribeToPushNotifications();
        setStatus("granted");
        toast.success("Notifications enabled!");
      } catch {
        if (Notification.permission === "denied") {
          setStatus("denied");
        }
      } finally {
        setIsRequesting(false);
      }
    }
  };

  useEffect(() => {
    checkAndTrigger(true);
  }, []);

  const handleEnableClick = async () => {
    setIsRequesting(true);
    try {
      await subscribeToPushNotifications();
      setStatus("granted");
      toast.success("Notifications enabled!");
    } catch (error) {
      if (Notification.permission === "denied") {
        setStatus("denied");
      } else {
        toast.error(error.message || "Please allow notifications in your browser prompt");
      }
    } finally {
      setIsRequesting(false);
    }
  };

  if (status === "checking" || status === "granted") return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-cyan-500/30 rounded-2xl p-6 sm:p-7 shadow-2xl text-center space-y-5">
        {status === "ios-install" ? (
          <>
            <div className="size-16 rounded-full bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center mx-auto text-cyan-400">
              <ShareIcon className="size-8" />
            </div>
            <div className="space-y-2">
              <h2 className="text-xl font-bold text-slate-100">
                Install Chatify for Notifications
              </h2>
              <p className="text-slate-300 text-sm leading-relaxed">
                iPhone requires adding Chatify to your Home Screen before enabling instant message notifications:
              </p>
            </div>
            <div className="bg-slate-800/80 border border-slate-700/70 rounded-xl p-4 text-left text-xs text-slate-200 space-y-2">
              <p>
                <strong>1.</strong> Tap the <strong>Share</strong> button at the bottom of Safari.
              </p>
              <p>
                <strong>2.</strong> Tap <strong>Add to Home Screen</strong>, then open Chatify from your Home Screen.
              </p>
            </div>
          </>
        ) : status === "denied" ? (
          <>
            <div className="size-16 rounded-full bg-red-500/15 border border-red-500/30 flex items-center justify-center mx-auto text-red-400">
              <ShieldAlertIcon className="size-8" />
            </div>
            <div className="space-y-2">
              <h2 className="text-xl font-bold text-slate-100">
                Notifications Are Blocked
              </h2>
              <p className="text-slate-300 text-sm leading-relaxed">
                Chatify requires notification permission so you receive real-time message pop-ups and chat requests.
              </p>
            </div>
            <div className="bg-slate-800/80 border border-slate-700/70 rounded-xl p-4 text-left text-xs text-slate-200 space-y-2">
              <p>
                <strong>How to allow:</strong>
              </p>
              <p>
                <strong>1.</strong> Tap the <strong>Lock / Site Settings</strong> icon next to the website URL bar.
              </p>
              <p>
                <strong>2.</strong> Set <strong>Notifications</strong> to <strong>Allow</strong>, then tap below.
              </p>
            </div>
            <button
              type="button"
              onClick={() => checkAndTrigger(false)}
              className="w-full py-3 px-5 rounded-xl bg-gradient-to-r from-cyan-500 to-cyan-600 hover:from-cyan-600 hover:to-cyan-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <CheckCircle2Icon className="size-4" />
              <span>I&apos;ve Allowed Notifications</span>
            </button>
          </>
        ) : (
          <>
            <div className="size-16 rounded-full bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center mx-auto text-cyan-400 animate-pulse">
              <BellRingIcon className="size-8" />
            </div>
            <div className="space-y-2">
              <h2 className="text-xl font-bold text-slate-100">
                Allow Notifications to Continue
              </h2>
              <p className="text-slate-300 text-sm leading-relaxed">
                Enable notifications to receive instant pop-up alerts with sound when friends message you or send conversation requests.
              </p>
            </div>
            <button
              type="button"
              disabled={isRequesting}
              onClick={handleEnableClick}
              className="w-full py-3 px-5 rounded-xl bg-gradient-to-r from-cyan-500 to-cyan-600 hover:from-cyan-600 hover:to-cyan-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition disabled:opacity-50 cursor-pointer shadow-lg shadow-cyan-500/25"
            >
              {isRequesting ? (
                <>
                  <LoaderIcon className="size-4 animate-spin" />
                  <span>Waiting for Permission...</span>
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