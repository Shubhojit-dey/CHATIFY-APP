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

const formatLastSeen = (dateString) => {
  if (!dateString) return "Offline";
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "Offline";

  const now = new Date();
  const diffSeconds = Math.floor((now - date) / 1000);

  if (diffSeconds < 60) {
    return "last seen just now";
  }

  const timeStr = date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  if (date.toDateString() === now.toDateString()) {
    return `last seen today at ${timeStr}`;
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) {
    return `last seen yesterday at ${timeStr}`;
  }

  const dateStr = date.toLocaleDateString([], {
    month: "short",
    day: "numeric",
  });
  return `last seen ${dateStr} at ${timeStr}`;
};

function ChatHeader() {
  const {
    selectedUser,
    selectedGroup,
    chats,
    setSelectedUser,
    setSelectedGroup,
    typingUsers,
    groupTypingUsers,
    friends,
    blockedUsers,
    blockedByUsers,
    blockUser,
    unblockUser,
  } = useChatStore();
  const { onlineUsers } = useAuthStore();
  const [showBlockConfirm, setShowBlockConfirm] = useState(false);
  const [showGroupInfo, setShowGroupInfo] = useState(false);
  const [, setTick] = useState(0);

  // Refresh relative "last seen just now" text every 30 seconds
  useEffect(() => {
    const interval = setInterval(() => setTick((t) => t + 1), 30000);
    return () => clearInterval(interval);
  }, []);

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

  if (selectedGroup) {
    const typingMap = groupTypingUsers[selectedGroup._id] || {};
    const typingNames = Object.values(typingMap);
    const members = selectedGroup.members || [];
    const onlineMembersCount = members.filter((m) => {
      const mId = typeof m === "object" ? m._id : m;
      const isFriend = friends.includes(mId);
      const isBlocked = blockedUsers.includes(mId) || blockedByUsers.includes(mId);
      return isFriend && !isBlocked && onlineUsers.includes(mId);
    }).length;

    return (
      <>
        <div className="flex justify-between items-center bg-slate-800/50 border-b border-slate-700/50 max-h-[84px] px-3 sm:px-6 py-3 sm:py-4 safe-top">
          <div
            onClick={() => setShowGroupInfo(true)}
            className="flex items-center space-x-2.5 sm:space-x-3 min-w-0 cursor-pointer group"
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                closeActiveConversation();
              }}
              aria-label="Back to chats"
              className="md:hidden p-2 -ml-1 rounded-lg text-slate-300 hover:text-cyan-400 hover:bg-slate-800/80 transition cursor-pointer shrink-0"
            >
              <ArrowLeftIcon className="size-5" />
            </button>

            <div className="size-10 sm:size-12 rounded-full bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center overflow-hidden shrink-0">
              {selectedGroup.avatar ? (
                <img
                  src={selectedGroup.avatar}
                  alt={selectedGroup.name}
                  className="size-full object-cover"
                />
              ) : (
                <UsersIcon className="size-5 sm:size-6 text-cyan-400" />
              )}
            </div>

            <div className="min-w-0">
              <h3 className="text-slate-200 font-medium text-sm sm:text-base truncate group-hover:text-cyan-400 transition">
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
                  {members.length} members
                  {onlineMembersCount > 0 ? ` • ${onlineMembersCount} friends online` : ""}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setShowGroupInfo(true)}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-cyan-500/20 text-slate-300 hover:text-cyan-400 text-xs font-medium transition cursor-pointer"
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

  if (!selectedUser) return null;

  const isFriend = friends.includes(selectedUser._id);
  const isBlockedByMe = blockedUsers.includes(selectedUser._id);
  const isBlockedByThem = blockedByUsers.includes(selectedUser._id);
  const isBlocked = isBlockedByMe || isBlockedByThem;

  const isOnline = isFriend && !isBlocked && onlineUsers.includes(selectedUser._id);
  const isTyping = isFriend && !isBlocked && typingUsers.includes(selectedUser._id);

  const liveChatEntry = chats.find((c) => c._id === selectedUser._id);
  const effectiveLastSeen =
    selectedUser.lastSeen ||
    liveChatEntry?.lastSeen ||
    liveChatEntry?.lastMessage?.createdAt ||
    selectedUser.updatedAt ||
    null;

  return (
    <>
      <div className="flex justify-between items-center bg-slate-800/50 border-b border-slate-700/50 max-h-[84px] px-3 sm:px-6 py-3 sm:py-4 safe-top">
        <div className="flex items-center space-x-2.5 sm:space-x-3 min-w-0">
          <button
            type="button"
            onClick={closeActiveConversation}
            aria-label="Back to chats"
            className="md:hidden p-2 -ml-1 rounded-lg text-slate-300 hover:text-cyan-400 hover:bg-slate-800/80 transition cursor-pointer shrink-0"
          >
            <ArrowLeftIcon className="size-5" />
          </button>

          <div className={`avatar ${isOnline ? "online" : ""} shrink-0`}>
            <div className="size-10 sm:w-12 sm:h-12 rounded-full bg-slate-700/60 flex items-center justify-center overflow-hidden">
              {selectedUser.profilePicture ? (
                <img
                  src={selectedUser.profilePicture}
                  alt={selectedUser.username}
                  className="size-full object-cover"
                />
              ) : (
                <UserIcon className="size-5 sm:size-6 text-slate-300" />
              )}
            </div>
          </div>

          <div className="min-w-0">
            <h3 className="text-slate-200 font-medium text-sm sm:text-base truncate">
              {selectedUser.username}
            </h3>
            {isBlockedByMe ? (
              <p className="text-red-400 text-xs font-medium">Blocked by you</p>
            ) : isBlockedByThem ? (
              <p className="text-slate-400 text-xs">Unavailable</p>
            ) : !isFriend ? (
              <p className="text-slate-400 text-xs">Not connected</p>
            ) : isTyping ? (
              <p className="text-cyan-400 text-xs sm:text-sm font-medium animate-pulse">
                typing...
              </p>
            ) : isOnline ? (
              <p className="text-emerald-400 text-xs sm:text-sm font-medium">Online</p>
            ) : (
              <p className="text-slate-400 text-xs truncate">
                {formatLastSeen(effectiveLastSeen)}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {isBlockedByMe ? (
            <button
              type="button"
              onClick={() => unblockUser(selectedUser._id)}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 text-xs font-medium transition cursor-pointer"
              title="Unblock user"
            >
              <ShieldCheckIcon className="size-4" />
              <span>Unblock</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowBlockConfirm(true)}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-red-500/20 text-slate-400 hover:text-red-400 text-xs font-medium transition cursor-pointer"
              title="Block user"
            >
              <BanIcon className="size-4" />
              <span>Block</span>
            </button>
          )}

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