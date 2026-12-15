let audioContext = null;
let isAudioUnlocked = false;

function getAudioContext() {
  if (typeof window === "undefined") return null;
  if (!audioContext) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
      audioContext = new AudioCtx();
    }
  }
  return audioContext;
}

export function initNotificationAudioUnlock() {
  if (typeof window === "undefined" || isAudioUnlocked) return;

  const unlock = () => {
    const ctx = getAudioContext();
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    isAudioUnlocked = true;
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
  };

  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("keydown", unlock, { passive: true });
}

// Soft, subtle single-tap pop when sending a message
export async function playMessageSentSound() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (ctx.state === "suspended") {
      await ctx.resume();
    }

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.055);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.075);
  } catch {
    // Ignore audio context restrictions prior to first interaction
  }
}

// Viber-style soft, warm 3-note ascending marimba/bubble pop chime for incoming messages
export async function playLoudNotificationSound() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (ctx.state === "suspended") {
      await ctx.resume();
    }

    const now = ctx.currentTime;

    const playBubbleNote = (freq, startOffset, duration, peakGain) => {
      const osc = ctx.createOscillator();
      const softHarmonic = ctx.createOscillator();
      const mainGain = ctx.createGain();
      const harmonicGain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + startOffset);
      osc.frequency.exponentialRampToValueAtTime(
        freq * 1.015,
        now + startOffset + duration * 0.6
      );

      softHarmonic.type = "sine";
      softHarmonic.frequency.setValueAtTime(freq * 2, now + startOffset);
      harmonicGain.gain.setValueAtTime(0.05, now + startOffset);

      mainGain.gain.setValueAtTime(0.0001, now + startOffset);
      mainGain.gain.exponentialRampToValueAtTime(
        peakGain,
        now + startOffset + 0.012
      );
      mainGain.gain.exponentialRampToValueAtTime(
        0.0001,
        now + startOffset + duration
      );

      osc.connect(mainGain);
      softHarmonic.connect(harmonicGain);
      harmonicGain.connect(mainGain);
      mainGain.connect(ctx.destination);

      osc.start(now + startOffset);
      softHarmonic.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
      softHarmonic.stop(now + startOffset + duration + 0.02);
    };

    // Classic Viber 3-note ascending pop-chime (G5 -> B5 -> D6)
    playBubbleNote(783.99, 0.0, 0.13, 0.2);
    playBubbleNote(987.77, 0.085, 0.14, 0.23);
    playBubbleNote(1174.66, 0.17, 0.22, 0.26);
  } catch (err) {
    console.log("Notification chime skipped:", err);
  }
}