import { useEffect, useRef, useState } from "react";
import {
  CheckIcon,
  FileTextIcon,
  MicIcon,
  PaperclipIcon,
  PencilIcon,
  SendIcon,
  SmileIcon,
  SquareIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";
import { useChatStore } from "../store/useChatStore";
import { useAuthStore } from "../store/useAuthStore";
import { playMessageSentSound } from "../lib/notificationSound";
import VoiceMessagePlayer from "./VoiceMessagePlayer";
import EmojiStickerPicker from "./EmojiStickerPicker";
import toast from "react-hot-toast";

const MAX_FILE_SIZE_BYTES = 18 * 1024 * 1024; // 18 MB

const formatFileSize = (bytes = 0) => {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

function MessageInput() {
  const [text, setText] = useState("");
  const [attachedFile, setAttachedFile] = useState(null);
  const [isPickerOpen, setIsPickerOpen] = useState(false);

  // Voice note states
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [audioBlob, setAudioBlob] = useState(null);
  const [audioUrl, setAudioUrl] = useState(null);

  const textInputRef = useRef(null);
  const fileInputRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const timerIntervalRef = useRef(null);

  const {
    sendMessage,
    sendGroupMessage,
    editMessage,
    isSoundEnabled,
    selectedUser,
    selectedGroup,
    replyingTo,
    clearReplyingTo,
    editingMessage,
    clearEditingMessage,
  } = useChatStore();
  const { socket, authUser } = useAuthStore();

  const activeConversationId = selectedGroup?._id || selectedUser?._id;

  useEffect(() => {
    setIsPickerOpen(false);
    return () => {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
    };
  }, [activeConversationId]);

  useEffect(() => {
    if (editingMessage) {
      setText(editingMessage.text || "");
      setAttachedFile(null);
      setIsPickerOpen(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
      textInputRef.current?.focus();
    }
  }, [editingMessage]);

  useEffect(() => {
    const el = textInputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  }, [text]);

  const handleCancelEdit = () => {
    clearEditingMessage();
    setText("");
  };

  const emitTypingStatus = () => {
    if (!socket || editingMessage) return;

    if (selectedGroup) {
      socket.emit("groupTyping", { groupId: selectedGroup._id });
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        socket.emit("groupStopTyping", { groupId: selectedGroup._id });
      }, 1500);
      return;
    }

    if (selectedUser) {
      socket.emit("typing", { receiverId: selectedUser._id });
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        socket.emit("stopTyping", { receiverId: selectedUser._id });
      }, 1500);
    }
  };

  const stopTypingImmediately = () => {
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    if (!socket) return;

    if (selectedGroup) {
      socket.emit("groupStopTyping", { groupId: selectedGroup._id });
    } else if (selectedUser) {
      socket.emit("stopTyping", { receiverId: selectedUser._id });
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > MAX_FILE_SIZE_BYTES) {
      toast.error("File size must be under 18 MB");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setAttachedFile({
        data: reader.result,
        name: file.name,
        type: file.type || "application/octet-stream",
        size: file.size,
        previewUrl: file.type.startsWith("image/") ? reader.result : null,
      });
    };
    reader.readAsDataURL(file);
  };

  const removeAttachedFile = () => {
    setAttachedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const startRecording = async () => {
    try {
      setIsPickerOpen(false);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        const url = URL.createObjectURL(blob);
        setAudioBlob(blob);
        setAudioUrl(url);
        stream.getTracks().forEach((track) => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);

      timerIntervalRef.current = setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch (error) {
      console.error("Microphone access error:", error);
      toast.error("Microphone permission is required to record voice messages");
    }
  };

  const stopRecording = () => {
    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const cancelAudio = () => {
    if (isRecording) stopRecording();
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioBlob(null);
    setAudioUrl(null);
    setRecordingSeconds(0);
  };

  const formatDuration = (secs) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${mins}:${rem < 10 ? "0" : ""}${rem}`;
  };

  const dispatchMessage = async (payload) => {
    if (selectedGroup) {
      await sendGroupMessage(payload);
    } else {
      await sendMessage(payload);
    }
  };

  const handleSelectEmoji = (emoji) => {
    setText((prev) => `${prev}${emoji}`);
  };

  const handleSelectSticker = async (stickerUrl) => {
    setIsPickerOpen(false);
    stopTypingImmediately();
    if (isSoundEnabled) playMessageSentSound();
    await dispatchMessage({ sticker: stickerUrl });
  };

  const handleSendMessage = async (e) => {
    if (e) e.preventDefault();
    setIsPickerOpen(false);

    if (editingMessage) {
      const trimmed = text.trim();
      if (!trimmed) {
        toast.error("Message cannot be empty");
        return;
      }
      if (isSoundEnabled) playMessageSentSound();
      const targetId = editingMessage._id;
      setText("");
      await editMessage(targetId, trimmed);
      return;
    }

    if (!text.trim() && !attachedFile && !audioBlob) return;

    stopTypingImmediately();
    if (isSoundEnabled) playMessageSentSound();

    const fileToSend = attachedFile
      ? {
          data: attachedFile.data,
          name: attachedFile.name,
          type: attachedFile.type,
          size: attachedFile.size,
        }
      : null;

    if (audioBlob) {
      const currentDuration = recordingSeconds;
      const blobToSend = audioBlob;
      const currentText = text.trim();
      cancelAudio();
      setText("");
      removeAttachedFile();

      const reader = new FileReader();
      reader.onloadend = async () => {
        await dispatchMessage({
          text: currentText,
          file: fileToSend,
          audio: reader.result,
          audioDuration: currentDuration,
        });
      };
      reader.readAsDataURL(blobToSend);
      return;
    }

    const payload = {
      text: text.trim(),
      file: fileToSend,
    };

    setText("");
    removeAttachedFile();

    await dispatchMessage(payload);
  };

  const getReplyTargetName = () => {
    if (!replyingTo) return "";
    const senderId =
      typeof replyingTo.senderId === "object"
        ? replyingTo.senderId?._id
        : replyingTo.senderId;
    if (senderId === authUser?._id) return "yourself";
    if (typeof replyingTo.senderId === "object" && replyingTo.senderId?.username) {
      return replyingTo.senderId.username;
    }
    return selectedUser?.username || "member";
  };

  const hasContentToSend = Boolean(text.trim() || attachedFile || audioBlob);

  return (
    <div className="pt-2.5 px-2.5 sm:pt-4 sm:px-4 border-t border-slate-700/50 bg-slate-900 safe-bottom relative">
      {/* EMOJI & STICKER PICKER POPOVER */}
      {isPickerOpen && (
        <div className="max-w-3xl mx-auto mb-2.5 flex justify-start">
          <EmojiStickerPicker
            isOpen={isPickerOpen}
            onClose={() => setIsPickerOpen(false)}
            onSelectEmoji={handleSelectEmoji}
            onSelectSticker={handleSelectSticker}
          />
        </div>
      )}

      {/* EDITING MESSAGE BANNER */}
      {editingMessage && (
        <div className="max-w-3xl mx-auto mb-2.5 bg-slate-800/90 border-l-4 border-amber-400 rounded-lg px-3.5 py-2 flex items-center justify-between">
          <div className="min-w-0 flex items-center gap-2.5">
            <PencilIcon className="size-4 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-amber-400">Editing message</p>
              <p className="text-xs text-slate-300 truncate max-w-md">
                {editingMessage.text}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCancelEdit}
            className="text-slate-400 hover:text-slate-200 p-1 cursor-pointer"
            title="Cancel edit (Esc)"
          >
            <XIcon className="size-4" />
          </button>
        </div>
      )}

      {/* QUOTE-REPLY PREVIEW BANNER */}
      {replyingTo && !editingMessage && (
        <div className="max-w-3xl mx-auto mb-2.5 bg-slate-800/80 border-l-4 border-cyan-400 rounded-lg px-3.5 py-2 flex items-center justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-cyan-400">
              Replying to {getReplyTargetName()}
            </p>
            <p className="text-xs text-slate-300 truncate max-w-md">
              {replyingTo.text ||
                (replyingTo.sticker
                  ? "Sticker"
                  : replyingTo.image
                  ? "Photo"
                  : replyingTo.audio
                  ? "Voice message"
                  : replyingTo.fileName || "Attachment")}
            </p>
          </div>
          <button
            type="button"
            onClick={clearReplyingTo}
            className="text-slate-400 hover:text-slate-200 p-1 cursor-pointer"
          >
            <XIcon className="size-4" />
          </button>
        </div>
      )}

      {/* FILE / IMAGE ATTACHMENT PREVIEW */}
      {attachedFile && !editingMessage && (
        <div className="max-w-3xl mx-auto mb-2.5 flex items-center">
          {attachedFile.previewUrl ? (
            <div className="relative">
              <img
                src={attachedFile.previewUrl}
                alt={attachedFile.name}
                className="w-20 h-20 object-cover rounded-lg border border-slate-700"
              />
              <button
                onClick={removeAttachedFile}
                type="button"
                className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-slate-800 border border-slate-600 flex items-center justify-center text-slate-200 hover:bg-slate-700 cursor-pointer"
              >
                <XIcon className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-3 bg-slate-800/90 border border-slate-700 rounded-xl px-3.5 py-2.5 max-w-full">
              <div className="p-2 rounded-lg bg-cyan-500/15 text-cyan-400 shrink-0">
                <FileTextIcon className="size-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-200 truncate max-w-[200px] sm:max-w-xs">
                  {attachedFile.name}
                </p>
                <p className="text-[11px] text-slate-400">
                  {formatFileSize(attachedFile.size)}
                </p>
              </div>
              <button
                onClick={removeAttachedFile}
                type="button"
                className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-slate-700/60 transition cursor-pointer shrink-0"
                title="Remove file"
              >
                <XIcon className="size-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* RECORDED VOICE NOTE PREVIEW */}
      {audioUrl && !isRecording && !editingMessage && (
        <div className="max-w-3xl mx-auto mb-2.5 flex items-center justify-between gap-3 bg-slate-800/70 border border-slate-700/60 rounded-lg px-3.5 py-1.5">
          <VoiceMessagePlayer src={audioUrl} duration={recordingSeconds} isMine={false} />
          <button
            type="button"
            onClick={cancelAudio}
            className="p-2 text-red-400 hover:bg-red-500/15 rounded-lg transition cursor-pointer"
            title="Discard voice note"
          >
            <Trash2Icon className="size-4" />
          </button>
        </div>
      )}

      {/* MAIN INPUT BAR */}
      {isRecording ? (
        <div className="max-w-3xl mx-auto flex items-center justify-between bg-slate-800/80 border border-red-500/40 rounded-lg py-2.5 px-4">
          <div className="flex items-center gap-3">
            <span className="size-3 rounded-full bg-red-500 animate-ping" />
            <span className="text-red-400 font-medium text-sm">
              Recording... {formatDuration(recordingSeconds)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={cancelAudio}
              className="p-2 text-slate-400 hover:text-red-400 rounded-lg transition cursor-pointer"
              title="Cancel recording"
            >
              <Trash2Icon className="size-5" />
            </button>
            <button
              type="button"
              onClick={stopRecording}
              className="flex items-center gap-1.5 bg-cyan-500 hover:bg-cyan-600 text-slate-950 font-semibold text-xs px-3 py-2 rounded-lg transition cursor-pointer"
            >
              <SquareIcon className="size-3.5 fill-current" />
              Done
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSendMessage}
          className="max-w-3xl mx-auto flex items-end gap-1.5 sm:gap-2.5"
        >
          {/* EMOJI & STICKER BUTTON */}
          <button
            type="button"
            onClick={() => setIsPickerOpen((prev) => !prev)}
            className={`p-2.5 rounded-lg border transition-colors cursor-pointer shrink-0 ${
              isPickerOpen
                ? "bg-cyan-500/20 border-cyan-500/50 text-cyan-400"
                : "bg-slate-800/60 border-slate-700/50 text-slate-400 hover:text-cyan-400"
            }`}
            title="Emojis & Stickers"
          >
            <SmileIcon className="size-5" />
          </button>

          {/* MULTILINE AUTO-EXPANDING TEXTAREA */}
          <textarea
            ref={textInputRef}
            rows={1}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              emitTypingStatus();
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                if (isPickerOpen) {
                  e.stopPropagation();
                  setIsPickerOpen(false);
                } else if (editingMessage) {
                  e.stopPropagation();
                  handleCancelEdit();
                }
                return;
              }

              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSendMessage(e);
              }
            }}
            placeholder={
              editingMessage
                ? "Edit message..."
                : selectedGroup
                ? `Message ${selectedGroup.name}...`
                : "Type a message..."
            }
            className={`flex-1 min-w-0 max-h-36 overflow-y-auto resize-none bg-slate-800/60 border rounded-lg py-2.5 px-3 sm:px-4 text-sm sm:text-base leading-snug text-slate-200 placeholder-slate-400 focus:outline-none transition ${
              editingMessage
                ? "border-amber-500/60 focus:border-amber-400"
                : "border-slate-700/50 focus:border-cyan-500"
            }`}
          />

          {/* ALL-FILES ATTACHMENT BUTTON */}
          {!editingMessage && (
            <>
              <input
                type="file"
                accept="*/*"
                ref={fileInputRef}
                onChange={handleFileChange}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={`p-2.5 sm:px-3.5 bg-slate-800/60 border rounded-lg transition-colors cursor-pointer shrink-0 ${
                  attachedFile
                    ? "text-cyan-400 border-cyan-500/50"
                    : "border-slate-700/50 text-slate-400 hover:text-slate-200"
                }`}
                title="Attach file"
              >
                <PaperclipIcon className="size-5" />
              </button>
            </>
          )}

          {/* SEND / SAVE / RECORD BUTTON */}
          {editingMessage ? (
            <button
              type="submit"
              disabled={!text.trim()}
              className="bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 rounded-lg p-2.5 sm:px-4 font-semibold hover:from-amber-400 hover:to-amber-500 transition-all disabled:opacity-40 cursor-pointer shrink-0"
              title="Save edit"
            >
              <CheckIcon className="size-5" />
            </button>
          ) : hasContentToSend ? (
            <button
              type="submit"
              className="bg-gradient-to-r from-cyan-500 to-cyan-600 text-white rounded-lg p-2.5 sm:px-4 font-medium hover:from-cyan-600 hover:to-cyan-700 transition-all cursor-pointer shrink-0"
              title="Send message"
            >
              <SendIcon className="size-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={startRecording}
              className="bg-slate-800/60 border border-slate-700/50 hover:border-cyan-500/50 text-slate-300 hover:text-cyan-400 rounded-lg p-2.5 sm:px-4 transition-all cursor-pointer shrink-0"
              title="Record voice note"
            >
              <MicIcon className="size-5" />
            </button>
          )}
        </form>
      )}
    </div>
  );
}

export default MessageInput;