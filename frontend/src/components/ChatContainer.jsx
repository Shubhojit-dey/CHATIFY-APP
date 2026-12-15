import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  CheckCheck,
  CopyIcon,
  DownloadIcon,
  FileIcon,
  FileTextIcon,
  FilmIcon,
  MusicIcon,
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
import toast from "react-hot-toast";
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

const formatFileSize = (bytes = 0) => {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const getFileCategoryIcon = (fileType = "", fileName = "") => {
  const lowerType = fileType.toLowerCase();
  const lowerName = fileName.toLowerCase();

  if (lowerType.startsWith("video/") || /\.(mp4|webm|mov|mkv)$/.test(lowerName)) {
    return <FilmIcon className="size-5" />;
  }
  if (lowerType.startsWith("audio/") || /\.(mp3|wav|ogg|m4a)$/.test(lowerName)) {
    return <MusicIcon className="size-5" />;
  }
  if (
    lowerType.includes("pdf") ||
    lowerType.includes("word") ||
    lowerType.includes("document") ||
    lowerType.includes("text") ||
    /\.(pdf|doc|docx|txt|xls|xlsx|ppt|pptx|csv)$/.test(lowerName)
  ) {
    return <FileTextIcon className="size-5" />;
  }
  return <FileIcon className="size-5" />;
};

const URL_REGEX = /((?:https?:\/\/|www\.)[^\s<]+)/gi;

const renderTextWithClickableLinks = (text, isMine) => {
  if (!text) return null;

  const parts = text.split(URL_REGEX);
  return parts.map((part, index) => {
    if (!part) return null;

    if (/^(?:https?:\/\/|www\.)/i.test(part)) {
      // Strip trailing sentence punctuation so links like "https://example.com." open cleanly
      const match = part.match(/^(.*?)([.,!?;:]+)?$/);
      const cleanUrl = match ? match[1] : part;
      const trailingPunctuation = match?.[2] || "";
      const href = /^https?:\/\//i.test(cleanUrl) ? cleanUrl : `https://${cleanUrl}`;

      return (
        <span key={index}>
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className={`underline underline-offset-2 font-medium break-all transition ${
              isMine
                ? "text-white decoration-white/80 hover:decoration-white"
                : "text-cyan-400 decoration-cyan-400/75 hover:text-cyan-300"
            }`}
          >
            {cleanUrl}
          </a>
          {trailingPunctuation}
        </span>
      );
    }

    return <span key={index}>{part}</span>;
  });
};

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
  const [selectedActionMsgId, setSelectedActionMsgId] = useState(null);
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
    setSelectedActionMsgId(null);
    setActiveEmojiPickerId(null);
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

  const handleCopyText = async (textToCopy) => {
    if (!textToCopy) return;
    try {
      await navigator.clipboard.writeText(textToCopy);
      toast.success("Copied to clipboard");
    } catch {
      toast.error("Failed to copy text");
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
          className="bg-slate-800/80 border-b border-slate-700/60 px-3 sm:px-6 py-2 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-800 transition"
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
                <span className="text-[11px] text-slate-400 truncate">
                  • {getSenderDisplayName(activePinnedMsg)}
                </span>
              </div>

              <p className="text-xs text-slate-200 truncate max-w-xs sm:max-w-md">
                {activePinnedMsg.text ||
                  (activePinnedMsg.sticker
                    ? "Sticker"
                    : activePinnedMsg.image
                    ? "Photo"
                    : activePinnedMsg.audio
                    ? "Voice message"
                    : activePinnedMsg.fileName || "Pinned message")}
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
        className="flex-1 px-3 sm:px-6 overflow-y-auto py-4 sm:py-6 relative"
        onClick={() => {
          setActiveEmojiPickerId(null);
          setSelectedActionMsgId(null);
        }}
      >
        {isMessagesLoading ? (
          <MessagesLoadingSkeleton />
        ) : messages.length > 0 ? (
          <div className="max-w-3xl mx-auto space-y-3.5 sm:space-y-4">
            {messages.map((msg) => {
              const senderId = getMessageSenderId(msg);
              const isMine = senderId?.toString() === authUser?._id?.toString();
              const groupedReactions = groupReactions(msg.reactions);
              const isHighlighted = highlightedMsgId === msg._id;
              const senderObj = typeof msg.senderId === "object" ? msg.senderId : null;
              const isStickerOnly =
                Boolean(msg.sticker) &&
                !msg.text &&
                !msg.image &&
                !msg.audio &&
                !msg.fileUrl &&
                !msg.isDeletedForEveryone;
              const isVideoFile =
                Boolean(msg.fileUrl) && (msg.fileType || "").startsWith("video/");
              const isVideoSticker =
                Boolean(msg.sticker) &&
                (msg.sticker.includes("/video/upload/") ||
                  /\.(mp4|webm)$/i.test(msg.sticker));
              const isActionsVisible =
                selectedActionMsgId === msg._id || activeEmojiPickerId === msg._id;

              return (
                <div
                  key={msg._id}
                  ref={(el) => {
                    if (el) messageRefs.current[msg._id] = el;
                  }}
                  className={`group flex flex-col w-full ${
                    isMine ? "items-end" : "items-start"
                  }`}
                >
                  <div
                    className={`flex w-full items-end gap-1.5 sm:gap-2 ${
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

                    {/* DESKTOP HOVER ACTION BUTTONS (LEFT SIDE FOR MY MESSAGES) */}
                    {isMine && !msg.isOptimistic && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="hidden sm:flex opacity-0 group-hover:opacity-100 transition-opacity items-center gap-1 shrink-0 self-center"
                      >
                        {!msg.isDeletedForEveryone && msg.text && (
                          <button
                            type="button"
                            onClick={() => handleCopyText(msg.text)}
                            className="p-1.5 rounded-full bg-slate-800/90 text-slate-400 hover:text-cyan-400 cursor-pointer"
                            title="Copy"
                          >
                            <CopyIcon className="size-4" />
                          </button>
                        )}

                        {!msg.isDeletedForEveryone && canInteract && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setActiveEmojiPickerId(
                                  activeEmojiPickerId === msg._id ? null : msg._id
                                )
                              }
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
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!msg.isOptimistic) {
                          setSelectedActionMsgId((prev) =>
                            prev === msg._id ? null : msg._id
                          );
                        }
                      }}
                      className={`relative max-w-[82%] sm:max-w-[68%] transition-all duration-300 ${
                        isStickerOnly
                          ? "px-1 py-1 bg-transparent"
                          : `px-3.5 sm:px-4 py-2.5 shadow-md ${
                              isMine
                                ? "rounded-2xl rounded-br-sm"
                                : "rounded-2xl rounded-bl-sm"
                            } ${
                              msg.isDeletedForEveryone
                                ? "bg-slate-800/60 text-slate-400 border border-slate-700/60 italic"
                                : isMine
                                ? "bg-cyan-600 text-white"
                                : "bg-slate-800 text-slate-200"
                            }`
                      } ${isHighlighted ? "ring-2 ring-cyan-400 scale-[1.01]" : ""}`}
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
                                setSelectedActionMsgId(null);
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
                              ) : msg.replyTo.sticker ? (
                                <span className="opacity-85">Sticker</span>
                              ) : msg.replyTo.image ? (
                                <span className="flex items-center gap-1 opacity-85">
                                  <ImageIcon className="size-3.5" /> Photo
                                </span>
                              ) : msg.replyTo.audio ? (
                                <span className="flex items-center gap-1 opacity-85">
                                  <MicIcon className="size-3.5" /> Voice message
                                </span>
                              ) : msg.replyTo.fileName ? (
                                <span className="flex items-center gap-1 opacity-85">
                                  <FileTextIcon className="size-3.5" /> {msg.replyTo.fileName}
                                </span>
                              ) : null}
                            </div>
                          )}

                          {/* STICKER ATTACHMENT */}
                          {msg.sticker &&
                            (isVideoSticker ? (
                              <video
                                src={msg.sticker}
                                autoPlay
                                loop
                                muted
                                playsInline
                                className="size-32 sm:size-36 rounded-2xl object-cover select-none"
                              />
                            ) : (
                              <img
                                src={msg.sticker}
                                alt="Sticker"
                                className="size-28 sm:size-32 object-contain select-none"
                              />
                            ))}

                          {/* IMAGE ATTACHMENT */}
                          {msg.image && (
                            <img
                              src={msg.image}
                              alt="Shared"
                              onClick={(e) => {
                                e.stopPropagation();
                                setLightboxImage(msg.image);
                              }}
                              className="rounded-lg max-h-60 w-auto object-cover cursor-zoom-in hover:opacity-95 transition"
                            />
                          )}

                          {/* VIDEO OR ANY FILE ATTACHMENT */}
                          {msg.fileUrl &&
                            (isVideoFile ? (
                              <video
                                src={msg.fileUrl}
                                controls
                                playsInline
                                onClick={(e) => e.stopPropagation()}
                                className="rounded-lg max-h-64 w-full max-w-xs bg-black"
                              />
                            ) : (
                              <a
                                href={msg.fileUrl}
                                download={msg.fileName || "file"}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className={`flex items-center gap-3 p-2.5 rounded-xl border transition ${
                                  isMine
                                    ? "bg-cyan-700/50 hover:bg-cyan-700/70 border-cyan-400/30 text-white"
                                    : "bg-slate-900/70 hover:bg-slate-900 border-slate-700 text-slate-200"
                                }`}
                              >
                                <div
                                  className={`p-2 rounded-lg shrink-0 ${
                                    isMine
                                      ? "bg-white/15 text-white"
                                      : "bg-cyan-500/15 text-cyan-400"
                                  }`}
                                >
                                  {getFileCategoryIcon(msg.fileType, msg.fileName)}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs sm:text-sm font-medium truncate max-w-[170px] sm:max-w-[220px]">
                                    {msg.fileName || "Download File"}
                                  </p>
                                  {msg.fileSize > 0 && (
                                    <p
                                      className={`text-[11px] ${
                                        isMine ? "text-cyan-100/80" : "text-slate-400"
                                      }`}
                                    >
                                      {formatFileSize(msg.fileSize)}
                                    </p>
                                  )}
                                </div>
                                <DownloadIcon className="size-4 shrink-0 opacity-85" />
                              </a>
                            ))}

                          {/* CUSTOM VOICE NOTE PLAYER */}
                          {msg.audio && (
                            <VoiceMessagePlayer
                              src={msg.audio}
                              duration={msg.audioDuration}
                              isMine={isMine}
                            />
                          )}

                          {/* TEXT CONTENT WITH CLICKABLE LINKS */}
                          {msg.text && (
                            <p
                              className={`${
                                msg.image || msg.audio || msg.fileUrl || msg.sticker
                                  ? "mt-2"
                                  : ""
                              } text-sm sm:text-[15px] whitespace-pre-wrap break-words leading-relaxed`}
                            >
                              {renderTextWithClickableLinks(msg.text, isMine)}
                            </p>
                          )}

                          {/* TIMESTAMP + 3-STAGE TICKS */}
                          <div
                            className={`text-[11px] mt-1 flex items-center justify-end gap-1.5 ${
                              isStickerOnly
                                ? "text-slate-300 bg-slate-800/80 px-2 py-0.5 rounded-full w-fit ml-auto"
                                : "opacity-90"
                            }`}
                          >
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

                            {isMine && !isGroupChat && (
                              <>
                                {msg.isRead ? (
                                  <span
                                    title="Seen"
                                    className="inline-flex items-center px-1 py-0.2 rounded-full bg-slate-950/35"
                                  >
                                    <CheckCheck
                                      className="size-4 text-emerald-300"
                                      strokeWidth={2.75}
                                    />
                                  </span>
                                ) : msg.isDelivered ? (
                                  <CheckCheck
                                    className="size-4 text-white/85"
                                    strokeWidth={2.25}
                                    title="Delivered"
                                  />
                                ) : (
                                  <Check
                                    className="size-3.5 text-white/75"
                                    strokeWidth={2.25}
                                    title="Sent"
                                  />
                                )}
                              </>
                            )}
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
                              onClick={(e) => {
                                e.stopPropagation();
                                reactToMessage(msg._id, r.emoji);
                              }}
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

                    {/* DESKTOP HOVER ACTION BUTTONS (RIGHT SIDE FOR RECEIVED MESSAGES) */}
                    {!isMine && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="hidden sm:flex opacity-0 group-hover:opacity-100 transition-opacity items-center gap-1 shrink-0 self-center"
                      >
                        {!msg.isDeletedForEveryone && msg.text && (
                          <button
                            type="button"
                            onClick={() => handleCopyText(msg.text)}
                            className="p-1.5 rounded-full bg-slate-800/90 text-slate-400 hover:text-cyan-400 cursor-pointer"
                            title="Copy"
                          >
                            <CopyIcon className="size-4" />
                          </button>
                        )}

                        {!msg.isDeletedForEveryone && canInteract && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setActiveEmojiPickerId(
                                  activeEmojiPickerId === msg._id ? null : msg._id
                                )
                              }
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

                  {/* MOBILE TAP-TO-REVEAL ACTION BAR */}
                  {isActionsVisible && !msg.isOptimistic && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="sm:hidden flex items-center gap-1.5 mt-1.5 bg-slate-800/95 border border-slate-700 rounded-full px-2.5 py-1 shadow-lg"
                    >
                      {!msg.isDeletedForEveryone && msg.text && (
                        <button
                          type="button"
                          onClick={() => {
                            handleCopyText(msg.text);
                            setSelectedActionMsgId(null);
                          }}
                          className="p-1.5 text-slate-300 hover:text-cyan-400"
                          title="Copy"
                        >
                          <CopyIcon className="size-4" />
                        </button>
                      )}

                      {!msg.isDeletedForEveryone && canInteract && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setActiveEmojiPickerId(
                                activeEmojiPickerId === msg._id ? null : msg._id
                              )
                            }
                            className="p-1.5 text-slate-300 hover:text-cyan-400"
                            title="React"
                          >
                            <SmilePlusIcon className="size-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setReplyingTo(msg);
                              setSelectedActionMsgId(null);
                            }}
                            className="p-1.5 text-slate-300 hover:text-cyan-400"
                            title="Reply"
                          >
                            <ReplyIcon className="size-4" />
                          </button>

                          {isMine && msg.text && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMessage(msg);
                                setSelectedActionMsgId(null);
                              }}
                              className="p-1.5 text-slate-300 hover:text-amber-400"
                              title="Edit"
                            >
                              <PencilIcon className="size-4" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              togglePinMessage(msg._id);
                              setSelectedActionMsgId(null);
                            }}
                            className={`p-1.5 ${
                              msg.isPinned ? "text-cyan-400" : "text-slate-300"
                            }`}
                            title={msg.isPinned ? "Unpin" : "Pin"}
                          >
                            <PinIcon className="size-4" />
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setDeleteTargetMsg(msg);
                          setSelectedActionMsgId(null);
                        }}
                        className="p-1.5 text-red-400"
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
          /* 1-ON-1 CONNECTION REQUEST GATE */
          <div className="flex flex-col items-center justify-center h-full text-center p-4 sm:p-6">
            <div className="max-w-md w-full bg-slate-800/60 border border-slate-700/60 rounded-2xl p-6 space-y-4">
              {incomingReq ? (
                <>
                  <div className="w-14 h-14 bg-cyan-500/15 rounded-full flex items-center justify-center mx-auto">
                    <UserPlusIcon className="size-7 text-cyan-400" />
                  </div>
                  <h3 className="text-lg font-semibold text-slate-100">
                    Connection Request
                  </h3>
                  <p className="text-slate-300 text-sm">
                    <span className="font-semibold text-cyan-400">
                      {selectedUser.username}
                    </span>{" "}
                    would like to connect with you on Chatify.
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
                      Decline
                    </button>
                  </div>
                </>
              ) : outgoingReq ? (
                <>
                  <div className="w-14 h-14 bg-amber-500/15 rounded-full flex items-center justify-center mx-auto">
                    <ClockIcon className="size-7 text-amber-400" />
                  </div>
                  <h3 className="text-lg font-semibold text-slate-100">
                    Request Pending
                  </h3>
                  <p className="text-slate-400 text-sm">
                    Awaiting approval from{" "}
                    <span className="text-slate-200 font-medium">
                      {selectedUser.username}
                    </span>{" "}
                    before messaging is enabled.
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
                    Send a connection request to start messaging{" "}
                    <span className="text-slate-200 font-medium">
                      {selectedUser.username}
                    </span>
                    .
                  </p>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => sendFriendRequest(selectedUser._id)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-gradient-to-r from-cyan-500 to-cyan-600 hover:from-cyan-600 hover:to-cyan-700 text-white font-medium text-sm transition cursor-pointer"
                    >
                      <UserPlusIcon className="size-4" />
                      Send Connection Request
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

      {/* DELETE CONFIRMATION MODAL */}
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
        <div className="p-4 border-t border-slate-700/50 bg-slate-800/40 flex items-center justify-between gap-4 safe-bottom">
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
        <div className="p-4 border-t border-slate-700/50 bg-slate-800/40 text-center safe-bottom">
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