"use client";

import { X, Play } from "lucide-react";
import { useViewing } from "./ViewingContext";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onPlay: (video: import("@/lib/api-client").Video) => void;
}

export function WatchHistoryModal({ isOpen, onClose, onPlay }: Props) {
  const { history, forget, recording } = useViewing();
  if (!isOpen) return null;
  return (
    <div className="absolute inset-0 z-50 flex flex-col bg-[#111] text-white animate-in slide-in-from-bottom">
      <div className="flex items-center gap-3 p-4 border-b border-white/10">
        <button aria-label="Close history" onClick={onClose}><X /></button>
        <h2 className="font-semibold">Watch history</h2>
        {!!history.length && <button className="ml-auto text-sm text-[#ff6480]" onClick={() => forget()}>Clear all</button>}
      </div>
      <div className="overflow-auto p-4">
        <p className="text-sm text-white/60 mb-3">{recording ? "Last 50 videos in this session." : "History is paused."}</p>
        {!history.length && <p className="text-sm">No videos in your history.</p>}
        {history.map(v => (
          <div key={v.id} className="flex items-center border-b border-white/10 py-2 gap-2">
            <button className="flex items-center gap-3 text-left min-w-0 flex-1" onClick={() => { onClose(); onPlay(v); }}>
              <span className="w-14 h-20 shrink-0 rounded bg-cover bg-center grid place-items-center bg-white/10"
                style={v.thumbUrl ? { backgroundImage: `url("${v.thumbUrl}")` } : undefined}><Play size={18} fill="white"/></span>
              <span className="min-w-0 text-sm"><strong className="block truncate">@{v.user.username}</strong>
                <span className="line-clamp-2 break-words text-white/70">{v.caption}</span></span>
            </button>
            <button aria-label="Remove from history" className="p-2" onClick={() => forget(v.id)}><X size={16}/></button>
          </div>
        ))}
      </div>
    </div>
  );
}
