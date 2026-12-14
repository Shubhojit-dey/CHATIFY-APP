import { useState } from "react";
import { SmileIcon, SparklesIcon, XIcon } from "lucide-react";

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

const TWEMOJI_BASE = "https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg";

const FREE_STICKERS = [
  { id: "wave", label: "Hello!", url: `${TWEMOJI_BASE}/1f44b.svg` },
  { id: "heart", label: "Love", url: `${TWEMOJI_BASE}/2764.svg` },
  { id: "joy", label: "Haha", url: `${TWEMOJI_BASE}/1f602.svg` },
  { id: "heart-eyes", label: "In Love", url: `${TWEMOJI_BASE}/1f60d.svg` },
  { id: "party", label: "Party", url: `${TWEMOJI_BASE}/1f973.svg` },
  { id: "fire", label: "Lit", url: `${TWEMOJI_BASE}/1f525.svg` },
  { id: "thumbs-up", label: "Awesome", url: `${TWEMOJI_BASE}/1f44d.svg` },
  { id: "pray", label: "Please / Thanks", url: `${TWEMOJI_BASE}/1f64f.svg` },
  { id: "cry", label: "Crying", url: `${TWEMOJI_BASE}/1f62d.svg` },
  { id: "cool", label: "Cool", url: `${TWEMOJI_BASE}/1f60e.svg` },
  { id: "thinking", label: "Hmm", url: `${TWEMOJI_BASE}/1f914.svg` },
  { id: "tada", label: "Congrats", url: `${TWEMOJI_BASE}/1f389.svg` },
  { id: "100", label: "100%", url: `${TWEMOJI_BASE}/1f4af.svg` },
  { id: "rocket", label: "Let's Go", url: `${TWEMOJI_BASE}/1f680.svg` },
  { id: "sparkling-heart", label: "Sparkle", url: `${TWEMOJI_BASE}/1f496.svg` },
  { id: "pleading", label: "Puppy Eyes", url: `${TWEMOJI_BASE}/1f97a.svg` },
  { id: "scream", label: "OMG", url: `${TWEMOJI_BASE}/1f631.svg` },
  { id: "clap", label: "Bravo", url: `${TWEMOJI_BASE}/1f44f.svg` },
  { id: "handshake", label: "Deal", url: `${TWEMOJI_BASE}/1f91d.svg` },
  { id: "star", label: "Star", url: `${TWEMOJI_BASE}/1f31f.svg` },
  { id: "pizza", label: "Pizza", url: `${TWEMOJI_BASE}/1f355.svg` },
  { id: "coffee", label: "Coffee", url: `${TWEMOJI_BASE}/2615.svg` },
  { id: "dog", label: "Puppy", url: `${TWEMOJI_BASE}/1f436.svg` },
  { id: "cat", label: "Kitty", url: `${TWEMOJI_BASE}/1f431.svg` },
];

function EmojiStickerPicker({ isOpen, onClose, onSelectEmoji, onSelectSticker }) {
  const [activeMode, setActiveMode] = useState("emojis");
  const [activeCategory, setActiveCategory] = useState("smileys");

  if (!isOpen) return null;

  const currentCategory =
    EMOJI_CATEGORIES.find((cat) => cat.id === activeCategory) || EMOJI_CATEGORIES[0];

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="w-full max-w-sm sm:w-80 bg-slate-800 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden z-40"
    >
      {/* TOP MODE SWITCHER: EMOJIS VS STICKERS */}
      <div className="flex items-center justify-between px-3 py-2 bg-slate-900/80 border-b border-slate-700/70">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveMode("emojis")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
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
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
              activeMode === "stickers"
                ? "bg-cyan-500/20 text-cyan-400 border border-cyan-500/30"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <SparklesIcon className="size-3.5" />
            <span>Stickers</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg text-slate-400 hover:text-slate-200 cursor-pointer"
          title="Close"
        >
          <XIcon className="size-4" />
        </button>
      </div>

      {activeMode === "emojis" ? (
        <>
          {/* CATEGORY BAR */}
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

          {/* EMOJI GRID */}
          <div className="h-52 overflow-y-auto p-2.5 grid grid-cols-8 gap-1">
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
      ) : (
        /* STICKER GRID */
        <div className="h-60 overflow-y-auto p-3 grid grid-cols-4 gap-2.5">
          {FREE_STICKERS.map((sticker) => (
            <button
              key={sticker.id}
              type="button"
              onClick={() => onSelectSticker(sticker.url)}
              title={sticker.label}
              className="flex flex-col items-center justify-center p-2 rounded-xl bg-slate-900/50 hover:bg-slate-700/70 border border-transparent hover:border-cyan-500/30 active:scale-95 transition cursor-pointer"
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
          ))}
        </div>
      )}
    </div>
  );
}

export default EmojiStickerPicker;