"use client";

import { X } from "lucide-react";
import { useViewing } from "./ViewingContext";

export function PrivacySettingsModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { recording, setRecording, mutedCreators, toggleCreator } = useViewing();
  if (!isOpen) return null;
  return (
    <div className="absolute inset-0 bg-[#111] text-white z-50 overflow-auto animate-in slide-in-from-bottom">
      <div className="flex gap-3 p-4 border-b border-white/10">
        <button aria-label="Close settings" onClick={onClose}><X /></button>
        <h2 className="font-bold">Viewing settings</h2>
      </div>
      <div className="p-4 space-y-4 text-sm">
        <label className="flex items-center justify-between font-semibold">
          Keep watch history
          <input className="size-5 accent-[#fe2c55]" type="checkbox" checked={recording} onChange={e=>setRecording(e.target.checked)} />
        </label>
        <p className="text-white/60">This controls the history list on this page. Views still count toward the feed.</p>
        <h3 className="font-bold border-t border-white/10 pt-4">Hidden from your feeds</h3>
        {!mutedCreators.length && <p className="text-white/60">No hidden creators.</p>}
        {mutedCreators.map(name => (
          <div key={name} className="flex gap-2 justify-between">
            <span className="truncate">@{name}</span>
            <button className="text-[#ff6480]" onClick={() => toggleCreator(name)}>Show</button>
          </div>
        ))}
        <p className="text-white/60">These settings and your history reset on reload.</p>
      </div>
    </div>
  );
}
