"use client";

import { useState, useRef, useEffect } from "react";
import { Play, Volume2, VolumeX } from "lucide-react";

interface VideoPlayerProps {
  src: string;
  videoId: number;
  isActive: boolean;
  isPaused: boolean;
  covered?: boolean;
  muted: boolean;
  playbackRate?: number;
  loop?: boolean;
  /** Thumbnail shown before playback so swiping never flashes black. */
  poster?: string | null;
  /** Preload the full video (upcoming videos in the feed), not just metadata. */
  preloadAuto?: boolean;
  onTogglePause: () => void;
  onTimeUpdate?: (currentTime: number, duration: number) => void;
  onSeek?: (time: number) => void;
  onEnded?: () => void;
}

export function VideoPlayer({
  src,
  isActive,
  isPaused,
  covered = false,
  muted,
  playbackRate = 1,
  loop = true,
  poster,
  preloadAuto = false,
  onTogglePause,
  onTimeUpdate,
  onSeek,
  onEnded,
  onToggleMute
}: VideoPlayerProps & { onToggleMute?: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [showControls, setShowControls] = useState(false);
  const [wide, setWide] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    let cancelled = false;
    const sync = () => {
      if (!isActive || isPaused || document.hidden) {
        video.pause();
        if (!isActive) video.currentTime = 0;
      } else {
        video.play().catch(error => {
          if (!cancelled && error.name === "NotAllowedError") setBlocked(true);
        });
      }
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", sync);
    };
  }, [isActive, isPaused, src, attempt, muted]);

  // Handle playback rate changes
  useEffect(() => {
    const video = videoRef.current;
    if (video) {
      video.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  const updateProgress = (video: HTMLVideoElement) => {
    const total = Number.isFinite(video.duration) ? video.duration : 0;
    setDuration(total);
    setProgress(total ? 100 * video.currentTime / total : 0);
    onTimeUpdate?.(video.currentTime, total);
  };

  return (
    <div 
      className="relative w-full h-full bg-black overflow-hidden"
      onMouseEnter={() => setShowControls(true)}
      onMouseLeave={() => setShowControls(false)}
    >
      {poster && (
        <div aria-hidden className={`absolute inset-0 bg-center bg-cover blur-xl opacity-40 scale-110 ${wide ? "" : "portrait-backdrop"}`}
          style={{ backgroundImage: `url("${poster}")` }} />
      )}
      <video
        ref={videoRef}
        src={src}
        className={`relative w-full h-full cursor-pointer ${wide ? "object-contain" : "object-cover"}`}
        onLoadedMetadata={e => {
          const video = e.currentTarget;
          setWide(video.videoWidth > video.videoHeight * .8);
          updateProgress(video);
        }}
        onTimeUpdate={e => updateProgress(e.currentTarget)}
        onWaiting={() => setIsLoading(true)}
        onCanPlay={() => setIsLoading(false)}
        onPlaying={() => { setBlocked(false); setIsLoading(false); }}
        onError={() => { setHasError(true); setIsLoading(false); }}
        onEnded={isActive ? onEnded : undefined}
        loop={loop}
        playsInline
        muted={muted}
        onClick={e => {
          if (blocked && !isPaused) {
            e.stopPropagation();
            setAttempt(n => n + 1);
          } else onTogglePause();
        }}
        poster={poster || undefined}
        preload={isActive || preloadAuto ? "auto" : "metadata"}
        style={{ display: hasError ? 'none' : 'block' }}
      />
      
      {/* Play/Pause Overlay */}
      {(isPaused || blocked) && !covered && !hasError && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/30 pointer-events-none">
          <div className="w-16 h-16 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center">
            <Play className="w-8 h-8 text-white fill-white ml-1" />
          </div>
        </div>
      )}

      {duration > 0 && !hasError && (
        <input type="range" aria-label="Seek" min={0} max={100} step="0.1" value={progress}
          className={`seek ${showControls || isPaused ? "visible-handle" : ""}`}
          style={{ backgroundSize: `${progress}% 2px, 100% 2px` }}
          onClick={e => e.stopPropagation()}
          onChange={e => {
            const value = e.currentTarget.valueAsNumber;
            const time = duration * value / 100;
            if (videoRef.current) videoRef.current.currentTime = time;
            setProgress(value);
            onSeek?.(time);
          }} />
      )}
      {onToggleMute && (
        <button onClick={e => { e.stopPropagation(); onToggleMute(); }}
          aria-label={muted ? "Unmute" : "Mute"}
          className="absolute top-2 right-2 text-white z-20 p-2 drop-shadow-md">
          {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
        </button>
      )}

      {/* Loading State */}
      {isLoading && !blocked && !isPaused && isActive && (
        <div className="buffering absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-12 h-12 border-4 border-white/20 border-t-[#fe2c55] rounded-full animate-spin" />
        </div>
      )}

      {/* Error State */}
      {hasError && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/80">
          <div className="text-center">
            <div className="w-16 h-16 bg-white/10 rounded-full flex items-center justify-center mx-auto mb-3">
              <span className="text-white text-2xl">⚠️</span>
            </div>
            <p className="text-white text-sm">Failed to load video</p>
            <button 
              onClick={e => {
                e.stopPropagation();
                setAttempt(n => n + 1);
                setHasError(false);
                setIsLoading(true);
                videoRef.current?.load();
              }}
              className="mt-3 px-4 py-2 bg-[#fe2c55] text-white rounded-full text-sm font-medium"
            >
              Retry
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
