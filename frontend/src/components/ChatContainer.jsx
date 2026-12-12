import { useEffect, useRef, useState } from "react";
import {
  Check,
  CheckCheck,
  ReplyIcon,
  SmilePlusIcon,
  Trash2Icon,
  BanIcon,
  MicIcon,
  ImageIcon,
  UserPlusIcon,
  ClockIcon,
  ShieldAlertIcon,
} from "lucide-react";
import { useAuthStore } from "../store/useAuthStore";
import { useChatStore } from "../store/useChatStore";
import ChatHeader from "./ChatHeader";
import NoChatHistoryPlaceholder from "./NoChatHistoryPlaceholder";
import MessageInput from "./MessageInput";
import MessagesLoadingSkeleton from "./MessagesLoadingSkeleton";
import VoiceMessagePlayer from "./VoiceMessagePlayer";

const QUICK_EMOJIS = ["❤️", "😂", "😮", "😢", "🙏", "👍"];

function ChatContainer() {
  const {
    selectedUser,
    getMessagesByUserId,
    messages,
    isMessagesLoading,
    subscribeToMessages,
    unsubscribeFromMessages,
    setReplyingTo,
    reactToMessage,
    deleteMessage,
    friends,
    blockedUsers,
    blockedByUsers,
    incomingRequests,
    outgoingRequests,
    sendFriendRequest,
    acceptFriendRequest,
    rejectFriendRequest,
    cancelFriendRequest,
    unblockUser,
  } = useChatStore();
  const { authUser, socket } = useAuthStore();

  const messageEndRef = useRef(null);
  const [activeEmojiPickerId, setActiveEmojiPickerId] = useState(null);
  const [deleteTargetMsg, setDeleteTargetMsg] = useState(null);

  const isFriend = friends.includes(selectedUser._id);
  const isBlockedByMe = blockedUsers.includes(selectedUser._id);
  const isBlockedByThem = blockedByUsers.includes(selectedUser._id);

  const incomingReq = incomingRequests.find(
    (r) => r.senderId?._id === selectedUser._id
  );
  const outgoingReq = outgoingRequests.find(
    (r) => r.receiverId?._id === selectedUser._id
  );

  useEffect(() => {
    getMessagesByUserId(selectedUser._id);
    subscribeToMessages();

    return () => unsubscribeFromMessages();
  }, [selectedUser, socket, getMessagesByUserId, subscribeToMessages, unsubscribeFromMessages]);

  useEffect(() => {
    if (messageEndRef.current) {
      messageEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  const groupReactions = (reactions = []) => {
    const map = {};
    reactions.forEach((r) => {
      if (!map[r.emoji]) {
        map[r.emoji] = { emoji: r.emoji, count: 0, userReacted: false };
      }
      map[r.emoji].count += 1;
      if (r.userId === authUser._id) {
        map[r.emoji].userReacted = true;
      }
    });
    return Object.values(map);
  };

  return (
    <>
      <ChatHeader />

      {/* MAIN MESSAGES OR REQUEST GATE AREA */}
      <div
        className="flex-1 px-6 overflow-y-auto py-6 relative"
        onClick={() => setActiveEmojiPickerId(null)}
      >
        {isMessagesLoading ? (
          <MessagesLoadingSkeleton />
        ) : messages.length > 0 ? (
          <div className="max-w-3xl mx-auto space-y-4">
            {messages.map((msg) => {
              const isMine = msg.senderId === authUser._id;
              const groupedReactions = groupReactions(msg.reactions);

              return (
                <div
                  key={msg._id}
                  className={`group flex w-full items-center gap-2 ${
                    isMine ? "justify-end" : "justify-start"
                  }`}
                >
                  {/* HOVER ACTION BUTTONS (LEFT SIDE FOR MY MESSAGES) */}
                  {isMine && !msg.isOptimistic && (
                    <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 shrink-0">
                      {!msg.isDeletedForEveryone && isFriend && !isBlockedByMe && !isBlockedByThem && (
                        <>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveEmojiPickerId(
                                activeEmojiPickerId === msg._id ? null : msg._id
                              );
                            }}
                            className="p-1.5 rounded-full bg-slate-800/90 text-slate-400 hover:text-cyan-400 cursor-pointer"
                            title="React"
                          >
                            <SmilePlusIcon className="size-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setReplyingTo(msg)}
                            className="p-1.5 rounded-full bg-slate-800/90 text-slate-400 hover:text-cyan-400 cursor-pointer"
                            title="Reply"
                          >
                            <ReplyIcon className="size-4" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => setDeleteTargetMsg(msg)}
                        className="p-1.5 rounded-full bg-slate-800/90 text-slate-400 hover:text-red-400 cursor-pointer"
                        title="Delete"
                      >
                        <Trash2Icon className="size-4" />
                      </button>
                    </div>
                  )}

                  {/* MESSAGE BUBBLE */}
                  <div
                    className={`relative max-w-[75%] sm:max-w-[70%] px-4 py-2.5 shadow-md ${
                      isMine
                        ? "rounded-2xl rounded-br-sm"
                        : "rounded-2xl rounded-bl-sm"
                    } ${
                      msg.isDeletedForEveryone
                        ? "bg-slate-800/60 text-slate-400 border border-slate-700/60 italic"
                        : isMine
                        ? "bg-cyan-600 text-white"
                        : "bg-slate-800 text-slate-200"
                    }`}
                  >
                    {/* FLOATING EMOJI PICKER */}
                    {activeEmojiPickerId === msg._id && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className={`absolute -top-11 ${
                          isMine ? "right-0" : "left-0"
                        } z-20 flex items-center gap-1 bg-slate-800 border border-slate-700 rounded-full px-2.5 py-1.5 shadow-xl`}
                      >
                        {QUICK_EMOJIS.map((emoji) => (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => {
                              reactToMessage(msg._id, emoji);
                              setActiveEmojiPickerId(null);
                            }}
                            className="text-base hover:scale-125 transition-transform px-1 cursor-pointer"
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                    )}

                    {msg.isDeletedForEveryone ? (
                      <div className="flex items-center gap-2 text-sm py-0.5">
                        <BanIcon className="size-4 shrink-0" />
                        <span>
                          {isMine ? "You deleted this message" : "This message was deleted"}
                        </span>
                      </div>
                    ) : (
                      <>
                        {/* QUOTED REPLY PREVIEW */}
                        {msg.replyTo && (
                          <div
                            className={`mb-2 px-3 py-1.5 rounded-lg border-l-4 text-xs ${
                              isMine
                                ? "bg-cyan-700/60 border-cyan-200 text-cyan-50"
                                : "bg-slate-900/70 border-cyan-400 text-slate-300"
                            }`}
                          >
                            <p className="font-semibold text-[11px] mb-0.5">
                              {msg.replyTo.senderId === authUser._id
                                ? "You"
                                : selectedUser.username}
                            </p>
                            {msg.replyTo.isDeletedForEveryone ? (
                              <p className="italic opacity-75">This message was deleted</p>
                            ) : msg.replyTo.text ? (
                              <p className="line-clamp-2 break-words">{msg.replyTo.text}</p>
                            ) : msg.replyTo.image ? (
                              <span className="flex items-center gap-1 opacity-85">
                                <ImageIcon className="size-3.5" /> Photo
                              </span>
                            ) : msg.replyTo.audio ? (
                              <span className="flex items-center gap-1 opacity-85">
                                <MicIcon className="size-3.5" /> Voice message
                              </span>
                            ) : null}
                          </div>
                        )}

                        {/* IMAGE ATTACHMENT */}
                        {msg.image && (
                          <img
                            src={msg.image}
                            alt="Shared"
                            className="rounded-lg max-h-60 w-auto object-cover"
                          />
                        )}

                        {/* CUSTOM VOICE NOTE PLAYER */}
                        {msg.audio && (
                          <VoiceMessagePlayer
                            src={msg.audio}
                            duration={msg.audioDuration}
                            isMine={isMine}
                          />
                        )}

                        {/* TEXT CONTENT */}
                        {msg.text && (
                          <p
                            className={`${
                              msg.image || msg.audio ? "mt-2" : ""
                            } text-sm sm:text-[15px] whitespace-pre-wrap break-words leading-relaxed`}
                          >
                            {msg.text}
                          </p>
                        )}

                        {/* TIMESTAMP + READ RECEIPT TICKS */}
                        <div className="text-[11px] mt-1 opacity-80 flex items-center justify-end gap-1">
                          <span>
                            {new Date(msg.createdAt).toLocaleTimeString(undefined, {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>

                          {isMine &&
                            (msg.isRead ? (
                              <CheckCheck
                                className="size-4 text-sky-200"
                                strokeWidth={2.5}
                                title="Read"
                              />
                            ) : (
                              <Check
                                className="size-3.5 text-white/65"
                                title="Sent"
                              />
                            ))}
                        </div>
                      </>
                    )}

                    {/* EMOJI REACTIONS BAR */}
                    {groupedReactions.length > 0 && !msg.isDeletedForEveryone && (
                      <div
                        className={`flex flex-wrap gap-1 mt-1.5 ${
                          isMine ? "justify-end" : "justify-start"
                        }`}
                      >
                        {groupedReactions.map((r) => (
                          <button
                            key={r.emoji}
                            type="button"
                            onClick={() => reactToMessage(msg._id, r.emoji)}
                            className={`text-xs px-2 py-0.5 rounded-full border flex items-center gap-1 transition cursor-pointer ${
                              r.userReacted
                                ? "bg-cyan-500/30 border-cyan-300 text-white"
                                : "bg-slate-900/70 border-slate-700 text-slate-200 hover:bg-slate-900"
                            }`}
                          >
                            <span>{r.emoji}</span>
                            {r.count > 1 && <span className="text-[10px]">{r.count}</span>}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* HOVER ACTION BUTTONS (RIGHT SIDE FOR RECEIVED MESSAGES) */}
                  {!isMine && (
                    <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 shrink-0">
                      {!msg.isDeletedForEveryone && isFriend && !isBlockedByMe && !isBlockedByThem && (
                        <>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveEmojiPickerId(
                                activeEmojiPickerId === msg._id ? null : msg._id
                              );
                            }}
                            className="p-1.5 rounded-full bg-slate-800/90 text-slate-400 hover:text-cyan-400 cursor-pointer"
                            title="React"
                          >
                            <SmilePlusIcon className="size-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setReplyingTo(msg)}
                            className="p-1.5 rounded-full bg-slate-800/90 text-slate-400 hover:text-cyan-400 cursor-pointer"
                            title="Reply"
                          >
                            <ReplyIcon className="size-4" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => setDeleteTargetMsg(msg)}
                        className="p-1.5 rounded-full bg-slate-800/90 text-slate-400 hover:text-red-400 cursor-pointer"
                        title="Delete"
                      >
                        <Trash2Icon className="size-4" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
            <div ref={messageEndRef} />
          </div>
        ) : !isBlockedByMe && !isBlockedByThem && !isFriend ? (
          /* CONVERSATION REQUEST GATE */
          <div className="flex flex-col items-center justify-center h-full text-center p-6">
            <div className="max-w-md w-full bg-slate-800/60 border border-slate-700/60 rounded-2xl p-6 space-y-4">
              {incomingReq ? (
                <>
                  <div className="w-14 h-14 bg-cyan-500/15 rounded-full flex items-center justify-center mx-auto">
                    <UserPlusIcon className="size-7 text-cyan-400" />
                  </div>
                  <h3 className="text-lg font-semibold text-slate-100">
                    Conversation Request
                  </h3>
                  <p className="text-slate-300 text-sm">
                    <span className="font-semibold text-cyan-400">
                      {selectedUser.username}
                    </span>{" "}
                    wants to start a friendly conversation with you.
                  </p>
                  <div className="flex gap-3 justify-center pt-2">
                    <button
                      type="button"
                      onClick={() => acceptFriendRequest(incomingReq._id)}
                      className="px-5 py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-600 text-slate-950 font-semibold text-sm transition cursor-pointer"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => rejectFriendRequest(incomingReq._id)}
                      className="px-5 py-2.5 rounded-lg bg-slate-700 hover:bg-red-500/20 text-slate-200 hover:text-red-400 font-medium text-sm transition cursor-pointer"
                    >
                      Deny
                    </button>
                  </div>
                </>
              ) : outgoingReq ? (
                <>
                  <div className="w-14 h-14 bg-amber-500/15 rounded-full flex items-center justify-center mx-auto">
                    <ClockIcon className="size-7 text-amber-400" />
                  </div>
                  <h3 className="text-lg font-semibold text-slate-100">
                    Request Sent
                  </h3>
                  <p className="text-slate-400 text-sm">
                    Waiting for{" "}
                    <span className="text-slate-200 font-medium">
                      {selectedUser.username}
                    </span>{" "}
                    to accept your conversation request before you can send messages.
                  </p>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => cancelFriendRequest(outgoingReq._id)}
                      className="px-4 py-2 rounded-lg bg-slate-700/80 hover:bg-red-500/20 text-slate-300 hover:text-red-400 text-xs font-medium transition cursor-pointer"
                    >
                      Cancel Request
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="w-14 h-14 bg-cyan-500/15 rounded-full flex items-center justify-center mx-auto">
                    <UserPlusIcon className="size-7 text-cyan-400" />
                  </div>
                  <h3 className="text-lg font-semibold text-slate-100">
                    Connect with {selectedUser.username}
                  </h3>
                  <p className="text-slate-400 text-sm">
                    Send a friendly conversation request first. Once{" "}
                    <span className="text-slate-200 font-medium">
                      {selectedUser.username}
                    </span>{" "}
                    accepts, you can start chatting!
                  </p>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => sendFriendRequest(selectedUser._id)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-gradient-to-r from-cyan-500 to-cyan-600 hover:from-cyan-600 hover:to-cyan-700 text-white font-medium text-sm transition cursor-pointer"
                    >
                      <UserPlusIcon className="size-4" />
                      Send Chat Request
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        ) : (
          <NoChatHistoryPlaceholder name={selectedUser.username} />
        )}
      </div>

      {/* WHATSAPP-STYLE DELETE CONFIRMATION MODAL */}
      {deleteTargetMsg && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDeleteTargetMsg(null)}
        >
          <div
            className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-sm shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="text-slate-100 font-semibold text-base">Delete message?</h4>
            <p className="text-slate-400 text-xs">
              Choose whether to remove this message only from your view or for everyone in the chat.
            </p>

            <div className="flex flex-col gap-2 pt-2">
              {deleteTargetMsg.senderId === authUser._id &&
                !deleteTargetMsg.isDeletedForEveryone && (
                  <button
                    type="button"
                    onClick={() => {
                      deleteMessage(deleteTargetMsg._id, "everyone");
                      setDeleteTargetMsg(null);
                    }}
                    className="w-full py-2.5 px-4 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-400 font-medium text-sm text-right transition cursor-pointer"
                  >
                    Delete for everyone
                  </button>
                )}

              <button
                type="button"
                onClick={() => {
                  deleteMessage(deleteTargetMsg._id, "me");
                  setDeleteTargetMsg(null);
                }}
                className="w-full py-2.5 px-4 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-400 font-medium text-sm text-right transition cursor-pointer"
              >
                Delete for me
              </button>

              <button
                type="button"
                onClick={() => setDeleteTargetMsg(null)}
                className="w-full py-2 px-4 rounded-lg text-slate-400 hover:text-slate-200 text-sm text-right transition cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM BAR: BLOCK BANNER, REQUEST NOTICE, OR MESSAGE INPUT */}
      {isBlockedByMe ? (
        <div className="p-4 border-t border-slate-700/50 bg-slate-800/40 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-slate-300 text-sm">
            <ShieldAlertIcon className="size-5 text-red-400 shrink-0" />
            <span>You blocked {selectedUser.username}. Unblock to message.</span>
          </div>
          <button
            type="button"
            onClick={() => unblockUser(selectedUser._id)}
            className="px-4 py-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 text-xs font-semibold transition cursor-pointer shrink-0"
          >
            Unblock
          </button>
        </div>
      ) : isBlockedByThem ? (
        <div className="p-4 border-t border-slate-700/50 bg-slate-800/40 text-center">
          <p className="text-slate-400 text-sm">
            You cannot send messages or requests to this user.
          </p>
        </div>
      ) : isFriend ? (
        <MessageInput />
      ) : null}
    </>
  );
}

export default ChatContainer;