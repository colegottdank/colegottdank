"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import type { Video } from "@/lib/api-client";

interface Viewing {
  history: Video[];
  recording: boolean;
  setRecording: (record: boolean) => void;
  remember: (v: Video) => void;
  forget: (id?: number) => void;
  mutedCreators: string[];
  toggleCreator: (username: string) => void;
}

const Context = createContext<Viewing | null>(null);

// Deliberately memory-only. Don't expose a previous session's viewing activity
// on a shared browser or imply this clears server-side view counts.
export function ViewingProvider({ children }: { children: ReactNode }) {
  const [history, setHistory] = useState<Video[]>([]);
  const [recording, setRecording] = useState(true);
  const [mutedCreators, setMutedCreators] = useState<string[]>([]);
  const remember = useCallback((video: Video) => {
    if (recording && video.status === "live") {
      setHistory(list => [video, ...list.filter(v => v.id !== video.id)].slice(0, 50));
    }
  }, [recording]);
  const forget = (id?: number) => setHistory(list => id ? list.filter(v => v.id !== id) : []);
  const toggleCreator = (name: string) => setMutedCreators(list =>
    list.includes(name) ? list.filter(n => n !== name) : [...list, name]
  );
  return (
    <Context.Provider value={{ history, recording, setRecording, remember, forget, mutedCreators, toggleCreator }}>
      {children}
    </Context.Provider>
  );
}

export function useViewing() {
  const value = useContext(Context);
  if (!value) throw new Error("Missing ViewingProvider");
  return value;
}
