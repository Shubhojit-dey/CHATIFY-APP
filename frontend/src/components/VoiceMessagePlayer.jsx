import { useEffect, useRef, useState } from "react";
import { PauseIcon, PlayIcon } from "lucide-react";

function VoiceMessagePlayer({ src, duration = 0, isMine = false }) {
  const audioRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(duration || 0);

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setTotalDuration(duration || 0);
  }, [src, duration]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio.play().catch((err) => console.error("Audio playback failed:", err));
      setIsPlaying(true);
    }
  };

  const handleLoadedMetadata = () => {
    const audio = audioRef.current;
    if (audio && Number.isFinite(audio.duration) && audio.duration > 0) {
      setTotalDuration(audio.duration);
    }
  };

  const handleTimeUpdate = () => {
    const audio = audioRef.current;
    if (!audio) return;
    setCurrentTime(audio.currentTime);
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      setTotalDuration(audio.duration);
    }
  };

  const handleEnded = () => {
    setIsPlaying(false);
    setCurrentTime(0);
  };

  const handleSeek = (e) => {
    const audio = audioRef.current;
    const effectiveDuration = totalDuration || duration;
    if (!audio || !effectiveDuration) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const clickRatio = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1);
    audio.currentTime = clickRatio * effectiveDuration;
    setCurrentTime(audio.currentTime);
  };

  const formatTime = (secs) => {
    if (!secs || !Number.isFinite(secs)) return "0:00";
    const mins = Math.floor(secs / 60);
    const rem = Math.floor(secs % 60);
    return `${mins}:${rem < 10 ? "0" : ""}${rem}`;
  };

  const displayDuration = totalDuration || duration || 0;
  const progressPercent =
    displayDuration > 0 ? Math.min((currentTime / displayDuration) * 100, 100) : 0;

  return (
    <div className="flex items-center gap-3 w-56 sm:w-64 max-w-full py-0.5">
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onLoadedMetadata={handleLoadedMetadata}
        onTimeUpdate={handleTimeUpdate}
        onEnded={handleEnded}
      />

      <button
        type="button"
        onClick={togglePlay}
        className={`size-9 rounded-full flex items-center justify-center shrink-0 transition cursor-pointer ${
          isMine
            ? "bg-white/20 hover:bg-white/30 text-white"
            : "bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-400"
        }`}
        title={isPlaying ? "Pause" : "Play"}
      >
        {isPlaying ? (
          <PauseIcon className="size-4 fill-current" />
        ) : (
          <PlayIcon className="size-4 fill-current ml-0.5" />
        )}
      </button>

      <div className="flex-1 flex flex-col gap-1.5 min-w-0">
        <div
          onClick={handleSeek}
          className={`h-1.5 w-full rounded-full overflow-hidden cursor-pointer ${
            isMine ? "bg-cyan-900/60" : "bg-slate-700"
          }`}
        >
          <div
            className={`h-full rounded-full transition-all duration-100 ${ isMine ? "bg-white" : "bg-cyan-400" }`} style={{ width: `${progressPercent}%` }}
          />
        </div>

        <div
          className={`flex items-center justify-between text-[11px] leading-none font-mono ${
            isMine ? "text-cyan-100/90" : "text-slate-400"
          }`}
        >
          <span>{formatTime(isPlaying || currentTime > 0 ? currentTime : displayDuration)}</span>
          <span>Voice</span>
        </div>
      </div>
    </div>
  );
}

export default VoiceMessagePlayer;