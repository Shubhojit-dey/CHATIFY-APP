import { useEffect, useState } from "react";
import { BanIcon, ShieldCheckIcon, UserIcon, XIcon } from "lucide-react";
import { useChatStore } from "../store/useChatStore";
import { useAuthStore } from "../store/useAuthStore";

function ChatHeader() {
  const {
    selectedUser,
    setSelectedUser,
    typingUsers,
    blockedUsers,
    blockedByUsers,
    blockUser,
    unblockUser,
  } = useChatStore();
  const { onlineUsers } = useAuthStore();
  const [showBlockConfirm, setShowBlockConfirm] = useState(false);

  const isBlockedByMe = blockedUsers.includes(selectedUser._id);
  const isBlockedByThem = blockedByUsers.includes(selectedUser._id);
  const isBlocked = isBlockedByMe || isBlockedByThem;

  const isOnline = !isBlocked && onlineUsers.includes(selectedUser._id);
  const isTyping = !isBlocked && typingUsers.includes(selectedUser._id);

  useEffect(() => {
    const handleEscKey = (event) => {
      if (event.key === "Escape") {
        if (showBlockConfirm) {
          setShowBlockConfirm(false);
        } else {
          setSelectedUser(null);
        }
      }
    };

    window.addEventListener("keydown", handleEscKey);
    return () => window.removeEventListener("keydown", handleEscKey);
  }, [setSelectedUser, showBlockConfirm]);

  return (
    <>
      <div className="flex justify-between items-center bg-slate-800/50 border-b border-slate-700/50 max-h-[84px] px-6 py-4">
        <div className="flex items-center space-x-3">
          <div className={`avatar ${isOnline ? "online" : "offline"}`}>
            <div className="w-12 rounded-full bg-slate-700/60 flex items-center justify-center overflow-hidden">
              {selectedUser.profilePicture ? (
                <img
                  src={selectedUser.profilePicture}
                  alt={selectedUser.username}
                  className="size-full object-cover"
                />
              ) : (
                <UserIcon className="size-6 text-slate-300" />
              )}
            </div>
          </div>

          <div>
            <h3 className="text-slate-200 font-medium">{selectedUser.username}</h3>
            {isBlockedByMe ? (
              <p className="text-red-400 text-xs font-medium">Blocked by you</p>
            ) : isBlockedByThem ? (
              <p className="text-slate-400 text-xs">Unavailable</p>
            ) : isTyping ? (
              <p className="text-cyan-400 text-sm font-medium animate-pulse">typing...</p>
            ) : (
              <p className="text-slate-400 text-sm">{isOnline ? "Online" : "Offline"}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* BLOCK / UNBLOCK BUTTON */}
          {isBlockedByMe ? (
            <button
              type="button"
              onClick={() => unblockUser(selectedUser._id)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 text-xs font-medium transition cursor-pointer"
              title="Unblock user"
            >
              <ShieldCheckIcon className="size-4" />
              <span>Unblock</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowBlockConfirm(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-red-500/20 text-slate-400 hover:text-red-400 text-xs font-medium transition cursor-pointer"
              title="Block user"
            >
              <BanIcon className="size-4" />
              <span>Block</span>
            </button>
          )}

          {/* CLOSE CHAT BUTTON */}
          <button type="button" onClick={() => setSelectedUser(null)} title="Close chat">
            <XIcon className="w-5 h-5 text-slate-400 hover:text-slate-200 transition-colors cursor-pointer" />
          </button>
        </div>
      </div>

      {/* BLOCK CONFIRMATION MODAL */}
      {showBlockConfirm && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowBlockConfirm(false)}
        >
          <div
            className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-sm shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="text-slate-100 font-semibold text-base">
              Block {selectedUser.username}?
            </h4>
            <p className="text-slate-400 text-xs leading-relaxed">
              Blocked users will not be able to send you messages or conversation requests. You can unblock them anytime.
            </p>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowBlockConfirm(false)}
                className="py-2 px-4 rounded-lg text-slate-400 hover:text-slate-200 text-sm transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  blockUser(selectedUser._id);
                  setShowBlockConfirm(false);
                }}
                className="py-2 px-4 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-400 font-medium text-sm transition cursor-pointer"
              >
                Block
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default ChatHeader;