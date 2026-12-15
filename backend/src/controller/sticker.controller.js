import User from "../models/User.js";
import cloudinary from "../lib/cloudinary.js";

const NOTO_ANIMATED_BASE = "https://fonts.gstatic.com/s/e/notoemoji/latest";

const ONLINE_ANIMATED_CATALOG = [
  { id: "wave", label: "Hello", tags: "hi hello wave hey greet welcome", hex: "1f44b" },
  { id: "joy", label: "Haha", tags: "haha laugh lol funny happy tears", hex: "1f602" },
  { id: "rofl", label: "Laughing", tags: "rofl rolling laugh hilarious funny", hex: "1f923" },
  { id: "heart-eyes", label: "Adore", tags: "love crush adore heart eyes", hex: "1f60d" },
  { id: "blush", label: "Warm Smile", tags: "love blush sweet cute happy", hex: "1f970" },
  { id: "kiss", label: "Blow Kiss", tags: "kiss love muah wink romantic", hex: "1f618" },
  { id: "cool", label: "Confident", tags: "cool sunglasses swag boss awesome", hex: "1f60e" },
  { id: "party", label: "Celebration", tags: "party celebrate birthday hooray woo", hex: "1f973" },
  { id: "starstruck", label: "Impressed", tags: "wow amazing star eyes excited", hex: "1f929" },
  { id: "hug", label: "Warm Hug", tags: "hug cuddle warm comfort love", hex: "1f917" },
  { id: "pleading", label: "Please", tags: "please cute puppy eyes beg sorry", hex: "1f97a" },
  { id: "sob", label: "Crying", tags: "cry sob sad tears miss you", hex: "1f62d" },
  { id: "scream", label: "Surprised", tags: "omg shock scream surprised what", hex: "1f631" },
  { id: "mindblown", label: "Amazed", tags: "mind blown boom crazy shocked", hex: "1f92f" },
  { id: "thinking", label: "Thinking", tags: "thinking hmm wonder question", hex: "1f914" },
  { id: "wink", label: "Wink", tags: "wink playful flirt cheeky", hex: "1f609" },
  { id: "angel", label: "Innocent", tags: "angel innocent halo good", hex: "1f607" },
  { id: "angry", label: "Frustrated", tags: "angry mad furious rage", hex: "1f621" },
  { id: "sleepy", label: "Goodnight", tags: "sleepy tired zzz goodnight sleep", hex: "1f634" },
  { id: "sick", label: "Unwell", tags: "sick fever unwell cold", hex: "1f912" },
  { id: "hot", label: "Warm", tags: "hot sweat summer heat", hex: "1f975" },
  { id: "cold", label: "Cold", tags: "cold freezing winter brr", hex: "1f976" },
  { id: "idea", label: "Great Idea", tags: "idea lightbulb smart solution", hex: "1f4a1" },
  { id: "laptop", label: "Working", tags: "work laptop coding busy office", hex: "1f4bb" },
  { id: "calendar", label: "Schedule", tags: "calendar date meeting plan", hex: "1f4c5" },
  { id: "check", label: "Approved", tags: "check done approved yes confirm", hex: "2705" },
  { id: "red-heart", label: "Heart", tags: "love heart romance", hex: "2764_fe0f" },
  { id: "sparkle-heart", label: "Sparkle Heart", tags: "love sparkle heart cute", hex: "1f496" },
  { id: "two-hearts", label: "Two Hearts", tags: "love couple hearts romance", hex: "1f495" },
  { id: "heart-arrow", label: "Cupid", tags: "love cupid arrow romance", hex: "1f498" },
  { id: "broken-heart", label: "Heartbreak", tags: "heartbreak sad broken cry", hex: "1f494" },
  { id: "rose", label: "Rose", tags: "rose flower love romantic", hex: "1f339" },
  { id: "fire", label: "Trending", tags: "fire lit hot awesome trending", hex: "1f525" },
  { id: "sparkles", label: "Highlights", tags: "sparkles magic shine cute", hex: "2728" },
  { id: "100", label: "100 Percent", tags: "100 facts agree true", hex: "1f4af" },
  { id: "tada", label: "Congratulations", tags: "congrats tada party celebration", hex: "1f389" },
  { id: "birthday", label: "Birthday", tags: "birthday cake happy wish", hex: "1f382" },
  { id: "gift", label: "Gift", tags: "gift present surprise", hex: "1f381" },
  { id: "trophy", label: "Achievement", tags: "trophy winner champion best", hex: "1f3c6" },
  { id: "rocket", label: "Launch", tags: "rocket fast launch go space", hex: "1f680" },
  { id: "thumbs-up", label: "Thumbs Up", tags: "thumbs up ok yes good agree", hex: "1f44d" },
  { id: "clap", label: "Applause", tags: "clap applause bravo congrats", hex: "1f44f" },
  { id: "pray", label: "Thank You", tags: "thanks please pray namaste", hex: "1f64f" },
  { id: "handshake", label: "Agreement", tags: "handshake deal agree friend", hex: "1f91d" },
  { id: "muscle", label: "Strength", tags: "strong muscle gym power", hex: "1f4aa" },
  { id: "peace", label: "Peace", tags: "peace victory chill", hex: "270c_fe0f" },
  { id: "dog", label: "Puppy", tags: "dog puppy cute animal pet", hex: "1f436" },
  { id: "cat", label: "Kitty", tags: "cat kitty meow cute animal pet", hex: "1f431" },
  { id: "unicorn", label: "Unicorn", tags: "unicorn magic rainbow cute", hex: "1f984" },
  { id: "penguin", label: "Penguin", tags: "penguin bird cute dance", hex: "1f427" },
  { id: "fox", label: "Fox", tags: "fox clever animal cute", hex: "1f98a" },
  { id: "butterfly", label: "Butterfly", tags: "butterfly pretty nature", hex: "1f98b" },
  { id: "robot", label: "Assistant", tags: "robot bot tech dance", hex: "1f916" },
  { id: "pizza", label: "Pizza", tags: "pizza food hungry eat", hex: "1f355" },
  { id: "coffee", label: "Coffee", tags: "coffee morning tea cafe", hex: "2615" },
  { id: "boba", label: "Tea", tags: "boba bubble tea drink", hex: "1f9cb" },
  { id: "cheers", label: "Toast", tags: "cheers drinks toast party", hex: "1f942" },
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
            $slice: -40,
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

export const searchOnlineStickers = async (req, res) => {
  try {
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const giphyKey = process.env.GIPHY_API_KEY;

    if (giphyKey) {
      const endpoint = q
        ? `https://api.giphy.com/v1/stickers/search?api_key=${encodeURIComponent(
            giphyKey
          )}&q=${encodeURIComponent(q)}&limit=36&rating=pg`
        : `https://api.giphy.com/v1/stickers/trending?api_key=${encodeURIComponent(
            giphyKey
          )}&limit=36&rating=pg`;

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