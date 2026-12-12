import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  CheckCheck,
  PencilIcon,
  PinIcon,
  ReplyIcon,
  SmilePlusIcon,
  Trash2Icon,
  BanIcon,
  MicIcon,
  ImageIcon,
  UserIcon,
  UserPlusIcon,
  ClockIcon,
  ShieldAlertIcon,
  XIcon,
} from "lucide-react";
import { useAuthStore } from "../store/useAuthStore";
import { useChatStore } from "../store/useChatStore";
import ChatHeader from "./ChatHeader";
import NoChatHistoryPlaceholder from "./NoChatHistoryPlaceholder";
import MessageInput from "./MessageInput";
import MessagesLoadingSkeleton from "./MessagesLoadingSkeleton";
import VoiceMessagePlayer from "./VoiceMessagePlayer";

const QUICK_EMOJIS = ["❤️", "😂", "😮", "😢", "🙏", "👍"];

const getMessageSenderId = (msg) =>
  typeof msg?.senderId === "object" ? msg.senderId?._id : msg?.senderId;

function ChatContainer() {
  const {
    selectedUser,
    selectedGroup,
    getMessagesByUserId,
    getGroupMessages,
    messages,
    isMessagesLoading,
    subscribeToMessages,
    unsubscribeFromMessages,
    setReplyingTo,
    setEditingMessage,
    togglePinMessage,
    reactToMessage,
    deleteMessage,
    setLightboxImage,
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
  const messageRefs = useRef({});
  const [activeEmojiPickerId, setActiveEmojiPickerId] = useState(null);
  const [deleteTargetMsg, setDeleteTargetMsg] = useState(null);
  const [activePinIndex, setActivePinIndex] = useState(0);
  const [highlightedMsgId, setHighlightedMsgId] = useState(null);

  const isGroupChat = Boolean(selectedGroup);
  const activeConversationId = selectedGroup?._id || selectedUser?._id;
  const activeTitle = selectedGroup?.name || selectedUser?.username || "";

  const isFriend = !isGroupChat && selectedUser ? friends.includes(selectedUser._id) : false;
  const isBlockedByMe =
    !isGroupChat && selectedUser ? blockedUsers.includes(selectedUser._id) : false;
  const isBlockedByThem =
    !isGroupChat && selectedUser ? blockedByUsers.includes(selectedUser._id) : false;
  const canInteract = isGroupChat || (isFriend && !isBlockedByMe && !isBlockedByThem);

  const incomingReq =
    !isGroupChat && selectedUser
      ? incomingRequests.find((r) => r.senderId?._id === selectedUser._id)
      : null;
  const outgoingReq =
    !isGroupChat && selectedUser
      ? outgoingRequests.find((r) => r.receiverId?._id === selectedUser._id)
      : null;

  const pinnedMessages = useMemo(() => {
    return messages
      .filter((m) => m.isPinned && !m.isDeletedForEveryone)
      .sort(
        (a, b) =>
          new Date(b.pinnedAt || b.createdAt).getTime() -
          new Date(a.pinnedAt || a.createdAt).getTime()
      );
  }, [messages]);

  useEffect(() => {
    setActivePinIndex(0);
  }, [activeConversationId, pinnedMessages.length]);

  useEffect(() => {
    if (!activeConversationId) return;

    if (selectedGroup?._id) {
      getGroupMessages(selectedGroup._id);
    } else if (selectedUser?._id) {
      getMessagesByUserId(selectedUser._id);
    }
    subscribeToMessages();

    return () => unsubscribeFromMessages();
  }, [
    activeConversationId,
    selectedGroup?._id,
    selectedUser?._id,
    socket,
    getGroupMessages,
    getMessagesByUserId,
    subscribeToMessages,
    unsubscribeFromMessages,
  ]);

  useEffect(() => {
    if (messageEndRef.current) {
      messageEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length]);

  const scrollToMessage = (messageId) => {
    const el = messageRefs.current[messageId];
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    setHighlightedMsgId(messageId);
    setTimeout(() => {
      setHighlightedMsgId((prev) => (prev === messageId ? null : prev));
    }, 1500);
  };

  const handleCyclePinned = () => {
    if (pinnedMessages.length === 0) return;
    const currentPinned = pinnedMessages[activePinIndex % pinnedMessages.length];
    if (currentPinned) {
      scrollToMessage(currentPinned._id);
    }
    if (pinnedMessages.length > 1) {
      setActivePinIndex((prev) => (prev + 1) % pinnedMessages.length);
    }
  };

  const groupReactions = (reactions = []) => {
    const map = {};
    reactions.forEach((r) => {
      if (!map[r.emoji]) {
        map[r.emoji] = { emoji: r.emoji, count: 0, userReacted: false };
      }
      map[r.emoji].count += 1;
      if (r.userId?.toString() === authUser?._id?.toString()) {
        map[r.emoji].userReacted = true;
      }
    });
    return Object.values(map);
  };

  const getSenderDisplayName = (msg) => {
    const senderId = getMessageSenderId(msg);
    if (senderId?.toString() === authUser?._id?.toString()) return "You";
    if (typeof msg?.senderId === "object" && msg.senderId?.username) {
      return msg.senderId.username;
    }
    return selectedUser?.username || "Member";
  };

  const activePinnedMsg =
    pinnedMessages.length > 0
      ? pinnedMessages[activePinIndex % pinnedMessages.length]
      : null;

  return (
    <>
      <ChatHeader />

      {/* PINNED MESSAGE BANNER */}
      {activePinnedMsg && (
        <div
          onClick={handleCyclePinned}
          className="bg-slate-800/80 border-b border-slate-700/60 px-4 sm:px-6 py-2 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-800 transition"
          title={
            pinnedMessages.length > 1
              ? "Click to jump & cycle pinned messages"
              : "Click to jump to pinned message"
          }
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-1.5 rounded-lg bg-cyan-500/15 text-cyan-400 shrink-0">
              <PinIcon className="size-3.5" />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold text-cyan-400">
                  Pinned Message
                  {pinnedMessages.length > 1 &&
                    ` (${(activePinIndex % pinnedMessages.length) + 1}/${pinnedMessages.length})`}
                </span>
                <span className="text-[11px] text-slate-400">
                  • {getSenderDisplayName(activePinnedMsg)}
                </span>
              </div>

              <p className="text-xs text-slate-200 truncate max-w-md">
                {activePinnedMsg.text ||
                  (activePinnedMsg.image
                    ? "📷 Photo"
                    : activePinnedMsg.audio
                    ? "🎤 Voice message"
                    : "Pinned message")}
              </p>
            </div>
          </div>

          {canInteract && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                togglePinMessage(activePinnedMsg._id);
              }}
              title="Unpin message"
              className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-slate-700/60 transition cursor-pointer shrink-0"
            >
              <XIcon className="size-4" />
            </button>
          )}
        </div>
      )}

      {/* MAIN MESSAGES OR REQUEST GATE AREA */}
      <div
        className="flex-1 px-4 sm:px-6 overflow-y-auto py-6 relative"
        onClick={() => setActiveEmojiPickerId(null)}
      >
        {isMessagesLoading ? (
          <MessagesLoadingSkeleton />
        ) : messages.length > 0 ? (
          <div className="max-w-3xl mx-auto space-y-4">
            {messages.map((msg) => {
              const senderId = getMessageSenderId(msg);
              const isMine = senderId?.toString() === authUser?._id?.toString();
              const groupedReactions = groupReactions(msg.reactions);
              const isHighlighted = highlightedMsgId === msg._id;
              const senderObj = typeof msg.senderId === "object" ? msg.senderId : null;

              return (
                <div
                  key={msg._id}
                  ref={(el) => {
                    if (el) messageRefs.current[msg._id] = el;
                  }}
                  className={`group flex w-full items-end gap-2 ${
                    isMine ? "justify-end" : "justify-start"
                  }`}
                >
                  {/* SENDER AVATAR IN GROUP CHATS */}
                  {isGroupChat && !isMine && (
                    <div className="size-7 rounded-full bg-slate-700/70 flex items-center justify-center overflow-hidden shrink-0 mb-1">
                      {senderObj?.profilePicture ? (
                        <img
                          src={senderObj.profilePicture}
                          alt={senderObj.username}
                          className="size-full object-cover"
                        />
                      ) : (
                        <UserIcon className="size-3.5 text-slate-300" />
                      )}
                    </div>
                  )}

                  {/* HOVER ACTION BUTTONS (LEFT SIDE FOR MY MESSAGES) */}
                  {isMine && !msg.isOptimistic && (
                    <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 shrink-0 self-center">
                      {!msg.isDeletedForEveryone && canInteract && (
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

                          {msg.text && (
                            <button
                              type="button"
                              onClick={() => setEditingMessage(msg)}
                              className="p-1.5 rounded-full bg-slate-800/90 text-slate-400 hover:text-amber-400 cursor-pointer"
                              title="Edit"
                            >
                              <PencilIcon className="size-4" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => togglePinMessage(msg._id)}
                            className={`p-1.5 rounded-full bg-slate-800/90 transition cursor-pointer ${
                              msg.isPinned
                                ? "text-cyan-400"
                                : "text-slate-400 hover:text-cyan-400"
                            }`}
                            title={msg.isPinned ? "Unpin" : "Pin"}
                          >
                            <PinIcon className="size-4" />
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
                    className={`relative max-w-[78%] sm:max-w-[68%] px-4 py-2.5 shadow-md transition-all duration-300 ${
                      isMine
                        ? "rounded-2xl rounded-br-sm"
                        : "rounded-2xl rounded-bl-sm"
                    } ${
                      isHighlighted ? "ring-2 ring-cyan-400 scale-[1.01]" : ""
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

                    {/* SENDER NAME TAG FOR INCOMING GROUP MESSAGES */}
                    {isGroupChat && !isMine && !msg.isDeletedForEveryone && (
                      <p className="text-[11px] font-semibold text-cyan-400 mb-1">
                        {senderObj?.username || "Member"}
                      </p>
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
                              {getSenderDisplayName(msg.replyTo)}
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

                        {/* IMAGE ATTACHMENT (CLICK TO ZOOM IN LIGHTBOX) */}
                        {msg.image && (
                          <img
                            src={msg.image}
                            alt="Shared"
                            onClick={() => setLightboxImage(msg.image)}
                            className="rounded-lg max-h-60 w-auto object-cover cursor-zoom-in hover:opacity-95 transition"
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

                        {/* PIN INDICATOR + EDITED TAG + TIMESTAMP + READ RECEIPT TICKS */}
                        <div className="text-[11px] mt-1 opacity-80 flex items-center justify-end gap-1.5">
                          {msg.isPinned && (
                            <PinIcon
                              className="size-3 text-cyan-200 shrink-0"
                              title="Pinned message"
                            />
                          )}

                          {msg.isEdited && (
                            <span className="italic text-[10px] opacity-85">edited</span>
                          )}

                          <span>
                            {new Date(msg.createdAt).toLocaleTimeString(undefined, {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>

                          {isMine &&
                            !isGroupChat &&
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
                    <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 shrink-0 self-center">
                      {!msg.isDeletedForEveryone && canInteract && (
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

                          <button
                            type="button"
                            onClick={() => togglePinMessage(msg._id)}
                            className={`p-1.5 rounded-full bg-slate-800/90 transition cursor-pointer ${
                              msg.isPinned
                                ? "text-cyan-400"
                                : "text-slate-400 hover:text-cyan-400"
                            }`}
                            title={msg.isPinned ? "Unpin" : "Pin"}
                          >
                            <PinIcon className="size-4" />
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
        ) : !isGroupChat && !isBlockedByMe && !isBlockedByThem && !isFriend ? (
          /* 1-ON-1 CONVERSATION REQUEST GATE */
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
          <NoChatHistoryPlaceholder name={activeTitle} />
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
              {getMessageSenderId(deleteTargetMsg)?.toString() ===
                authUser?._id?.toString() &&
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

      {/* BOTTOM BAR */}
      {isGroupChat ? (
        <MessageInput />
      ) : isBlockedByMe ? (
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