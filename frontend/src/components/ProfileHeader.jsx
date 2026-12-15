import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import {
  BellIcon,
  BellOffIcon,
  BellRingIcon,
  LogOutIcon,
  VolumeOffIcon,
  Volume2Icon,
  UserIcon,
  MoreVerticalIcon,
  UserPenIcon,
  Trash2Icon,
} from "lucide-react";
import toast from "react-hot-toast";
import { useAuthStore } from "../store/useAuthStore";
import { useChatStore } from "../store/useChatStore";
import EditProfileModal from "./EditProfileModal";
import {
  isPushSupported,
  sendTestPushNotification,
  subscribeToPushNotifications,
  syncExistingPushSubscription,
  unsubscribeFromPushNotifications,
} from "../lib/pushNotifications";
import { playLoudNotificationSound } from "../lib/notificationSound";

function ProfileHeader() {
  const { logout, authUser, updateProfile } = useAuthStore();
  const { isSoundEnabled, toggleSound, resetChatState } = useChatStore();
  const [selectedImg, setSelectedImg] = useState(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isPushEnabled, setIsPushEnabled] = useState(false);
  const [isPushLoading, setIsPushLoading] = useState(false);

  const fileInputRef = useRef(null);
  const menuRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!isPushSupported()) return;
    if (Notification.permission === "granted") {
      syncExistingPushSubscription().then((ok) => {
        if (ok) setIsPushEnabled(true);
      });
    }
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setIsMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleTogglePush = async () => {
    if (!isPushSupported()) {
      toast.error("Push notifications are not supported in this browser");
      return;
    }

    setIsPushLoading(true);
    try {
      if (isPushEnabled) {
        await unsubscribeFromPushNotifications();
        setIsPushEnabled(false);
        toast.success("Push notifications turned off");
      } else {
        await subscribeToPushNotifications();
        setIsPushEnabled(true);
        toast.success("Push notifications enabled");
      }
    } catch (error) {
      toast.error(error.message || "Could not update notification settings");
    } finally {
      setIsPushLoading(false);
    }
  };

  const handleTestNotification = async () => {
    try {
      if (!isPushEnabled) {
        await subscribeToPushNotifications();
        setIsPushEnabled(true);
      }
      await sendTestPushNotification();
      toast.success("Test notification sent");
    } catch (error) {
      toast.error(error.response?.data?.error || error.message || "Could not send test alert");
    }
  };

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.readAsDataURL(file);

    reader.onloadend = async () => {
      const base64Image = reader.result;
      setSelectedImg(base64Image);
      const success = await updateProfile({ profilePicture: base64Image });
      if (!success) {
        setSelectedImg(null);
      }
    };
  };

  const handleLogout = async () => {
    await unsubscribeFromPushNotifications();
    await logout();
    resetChatState();
  };

  const avatarSrc = selectedImg || authUser?.profilePicture;

  return (
    <>
      <div className="bg-slate-900 md:bg-transparent px-4 pb-3.5 sm:px-5 sm:pb-5 border-b border-slate-700/50 safe-top">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="avatar online shrink-0">
              <button
                type="button"
                className="size-11 sm:size-12 rounded-full overflow-hidden relative group bg-slate-700/60 flex items-center justify-center cursor-pointer"
                onClick={() => fileInputRef.current.click()}
              >
                {avatarSrc ? (
                  <img
                    src={avatarSrc}
                    alt={authUser?.username || "User"}
                    className="size-full object-cover"
                  />
                ) : (
                  <UserIcon className="size-6 text-slate-300" />
                )}
                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                  <span className="text-white text-[11px]">Change</span>
                </div>
              </button>

              <input
                type="file"
                accept="image/*"
                ref={fileInputRef}
                onChange={handleImageUpload}
                className="hidden"
              />
            </div>

            <div className="min-w-0">
              <h3 className="text-slate-200 font-medium text-sm max-w-[125px] truncate">
                {authUser?.username}
              </h3>
              <p className="text-slate-400 text-xs">Online</p>
            </div>
          </div>

          <div className="flex gap-1 sm:gap-1.5 items-center shrink-0">
            <button
              type="button"
              disabled={isPushLoading}
              onClick={handleTogglePush}
              className={`p-2 rounded-lg transition-colors cursor-pointer ${
                isPushEnabled
                  ? "text-cyan-400 bg-cyan-500/15 hover:bg-cyan-500/25"
                  : "text-slate-400 hover:text-slate-200 hover:bg-slate-700/50"
              }`}
              title={
                isPushEnabled
                  ? "Push notifications ON (tap to disable)"
                  : "Enable push notifications"
              }
            >
              {isPushEnabled ? (
                <BellIcon className="size-4" />
              ) : (
                <BellOffIcon className="size-4" />
              )}
            </button>

            <button
              type="button"
              className="p-2 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-700/50 transition-colors cursor-pointer"
              onClick={() => {
                const willEnable = !isSoundEnabled;
                toggleSound();
                if (willEnable) {
                  playLoudNotificationSound();
                }
              }}
              title={isSoundEnabled ? "Mute notification sound" : "Unmute notification sound"}
            >
              {isSoundEnabled ? (
                <Volume2Icon className="size-4 text-cyan-400" />
              ) : (
                <VolumeOffIcon className="size-4" />
              )}
            </button>

            <button
              type="button"
              className="p-2 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-700/50 transition-colors cursor-pointer"
              onClick={handleLogout}
              title="Logout"
            >
              <LogOutIcon className="size-4" />
            </button>

            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setIsMenuOpen((prev) => !prev)}
                className="p-2 rounded-lg text-slate-400 hover:text-cyan-400 hover:bg-slate-700/50 transition-colors cursor-pointer"
                title="Account options"
              >
                <MoreVerticalIcon className="size-4" />
              </button>

              {isMenuOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-slate-800 border border-slate-700 rounded-xl shadow-2xl py-1.5 z-30">
                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      setIsEditModalOpen(true);
                    }}
                    className="w-full px-3.5 py-2.5 text-left text-xs font-medium text-slate-200 hover:bg-slate-700/70 flex items-center gap-2.5 transition cursor-pointer"
                  >
                    <UserPenIcon className="size-4 text-cyan-400 shrink-0" />
                    <span>Edit user details</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      handleTestNotification();
                    }}
                    className="w-full px-3.5 py-2.5 text-left text-xs font-medium text-slate-200 hover:bg-slate-700/70 flex items-center gap-2.5 transition cursor-pointer"
                  >
                    <BellRingIcon className="size-4 text-cyan-400 shrink-0" />
                    <span>Test notification</span>
                  </button>

                  <div className="my-1 border-t border-slate-700/60" />

                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      navigate("/delete-account");
                    }}
                    className="w-full px-3.5 py-2.5 text-left text-xs font-medium text-red-400 hover:bg-red-500/15 flex items-center gap-2.5 transition cursor-pointer"
                  >
                    <Trash2Icon className="size-4 shrink-0" />
                    <span>Delete account</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <EditProfileModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
      />
    </>
  );
}

export default ProfileHeader;