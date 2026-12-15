import User from "../models/User.js";
import cloudinary from "../lib/cloudinary.js";

const NOTO_ANIMATED_BASE = "https://fonts.gstatic.com/s/e/notoemoji/latest";

const ONLINE_ANIMATED_CATALOG = [
  { id: "wave", label: "Hello Wave", tags: "hi hello wave hey greet welcome", hex: "1f44b" },
  { id: "joy", label: "Haha Laugh", tags: "haha laugh lol funny happy tears", hex: "1f602" },
  { id: "rofl", label: "ROFL", tags: "rofl rolling laugh hilarious funny", hex: "1f923" },
  { id: "heart-eyes", label: "Heart Eyes", tags: "love crush adore heart eyes", hex: "1f60d" },
  { id: "blush", label: "Warm Love", tags: "love blush sweet cute happy", hex: "1f970" },
  { id: "kiss", label: "Flying Kiss", tags: "kiss love muah wink romantic", hex: "1f618" },
  { id: "party", label: "Party Time", tags: "party celebrate birthday hooray woo", hex: "1f973" },
  { id: "cool", label: "Cool Swag", tags: "cool sunglasses swag boss awesome", hex: "1f60e" },
  { id: "starstruck", label: "Starstruck", tags: "wow amazing star eyes excited", hex: "1f929" },
  { id: "hug", label: "Warm Hug", tags: "hug cuddle warm comfort love", hex: "1f917" },
  { id: "pleading", label: "Puppy Eyes", tags: "please cute puppy eyes beg sorry", hex: "1f97a" },
  { id: "sob", label: "Crying", tags: "cry sob sad tears miss you", hex: "1f62d" },
  { id: "scream", label: "OMG Shock", tags: "omg shock scream surprised what", hex: "1f631" },
  { id: "mindblown", label: "Mind Blown", tags: "mind blown boom crazy shocked", hex: "1f92f" },
  { id: "thinking", label: "Thinking", tags: "thinking hmm wonder question", hex: "1f914" },
  { id: "wink", label: "Wink", tags: "wink playful flirt cheeky", hex: "1f609" },
  { id: "angel", label: "Angel", tags: "angel innocent halo good", hex: "1f607" },
  { id: "angry", label: "Angry", tags: "angry mad furious rage", hex: "1f621" },
  { id: "curse", label: "Furious", tags: "furious swear mad rage", hex: "1f92c" },
  { id: "sleepy", label: "Goodnight", tags: "sleepy tired zzz goodnight sleep", hex: "1f634" },
  { id: "sick", label: "Unwell", tags: "sick fever unwell cold", hex: "1f912" },
  { id: "hot", label: "So Hot", tags: "hot sweat summer heat", hex: "1f975" },
  { id: "cold", label: "Freezing", tags: "cold freezing winter brr", hex: "1f976" },
  { id: "clown", label: "Clown", tags: "clown joke silly funny", hex: "1f921" },
  { id: "red-heart", label: "Beating Heart", tags: "love heart romance", hex: "2764_fe0f" },
  { id: "sparkle-heart", label: "Sparkle Heart", tags: "love sparkle heart cute", hex: "1f496" },
  { id: "two-hearts", label: "Two Hearts", tags: "love couple hearts romance", hex: "1f495" },
  { id: "heart-arrow", label: "Cupid Love", tags: "love cupid arrow romance", hex: "1f498" },
  { id: "broken-heart", label: "Heartbreak", tags: "heartbreak sad broken cry", hex: "1f494" },
  { id: "rose", label: "Red Rose", tags: "rose flower love romantic", hex: "1f339" },
  { id: "fire", label: "On Fire", tags: "fire lit hot awesome trending", hex: "1f525" },
  { id: "sparkles", label: "Sparkles", tags: "sparkles magic shine cute", hex: "2728" },
  { id: "100", label: "100 Percent", tags: "100 facts agree true", hex: "1f4af" },
  { id: "tada", label: "Congrats", tags: "congrats tada party celebration", hex: "1f389" },
  { id: "birthday", label: "Birthday Cake", tags: "birthday cake happy wish", hex: "1f382" },
  { id: "gift", label: "Gift Box", tags: "gift present surprise", hex: "1f381" },
  { id: "trophy", label: "Champion", tags: "trophy winner champion best", hex: "1f3c6" },
  { id: "rocket", label: "Rocket Launch", tags: "rocket fast launch go space", hex: "1f680" },
  { id: "thumbs-up", label: "Thumbs Up", tags: "thumbs up ok yes good agree", hex: "1f44d" },
  { id: "clap", label: "Clapping", tags: "clap applause bravo congrats", hex: "1f44f" },
  { id: "pray", label: "Thank You", tags: "thanks please pray namaste", hex: "1f64f" },
  { id: "handshake", label: "Handshake", tags: "handshake deal agree friend", hex: "1f91d" },
  { id: "muscle", label: "Strong", tags: "strong muscle gym power", hex: "1f4aa" },
  { id: "peace", label: "Peace", tags: "peace victory chill", hex: "270c_fe0f" },
  { id: "dog", label: "Happy Puppy", tags: "dog puppy cute animal pet", hex: "1f436" },
  { id: "cat", label: "Cute Kitty", tags: "cat kitty meow cute animal pet", hex: "1f431" },
  { id: "unicorn", label: "Unicorn", tags: "unicorn magic rainbow cute", hex: "1f984" },
  { id: "penguin", label: "Penguin", tags: "penguin bird cute dance", hex: "1f427" },
  { id: "fox", label: "Fox", tags: "fox clever animal cute", hex: "1f98a" },
  { id: "butterfly", label: "Butterfly", tags: "butterfly pretty nature", hex: "1f98b" },
  { id: "ghost", label: "Boo Ghost", tags: "ghost boo spooky halloween", hex: "1f47b" },
  { id: "robot", label: "Robot", tags: "robot bot tech dance", hex: "1f916" },
  { id: "pizza", label: "Pizza", tags: "pizza food hungry eat", hex: "1f355" },
  { id: "coffee", label: "Coffee", tags: "coffee morning tea cafe", hex: "2615" },
  { id: "boba", label: "Boba Tea", tags: "boba bubble tea drink", hex: "1f9cb" },
  { id: "cheers", label: "Cheers", tags: "cheers drinks toast party", hex: "1f942" },
];

const extractCloudinaryInfo = (url) => {
  if (!url || typeof url !== "string" || !url.includes("res.cloudinary.com")) {
    return null;
  }
  try {
    const isVideo = url.includes("/video/upload/");
    const uploadMarker = "/upload/";
    const uploadIndex = url.indexOf(uploadMarker);
    if (uploadIndex === -1) return null;

    let pathAfterUpload = url.slice(uploadIndex + uploadMarker.length);
    const versionMatch = pathAfterUpload.match(/(?:^|\/)v\d+\/(.+)$/);
    if (versionMatch) {
      pathAfterUpload = versionMatch[1];
    }

    const lastDotIndex = pathAfterUpload.lastIndexOf(".");
    if (lastDotIndex !== -1) {
      pathAfterUpload = pathAfterUpload.slice(0, lastDotIndex);
    }

    return pathAfterUpload
      ? { publicId: pathAfterUpload, resourceType: isVideo ? "video" : "image" }
      : null;
  } catch {
    return null;
  }
};

// ============================================
// 1. GET USER'S CUSTOM STICKERS
// ============================================
export const getMyCustomStickers = async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .select("customStickers")
      .lean();

    const stickers = [...(user?.customStickers || [])].reverse();
    return res.status(200).json({ stickers });
  } catch (error) {
    console.error("Error fetching custom stickers:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
};

// ============================================
// 2. UPLOAD / CREATE CUSTOM STICKER (IMAGE, GIF, WEBP, OR VIDEO)
// ============================================
export const uploadCustomSticker = async (req, res) => {
  try {
    const { stickerData, fileType } = req.body;
    const userId = req.user._id;

    if (!stickerData || typeof stickerData !== "string") {
      return res.status(400).json({ error: "Sticker file is required" });
    }

    const isVideo =
      (typeof fileType === "string" && fileType.startsWith("video/")) ||
      stickerData.startsWith("data:video/");

    const uploadResult = await cloudinary.uploader.upload(stickerData, {
      folder: "chatify_custom_stickers",
      resource_type: isVideo ? "video" : "image",
    });

    const newStickerEntry = {
      url: uploadResult.secure_url,
      isVideo,
      createdAt: new Date(),
    };

    const updatedUser = await User.findByIdAndUpdate(
      userId,
      {
        $push: {
          customStickers: {
            $each: [newStickerEntry],
            $slice: -40, // Keep up to 40 custom stickers per user
          },
        },
      },
      { returnDocument: "after" }
    ).select("customStickers");

    const stickers = [...(updatedUser?.customStickers || [])].reverse();
    return res.status(201).json({
      sticker: stickers[0],
      stickers,
    });
  } catch (error) {
    console.error("Error uploading custom sticker:", error);
    return res.status(500).json({
      error: error.message || "Failed to create custom sticker",
    });
  }
};

// ============================================
// 3. DELETE USER'S CUSTOM STICKER
// ============================================
export const deleteCustomSticker = async (req, res) => {
  try {
    const { stickerId } = req.params;
    const userId = req.user._id;

    const user = await User.findById(userId).select("customStickers");
    const target = (user?.customStickers || []).find(
      (s) => s._id.toString() === stickerId
    );

    if (!target) {
      return res.status(404).json({ error: "Sticker not found" });
    }

    const cloudInfo = extractCloudinaryInfo(target.url);
    if (cloudInfo) {
      await cloudinary.uploader
        .destroy(cloudInfo.publicId, {
          resource_type: cloudInfo.resourceType,
          invalidate: true,
        })
        .catch(() => {});
    }

    await User.findByIdAndUpdate(userId, {
      $pull: { customStickers: { _id: stickerId } },
    });

    return res.status(200).json({ stickerId });
  } catch (error) {
    console.error("Error deleting custom sticker:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
};

// ============================================
// 4. SEARCH ONLINE ANIMATED STICKERS
// ============================================
export const searchOnlineStickers = async (req, res) => {
  try {
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const giphyKey = process.env.GIPHY_API_KEY;

    // 1. If GIPHY_API_KEY is configured, fetch live online animated stickers from GIPHY
    if (giphyKey) {
      const endpoint = q
        ? `https://api.giphy.com/v1/stickers/search?api_key=${encodeURIComponent(
            giphyKey
          )}&q=${encodeURIComponent(q)}&limit=36&rating=pg-13`
        : `https://api.giphy.com/v1/stickers/trending?api_key=${encodeURIComponent(
            giphyKey
          )}&limit=36&rating=pg-13`;

      const response = await fetch(endpoint);
      if (response.ok) {
        const json = await response.json();
        const results = (json.data || [])
          .map((item) => {
            const url =
              item.images?.fixed_width?.webp ||
              item.images?.fixed_width?.url ||
              item.images?.original?.url ||
              "";
            return {
              id: item.id,
              label: item.title || "Sticker",
              url,
              isVideo: false,
            };
          })
          .filter((item) => Boolean(item.url));

        if (results.length > 0) {
          return res.status(200).json({ stickers: results });
        }
      }
    }

    // 2. Built-in zero-key animated Google Noto sticker search & trending feed
    const lowerQ = q.toLowerCase();
    const matched = lowerQ
      ? ONLINE_ANIMATED_CATALOG.filter(
          (item) =>
            item.label.toLowerCase().includes(lowerQ) ||
            item.tags.includes(lowerQ)
        )
      : ONLINE_ANIMATED_CATALOG;

    const stickers = matched.map((item) => ({
      id: item.id,
      label: item.label,
      url: `${NOTO_ANIMATED_BASE}/${item.hex}/512.webp`,
      isVideo: false,
    }));

    return res.status(200).json({ stickers });
  } catch (error) {
    console.error("Error searching online stickers:", error);
    return res.status(500).json({ error: "Failed to search stickers" });
  }
};