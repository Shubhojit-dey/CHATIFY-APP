import { useEffect } from "react";
import { UserIcon } from "lucide-react";
import { useChatStore } from "../store/useChatStore";
import UsersLoadingSkeleton from "./UsersLoadingSkeleton";
import { useAuthStore } from "../store/useAuthStore";

function ContactList() {
  const {
    getAllContacts,
    allContacts,
    setSelectedUser,
    isUsersLoading,
    selectedUser,
    searchQuery,
    friends,
    blockedUsers,
    blockedByUsers,
    incomingRequests,
    outgoingRequests,
  } = useChatStore();
  const { onlineUsers } = useAuthStore();

  useEffect(() => {
    getAllContacts();
  }, [getAllContacts]);

  if (isUsersLoading) return <UsersLoadingSkeleton />;

  const query = searchQuery.trim().toLowerCase();
  const filteredContacts = allContacts.filter((contact) =>
    contact.username.toLowerCase().includes(query)
  );

  if (filteredContacts.length === 0) {
    return (
      <div className="text-center py-8 px-4">
        <p className="text-slate-400 text-sm">
          {query ? `No users matching "${searchQuery}"` : "No contacts found"}
        </p>
      </div>
    );
  }

  return (
    <>
      {filteredContacts.map((contact) => {
        const isFriend = friends.includes(contact._id);
        const isBlockedByMe = blockedUsers.includes(contact._id);
        const isBlockedByThem = blockedByUsers.includes(contact._id);
        const isBlocked = isBlockedByMe || isBlockedByThem;
        const isOnline = isFriend && !isBlocked && onlineUsers.includes(contact._id);
        const isSelected = selectedUser?._id === contact._id;
        const hasIncoming = incomingRequests.some(
          (r) => r.senderId?._id === contact._id
        );
        const hasOutgoing = outgoingRequests.some(
          (r) => r.receiverId?._id === contact._id
        );

        return (
          <div
            key={contact._id}
            className={`p-3.5 rounded-lg cursor-pointer transition-colors ${
              isSelected ? "bg-cyan-500/25" : "bg-cyan-500/10 hover:bg-cyan-500/20"
            }`}
            onClick={() => setSelectedUser(contact)}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div className={`avatar ${isOnline ? "online" : ""} shrink-0`}>
                  <div className="size-11 rounded-full bg-slate-700/60 flex items-center justify-center overflow-hidden">
                    {contact.profilePicture ? (
                      <img
                        src={contact.profilePicture}
                        alt={contact.username}
                        className="size-full object-cover"
                      />
                    ) : (
                      <UserIcon className="size-5 text-slate-300" />
                    )}
                  </div>
                </div>
                <div className="min-w-0">
                  <h4 className="text-slate-200 font-medium text-sm truncate">
                    {contact.username}
                  </h4>
                  <p className="text-slate-400 text-xs">
                    {isBlockedByMe
                      ? "Blocked"
                      : isBlockedByThem
                      ? "Unavailable"
                      : isFriend
                      ? isOnline
                        ? "Online"
                        : "Offline"
                      : "Tap to connect"}
                  </p>
                </div>
              </div>

              {isBlockedByMe ? (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-red-500/20 text-red-400 shrink-0">
                  Blocked
                </span>
              ) : isFriend ? (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-400 shrink-0">
                  Friend
                </span>
              ) : hasIncoming ? (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 shrink-0">
                  Respond
                </span>
              ) : hasOutgoing ? (
                <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-700/80 text-slate-300 shrink-0">
                  Requested
                </span>
              ) : null}
            </div>
          </div>
        );
      })}
    </>
  );
}

export default ContactList;