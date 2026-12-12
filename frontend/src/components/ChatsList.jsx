import { useEffect } from "react";
import { UserIcon } from "lucide-react";
import { useChatStore } from "../store/useChatStore";
import UsersLoadingSkeleton from "./UsersLoadingSkeleton";
import NoChatsFound from "./NoChatsFound";
import { useAuthStore } from "../store/useAuthStore";

function ChatsList() {
  const {
    getMyChatPartners,
    chats,
    isUsersLoading,
    setSelectedUser,
    selectedUser,
    typingUsers,
    searchQuery,
    blockedUsers,
  } = useChatStore();
  const { onlineUsers } = useAuthStore();

  useEffect(() => {
    getMyChatPartners();
  }, [getMyChatPartners]);

  if (isUsersLoading) return <UsersLoadingSkeleton />;

  const query = searchQuery.trim().toLowerCase();
  const filteredChats = chats.filter((chat) =>
    chat.username.toLowerCase().includes(query)
  );

  if (chats.length === 0) return <NoChatsFound />;

  if (filteredChats.length === 0) {
    return (
      <div className="text-center py-8 px-4">
        <p className="text-slate-400 text-sm">No chats matching "{searchQuery}"</p>
      </div>
    );
  }

  return (
    <>
      {filteredChats.map((chat) => {
        const isOnline = onlineUsers.includes(chat._id);
        const isSelected = selectedUser?._id === chat._id;
        const isTyping = typingUsers.includes(chat._id);
        const isBlocked = blockedUsers.includes(chat._id);

        return (
          <div
            key={chat._id}
            className={`p-3.5 rounded-lg cursor-pointer transition-colors ${
              isSelected ? "bg-cyan-500/25" : "bg-cyan-500/10 hover:bg-cyan-500/20"
            }`}
            onClick={() => setSelectedUser(chat)}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div className={`avatar ${isOnline && !isBlocked ? "online" : "offline"}`}>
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
                <div className="min-w-0">
                  <h4 className="text-slate-200 font-medium text-sm truncate">
                    {chat.username}
                  </h4>
                  {isBlocked ? (
                    <p className="text-red-400 text-xs">Blocked</p>
                  ) : isTyping ? (
                    <p className="text-cyan-400 text-xs font-medium animate-pulse">
                      typing...
                    </p>
                  ) : (
                    <p className="text-slate-400 text-xs">
                      {isOnline ? "online" : "offline"}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </>
  );
}

export default ChatsList;