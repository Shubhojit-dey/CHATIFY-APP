import { aj } from "../lib/arcjet.js";
import { isSpoofedBot } from "@arcjet/inspect";

const arcjetProtection = async (req, res, next) => {
  try {
    const decision = await aj.protect(req);

    if (decision.isDenied()) {
      if (decision.reason.isRateLimit()) {
        return res.status(429).json({
          error: "Too Many Requests",
        });
      } else if (decision.reason.isBot()) {
        return res.status(403).json({
          error: "No bots allowed",
        });
      } else {
        return res.status(403).json({
          error: "Access Denied",
        });
      }
    }

    if (decision.results.some(isSpoofedBot)) {
      return res.status(403).json({
        error: "Access Denied",
        message: "Spoofed bot detected",
      });
    }

    next();
  } catch (error) {
    console.error("Error in Arcjet protection middleware:", error);
    next();
  }
};

export default arcjetProtection;