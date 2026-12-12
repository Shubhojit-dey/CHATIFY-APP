import { CheckIcon, ClockIcon, UserIcon, XIcon } from "lucide-react";
import { useChatStore } from "../store/useChatStore";

function RequestsList() {
  const {
    incomingRequests,
    outgoingRequests,
    acceptFriendRequest,
    rejectFriendRequest,
    cancelFriendRequest,
    setSelectedUser,
    searchQuery,
  } = useChatStore();

  const query = searchQuery.trim().toLowerCase();

  const filteredIncoming = incomingRequests.filter((req) =>
    (req.senderId?.username || "").toLowerCase().includes(query)
  );

  const filteredOutgoing = outgoingRequests.filter((req) =>
    (req.receiverId?.username || "").toLowerCase().includes(query)
  );

  if (filteredIncoming.length === 0 && filteredOutgoing.length === 0) {
    return (
      <div className="text-center py-10 px-4">
        <p className="text-slate-300 text-sm font-medium mb-1">
          {query ? "No matching requests" : "No pending requests"}
        </p>
        <p className="text-slate-400 text-xs">
          {query
            ? "Try searching with a different name"
            : "Conversation requests you send or receive will show up here"}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* INCOMING REQUESTS */}
      {filteredIncoming.length > 0 && (
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-400 px-1">
            Incoming ({filteredIncoming.length})
          </p>

          {filteredIncoming.map((req) => {
            const sender = req.senderId;
            if (!sender) return null;

            return (
              <div
                key={req._id}
                className="p-3.5 rounded-lg bg-slate-800/70 border border-cyan-500/20 space-y-3"
              >
                <div
                  className="flex items-center gap-3 cursor-pointer"
                  onClick={() => setSelectedUser(sender)}
                >
                  <div className="size-10 rounded-full bg-slate-700/60 flex items-center justify-center overflow-hidden shrink-0">
                    {sender.profilePicture ? (
                      <img
                        src={sender.profilePicture}
                        alt={sender.username}
                        className="size-full object-cover"
                      />
                    ) : (
                      <UserIcon className="size-5 text-slate-300" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-slate-200 font-medium text-sm truncate">
                      {sender.username}
                    </h4>
                    <p className="text-slate-400 text-xs">Wants to chat with you</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => acceptFriendRequest(req._id)}
                    className="flex items-center justify-center gap-1 py-1.5 px-3 rounded-lg bg-cyan-500 hover:bg-cyan-600 text-slate-950 font-semibold text-xs transition cursor-pointer"
                  >
                    <CheckIcon className="size-3.5" />
                    Accept
                  </button>
                  <button
                    type="button"
                    onClick={() => rejectFriendRequest(req._id)}
                    className="flex items-center justify-center gap-1 py-1.5 px-3 rounded-lg bg-slate-700/80 hover:bg-red-500/20 text-slate-300 hover:text-red-400 font-medium text-xs transition cursor-pointer"
                  >
                    <XIcon className="size-3.5" />
                    Deny
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* OUTGOING SENT REQUESTS */}
      {filteredOutgoing.length > 0 && (
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-1">
            Sent ({filteredOutgoing.length})
          </p>

          {filteredOutgoing.map((req) => {
            const receiver = req.receiverId;
            if (!receiver) return null;

            return (
              <div
                key={req._id}
                className="p-3 rounded-lg bg-slate-800/40 border border-slate-700/50 flex items-center justify-between gap-2"
              >
                <div
                  className="flex items-center gap-2.5 min-w-0 cursor-pointer"
                  onClick={() => setSelectedUser(receiver)}
                >
                  <div className="size-10 rounded-full bg-slate-700/60 flex items-center justify-center overflow-hidden shrink-0">
                    {receiver.profilePicture ? (
                      <img
                        src={receiver.profilePicture}
                        alt={receiver.username}
                        className="size-full object-cover"
                      />
                    ) : (
                      <UserIcon className="size-5 text-slate-300" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-slate-200 font-medium text-sm truncate">
                      {receiver.username}
                    </h4>
                    <p className="text-slate-400 text-[11px] flex items-center gap-1">
                      <ClockIcon className="size-3" /> Pending approval
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => cancelFriendRequest(req._id)}
                  className="px-2.5 py-1 rounded-md text-xs text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition shrink-0 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default RequestsList;