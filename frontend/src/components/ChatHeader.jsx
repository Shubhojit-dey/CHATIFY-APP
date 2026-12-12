import { useEffect, useState } from "react";
import {
  ArrowLeftIcon,
  BanIcon,
  InfoIcon,
  ShieldCheckIcon,
  UserIcon,
  UsersIcon,
  XIcon,
} from "lucide-react";
import { useChatStore } from "../store/useChatStore";
import { useAuthStore } from "../store/useAuthStore";
import GroupInfoModal from "./GroupInfoModal";

function ChatHeader() {
  const {
    selectedUser,
    selectedGroup,
    setSelectedUser,
    setSelectedGroup,
    typingUsers,
    groupTypingUsers,
    blockedUsers,
    blockedByUsers,
    blockUser,
    unblockUser,
  } = useChatStore();
  const { onlineUsers } = useAuthStore();
  const [showBlockConfirm, setShowBlockConfirm] = useState(false);
  const [showGroupInfo, setShowGroupInfo] = useState(false);

  const closeActiveConversation = () => {
    if (selectedGroup) setSelectedGroup(null);
    if (selectedUser) setSelectedUser(null);
  };

  useEffect(() => {
    const handleEscKey = (event) => {
      if (event.key === "Escape") {
        if (useChatStore.getState().lightboxImage) return;
        if (showGroupInfo) {
          setShowGroupInfo(false);
        } else if (showBlockConfirm) {
          setShowBlockConfirm(false);
        } else {
          closeActiveConversation();
        }
      }
    };

    window.addEventListener("keydown", handleEscKey);
    return () => window.removeEventListener("keydown", handleEscKey);
  });

  // ============================================
  // GROUP HEADER VIEW
  // ============================================
  if (selectedGroup) {
    const typingMap = groupTypingUsers[selectedGroup._id] || {};
    const typingNames = Object.values(typingMap);
    const members = selectedGroup.members || [];
    const onlineMembersCount = members.filter((m) => {
      const mId = typeof m === "object" ? m._id : m;
      return onlineUsers.includes(mId);
    }).length;

    return (
      <>
        <div className="flex justify-between items-center bg-slate-800/50 border-b border-slate-700/50 max-h-[84px] px-4 sm:px-6 py-4">
          <div
            onClick={() => setShowGroupInfo(true)}
            className="flex items-center space-x-3 min-w-0 cursor-pointer group"
          >
            {/* MOBILE BACK BUTTON */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                closeActiveConversation();
              }}
              aria-label="Back to chats"
              className="md:hidden p-1.5 -ml-1.5 rounded-lg text-slate-300 hover:text-cyan-400 hover:bg-slate-800/80 transition cursor-pointer shrink-0"
            >
              <ArrowLeftIcon className="size-5" />
            </button>

            {/* GROUP AVATAR */}
            <div className="size-11 sm:size-12 rounded-full bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center overflow-hidden shrink-0">
              {selectedGroup.avatar ? (
                <img
                  src={selectedGroup.avatar}
                  alt={selectedGroup.name}
                  className="size-full object-cover"
                />
              ) : (
                <UsersIcon className="size-6 text-cyan-400" />
              )}
            </div>

            {/* GROUP NAME & SUBTITLE */}
            <div className="min-w-0">
              <h3 className="text-slate-200 font-medium truncate group-hover:text-cyan-400 transition">
                {selectedGroup.name}
              </h3>
              {typingNames.length > 0 ? (
                <p className="text-cyan-400 text-xs sm:text-sm font-medium animate-pulse truncate">
                  {typingNames.length === 1
                    ? `${typingNames[0]} is typing...`
                    : `${typingNames.join(", ")} are typing...`}
                </p>
              ) : (
                <p className="text-slate-400 text-xs sm:text-sm truncate">
                  {members.length} members • {onlineMembersCount} online
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setShowGroupInfo(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-cyan-500/20 text-slate-300 hover:text-cyan-400 text-xs font-medium transition cursor-pointer"
              title="Group info & members"
            >
              <InfoIcon className="size-4" />
              <span className="hidden sm:inline">Group Info</span>
            </button>

            <button
              type="button"
              onClick={closeActiveConversation}
              title="Close chat"
              className="hidden md:inline-flex"
            >
              <XIcon className="w-5 h-5 text-slate-400 hover:text-slate-200 transition-colors cursor-pointer" />
            </button>
          </div>
        </div>

        <GroupInfoModal
          isOpen={showGroupInfo}
          onClose={() => setShowGroupInfo(false)}
        />
      </>
    );
  }

  // ============================================
  // 1-ON-1 USER HEADER VIEW
  // ============================================
  if (!selectedUser) return null;

  const isBlockedByMe = blockedUsers.includes(selectedUser._id);
  const isBlockedByThem = blockedByUsers.includes(selectedUser._id);
  const isBlocked = isBlockedByMe || isBlockedByThem;

  const isOnline = !isBlocked && onlineUsers.includes(selectedUser._id);
  const isTyping = !isBlocked && typingUsers.includes(selectedUser._id);

  return (
    <>
      <div className="flex justify-between items-center bg-slate-800/50 border-b border-slate-700/50 max-h-[84px] px-4 sm:px-6 py-4">
        <div className="flex items-center space-x-3 min-w-0">
          {/* MOBILE BACK BUTTON */}
          <button
            type="button"
            onClick={closeActiveConversation}
            aria-label="Back to chats"
            className="md:hidden p-1.5 -ml-1.5 rounded-lg text-slate-300 hover:text-cyan-400 hover:bg-slate-800/80 transition cursor-pointer shrink-0"
          >
            <ArrowLeftIcon className="size-5" />
          </button>

          {/* AVATAR */}
          <div className={`avatar ${isOnline ? "online" : "offline"} shrink-0`}>
            <div className="w-11 sm:w-12 rounded-full bg-slate-700/60 flex items-center justify-center overflow-hidden">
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

          {/* NAME & LIVE STATUS */}
          <div className="min-w-0">
            <h3 className="text-slate-200 font-medium truncate">{selectedUser.username}</h3>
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

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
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

          {/* DESKTOP CLOSE CHAT BUTTON */}
          <button
            type="button"
            onClick={closeActiveConversation}
            title="Close chat"
            className="hidden md:inline-flex"
          >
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