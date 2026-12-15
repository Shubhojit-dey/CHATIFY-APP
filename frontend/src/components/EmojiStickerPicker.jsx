import { useMemo, useState } from "react";
import { SearchIcon, SmileIcon, SparklesIcon, XIcon } from "lucide-react";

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
const s = (hex, label, keywords = "") => ({
  id: `${hex}-${label.toLowerCase().replace(/\s+/g, "-")}`,
  label,
  keywords: `${label} ${keywords}`.toLowerCase(),
  url: `${TWEMOJI_BASE}/${hex}.svg`,
});

const STICKER_PACKS = [
  {
    id: "moods",
    icon: "😂",
    name: "Moods",
    stickers: [
      s("1f44b", "Hello", "hi wave hey"),
      s("1f602", "Haha", "laugh lol funny"),
      s("1f923", "ROFL", "rolling laugh hilarious"),
      s("1f60d", "Heart Eyes", "love crush adore"),
      s("1f970", "Blushing", "love warm cute"),
      s("1f618", "Kiss", "muah love wink"),
      s("1f60e", "Cool", "swag sunglasses boss"),
      s("1f973", "Party", "celebrate birthday woo"),
      s("1f929", "Starstruck", "wow amazing star"),
      s("1f607", "Angel", "innocent halo good"),
      s("1f643", "Silly", "upside down goofy"),
      s("1f609", "Wink", "flirt playful"),
      s("1f60a", "Happy", "smile sweet"),
      s("1f917", "Big Hug", "hug warm cuddle"),
      s("1f92d", "Oops", "giggle secret"),
      s("1f92b", "Shhh", "quiet secret hush"),
      s("1f914", "Thinking", "hmm wonder ponder"),
      s("1f644", "Eye Roll", "whatever meh"),
      s("1f62c", "Awkward", "yikes nervous"),
      s("1f97a", "Please", "puppy eyes cute beg"),
      s("1f62d", "Sobbing", "cry sad tears"),
      s("1f622", "Sad", "tear upset"),
      s("1f631", "OMG", "shocked scream what"),
      s("1f92f", "Mind Blown", "boom crazy"),
      s("1f621", "Angry", "mad furious"),
      s("1f92c", "Furious", "rage swear"),
      s("1f634", "Sleepy", "tired zzz goodnight"),
      s("1f912", "Sick", "fever unwell"),
      s("1f975", "Too Hot", "sweat summer"),
      s("1f976", "Freezing", "cold winter brr"),
      s("1f921", "Clown", "joker silly"),
    ],
  },
  {
    id: "love",
    icon: "💖",
    name: "Love",
    stickers: [
      s("2764", "Red Heart", "love"),
      s("1f496", "Sparkle Heart", "love shine"),
      s("1f497", "Growing Heart", "love beat"),
      s("1f493", "Heartbeat", "pulse love"),
      s("1f49e", "Revolving", "hearts love"),
      s("1f495", "Two Hearts", "couple love"),
      s("1f498", "Cupid", "arrow love"),
      s("1f49d", "Love Gift", "ribbon heart"),
      s("1f49c", "Purple Heart", "love"),
      s("1f499", "Blue Heart", "love"),
      s("1f49a", "Green Heart", "love"),
      s("1f9e1", "Orange Heart", "love"),
      s("1f90d", "White Heart", "pure love"),
      s("1f5a4", "Black Heart", "dark love"),
      s("1f494", "Heartbreak", "sad broken"),
      s("1f48b", "Kiss Mark", "lips love"),
      s("1f48c", "Love Letter", "mail heart"),
      s("1f339", "Rose", "flower romantic"),
      s("1f490", "Bouquet", "flowers gift"),
      s("1f9f8", "Teddy Bear", "cute plush love"),
    ],
  },
  {
    id: "animals",
    icon: "🐶",
    name: "Animals",
    stickers: [
      s("1f436", "Puppy", "dog cute"),
      s("1f431", "Kitty", "cat meow cute"),
      s("1f43b", "Bear", "cute"),
      s("1f43c", "Panda", "cute bear"),
      s("1f428", "Koala", "cute"),
      s("1f42f", "Tiger", "cat roar"),
      s("1f981", "Lion", "king roar"),
      s("1f437", "Piggy", "oink cute"),
      s("1f438", "Froggy", "frog cute"),
      s("1f435", "Monkey", "cheeky"),
      s("1f648", "See No Evil", "shy monkey"),
      s("1f649", "Hear No Evil", "monkey"),
      s("1f64a", "Speak No Evil", "oops monkey"),
      s("1f984", "Unicorn", "magic rainbow"),
      s("1f430", "Bunny", "rabbit cute"),
      s("1f98a", "Fox", "clever cute"),
      s("1f427", "Penguin", "cute bird"),
      s("1f423", "Chick", "baby bird cute"),
      s("1f989", "Owl", "wise night"),
      s("1f419", "Octopus", "sea cute"),
      s("1f98b", "Butterfly", "pretty"),
      s("1f422", "Turtle", "slow cute"),
      s("1f433", "Whale", "ocean"),
      s("1f988", "Shark", "ocean"),
    ],
  },
  {
    id: "gestures",
    icon: "👍",
    name: "Gestures",
    stickers: [
      s("1f44d", "Thumbs Up", "yes ok good"),
      s("1f44e", "Thumbs Down", "no bad"),
      s("1f44f", "Applause", "clap bravo"),
      s("1f64c", "Hooray", "celebrate hands"),
      s("1f64f", "Thank You", "please pray namaste"),
      s("1f91d", "Handshake", "deal agree"),
      s("1f44c", "Perfect", "ok nice"),
      s("1f90c", "Chef Kiss", "bellissimo"),
      s("270c", "Peace", "victory v"),
      s("1f91e", "Good Luck", "crossed fingers hope"),
      s("1f91f", "Love You", "rock sign"),
      s("1f918", "Rock On", "metal"),
      s("1f919", "Call Me", "shaka"),
      s("1f4aa", "Strong", "muscle flex gym"),
      s("1faf6", "Heart Hands", "love hands"),
      s("270a", "Power", "fist"),
      s("1f44a", "Fist Bump", "bro punch"),
      s("1f64b", "Me!", "raise hand"),
      s("1f937", "Dunno", "shrug"),
      s("1f926", "Facepalm", "oh no"),
    ],
  },
  {
    id: "party",
    icon: "🔥",
    name: "Party & Cool",
    stickers: [
      s("1f389", "Tada!", "party congrats"),
      s("1f38a", "Confetti", "party celebrate"),
      s("1f388", "Balloon", "birthday party"),
      s("1f381", "Gift", "present surprise"),
      s("1f382", "Birthday Cake", "happy birthday"),
      s("1f942", "Cheers", "toast drinks"),
      s("1f525", "On Fire", "lit hot awesome"),
      s("2728", "Sparkles", "magic shiny"),
      s("1f31f", "Superstar", "glow star"),
      s("1f4af", "100%", "hundred facts"),
      s("1f3c6", "Champion", "trophy winner"),
      s("1f947", "1st Place", "gold medal"),
      s("1f3af", "Bullseye", "target goal"),
      s("1f3ae", "Gaming", "controller play"),
      s("1f3a7", "Music", "headphones vibe"),
      s("1f451", "King / Queen", "crown royal"),
      s("1f48e", "Diamond", "gem rare"),
      s("1f680", "Rocket", "launch fast moon"),
      s("1f47b", "Ghost", "boo spooky"),
      s("1f47d", "Alien", "ufo space"),
      s("1f916", "Robot", "bot tech"),
      s("1f4a9", "Poop", "funny joke"),
      s("1f308", "Rainbow", "colorful"),
    ],
  },
  {
    id: "food",
    icon: "🍕",
    name: "Food",
    stickers: [
      s("1f355", "Pizza", "hungry food"),
      s("1f354", "Burger", "food lunch"),
      s("1f35f", "Fries", "snacks"),
      s("1f32e", "Taco", "mexican food"),
      s("1f363", "Sushi", "japanese food"),
      s("1f35c", "Ramen", "noodles hot"),
      s("1f369", "Donut", "sweet dessert"),
      s("1f36a", "Cookie", "sweet snack"),
      s("1f370", "Cake", "dessert sweet"),
      s("1f36b", "Chocolate", "sweet"),
      s("1f366", "Ice Cream", "cold sweet"),
      s("2615", "Coffee", "tea morning cafe"),
      s("1f9cb", "Boba Tea", "bubble tea drink"),
      s("1f379", "Tropical", "juice drink"),
      s("1f37a", "Cheers Beer", "drink party"),
      s("1f349", "Watermelon", "fruit summer"),
      s("1f353", "Strawberry", "fruit sweet"),
      s("1f951", "Avocado", "healthy green"),
    ],
  },
];

function EmojiStickerPicker({ isOpen, onClose, onSelectEmoji, onSelectSticker }) {
  const [activeMode, setActiveMode] = useState("emojis");
  const [activeCategory, setActiveCategory] = useState("smileys");
  const [activePackId, setActivePackId] = useState("moods");
  const [stickerSearch, setStickerSearch] = useState("");

  const allStickers = useMemo(
    () => STICKER_PACKS.flatMap((pack) => pack.stickers),
    []
  );

  const displayedStickers = useMemo(() => {
    const query = stickerSearch.trim().toLowerCase();
    if (query) {
      return allStickers.filter((item) => item.keywords.includes(query));
    }
    const pack =
      STICKER_PACKS.find((p) => p.id === activePackId) || STICKER_PACKS[0];
    return pack.stickers;
  }, [stickerSearch, activePackId, allStickers]);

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
            <span>Stickers ({allStickers.length})</span>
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
        <>
          {/* STICKER SEARCH BAR */}
          <div className="px-2.5 pt-2 pb-1.5 bg-slate-800/95">
            <div className="relative flex items-center">
              <SearchIcon className="size-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
              <input
                type="text"
                value={stickerSearch}
                onChange={(e) => setStickerSearch(e.target.value)}
                placeholder="Search stickers (love, party, cat, fire...)"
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
          </div>

          {/* STICKER PACK TABS */}
          {!stickerSearch.trim() && (
            <div className="flex items-center justify-between px-2 py-1 border-b border-slate-700/60 bg-slate-900/40 overflow-x-auto">
              {STICKER_PACKS.map((pack) => (
                <button
                  key={pack.id}
                  type="button"
                  onClick={() => setActivePackId(pack.id)}
                  title={pack.name}
                  className={`px-2 py-1 rounded-lg text-sm transition cursor-pointer shrink-0 ${
                    activePackId === pack.id
                      ? "bg-cyan-500/20 border border-cyan-500/40 scale-105"
                      : "opacity-70 hover:opacity-100"
                  }`}
                >
                  {pack.icon}
                </button>
              ))}
            </div>
          )}

          {/* STICKER GRID */}
          <div className="h-52 overflow-y-auto p-2.5 grid grid-cols-4 gap-2">
            {displayedStickers.length === 0 ? (
              <div className="col-span-4 text-center py-8 text-xs text-slate-400">
                No stickers matching &ldquo;{stickerSearch}&rdquo;
              </div>
            ) : (
              displayedStickers.map((sticker) => (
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
                    className="size-11 object-contain pointer-events-none"
                  />
                  <span className="text-[10px] text-slate-400 mt-1 truncate max-w-full">
                    {sticker.label}
                  </span>
                </button>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default EmojiStickerPicker;