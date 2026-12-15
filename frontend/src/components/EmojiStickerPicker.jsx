import { useEffect, useRef, useState } from "react";
import {
  LoaderIcon,
  PlusIcon,
  SearchIcon,
  SmileIcon,
  SparklesIcon,
  Trash2Icon,
  UserCheckIcon,
  XIcon,
} from "lucide-react";
import { axiosInstance } from "../lib/axios";
import toast from "react-hot-toast";

const EMOJI_CATEGORIES = [
  {
    id: "smileys",
    label: "😀",
    name: "Smileys",
    emojis: [
      "😀", "😃", "😄", "😁", "😆", "😅", "🤣", "😂",
      "🙂", "😉", "😊", "😇", "🥰", "😍", "🤩", "😘",
      "😋", "😛", "😜", "🤪", "😝", "🤗", "🤭", "🤫",
      "🤔", "🤐", "😐", "😑", "😶", "😏", "😒", "🙄",
      "😬", "😮‍💨", "😌", "😔", "😪", "😴", "😷", "🤒",
      "🥴", "😵", "🤯", "🤠", "🥳", "😎", "🤓", "🧐",
      "😕", "😟", "🙁", "😮", "😯", "😲", "😳", "🥺",
      "😦", "😨", "😰", "😥", "😢", "😭", "😱", "😖",
      "😣", "😞", "😓", "😩", "😫", "🥱", "😤", "😡",
    ],
  },
  {
    id: "gestures",
    label: "👋",
    name: "Gestures",
    emojis: [
      "👋", "🤚", "🖐️", "✋", "🖖", "👌", "🤌", "🤏",
      "✌️", "🤞", "🤟", "🤘", "🤙", "👈", "👉", "👆",
      "👇", "☝️", "👍", "👎", "✊", "👊", "🤛", "🤜",
      "👏", "🙌", "👐", "🤲", "🤝", "🙏", "💪", "🫶",
    ],
  },
  {
    id: "hearts",
    label: "❤️",
    name: "Hearts & Love",
    emojis: [
      "❤️", "🧡", "💛", "💚", "💙", "💜", "🖤", "🤍",
      "🤎", "💔", "❣️", "💕", "💞", "💓", "💗", "💖",
      "💘", "💝", "💟", "💌", "💋", "🌹", "🌷", "💐",
    ],
  },
  {
    id: "fun",
    label: "🎉",
    name: "Celebration & Fun",
    emojis: [
      "🎉", "🎊", "🎈", "🎁", "🎂", "🍰", "🥂", "🍾",
      "🔥", "✨", "⭐", "🌟", "💫", "⚡", "💥", "💯",
      "🏆", "🥇", "🎯", "🎮", "🎧", "🎵", "🎶", "📸",
      "🚀", "✈️", "🌍", "🌈", "☀️", "🌙", "☕", "🍕",
    ],
  },
];

const QUICK_SEARCH_TAGS = [
  { label: "All", query: "" },
  { label: "Love", query: "love" },
  { label: "Laugh", query: "laugh" },
  { label: "Party", query: "party" },
  { label: "Cute", query: "cute" },
  { label: "Sad", query: "cry" },
  { label: "Fire", query: "fire" },
];

const MAX_CUSTOM_STICKER_BYTES = 8 * 1024 * 1024; // 8 MB for GIF/video/photo stickers

function EmojiStickerPicker({ isOpen, onClose, onSelectEmoji, onSelectSticker }) {
  const [activeMode, setActiveMode] = useState("stickers"); // emojis | stickers | custom
  const [activeCategory, setActiveCategory] = useState("smileys");

  // Online animated sticker search states
  const [stickerSearch, setStickerSearch] = useState("");
  const [onlineStickers, setOnlineStickers] = useState([]);
  const [isSearchingOnline, setIsSearchingOnline] = useState(false);

  // User custom stickers states
  const [customStickers, setCustomStickers] = useState([]);
  const [isLoadingCustom, setIsLoadingCustom] = useState(false);
  const [isUploadingCustom, setIsUploadingCustom] = useState(false);
  const customFileInputRef = useRef(null);

  // Fetch user's saved custom stickers when opened
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setIsLoadingCustom(true);
    axiosInstance
      .get("/stickers/my")
      .then((res) => {
        if (!cancelled) setCustomStickers(res.data.stickers || []);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setIsLoadingCustom(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  // Debounced live online animated sticker search
  useEffect(() => {
    if (!isOpen || activeMode !== "stickers") return;

    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsSearchingOnline(true);
      try {
        const res = await axiosInstance.get("/stickers/search", {
          params: { q: stickerSearch.trim() },
        });
        if (!cancelled) {
          setOnlineStickers(res.data.stickers || []);
        }
      } catch {
        if (!cancelled) setOnlineStickers([]);
      } finally {
        if (!cancelled) setIsSearchingOnline(false);
      }
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, activeMode, stickerSearch]);

  const handleUploadCustomSticker = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) {
      toast.error("Select an image, animated GIF, WebP, or short video");
      return;
    }

    if (file.size > MAX_CUSTOM_STICKER_BYTES) {
      toast.error("Custom sticker must be under 8 MB");
      if (customFileInputRef.current) customFileInputRef.current.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onloadend = async () => {
      setIsUploadingCustom(true);
      try {
        const res = await axiosInstance.post("/stickers/custom", {
          stickerData: reader.result,
          fileType: file.type,
        });
        setCustomStickers(res.data.stickers || []);
        toast.success("Custom sticker saved to My Stickers!");
      } catch (err) {
        toast.error(err.response?.data?.error || "Failed to save custom sticker");
      } finally {
        setIsUploadingCustom(false);
        if (customFileInputRef.current) customFileInputRef.current.value = "";
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDeleteCustomSticker = async (e, stickerId) => {
    e.stopPropagation();
    try {
      await axiosInstance.delete(`/stickers/custom/${stickerId}`);
      setCustomStickers((prev) => prev.filter((s) => s._id !== stickerId));
      toast.success("Sticker removed");
    } catch {
      toast.error("Could not delete sticker");
    }
  };

  if (!isOpen) return null;

  const currentCategory =
    EMOJI_CATEGORIES.find((cat) => cat.id === activeCategory) || EMOJI_CATEGORIES[0];

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="w-full max-w-sm sm:w-96 bg-slate-800 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden z-40"
    >
      {/* TOP MODE TABS: EMOJIS | ANIMATED STICKERS | MY STICKERS */}
      <div className="flex items-center justify-between px-2.5 py-2 bg-slate-900/85 border-b border-slate-700/70 gap-1">
        <div className="flex items-center gap-1 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveMode("emojis")}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer shrink-0 ${
              activeMode === "emojis"
                ? "bg-cyan-500/20 text-cyan-400 border border-cyan-500/30"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <SmileIcon className="size-3.5" />
            <span>Emojis</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveMode("stickers")}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer shrink-0 ${
              activeMode === "stickers"
                ? "bg-cyan-500/20 text-cyan-400 border border-cyan-500/30"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <SparklesIcon className="size-3.5" />
            <span>Animated</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveMode("custom")}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer shrink-0 ${
              activeMode === "custom"
                ? "bg-cyan-500/20 text-cyan-400 border border-cyan-500/30"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <UserCheckIcon className="size-3.5" />
            <span>My Stickers</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg text-slate-400 hover:text-slate-200 cursor-pointer shrink-0"
          title="Close"
        >
          <XIcon className="size-4" />
        </button>
      </div>

      {activeMode === "emojis" ? (
        <>
          <div className="flex items-center justify-around px-2 py-1.5 bg-slate-800/90 border-b border-slate-700/50">
            {EMOJI_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                title={cat.name}
                className={`px-2.5 py-1 rounded-lg text-base transition cursor-pointer ${
                  activeCategory === cat.id
                    ? "bg-slate-700 scale-105"
                    : "opacity-70 hover:opacity-100"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="h-56 overflow-y-auto p-2.5 grid grid-cols-8 gap-1">
            {currentCategory.emojis.map((emoji, idx) => (
              <button
                key={`${currentCategory.id}-${idx}`}
                type="button"
                onClick={() => onSelectEmoji(emoji)}
                className="h-9 w-9 flex items-center justify-center text-xl rounded-lg hover:bg-slate-700/80 active:scale-90 transition cursor-pointer"
              >
                {emoji}
              </button>
            ))}
          </div>
        </>
      ) : activeMode === "stickers" ? (
        <>
          {/* ONLINE ANIMATED STICKER SEARCH BAR */}
          <div className="px-2.5 pt-2 pb-1.5 bg-slate-800/95 space-y-1.5">
            <div className="relative flex items-center">
              <SearchIcon className="size-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
              <input
                type="text"
                value={stickerSearch}
                onChange={(e) => setStickerSearch(e.target.value)}
                placeholder="Search animated stickers online..."
                className="w-full bg-slate-900/80 border border-slate-700 rounded-lg py-1.5 pl-8 pr-7 text-xs text-slate-200 placeholder-slate-400 focus:outline-none focus:border-cyan-500"
              />
              {stickerSearch && (
                <button
                  type="button"
                  onClick={() => setStickerSearch("")}
                  className="absolute right-2 text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  <XIcon className="size-3.5" />
                </button>
              )}
            </div>

            {/* QUICK CATEGORY CHIPS */}
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              {QUICK_SEARCH_TAGS.map((tag) => {
                const isSelected = stickerSearch.toLowerCase() === tag.query;
                return (
                  <button
                    key={tag.label}
                    type="button"
                    onClick={() => setStickerSearch(tag.query)}
                    className={`px-2 py-0.5 rounded-full text-[11px] font-medium transition cursor-pointer shrink-0 ${
                      isSelected
                        ? "bg-cyan-500/25 text-cyan-300 border border-cyan-500/40"
                        : "bg-slate-900/60 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {tag.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* ANIMATED STICKER RESULTS GRID */}
          <div className="h-52 overflow-y-auto p-2.5 grid grid-cols-4 gap-2">
            {isSearchingOnline ? (
              <div className="col-span-4 flex items-center justify-center py-10 text-cyan-400">
                <LoaderIcon className="size-6 animate-spin" />
              </div>
            ) : onlineStickers.length === 0 ? (
              <div className="col-span-4 text-center py-8 text-xs text-slate-400">
                No animated stickers found for &ldquo;{stickerSearch}&rdquo;
              </div>
            ) : (
              onlineStickers.map((sticker) => (
                <button
                  key={sticker.id}
                  type="button"
                  onClick={() => onSelectSticker(sticker.url)}
                  title={sticker.label}
                  className="flex flex-col items-center justify-center p-1.5 rounded-xl bg-slate-900/50 hover:bg-slate-700/70 border border-transparent hover:border-cyan-500/30 active:scale-95 transition cursor-pointer"
                >
                  <img
                    src={sticker.url}
                    alt={sticker.label}
                    loading="lazy"
                    className="size-12 object-contain pointer-events-none"
                  />
                  <span className="text-[10px] text-slate-400 mt-1 truncate max-w-full">
                    {sticker.label}
                  </span>
                </button>
              ))
            )}
          </div>
        </>
      ) : (
        /* USER'S CUSTOM STICKERS PACK (IMAGE, GIF, WEBP, OR SHORT VIDEO) */
        <div className="p-2.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-slate-400">
              Photo, GIF, WebP or short video stickers
            </span>
            <button
              type="button"
              disabled={isUploadingCustom}
              onClick={() => customFileInputRef.current?.click()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500 hover:bg-cyan-600 text-slate-950 font-semibold text-xs transition disabled:opacity-50 cursor-pointer"
            >
              {isUploadingCustom ? (
                <LoaderIcon className="size-3.5 animate-spin" />
              ) : (
                <PlusIcon className="size-3.5" />
              )}
              <span>{isUploadingCustom ? "Saving..." : "Add Sticker"}</span>
            </button>
            <input
              type="file"
              accept="image/*,video/mp4,video/webm"
              ref={customFileInputRef}
              onChange={handleUploadCustomSticker}
              className="hidden"
            />
          </div>

          <div className="h-52 overflow-y-auto grid grid-cols-3 gap-2">
            {isLoadingCustom ? (
              <div className="col-span-3 flex items-center justify-center py-10 text-cyan-400">
                <LoaderIcon className="size-6 animate-spin" />
              </div>
            ) : customStickers.length === 0 ? (
              <div className="col-span-3 flex flex-col items-center justify-center text-center py-8 px-4 space-y-2">
                <p className="text-xs text-slate-300 font-medium">
                  No custom stickers yet
                </p>
                <p className="text-[11px] text-slate-400">
                  Tap <strong>+ Add Sticker</strong> to turn any image, GIF, or short video into your own sticker!
                </p>
              </div>
            ) : (
              customStickers.map((sticker) => {
                const isVideo =
                  sticker.isVideo ||
                  sticker.url?.includes("/video/upload/") ||
                  /\.(mp4|webm)$/i.test(sticker.url || "");

                return (
                  <div
                    key={sticker._id}
                    onClick={() => onSelectSticker(sticker.url)}
                    className="relative group flex items-center justify-center p-1.5 rounded-xl bg-slate-900/60 hover:bg-slate-700/70 border border-slate-700/50 hover:border-cyan-500/40 cursor-pointer aspect-square overflow-hidden"
                  >
                    {isVideo ? (
                      <video
                        src={sticker.url}
                        autoPlay
                        loop
                        muted
                        playsInline
                        className="size-full object-cover rounded-lg pointer-events-none"
                      />
                    ) : (
                      <img
                        src={sticker.url}
                        alt="Custom sticker"
                        className="size-full object-contain rounded-lg pointer-events-none"
                      />
                    )}

                    <button
                      type="button"
                      onClick={(e) => handleDeleteCustomSticker(e, sticker._id)}
                      title="Delete sticker"
                      className="absolute top-1 right-1 p-1 rounded-full bg-slate-950/80 text-slate-300 hover:text-red-400 opacity-85 sm:opacity-0 sm:group-hover:opacity-100 transition cursor-pointer"
                    >
                      <Trash2Icon className="size-3" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default EmojiStickerPicker;