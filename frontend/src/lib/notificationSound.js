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

export async function playLoudNotificationSound() {
  // 1. Play loud synthesized dual-tone WhatsApp/iOS-style chime at full gain
  try {
    const ctx = getAudioContext();
    if (ctx) {
      if (ctx.state === "suspended") {
        await ctx.resume();
      }

      const now = ctx.currentTime;

      const playTone = (freq, startOffset, duration) => {
        const osc = ctx.createOscillator();
        const harmonic = ctx.createOscillator();
        const gainNode = ctx.createGain();

        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + startOffset);

        harmonic.type = "triangle";
        harmonic.frequency.setValueAtTime(freq * 2, now + startOffset);

        const harmonicGain = ctx.createGain();
        harmonicGain.gain.setValueAtTime(0.28, now + startOffset);

        // Full volume envelope with crisp attack and clean decay
        gainNode.gain.setValueAtTime(0.001, now + startOffset);
        gainNode.gain.exponentialRampToValueAtTime(1.0, now + startOffset + 0.015);
        gainNode.gain.exponentialRampToValueAtTime(
          0.001,
          now + startOffset + duration
        );

        osc.connect(gainNode);
        harmonic.connect(harmonicGain);
        harmonicGain.connect(gainNode);
        gainNode.connect(ctx.destination);

        osc.start(now + startOffset);
        harmonic.start(now + startOffset);
        osc.stop(now + startOffset + duration + 0.02);
        harmonic.stop(now + startOffset + duration + 0.02);
      };

      // Crisp two-note bell chime (A5 -> E6)
      playTone(880, 0, 0.22);
      playTone(1318.51, 0.14, 0.34);
    }
  } catch {
    // Fall back to MP3 playback below
  }

  // 2. Also trigger MP3 chime at maximum volume (1.0)
  try {
    const audio = new Audio("/sounds/notification.mp3");
    audio.volume = 1.0;
    audio.currentTime = 0;
    await audio.play();
  } catch {
    // Ignore autoplay restriction if user hasn't interacted yet
  }
}