import { useEffect, useState } from "react";
import { DownloadIcon, XIcon, ZoomInIcon, ZoomOutIcon } from "lucide-react";
import { useChatStore } from "../store/useChatStore";

function ImageLightbox() {
  const { lightboxImage, setLightboxImage } = useChatStore();
  const [isZoomed, setIsZoomed] = useState(false);

  useEffect(() => {
    setIsZoomed(false);
    if (!lightboxImage) return;

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setLightboxImage(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [lightboxImage, setLightboxImage]);

  if (!lightboxImage) return null;

  return (
    <div
      onClick={() => setLightboxImage(null)}
      className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4"
    >
      {/* TOP TOOLBAR */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="absolute top-4 right-4 flex items-center gap-2 z-10"
      >
        <button
          type="button"
          onClick={() => setIsZoomed((prev) => !prev)}
          title={isZoomed ? "Zoom out" : "Zoom in"}
          className="p-2.5 rounded-full bg-slate-800/90 hover:bg-slate-700 text-slate-200 border border-slate-700 transition cursor-pointer"
        >
          {isZoomed ? <ZoomOutIcon className="size-5" /> : <ZoomInIcon className="size-5" />}
        </button>

        <a
          href={lightboxImage}
          download="chatify-image.jpg"
          target="_blank"
          rel="noopener noreferrer"
          title="Open / Download image"
          className="p-2.5 rounded-full bg-slate-800/90 hover:bg-slate-700 text-slate-200 border border-slate-700 transition"
        >
          <DownloadIcon className="size-5" />
        </a>

        <button
          type="button"
          onClick={() => setLightboxImage(null)}
          title="Close (Esc)"
          className="p-2.5 rounded-full bg-slate-800/90 hover:bg-red-500/20 hover:text-red-400 text-slate-200 border border-slate-700 transition cursor-pointer"
        >
          <XIcon className="size-5" />
        </button>
      </div>

      {/* FULL-RESOLUTION IMAGE */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-w-5xl max-h-[88vh] overflow-auto flex items-center justify-center rounded-xl"
      >
        <img
          src={lightboxImage}
          alt="Full resolution attachment"
          onClick={() => setIsZoomed((prev) => !prev)}
          className={`rounded-xl object-contain transition-transform duration-200 select-none ${
            isZoomed
              ? "scale-150 cursor-zoom-out"
              : "max-h-[85vh] w-auto cursor-zoom-in"
          }`}
        />
      </div>
    </div>
  );
}

export default ImageLightbox;