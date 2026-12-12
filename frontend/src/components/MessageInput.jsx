import { useEffect, useRef, useState } from "react";
import {
  ImageIcon,
  MicIcon,
  SendIcon,
  SquareIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";
import { useChatStore } from "../store/useChatStore";
import { useAuthStore } from "../store/useAuthStore";
import useKeyboardSound from "../hooks/useKeyboardSound";
import VoiceMessagePlayer from "./VoiceMessagePlayer";
import toast from "react-hot-toast";

function MessageInput() {
  const { playRandomKeyStrokeSound } = useKeyboardSound();
  const [text, setText] = useState("");
  const [imagePreview, setImagePreview] = useState(null);

  // Voice note states
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [audioBlob, setAudioBlob] = useState(null);
  const [audioUrl, setAudioUrl] = useState(null);

  const fileInputRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const timerIntervalRef = useRef(null);

  const { sendMessage, isSoundEnabled, selectedUser, replyingTo, clearReplyingTo } =
    useChatStore();
  const { socket, authUser } = useAuthStore();

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
    };
  }, [selectedUser]);

  const emitTypingStatus = () => {
    if (!socket || !selectedUser) return;
    socket.emit("typing", { receiverId: selectedUser._id });

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit("stopTyping", { receiverId: selectedUser._id });
    }, 1500);
  };

  const stopTypingImmediately = () => {
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    if (socket && selectedUser) {
      socket.emit("stopTyping", { receiverId: selectedUser._id });
    }
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file");
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setImagePreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const removeImage = () => {
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const startRecording = async () => {
    try {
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
      toast.error("Could not access microphone. Please allow mic permissions.");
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

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!text.trim() && !imagePreview && !audioBlob) return;

    stopTypingImmediately();
    if (isSoundEnabled) playRandomKeyStrokeSound();

    if (audioBlob) {
      const currentDuration = recordingSeconds;
      const blobToSend = audioBlob;
      cancelAudio();

      const reader = new FileReader();
      reader.onloadend = async () => {
        await sendMessage({
          text: text.trim(),
          image: imagePreview,
          audio: reader.result,
          audioDuration: currentDuration,
        });
      };
      reader.readAsDataURL(blobToSend);
      setText("");
      removeImage();
      return;
    }

    const payload = {
      text: text.trim(),
      image: imagePreview,
    };

    setText("");
    removeImage();

    await sendMessage(payload);
  };

  const hasContentToSend = Boolean(text.trim() || imagePreview || audioBlob);

  return (
    <div className="p-4 border-t border-slate-700/50">
      {/* QUOTE-REPLY PREVIEW BANNER */}
      {replyingTo && (
        <div className="max-w-3xl mx-auto mb-3 bg-slate-800/80 border-l-4 border-cyan-400 rounded-lg px-3.5 py-2 flex items-center justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-cyan-400">
              Replying to{" "}
              {replyingTo.senderId === authUser._id ? "yourself" : selectedUser.username}
            </p>
            <p className="text-xs text-slate-300 truncate max-w-md">
              {replyingTo.text || (replyingTo.image ? "📷 Photo" : "🎤 Voice message")}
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

      {/* IMAGE ATTACHMENT PREVIEW */}
      {imagePreview && (
        <div className="max-w-3xl mx-auto mb-3 flex items-center">
          <div className="relative">
            <img
              src={imagePreview}
              alt="Preview"
              className="w-20 h-20 object-cover rounded-lg border border-slate-700"
            />
            <button
              onClick={removeImage}
              type="button"
              className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-slate-800 border border-slate-600 flex items-center justify-center text-slate-200 hover:bg-slate-700 cursor-pointer"
            >
              <XIcon className="w-3 h-3" />
            </button>
          </div>
        </div>
      )}

      {/* RECORDED VOICE NOTE PREVIEW */}
      {audioUrl && !isRecording && (
        <div className="max-w-3xl mx-auto mb-3 flex items-center justify-between gap-3 bg-slate-800/70 border border-slate-700/60 rounded-lg px-3.5 py-1.5">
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
        <form onSubmit={handleSendMessage} className="max-w-3xl mx-auto flex space-x-3">
          <input
            type="text"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              emitTypingStatus();
              if (isSoundEnabled) playRandomKeyStrokeSound();
            }}
            placeholder="Type your message..."
            className="flex-1 bg-slate-800/50 border border-slate-700/50 rounded-lg py-2.5 px-4 text-slate-200 placeholder-slate-400 focus:outline-none focus:border-cyan-500 transition"
          />

          <input
            type="file"
            accept="image/*"
            ref={fileInputRef}
            onChange={handleImageChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className={`bg-slate-800/50 border border-slate-700/50 rounded-lg px-4 transition-colors cursor-pointer ${
              imagePreview
                ? "text-cyan-400 border-cyan-500/50"
                : "text-slate-400 hover:text-slate-200"
            }`}
            title="Attach image"
          >
            <ImageIcon className="w-5 h-5" />
          </button>

          {hasContentToSend ? (
            <button
              type="submit"
              className="bg-gradient-to-r from-cyan-500 to-cyan-600 text-white rounded-lg px-4 py-2.5 font-medium hover:from-cyan-600 hover:to-cyan-700 transition-all cursor-pointer"
              title="Send message"
            >
              <SendIcon className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={startRecording}
              className="bg-slate-800/50 border border-slate-700/50 hover:border-cyan-500/50 text-slate-300 hover:text-cyan-400 rounded-lg px-4 py-2.5 transition-all cursor-pointer"
              title="Record voice note"
            >
              <MicIcon className="w-5 h-5" />
            </button>
          )}
        </form>
      )}
    </div>
  );
}

export default MessageInput;