import { useEffect, useMemo, useState } from "react";
import { Check, CheckCheck, UserIcon, UsersIcon } from "lucide-react";
import { useChatStore } from "../store/useChatStore";
import UsersLoadingSkeleton from "./UsersLoadingSkeleton";
import NoChatsFound from "./NoChatsFound";
import { useAuthStore } from "../store/useAuthStore";

const formatChatTime = (dateString) => {
  if (!dateString) return "";
  const date = new Date(dateString);
  const now = new Date();

  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) {
    return "Yesterday";
  }

  return date.toLocaleDateString([], { month: "short", day: "numeric" });
};

const getDirectPreviewBody = (lastMessage) => {
  if (!lastMessage) return "Start a conversation";
  if (lastMessage.isDeletedForEveryone) return "🚫 This message was deleted";

  if (lastMessage.sticker && !lastMessage.text) return "💟 Sticker";
  if (lastMessage.image && !lastMessage.text) return "📷 Photo";
  if (lastMessage.audio && !lastMessage.text) return "🎤 Voice message";
  if (lastMessage.fileUrl && !lastMessage.text)
    return `📎 ${lastMessage.fileName || "File"}`;
  if (lastMessage.text) return lastMessage.text;

  return "Message";
};

const getGroupPreviewText = (lastMessage, myId) => {
  if (!lastMessage) return "Group created • Tap to chat";
  if (lastMessage.isDeletedForEveryone) return "🚫 This message was deleted";

  const isMine = lastMessage.senderId?.toString() === myId?.toString();
  const senderPrefix = isMine
    ? "You: "
    : `${lastMessage.senderName || "Member"}: `;

  if (lastMessage.sticker && !lastMessage.text) return `${senderPrefix}💟 Sticker`;
  if (lastMessage.image && !lastMessage.text) return `${senderPrefix}📷 Photo`;
  if (lastMessage.audio && !lastMessage.text) return `${senderPrefix}🎤 Voice message`;
  if (lastMessage.fileUrl && !lastMessage.text)
    return `${senderPrefix}📎 ${lastMessage.fileName || "File"}`;
  if (lastMessage.text) return `${senderPrefix}${lastMessage.text}`;

  return "Message";
};

function ChatsList() {
  const {
    getMyChatPartners,
    chats,
    groups,
    isUsersLoading,
    setSelectedUser,
    setSelectedGroup,
    selectedUser,
    selectedGroup,
    typingUsers,
    groupTypingUsers,
    searchQuery,
    friends,
    blockedUsers,
    blockedByUsers,
  } = useChatStore();
  const { onlineUsers, authUser } = useAuthStore();
  const [filterType, setFilterType] = useState("all");

  useEffect(() => {
    getMyChatPartners();
  }, [getMyChatPartners]);

  const combinedItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const directItems = chats
      .filter((chat) => chat.username.toLowerCase().includes(query))
      .map((chat) => ({
        type: "direct",
        id: chat._id,
        data: chat,
        sortTime: chat.lastMessage
          ? new Date(chat.lastMessage.createdAt).getTime()
          : 0,
      }));

    const groupItems = groups
      .filter((group) => group.name.toLowerCase().includes(query))
      .map((group) => ({
        type: "group",
        id: group._id,
        data: group,
        sortTime: group.lastMessage
          ? new Date(group.lastMessage.createdAt).getTime()
          : new Date(group.createdAt || 0).getTime(),
      }));

    let merged = [...directItems, ...groupItems];
    if (filterType === "direct") merged = directItems;
    if (filterType === "groups") merged = groupItems;

    return merged.sort((a, b) => b.sortTime - a.sortTime);
  }, [chats, groups, searchQuery, filterType]);

  if (isUsersLoading) return <UsersLoadingSkeleton />;

  if (chats.length === 0 && groups.length === 0) return <NoChatsFound />;

  return (
    <>
      {groups.length > 0 && (
        <div className="flex items-center gap-1.5 pb-1">
          {[
            { key: "all", label: "All" },
            { key: "direct", label: "Direct" },
            { key: "groups", label: `Groups (${groups.length})` },
          ].map((pill) => (
            <button
              key={pill.key}
              type="button"
              onClick={() => setFilterType(pill.key)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition cursor-pointer ${
                filterType === pill.key
                  ? "bg-cyan-500/20 text-cyan-400 border border-cyan-500/40"
                  : "bg-slate-800/60 text-slate-400 hover:text-slate-200 border border-transparent"
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>
      )}

      {combinedItems.length === 0 ? (
        <div className="text-center py-8 px-4">
          <p className="text-slate-400 text-sm">
            {searchQuery
              ? `No chats matching "${searchQuery}"`
              : "No conversations in this filter"}
          </p>
        </div>
      ) : (
        combinedItems.map((item) => {
          if (item.type === "group") {
            const group = item.data;
            const isSelected = selectedGroup?._id === group._id;
            const unreadCount = group.unreadCount || 0;
            const typingMap = groupTypingUsers[group._id] || {};
            const typingNames = Object.values(typingMap);

            return (
              <div
                key={`group-${group._id}`}
                onClick={() => setSelectedGroup(group)}
                className={`p-3.5 rounded-lg cursor-pointer transition-all border ${
                  isSelected
                    ? "bg-cyan-500/25 border-cyan-500/40"
                    : unreadCount > 0
                    ? "bg-slate-800/85 hover:bg-slate-800 border-cyan-500/25"
                    : "bg-cyan-500/10 hover:bg-cyan-500/20 border-transparent"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="relative shrink-0">
                    <div className="size-11 rounded-full bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center overflow-hidden">
                      {group.avatar ? (
                        <img
                          src={group.avatar}
                          alt={group.name}
                          className="size-full object-cover"
                        />
                      ) : (
                        <UsersIcon className="size-5 text-cyan-400" />
                      )}
                    </div>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <h4
                          className={`text-sm truncate ${
                            unreadCount > 0
                              ? "font-bold text-white"
                              : "font-medium text-slate-200"
                          }`}
                        >
                          {group.name}
                        </h4>
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-700/80 text-slate-300 shrink-0">
                          {group.members?.length || 0}
                        </span>
                      </div>

                      {group.lastMessage?.createdAt && (
                        <span
                          className={`text-[11px] shrink-0 ${
                            unreadCount > 0
                              ? "text-cyan-400 font-semibold"
                              : "text-slate-400"
                          }`}
                        >
                          {formatChatTime(group.lastMessage.createdAt)}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      {typingNames.length > 0 ? (
                        <p className="text-cyan-400 text-xs font-medium animate-pulse truncate">
                          {typingNames[0]} is typing...
                        </p>
                      ) : (
                        <p
                          className={`text-xs truncate ${
                            unreadCount > 0
                              ? "text-slate-200 font-medium"
                              : "text-slate-400"
                          }`}
                        >
                          {getGroupPreviewText(group.lastMessage, authUser?._id)}
                        </p>
                      )}

                      {unreadCount > 0 && (
                        <span className="shrink-0 min-w-[20px] h-5 px-1.5 rounded-full bg-cyan-500 text-slate-950 text-[11px] font-bold flex items-center justify-center shadow-sm shadow-cyan-500/40">
                          {unreadCount > 99 ? "99+" : unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          }

          const chat = item.data;
          const isFriend = friends.includes(chat._id);
          const isBlockedByMe = blockedUsers.includes(chat._id);
          const isBlockedByThem = blockedByUsers.includes(chat._id);
          const isBlocked = isBlockedByMe || isBlockedByThem;
          const isOnline = isFriend && !isBlocked && onlineUsers.includes(chat._id);
          const isSelected = selectedUser?._id === chat._id;
          const isTyping = isFriend && !isBlocked && typingUsers.includes(chat._id);
          const unreadCount = chat.unreadCount || 0;

          const isLastFromMe =
            chat.lastMessage &&
            !chat.lastMessage.isDeletedForEveryone &&
            chat.lastMessage.senderId?.toString() === authUser?._id?.toString();

          return (
            <div
              key={`direct-${chat._id}`}
              className={`p-3.5 rounded-lg cursor-pointer transition-all border ${
                isSelected
                  ? "bg-cyan-500/25 border-cyan-500/40"
                  : unreadCount > 0
                  ? "bg-slate-800/85 hover:bg-slate-800 border-cyan-500/25"
                  : "bg-cyan-500/10 hover:bg-cyan-500/20 border-transparent"
              }`}
              onClick={() => setSelectedUser(chat)}
            >
              <div className="flex items-center gap-3">
                <div className={`avatar ${isOnline ? "online" : ""} shrink-0`}>
                  <div className="size-11 rounded-full bg-slate-700/60 flex items-center justify-center overflow-hidden">
                    {chat.profilePicture ? (
                      <img
                        src={chat.profilePicture}
                        alt={chat.username}
                        className="size-full object-cover"
                      />
                    ) : (
                      <UserIcon className="size-5 text-slate-300" />
                    )}
                  </div>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h4
                      className={`text-sm truncate ${
                        unreadCount > 0
                          ? "font-bold text-white"
                          : "font-medium text-slate-200"
                      }`}
                    >
                      {chat.username}
                    </h4>

                    {chat.lastMessage?.createdAt && (
                      <span
                        className={`text-[11px] shrink-0 ${
                          unreadCount > 0
                            ? "text-cyan-400 font-semibold"
                            : "text-slate-400"
                        }`}
                      >
                        {formatChatTime(chat.lastMessage.createdAt)}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    {isBlockedByMe ? (
                      <p className="text-red-400 text-xs truncate">Blocked</p>
                    ) : isTyping ? (
                      <p className="text-cyan-400 text-xs font-medium animate-pulse truncate">
                        typing...
                      </p>
                    ) : (
                      <div
                        className={`flex items-center gap-1 text-xs truncate min-w-0 ${
                          unreadCount > 0
                            ? "text-slate-200 font-medium"
                            : "text-slate-400"
                        }`}
                      >
                        {isLastFromMe &&
                          (chat.lastMessage.isRead ? (
                            <CheckCheck
                              className="size-3.5 text-emerald-400 shrink-0"
                              strokeWidth={2.5}
                            />
                          ) : chat.lastMessage.isDelivered ? (
                            <CheckCheck className="size-3.5 text-slate-400 shrink-0" />
                          ) : (
                            <Check className="size-3.5 text-slate-500 shrink-0" />
                          ))}
                        <span className="truncate">
                          {getDirectPreviewBody(chat.lastMessage)}
                        </span>
                      </div>
                    )}

                    {unreadCount > 0 && !isBlocked && (
                      <span className="shrink-0 min-w-[20px] h-5 px-1.5 rounded-full bg-cyan-500 text-slate-950 text-[11px] font-bold flex items-center justify-center shadow-sm shadow-cyan-500/40">
                        {unreadCount > 99 ? "99+" : unreadCount}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })
      )}
    </>
  );
}

export default ChatsList;