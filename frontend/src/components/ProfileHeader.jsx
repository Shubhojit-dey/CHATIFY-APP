import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import {
  LogOutIcon,
  VolumeOffIcon,
  Volume2Icon,
  UserIcon,
  MoreVerticalIcon,
  UserPenIcon,
  Trash2Icon,
} from "lucide-react";
import { useAuthStore } from "../store/useAuthStore";
import { useChatStore } from "../store/useChatStore";
import EditProfileModal from "./EditProfileModal";

const mouseClickSound = new Audio("/sounds/mouse-click.mp3");

function ProfileHeader() {
  const { logout, authUser, updateProfile } = useAuthStore();
  const { isSoundEnabled, toggleSound, resetChatState } = useChatStore();
  const [selectedImg, setSelectedImg] = useState(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const fileInputRef = useRef(null);
  const menuRef = useRef(null);
  const navigate = useNavigate();

  // Close three-dot dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setIsMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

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
    await logout();
    resetChatState();
  };

  const avatarSrc = selectedImg || authUser?.profilePicture;

  return (
    <>
      <div className="p-5 border-b border-slate-700/50">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            {/* AVATAR */}
            <div className="avatar online shrink-0">
              <button
                type="button"
                className="size-12 rounded-full overflow-hidden relative group bg-slate-700/60 flex items-center justify-center cursor-pointer"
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

            {/* USERNAME & ONLINE TEXT */}
            <div className="min-w-0">
              <h3 className="text-slate-200 font-medium text-sm max-w-[130px] truncate">
                {authUser?.username}
              </h3>
              <p className="text-slate-400 text-xs">Online</p>
            </div>
          </div>

          {/* ACTION BUTTONS */}
          <div className="flex gap-2 items-center shrink-0">
            {/* SOUND TOGGLE BTN */}
            <button
              type="button"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-700/50 transition-colors cursor-pointer"
              onClick={() => {
                mouseClickSound.currentTime = 0;
                mouseClickSound.play().catch((error) => console.log("Audio play failed:", error));
                toggleSound();
              }}
              title={isSoundEnabled ? "Mute sounds" : "Unmute sounds"}
            >
              {isSoundEnabled ? (
                <Volume2Icon className="size-4" />
              ) : (
                <VolumeOffIcon className="size-4" />
              )}
            </button>

            {/* LOGOUT BTN */}
            <button
              type="button"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-700/50 transition-colors cursor-pointer"
              onClick={handleLogout}
              title="Logout"
            >
              <LogOutIcon className="size-4" />
            </button>

            {/* THREE-DOT MENU */}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setIsMenuOpen((prev) => !prev)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-cyan-400 hover:bg-slate-700/50 transition-colors cursor-pointer"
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

      {/* EDIT USER DETAILS MODAL */}
      <EditProfileModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
      />
    </>
  );
}

export default ProfileHeader;