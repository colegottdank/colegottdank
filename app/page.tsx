"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { highlights } from "@/lib/highlights";
import { Volume2, VolumeX } from "lucide-react";
import { VideoPlayer } from "./components/VideoPlayer";
import { CommentsModal } from "./components/CommentsModal";
import { ProfileModal } from "./components/ProfileModal";
import { DiscoverModal } from "./components/DiscoverModal";
import { InboxModal } from "./components/InboxModal";
import { CreateModal } from "./components/CreateModal";
import { SoundPage } from "./components/SoundPage";
import { HashtagPage } from "./components/HashtagPage";
import { ToastContainer, toast } from "./components/Toast";
import { LongPressMenu } from "./components/LongPressMenu";
import { ReportModal } from "./components/ReportModal";
import { useViewing, ViewingProvider } from "./components/ViewingContext";
import { useAuth } from "./components/AuthContext";
import {
  feed as feedApi,
  videos as videosApi,
  users as usersApi,
  notifications as notifsApi,
  Video,
  shareUrl,
} from "@/lib/api-client";
import { getMutedPref, setMutedPref } from "@/lib/data";

/* ---------- TikTok icons (filled, like the real app) ---------- */

const iconShadow = "drop-shadow-[0_1px_3px_rgba(0,0,0,0.45)]";

const HeartIcon = ({ liked }: { liked: boolean }) => (
  <svg className={`w-[34px] h-[34px] ${iconShadow}`} viewBox="0 0 48 48" fill={liked ? "#fe2c55" : "#fff"}>
    <path d="M34.6 5.6c-4.6 0-8.5 2.9-10.6 6-2.1-3.1-6-6-10.6-6C6.6 5.6 1.5 11 1.5 18c0 10.3 10.4 16.4 20.4 24.9 1.2 1 2.9 1 4.1 0C36.1 34.4 46.5 28.3 46.5 18c0-7-5.1-12.4-11.9-12.4z"/>
  </svg>
);

const CommentIcon = () => (
  <svg className={`w-[34px] h-[34px] ${iconShadow}`} viewBox="0 0 48 48" fill="#fff">
    <path d="M24 4C12.4 4 3 12.3 3 22.5c0 5.6 2.8 10.6 7.3 14L8.7 43c-.3 1.1.8 2.1 1.9 1.6l8.4-3.6c1.6.3 3.3.5 5 .5 11.6 0 21-8.3 21-18.5S35.6 4 24 4z"/>
    <circle cx="14.5" cy="22.5" r="2.6" fill="rgba(22,24,35,0.55)"/>
    <circle cx="24" cy="22.5" r="2.6" fill="rgba(22,24,35,0.55)"/>
    <circle cx="33.5" cy="22.5" r="2.6" fill="rgba(22,24,35,0.55)"/>
  </svg>
);

const BookmarkIcon = ({ saved }: { saved: boolean }) => (
  <svg className={`w-[32px] h-[32px] ${iconShadow}`} viewBox="0 0 48 48" fill={saved ? "#ffc107" : "#fff"}>
    <path d="M12 4h24a3 3 0 0 1 3 3v36.1c0 1.2-1.4 2-2.4 1.2L24 35.6 11.4 44.3c-1 .7-2.4 0-2.4-1.2V7a3 3 0 0 1 3-3z"/>
  </svg>
);

const ShareArrowIcon = () => (
  <svg className={`w-[34px] h-[34px] ${iconShadow}`} viewBox="0 0 48 48" fill="#fff">
    <path d="M27.5 8.6c0-2 2.4-3 3.8-1.6l14.5 13.5c1 .9 1 2.5 0 3.4L31.3 37.4c-1.4 1.4-3.8.4-3.8-1.6v-6.4c-9 .1-15 2.6-19.9 8.4-.8.9-2.3.3-2.2-.9C6.6 25.4 13.9 17.6 27.5 15.5V8.6z"/>
  </svg>
);

const MusicNoteIcon = () => (
  <svg className="w-[13px] h-[13px] shrink-0" viewBox="0 0 24 24" fill="#fff">
    <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/>
  </svg>
);

/* Bottom nav icons */
const NavHomeIcon = ({ active }: { active: boolean }) => (
  <svg className="w-[26px] h-[26px]" viewBox="0 0 48 48" fill={active ? "#fff" : "none"} stroke={active ? "none" : "#7a7b82"} strokeWidth="3.4">
    <path d="M23 5.1a1.6 1.6 0 0 1 2 0l17.8 14.7c1.2 1 .5 2.9-1 2.9H38v17.8a2.5 2.5 0 0 1-2.5 2.5H29a1.5 1.5 0 0 1-1.5-1.5V31.6h-7v9.9A1.5 1.5 0 0 1 19 43h-6.5A2.5 2.5 0 0 1 10 40.5V22.7H6.2c-1.5 0-2.2-1.9-1-2.9L23 5.1z"/>
  </svg>
);

const NavDiscoverIcon = ({ active }: { active: boolean }) => (
  <svg className="w-[25px] h-[25px]" viewBox="0 0 48 48" fill="none" stroke={active ? "#fff" : "#7a7b82"} strokeWidth="4" strokeLinecap="round">
    <circle cx="21" cy="21" r="14"/>
    <path d="M31.5 31.5 42 42"/>
  </svg>
);

const NavInboxIcon = ({ active }: { active: boolean }) => (
  <svg className="w-[26px] h-[26px]" viewBox="0 0 48 48" fill={active ? "#fff" : "none"} stroke={active ? "none" : "#7a7b82"} strokeWidth="3.4">
    <path d="M9 6h30a4 4 0 0 1 4 4v21a4 4 0 0 1-4 4H27.2l-8.9 7.1c-1 .8-2.5.1-2.5-1.2V35H9a4 4 0 0 1-4-4V10a4 4 0 0 1 4-4z"/>
  </svg>
);

const NavProfileIcon = ({ active }: { active: boolean }) => (
  <svg className="w-[26px] h-[26px]" viewBox="0 0 48 48" fill={active ? "#fff" : "none"} stroke={active ? "none" : "#7a7b82"} strokeWidth="3.4">
    <circle cx="24" cy="14" r="9"/>
    <path d="M24 27c-9.4 0-17 6.4-17 14.3 0 .9.8 1.7 1.7 1.7h30.6c.9 0 1.7-.8 1.7-1.7C41 33.4 33.4 27 24 27z"/>
  </svg>
);

const VerifiedBadge = () => (
  <svg className="w-[14px] h-[14px] shrink-0" viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="12" fill="#20d5ec"/>
    <path d="M9.6 16.2 5.8 12.4l1.6-1.6 2.2 2.2 5.9-5.9 1.6 1.6z" fill="#fff"/>
  </svg>
);

/* ---------- helpers ---------- */

const formatNum = (n: number) => {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, "") + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1).replace(/\.0$/, "") + "K";
  return n.toString();
};

// Caption with clickable hashtags
const CaptionWithHashtags = ({ caption, onHashtagClick }: { caption: string; onHashtagClick: (tag: string) => void }) => {
  const parts = caption.split(/(#[\w]+)/g);
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith("#")) {
          return (
            <button
              key={i}
              onClick={(e) => { e.stopPropagation(); onHashtagClick(part); }}
              className="font-semibold hover:underline"
            >
              {part}
            </button>
          );
        }
        return <span key={i}>{part}</span>;
      })}
    </>
  );
};

function Caption({ caption, onHashtagClick }: {
  caption: string; onHashtagClick: (tag: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const toggle = () => setExpanded(v => !v);
  const [long, setLong] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || expanded) return;
    const observer = new ResizeObserver(() => setLong(el.scrollHeight > el.clientHeight + 1));
    observer.observe(el);
    return () => observer.disconnect();
  }, [caption, expanded]);
  return (
    <div className="caption text-[14px] leading-[1.35]" onClick={e => e.stopPropagation()}>
      <div ref={ref} className={expanded ? "max-h-[22dvh] overflow-y-auto overscroll-contain" : "line-clamp-2"}
        onClick={long ? toggle : undefined}>
        <CaptionWithHashtags caption={caption} onHashtagClick={onHashtagClick} />
      </div>
      {long && <button aria-expanded={expanded} className="font-semibold" onClick={toggle}>{expanded ? "less" : "more"}</button>}
    </div>
  );
}

interface FeedState {
  videos: Video[];
  cursor: number | null;
  hasMore: boolean;
  error?: boolean;
  loaded: boolean;
  loading: boolean;
}

const emptyFeed = (): FeedState => ({ videos: [], cursor: null, hasMore: true, loaded: false, loading: false });
const PAGE = 10;

function TikTokMobile({ framed, aboutOpen, onOpenAbout }: { framed: boolean; aboutOpen: boolean; onOpenAbout: () => void }) {
  const { user, modalOpen, requireAuth, sheet } = useAuth();

  const [requestedIndex, setCurrentIndex] = useState(0);
  const [activeTab, setActiveTab] = useState<"foryou" | "following">("foryou");
  const [activeNavTab, setActiveNavTab] = useState<"home" | "discover" | "inbox" | "me">("home");
  const [muted, setMuted] = useState(() => {
    try { return getMutedPref(); } catch { return true; }
  });
  const [isPaused, setIsPaused] = useState<Record<number, boolean>>({});
  const [showComments, setShowComments] = useState(false);
  const [commentsVideoId, setCommentsVideoId] = useState<number | null>(null);
  const [showProfile, setShowProfile] = useState<string | null>(null);
  const [showMe, setShowMe] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [shareVideoId, setShareVideoId] = useState<number | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showDiscover, setShowDiscover] = useState(false);
  const [showInbox, setShowInbox] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [showSoundPage, setShowSoundPage] = useState(false);
  const [currentSoundName, setCurrentSoundName] = useState<string>("");
  const [floatingHearts, setFloatingHearts] = useState<Array<{ id: number; x: number; y: number }>>([]);
  const [showLongPressMenu, setShowLongPressMenu] = useState(false);
  const [longPressVideo, setLongPressVideo] = useState<Video | null>(null);
  const [showReport, setShowReport] = useState(false);
  const [reportVideoId, setReportVideoId] = useState<number | null>(null);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [currentHashtag, setCurrentHashtag] = useState<string | null>(null);
  const [showHashtagPage, setShowHashtagPage] = useState(false);
  const [unreadNotifs, setUnreadNotifs] = useState(0);

  const [foryou, setForyou] = useState<FeedState>(emptyFeed);
  const [followingFeed, setFollowingFeed] = useState<FeedState>(emptyFeed);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const refreshStartY = useRef<number | null>(null);

  const lastTapRef = useRef<{ videoId: number; time: number; x: number; y: number } | null>(null);
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isLongPress = useRef(false);
  const hidden = useRef(new Set<number>());
  const viewedRef = useRef<Set<number>>(new Set());

  const activeFeed = activeTab === "foryou" ? foryou : followingFeed;
  const covered = aboutOpen || modalOpen || showDiscover || showInbox || showMe || !!showProfile ||
    showCreate || showSoundPage || showHashtagPage ||
    showLongPressMenu || showReport || showShare || showComments;
  const { remember, mutedCreators } = useViewing();
  const videos = useMemo(() => activeFeed.videos.filter(v => !mutedCreators.includes(v.user.username)),
    [activeFeed.videos, mutedCreators]);
  const currentIndex = Math.max(0, Math.min(requestedIndex, videos.length - 1));
  const currentVideo = videos[currentIndex];

  useEffect(() => {
    try { setMutedPref(muted); } catch { /* Device storage is optional. */ }
  }, [muted]);

  /* ---------- feed loading ---------- */

  const loadForYou = useCallback(async (reset: boolean) => {
    setForyou((s) => (s.loading ? s : { ...s, loading: true }));
    try {
      const params = new URLSearchParams(window.location.search);
      const pinnedId = reset ? Number(params.get("v")) || null : null;
      let pinned: Video | null = null;
      if (pinnedId) {
        try { pinned = (await videosApi.get(pinnedId)).video; } catch { /* not found / not live */ }
      }
      const cursor = reset ? null : foryou.cursor;
      const { videos: page, nextCursor } = await feedApi.get({ tab: "foryou", cursor, limit: PAGE });
      setForyou((s) => {
        const base = reset ? [] : s.videos;
        const seen = new Set(base.map((v) => v.id));
        const merged = [...base];
        if (pinned && !seen.has(pinned.id)) { merged.unshift(pinned); seen.add(pinned.id); }
        for (const v of page) if (!seen.has(v.id) && !hidden.current.has(v.id)) { merged.push(v); seen.add(v.id); }
        return { videos: merged, cursor: nextCursor, hasMore: nextCursor != null, loaded: true, loading: false };
      });
    } catch {
      setForyou((s) => ({ ...s, loaded: true, loading: false, hasMore: false, error: true }));
    }
  }, [foryou.cursor]);

  const loadFollowing = useCallback(async (reset: boolean) => {
    if (!user) return;
    setFollowingFeed((s) => (s.loading ? s : { ...s, loading: true }));
    try {
      const cursor = reset ? null : followingFeed.cursor;
      const { videos: page, nextCursor } = await feedApi.get({ tab: "following", cursor, limit: PAGE });
      setFollowingFeed((s) => {
        const base = reset ? [] : s.videos;
        const seen = new Set(base.map((v) => v.id));
        const merged = [...base];
        for (const v of page) if (!seen.has(v.id) && !hidden.current.has(v.id)) { merged.push(v); seen.add(v.id); }
        return { videos: merged, cursor: nextCursor, hasMore: nextCursor != null, loaded: true, loading: false };
      });
    } catch {
      setFollowingFeed((s) => ({ ...s, loaded: true, loading: false, hasMore: false, error: true }));
    }
  }, [followingFeed.cursor, user]);

  // Initial For You load (once).
  const didInit = useRef(false);
  useEffect(() => {
    if (didInit.current) return;
    didInit.current = true;
    try {
      const ids = JSON.parse(sessionStorage.getItem("hiddenVideos") ?? "[]");
      if (Array.isArray(ids)) hidden.current = new Set(ids.filter(Number.isInteger));
    } catch { /* Storage may be unavailable in private browsing. */ }
    loadForYou(true);
  }, [loadForYou]);

  // Load the selected tab on demand. Hidden clips can leave too few rows to scroll.
  useEffect(() => {
    if (activeFeed.loading || (activeTab === "following" && !user)) return;
    const initial = activeTab === "following" && !activeFeed.loaded;
    const nearEnd = activeFeed.loaded && activeFeed.hasMore && videos.length <= currentIndex + 2;
    if (!initial && !nearEnd) return;
    const load = activeTab === "foryou" ? loadForYou : loadFollowing;
    const timer = setTimeout(() => load(initial), 0);
    return () => clearTimeout(timer);
  }, [activeFeed, activeTab, user, currentIndex, videos.length, loadForYou, loadFollowing]);

  const hideVideo = (id: number) => {
    hidden.current.add(id);
    try { sessionStorage.setItem("hiddenVideos", JSON.stringify([...hidden.current])); }
    catch { /* In-memory hiding still works. */ }
    const remove = (feed: FeedState) => ({ ...feed, videos: feed.videos.filter(v => v.id !== id) });
    setForyou(remove);
    setFollowingFeed(remove);
    setCurrentIndex(Math.max(0, Math.min(currentIndex, videos.length - 2)));
  };

  // Notification unread count.
  const refreshUnread = useCallback(() => {
    if (!user) return;
    notifsApi.list().then((r) => setUnreadNotifs(r.unread)).catch(() => {});
  }, [user]);
  useEffect(() => { refreshUnread(); }, [refreshUnread]);

  /* ---------- optimistic video mutations ---------- */

  const mapVideo = useCallback((id: number, fn: (v: Video) => Video) => {
    const upd = (arr: Video[]) => arr.map((v) => (v.id === id ? fn(v) : v));
    setForyou((s) => ({ ...s, videos: upd(s.videos) }));
    setFollowingFeed((s) => ({ ...s, videos: upd(s.videos) }));
  }, []);

  const mapVideosByUser = useCallback((username: string, fn: (v: Video) => Video) => {
    const upd = (arr: Video[]) => arr.map((v) => (v.user.username === username ? fn(v) : v));
    setForyou((s) => ({ ...s, videos: upd(s.videos) }));
    setFollowingFeed((s) => ({ ...s, videos: upd(s.videos) }));
  }, []);

  const findVideo = useCallback(
    (id: number) => foryou.videos.find((v) => v.id === id) || followingFeed.videos.find((v) => v.id === id),
    [foryou.videos, followingFeed.videos]
  );

  // Sign-in can happen midway through a guest page. Hydrate each visible
  // clip once without losing scroll position or replacing newer optimistic state.
  useEffect(() => {
    if (!user || !currentVideo || currentVideo.me) return;
    let active = true;
    videosApi.get(currentVideo.id).then(({ video }) => {
      if (active && video.me) mapVideo(video.id, v => v.me ? v : video);
    }).catch(() => {});
    return () => { active = false; };
  }, [user, currentVideo, mapVideo]);

  /* ---------- view counting (once per video per session) ---------- */
  useEffect(() => {
    const v = videos[currentIndex];
    if (v && !covered && !viewedRef.current.has(v.id)) {
      viewedRef.current.add(v.id);
      videosApi.view(v.id);
    }
  }, [currentIndex, videos, covered]);

  // Re-align the visible row when a creator is hidden or restored.
  useEffect(() => {
    const feed = scrollContainerRef.current;
    if (!feed) return;
    feed.scrollTo({ top: currentIndex * feed.clientHeight, behavior: "instant" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mutedCreators]);

  useEffect(() => {
    const v = videos[currentIndex];
    if (!v || !user || covered) return;
    const timer = setTimeout(() => remember(v), 800);
    return () => clearTimeout(timer);
  }, [currentIndex, videos, user, covered, remember]);

  const scrollToVideo = (index: number) => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: index * scrollContainerRef.current.clientHeight, behavior: "auto" });
      setCurrentIndex(index);
    }
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen().catch(() => {});
  };

  /* ---------- double-tap to like ---------- */
  const handleVideoTap = (e: React.MouseEvent, videoId: number) => {
    if (isLongPress.current) return;
    const currentTime = e.timeStamp;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (lastTapRef.current?.videoId === videoId && currentTime - lastTapRef.current.time < 300) {
      const distance = Math.sqrt(Math.pow(x - lastTapRef.current.x, 2) + Math.pow(y - lastTapRef.current.y, 2));
      if (distance < 50) {
        const heartId = currentTime;
        setFloatingHearts((prev) => [...prev, { id: heartId, x, y }]);
        const v = findVideo(videoId);
        if (v && !v.me?.liked) handleLike(videoId);
        setTimeout(() => setFloatingHearts((prev) => prev.filter((h) => h.id !== heartId)), 800);
      }
      lastTapRef.current = null;
    } else {
      lastTapRef.current = { videoId, time: currentTime, x, y };
    }
  };

  /* ---------- long press ---------- */
  const longPressStartPos = useRef<{ x: number; y: number } | null>(null);
  const handleLongPressStart = (video: Video, e?: React.TouchEvent | React.MouseEvent) => {
    isLongPress.current = false;
    if (e?.target instanceof Element && e.target.closest("button, input, .caption")) return;
    if (longPressTimer.current) clearTimeout(longPressTimer.current);
    if (e) {
      if ("touches" in e) longPressStartPos.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      else longPressStartPos.current = { x: (e as React.MouseEvent).clientX, y: (e as React.MouseEvent).clientY };
    }
    longPressTimer.current = setTimeout(() => {
      isLongPress.current = true;
      setLongPressVideo(video);
      setShowLongPressMenu(true);
    }, 500);
  };
  useEffect(() => () => { if (longPressTimer.current) clearTimeout(longPressTimer.current); }, []);
  const handleLongPressEnd = () => {
    if (longPressTimer.current) { clearTimeout(longPressTimer.current); longPressTimer.current = null; }
    longPressStartPos.current = null;
  };
  const handleLongPressMove = (e: React.TouchEvent | React.MouseEvent) => {
    if (longPressStartPos.current && longPressTimer.current) {
      let currentX: number, currentY: number;
      if ("touches" in e) { currentX = e.touches[0].clientX; currentY = e.touches[0].clientY; }
      else { currentX = (e as React.MouseEvent).clientX; currentY = (e as React.MouseEvent).clientY; }
      const distance = Math.sqrt(Math.pow(currentX - longPressStartPos.current.x, 2) + Math.pow(currentY - longPressStartPos.current.y, 2));
      if (distance > 10) handleLongPressEnd();
    }
  };
  const handleContextMenu = (e: React.MouseEvent) => { e.preventDefault(); return false; };

  /* ---------- scroll → index ---------- */
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const handleScroll = () => {
      if (!container.clientHeight) return;
      const scrollTop = container.scrollTop;
      const containerHeight = container.clientHeight;
      const newIndex = Math.round(scrollTop / containerHeight);
      if (newIndex !== currentIndex && newIndex >= 0 && newIndex < videos.length) setCurrentIndex(newIndex);
    };
    container.addEventListener("scroll", handleScroll, { passive: true });
    return () => container.removeEventListener("scroll", handleScroll);
  }, [currentIndex, videos, activeTab]);

  const handleVideoEnded = () => {
    if (!covered && currentIndex < videos.length - 1) scrollToVideo(currentIndex + 1);
  };

  /* ---------- pull-to-refresh (real refetch of page 1) ---------- */
  const handleTouchStart = (e: React.TouchEvent) => {
    const container = scrollContainerRef.current;
    if (container && container.scrollTop === 0) refreshStartY.current = e.touches[0].clientY;
  };
  const handleTouchMove = (e: React.TouchEvent) => {
    if (refreshStartY.current !== null) {
      const diff = e.touches[0].clientY - refreshStartY.current;
      if (diff > 100 && !isRefreshing && !activeFeed.loading) {
        setIsRefreshing(true);
        refreshStartY.current = null;
        const p = activeTab === "foryou" ? loadForYou(true) : loadFollowing(true);
        Promise.resolve(p).finally(() => {
          setCurrentIndex(0);
          scrollContainerRef.current?.scrollTo({ top: 0, behavior: "instant" });
          setIsRefreshing(false);
        });
      }
    }
  };
  const handleTouchEnd = () => { refreshStartY.current = null; };

  /* ---------- engagement handlers (API + optimistic) ---------- */
  const handleLike = (videoId: number) => {
    if (!requireAuth()) return;
    const v = findVideo(videoId);
    if (!v) return;
    navigator.vibrate?.(10);
    const wasLiked = !!v.me?.liked;
    mapVideo(videoId, (x) => ({
      ...x,
      me: { liked: !wasLiked, saved: !!x.me?.saved, following: !!x.me?.following },
      likes: x.likes + (wasLiked ? -1 : 1),
    }));
    const call = wasLiked ? videosApi.unlike(videoId) : videosApi.like(videoId);
    call
      .then((r) => mapVideo(videoId, (x) => ({ ...x, likes: r.likes })))
      .catch(() => {
        mapVideo(videoId, (x) => ({
          ...x,
          me: { liked: wasLiked, saved: !!x.me?.saved, following: !!x.me?.following },
          likes: x.likes + (wasLiked ? 1 : -1),
        }));
        toast.error("Couldn't update like");
      });
  };

  const handleSave = (videoId: number) => {
    if (!requireAuth()) return;
    const v = findVideo(videoId);
    if (!v) return;
    navigator.vibrate?.(10);
    const wasSaved = !!v.me?.saved;
    mapVideo(videoId, (x) => ({
      ...x,
      me: { liked: !!x.me?.liked, saved: !wasSaved, following: !!x.me?.following },
      saves: x.saves + (wasSaved ? -1 : 1),
    }));
    const call = wasSaved ? videosApi.unsave(videoId) : videosApi.save(videoId);
    call
      .then((r) => mapVideo(videoId, (x) => ({ ...x, saves: r.saves })))
      .catch(() => {
        mapVideo(videoId, (x) => ({
          ...x,
          me: { liked: !!x.me?.liked, saved: wasSaved, following: !!x.me?.following },
          saves: x.saves + (wasSaved ? 1 : -1),
        }));
        toast.error("Couldn't update save");
      });
  };

  const syncFollow = (username: string, following: boolean) => {
    mapVideosByUser(username, x => ({
      ...x, me: { liked: !!x.me?.liked, saved: !!x.me?.saved, following },
    }));
    if (activeTab === "following" && !following) {
      setFollowingFeed(feed => ({ ...feed, videos: feed.videos.filter(v => v.user.username !== username) }));
      setCurrentIndex(0);
      scrollContainerRef.current?.scrollTo({ top: 0, behavior: "instant" });
    } else setFollowingFeed(emptyFeed());
  };

  const handleQuickFollow = (username: string) => {
    if (!requireAuth() || user?.username === username) return;
    const v = foryou.videos.find((x) => x.user.username === username) || followingFeed.videos.find((x) => x.user.username === username);
    const wasFollowing = !!v?.me?.following;
    mapVideosByUser(username, (x) => ({
      ...x,
      me: { liked: !!x.me?.liked, saved: !!x.me?.saved, following: !wasFollowing },
    }));
    const call = wasFollowing ? usersApi.unfollow(username) : usersApi.follow(username);
    call
      .then(() => { syncFollow(username, !wasFollowing); toast.success(wasFollowing ? `Unfollowed @${username}` : `Following @${username}`); })
      .catch(() => {
        mapVideosByUser(username, (x) => ({
          ...x,
          me: { liked: !!x.me?.liked, saved: !!x.me?.saved, following: wasFollowing },
        }));
        toast.error("Couldn't update follow");
      });
  };

  /* ---------- share (real URLs) ---------- */
  const handleShare = async (platform: string, videoId?: number) => {
    const vid = videoId ? findVideo(videoId) : currentVideo;
    if (!vid) return;
    const url = shareUrl(vid.id);
    const text = `Check out this video by @${vid.user.username}!`;
    switch (platform) {
      case "copy":
      case "instagram":
        try { await navigator.clipboard.writeText(url); }
        catch { toast.error("Couldn’t copy the link"); return; }
        if (platform === "instagram") toast.info("Link copied — paste it in Instagram to share");
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2000);
        break;
      case "twitter":
        window.open(`https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`, "_blank");
        break;
      case "facebook":
        window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`, "_blank");
        break;
      case "whatsapp":
        window.open(`https://wa.me/?text=${encodeURIComponent(text + " " + url)}`, "_blank");
        break;
      case "telegram":
        window.open(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`, "_blank");
        break;
    }
  };

  /* ---------- nav gates ---------- */
  // The three root-tab overlays are mutually exclusive: switching one closes the others,
  // tapping the active tab drops back to the feed (Home).
  const closeRootOverlays = () => { setShowDiscover(false); setShowInbox(false); setShowMe(false); };
  const goHome = () => {
    closeRootOverlays();
    if (activeNavTab !== "home") { setActiveNavTab("home"); return; }
    setActiveNavTab("home");
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: "instant" });
    setCurrentIndex(0);
  };
  const [selectedSound, setSelectedSound] = useState("");
  const openCreate = (sound = "") => {
    const start = () => { setSelectedSound(sound); setShowCreate(true); };
    if (requireAuth(start)) start();
  };
  const openDiscover = () => {
    if (activeNavTab === "discover") { goHome(); return; }
    setShowInbox(false); setShowMe(false);
    setActiveNavTab("discover");
    setShowDiscover(true);
  };
  const openInbox = () => {
    if (activeNavTab === "inbox") { goHome(); return; }
    const show = () => {
      setShowDiscover(false); setShowMe(false);
      setActiveNavTab("inbox");
      setShowInbox(true);
    };
    if (requireAuth(show)) show();
  };
  const openMe = () => {
    if (activeNavTab === "me") { goHome(); return; }
    const show = () => {
      setShowDiscover(false); setShowInbox(false);
      setActiveNavTab("me");
      setShowMe(true);
    };
    if (requireAuth(show)) show();
  };

  /* ---------- keyboard shortcuts ---------- */
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !modalOpen && !aboutOpen && !e.defaultPrevented) {
        if (showReport) setShowReport(false);
        else if (showLongPressMenu) setShowLongPressMenu(false);
        else if (showShare) setShowShare(false);
        else if (showComments) setShowComments(false);
        else if (showProfile) setShowProfile(null);
        else if (showHashtagPage) setShowHashtagPage(false);
        else if (showSoundPage) setShowSoundPage(false);
        else if (showCreate) return; // Upload owns its close button while posting.
        else if (activeNavTab !== "home") goHome();
        return;
      }
      if (covered || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey ||
          (e.target instanceof HTMLElement && (e.target.isContentEditable ||
            e.target.closest("input, textarea, select, a, .portfolio") ||
            (e.key === " " && e.target.closest("button"))))) return;
      if (!currentVideo) return;
      switch (e.key.toLowerCase()) {
        case " ":
          e.preventDefault();
          setIsPaused((prev) => ({ ...prev, [currentVideo.id]: !prev[currentVideo.id] }));
          break;
        case "arrowup":
          e.preventDefault();
          if (currentIndex > 0) scrollToVideo(currentIndex - 1);
          break;
        case "arrowdown":
          e.preventDefault();
          if (currentIndex < videos.length - 1) scrollToVideo(currentIndex + 1);
          break;
        case "l": handleLike(currentVideo.id); break;
        case "m": setMuted((m) => !m); break;
        case "s": handleSave(currentVideo.id); break;
        case "c": setCommentsVideoId(currentVideo.id); setShowComments(true); break;
        case "f": toggleFullscreen(); break;
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  });

  const commentsVideo = commentsVideoId ? findVideo(commentsVideoId) : null;

  /* ---------- the screen (identical for framed + full-viewport) ---------- */
  const screen = (
    <div inert={modalOpen} className="relative w-full h-full flex flex-col bg-black">
      {/* ---- Feed area ---- */}
      <div className="relative flex-1 overflow-hidden">
        {activeTab === "following" && !user ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-8">
            <p className="text-white font-semibold mb-2">Log in to see who you follow</p>
            <button onClick={() => requireAuth()} className="mt-2 px-6 py-2.5 bg-[#fe2c55] text-white rounded-md font-semibold text-sm">
              Log in
            </button>
          </div>
        ) : !activeFeed.loaded ? (
          <div className="h-full flex items-center justify-center">
            <div className="w-9 h-9 border-[3px] border-white/20 border-t-white rounded-full animate-spin" />
          </div>
        ) : activeFeed.error && !videos.length ? (
          <div className="h-full grid place-content-center text-center text-white gap-4" role="alert">
            <p>Couldn’t load the feed.</p>
            <button disabled={activeFeed.loading} onClick={() => activeTab === "foryou" ? loadForYou(true) : loadFollowing(true)}
              className="font-semibold underline underline-offset-4">{activeFeed.loading ? "Loading…" : "Try again"}</button>
          </div>
        ) : videos.length === 0 && activeTab === "following" ? (
          <div className="h-full grid place-content-center px-6 gap-3 text-center text-white">
            <p>Follow creators to see their videos here.</p>
            <button onClick={openDiscover} className="text-[#ff6480] font-semibold">Find creators</button>
          </div>
        ) : videos.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-8">
            <div className="w-16 h-16 rounded-full bg-white/10 flex items-center justify-center mb-4">
              <MusicNoteIcon />
            </div>
            <p className="text-white font-semibold mb-1">No videos yet</p>
            <p className="text-white/50 text-sm mb-5">Check back soon.</p>
            <button onClick={() => openCreate()} className="px-6 py-2.5 bg-[#fe2c55] text-white rounded-md font-semibold text-sm">
              Upload a video
            </button>
          </div>
        ) : (
          <div
            ref={scrollContainerRef}
            aria-label="Video feed" role="region" className="feed h-full overflow-y-auto overscroll-contain snap-y snap-mandatory motion-safe:scroll-smooth"
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
          >
            {videos.map((video, index) => {
              // Perf: with 200+ videos loaded, mounting a <video> per row
              // makes swiping progressively janky. Only rows within the
              // window render a real player; the rest are poster placeholders
              // of identical height so snap-scroll and index math don't change.
              const highlight = highlights[video.url.replace(/^\/api\/media\//, "")];
              const inWindow = Math.abs(index - currentIndex) <= 3;
              return (
              <div
                key={video.id}
                className="h-full w-full snap-start snap-always relative" inert={index !== currentIndex || covered}
                onClick={(e) => handleVideoTap(e, video.id)}
                onMouseDown={(e) => handleLongPressStart(video, e)}
                onMouseUp={handleLongPressEnd}
                onMouseLeave={handleLongPressEnd}
                onMouseMove={handleLongPressMove}
                onTouchStart={(e) => handleLongPressStart(video, e)}
                onTouchEnd={handleLongPressEnd}
                onTouchCancel={handleLongPressEnd}
                onTouchMove={handleLongPressMove}
                onContextMenu={handleContextMenu}
              >
                {inWindow ? (
                  <VideoPlayer
                    src={video.url}
                    videoId={video.id}
                    isActive={index === currentIndex}
                    covered={covered}
                    isPaused={covered || !!isPaused[video.id]}
                    muted={muted}
                    playbackRate={playbackRate}
                    loop={index === videos.length - 1}
                    poster={video.thumbUrl}
                    preloadAuto={index > currentIndex && index <= currentIndex + 2}
                    onTogglePause={() => setIsPaused((prev) => ({ ...prev, [video.id]: !prev[video.id] }))}
                    onEnded={handleVideoEnded}
                  />
                ) : (
                  <div className="w-full h-full bg-black">
                    {video.thumbUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={video.thumbUrl} alt="" loading="lazy" className="w-full h-full object-cover" />
                    )}
                  </div>
                )}

                {/* Legibility scrims */}
                <div className="absolute top-0 inset-x-0 h-[125px] bg-gradient-to-b from-black/65 via-black/30 to-transparent pointer-events-none" />
                <div className="absolute bottom-0 inset-x-0 h-[185px] bg-gradient-to-t from-black/80 via-black/35 to-transparent pointer-events-none" />

                {highlight && index === currentIndex && activeTab === "foryou" && (
                  <div className="clip-title" hidden={covered} style={{ animationPlayState: covered || isPaused[video.id] ? "paused" : "running" }}>
                    {highlight[1]}
                  </div>
                )}

                {/* Floating hearts for double-tap like */}
                {index === currentIndex && floatingHearts.map((heart) => (
                  <div
                    key={heart.id}
                    className="absolute pointer-events-none"
                    style={{ left: heart.x - 25, top: heart.y - 25, animation: "floatUp 0.8s ease-out forwards" }}
                  >
                    <svg width="50" height="50" viewBox="0 0 48 48" fill="#fe2c55">
                      <path d="M34.6 5.6c-4.6 0-8.5 2.9-10.6 6-2.1-3.1-6-6-10.6-6C6.6 5.6 1.5 11 1.5 18c0 10.3 10.4 16.4 20.4 24.9 1.2 1 2.9 1 4.1 0C36.1 34.4 46.5 28.3 46.5 18c0-7-5.1-12.4-11.9-12.4z"/>
                    </svg>
                  </div>
                ))}

                {/* Right action rail */}
                <div className="actions absolute right-[8px] bottom-[14px] flex flex-col items-center gap-[14px] z-20">
                  <div className="relative mb-[6px]">
                    <button
                      onClick={(e) => { e.stopPropagation(); setShowProfile(video.user.username); }}
                      className="block active:scale-95 transition"
                    >
                      <img
                        src={video.user.avatarUrl}
                        alt={`@${video.user.username}`}
                        className="w-[46px] h-[46px] rounded-full border-[1.5px] border-white bg-gray-700 object-cover"
                      />
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); handleQuickFollow(video.user.username); }}
                      hidden={video.user.id === user?.id} aria-label={video.me?.following ? "Unfollow" : "Follow"}
                      className={`absolute -bottom-[8px] left-1/2 -translate-x-1/2 w-[19px] h-[19px] rounded-full flex items-center justify-center active:scale-90 transition ${
                        video.me?.following ? "bg-white" : "bg-[#fe2c55]"
                      }`}
                    >
                      <span className={`text-[12px] font-bold leading-none mt-[-1px] ${video.me?.following ? "text-[#fe2c55]" : "text-white"}`}>
                        {video.me?.following ? "✓" : "+"}
                      </span>
                    </button>
                  </div>

                  <RailBtn action="Like" icon={<HeartIcon liked={!!video.me?.liked} />} label={formatNum(video.likes)} onClick={() => handleLike(video.id)} />
                  <RailBtn
                    action="Comments" icon={<CommentIcon />}
                    label={formatNum(video.comments)}
                    onClick={() => { setCommentsVideoId(video.id); setShowComments(true); }}
                  />
                  <RailBtn action="Save" icon={<BookmarkIcon saved={!!video.me?.saved} />} label={formatNum(video.saves)} onClick={() => handleSave(video.id)} />
                  <RailBtn
                    icon={<ShareArrowIcon />}
                    label="Share"
                    onClick={() => { setShareVideoId(video.id); setCopiedLink(false); setShowShare(true); }}
                  />

                  {/* Spinning sound disc */}
                  <button
                    onClick={(e) => { e.stopPropagation(); setCurrentSoundName(video.soundName); setShowSoundPage(true); }}
                    aria-label={video.soundName} className="disc mt-[6px] active:scale-95 transition"
                  >
                    <div
                      className="w-[42px] h-[42px] rounded-full animate-spin"
                      style={{ animationDuration: "6s", animationPlayState: index === currentIndex && !isPaused[video.id] && !covered ? "running" : "paused", background: "conic-gradient(from 45deg, #1b1b1d, #3a3a3e, #1b1b1d, #3a3a3e, #1b1b1d)" }}
                    >
                      <div className="w-full h-full rounded-full flex items-center justify-center">
                        <img src={video.user.avatarUrl} alt="" className="w-[20px] h-[20px] rounded-full object-cover" />
                      </div>
                    </div>
                  </button>
                </div>

                {/* Bottom-left info */}
                <div className="details absolute bottom-[14px] left-[12px] right-[68px] z-10 text-white">
                  <button
                    onClick={(e) => { e.stopPropagation(); setShowProfile(video.user.username); }}
                    className="flex max-w-full items-center gap-[5px] mb-[5px] active:scale-95 transition"
                  >
                    <span className="truncate font-bold text-[16px] drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)]">@{video.user.username}</span>
                    {video.user.verified && <VerifiedBadge />}
                  </button>
                  <Caption key={index === currentIndex ? "active" : "idle"} caption={video.caption}
                    onHashtagClick={(tag) => { setCurrentHashtag(tag); setShowHashtagPage(true); }} />
                  <button
                    onClick={(e) => { e.stopPropagation(); setCurrentSoundName(video.soundName); setShowSoundPage(true); }}
                    className="flex items-center gap-[6px] mt-[7px] max-w-full"
                  >
                    <MusicNoteIcon />
                    <span className="truncate text-[13px]">{video.soundName}</span>
                  </button>
                </div>
              </div>
              );
            })}
          </div>
        )}

        {/* Phone chrome — only in the desktop framed view */}
        {framed && (
          <>
            <div className="absolute top-[9px] left-1/2 -translate-x-1/2 w-[100px] h-[27px] bg-black rounded-full z-50" />
            <div className="absolute top-[13px] left-[26px] right-[20px] flex justify-between items-center text-white z-40 pointer-events-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.4)]">
              <span className="text-[14px] font-semibold tracking-wide">9:41</span>
              <div className="flex items-center gap-[5px]">
                <svg className="w-[17px] h-[11px]" viewBox="0 0 17 11" fill="#fff">
                  <rect x="0" y="7" width="3" height="4" rx="0.8"/>
                  <rect x="4.5" y="5" width="3" height="6" rx="0.8"/>
                  <rect x="9" y="2.5" width="3" height="8.5" rx="0.8"/>
                  <rect x="13.5" y="0" width="3" height="11" rx="0.8"/>
                </svg>
                <svg className="w-[15px] h-[11px]" viewBox="0 0 16 12" fill="#fff">
                  <path d="M8 2.4c2.6 0 5 .95 6.85 2.53a.6.6 0 0 0 .84-.06l.9-1.03a.6.6 0 0 0-.05-.85A12.4 12.4 0 0 0 8 0C4.85 0 1.97 1.13.46 2.99a.6.6 0 0 0-.05.85l.9 1.03a.6.6 0 0 0 .84.06A10.6 10.6 0 0 1 8 2.4zm0 4.1c1.42 0 2.73.5 3.76 1.33a.6.6 0 0 0 .82-.07l.92-1.05a.6.6 0 0 0-.06-.86A8.3 8.3 0 0 0 8 4.1c-2.05 0-3.93.68-5.44 1.75a.6.6 0 0 0-.06.86l.92 1.05a.6.6 0 0 0 .82.07A6.3 6.3 0 0 1 8 6.5zm2.3 3.35a.6.6 0 0 0-.05-.9A4.2 4.2 0 0 0 8 8.2c-.85 0-1.63.25-2.25.75a.6.6 0 0 0-.05.9l1.87 2a.6.6 0 0 0 .86 0l1.87-2z"/>
                </svg>
                <div className="flex items-center">
                  <div className="w-[22px] h-[11px] rounded-[3px] border border-white/60 p-[1.5px]">
                    <div className="h-full w-[75%] bg-white rounded-[1.5px]" />
                  </div>
                  <div className="w-[1.5px] h-[4px] bg-white/60 rounded-r ml-[1px]" />
                </div>
              </div>
            </div>
          </>
        )}

        <div className={`feed-header ${framed ? "framed" : ""}`}>
          {!framed && <button onClick={onOpenAbout} className="about-link">About Cole</button>}
          <div className="flex gap-4">
          {(["following", "foryou"] as const).map((tab) => (
            <button
              key={tab} aria-pressed={activeTab === tab}
              onClick={(e) => {
                e.stopPropagation();
                setActiveTab(tab);
                setCurrentIndex(0);
                scrollContainerRef.current?.scrollTo({ top: 0, behavior: "instant" });
              }}
              className="relative pb-[7px] active:scale-95 transition cursor-pointer drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)]"
            >
              <span className={`text-[16px] text-white ${activeTab === tab ? "font-bold" : "font-semibold opacity-80"}`}>
                {tab === "following" ? "Following" : "For You"}
              </span>
              {activeTab === tab && <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[30px] h-[3px] bg-white rounded-full" />}
            </button>
          ))}
          </div>
          {currentVideo && (
            <button className="sound-toggle" aria-label={muted ? "Unmute" : "Mute"} onClick={() => setMuted(m => !m)}>
              {muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
            </button>
          )}
        </div>

        {/* Pull-to-refresh spinner */}
        {isRefreshing && (
          <div className="absolute top-[80px] inset-x-0 flex justify-center z-40">
            <div className="w-7 h-7 border-[3px] border-white/25 border-t-white rounded-full animate-spin" />
          </div>
        )}

        {/* ---- Root-tab overlays: render above the feed but INSIDE this area, so the
                bottom nav (a sibling below) stays visible and tappable. ---- */}
        <DiscoverModal key={String(showDiscover)}
          isOpen={showDiscover}
          onClose={() => { setShowDiscover(false); setActiveNavTab("home"); }}
          onHashtagClick={(tag) => { setCurrentHashtag(tag); setShowHashtagPage(true); }}
          onSoundClick={(name) => { setCurrentSoundName(name); setShowSoundPage(true); }}
          onProfileClick={(username) => setShowProfile(username)}
        />

        <InboxModal
          isOpen={showInbox}
          onClose={() => { setShowInbox(false); setActiveNavTab("home"); refreshUnread(); }}
          onAllRead={() => setUnreadNotifs(0)}
        />

        {/* Me tab — the logged-in user's own profile, stays under the nav */}
        {showMe && user && (
          <div className="absolute inset-0 z-40 animate-tab-overlay">
            <ProfileModal
              username={user.username}
              isOpen={showMe}
              onClose={() => { setShowMe(false); setActiveNavTab("home"); }}
            />
          </div>
        )}
      </div>

      {/* ---- Bottom nav ---- */}
      <div
        className="bg-black border-t border-white/10 relative shrink-0"
        style={{ paddingBottom: framed ? 0 : "env(safe-area-inset-bottom, 0px)" }}
      >
        <div className="bottom-nav h-[64px] flex items-start justify-around pt-[7px] px-1">
          <NavBtn
            icon={<NavHomeIcon active={activeNavTab === "home"} />}
            label="Home"
            active={activeNavTab === "home"}
            onClick={goHome}
          />
          <NavBtn
            icon={<NavDiscoverIcon active={activeNavTab === "discover"} />}
            label="Discover"
            active={activeNavTab === "discover"}
            onClick={openDiscover}
          />
          {/* Everyone sees Create. Accounts without upload access get the upgrade gag. */}
          <button aria-label="Create" onClick={() => openCreate()} className="relative w-[46px] h-[30px] mt-[1px] active:scale-95 transition">
            <div className="absolute inset-y-0 left-0 right-[6px] rounded-[8px] bg-[#25f4ee]" />
            <div className="absolute inset-y-0 left-[6px] right-0 rounded-[8px] bg-[#fe2c55]" />
            <div className="absolute inset-y-0 left-[3px] right-[3px] rounded-[8px] bg-white flex items-center justify-center">
              <svg className="w-[16px] h-[16px]" viewBox="0 0 24 24" fill="#000">
                <path d="M13.5 3h-3v7.5H3v3h7.5V21h3v-7.5H21v-3h-7.5z"/>
              </svg>
            </div>
          </button>
          <NavBtn
            icon={
              <div className="relative">
                <NavInboxIcon active={activeNavTab === "inbox"} />
                {user && unreadNotifs > 0 && (
                  <span className="absolute -top-[3px] -right-[5px] min-w-[15px] h-[15px] px-[3px] rounded-full bg-[#fe2c55] text-white text-[9px] font-bold flex items-center justify-center">
                    {unreadNotifs > 99 ? "99+" : unreadNotifs}
                  </span>
                )}
              </div>
            }
            label="Inbox"
            active={activeNavTab === "inbox"}
            onClick={openInbox}
          />
          <NavBtn icon={<NavProfileIcon active={activeNavTab === "me"} />} label="Me" active={activeNavTab === "me"} onClick={openMe} />
        </div>
        {framed && <div className="absolute bottom-[5px] left-1/2 -translate-x-1/2 w-[110px] h-[4px] bg-white/70 rounded-full" />}
      </div>

      {/* ---- Modals (scoped to the screen) ---- */}
      <CommentsModal key={showComments ? commentsVideoId : null}
        videoId={commentsVideoId || 0}
        isOpen={showComments}
        onClose={() => { setShowComments(false); setCommentsVideoId(null); }}
        commentCount={commentsVideo?.comments || 0}
        videoOwnerId={commentsVideo?.user.id ?? null}
        onCountChange={(n) => { if (commentsVideoId) mapVideo(commentsVideoId, (x) => ({ ...x, comments: n })); }}
      />

      <ProfileModal key={showProfile} username={showProfile} onFollowChange={syncFollow} isOpen={!!showProfile} onClose={() => setShowProfile(null)} />

      {/* Share Modal */}
      {showShare && shareVideoId && (
        <div className="absolute inset-0 bg-black/80 z-50 flex items-end animate-in slide-in-from-bottom duration-300">
          <div className="w-full bg-[#1a1a1a] rounded-t-2xl p-4 max-h-full overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <span className="text-white font-semibold text-lg">Share to</span>
              <button aria-label="Close share" onClick={() => { setShowShare(false); setShareVideoId(null); }} className="text-white/60 hover:text-white">
                <span className="text-2xl">&times;</span>
              </button>
            </div>
            <div className="grid grid-cols-3 gap-4 mb-6">
              <button onClick={() => handleShare("twitter", shareVideoId)} className="flex flex-col items-center gap-2">
                <div className="w-14 h-14 rounded-full bg-[#1DA1F2] flex items-center justify-center">
                  <span className="text-white text-xl font-bold">𝕏</span>
                </div>
                <span className="text-white text-xs">Twitter</span>
              </button>
              <button onClick={() => handleShare("facebook", shareVideoId)} className="flex flex-col items-center gap-2">
                <div className="w-14 h-14 rounded-full bg-[#4267B2] flex items-center justify-center">
                  <span className="text-white text-xl font-bold">f</span>
                </div>
                <span className="text-white text-xs">Facebook</span>
              </button>
              <button onClick={() => handleShare("whatsapp", shareVideoId)} className="flex flex-col items-center gap-2">
                <div className="w-14 h-14 rounded-full bg-[#25D366] flex items-center justify-center">
                  <svg className="w-7 h-7 text-white" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                  </svg>
                </div>
                <span className="text-white text-xs">WhatsApp</span>
              </button>
              <button onClick={() => handleShare("telegram", shareVideoId)} className="flex flex-col items-center gap-2">
                <div className="w-14 h-14 rounded-full bg-[#0088cc] flex items-center justify-center">
                  <svg className="w-7 h-7 text-white" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/>
                  </svg>
                </div>
                <span className="text-white text-xs">Telegram</span>
              </button>
              <button onClick={() => handleShare("instagram", shareVideoId)} className="flex flex-col items-center gap-2">
                <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-yellow-400 via-red-500 to-purple-500 flex items-center justify-center">
                  <svg className="w-7 h-7 text-white" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
                  </svg>
                </div>
                <span className="text-white text-xs">Instagram</span>
              </button>
              <button onClick={() => handleShare("copy", shareVideoId)} className="flex flex-col items-center gap-2">
                <div className="w-14 h-14 rounded-full bg-white/20 flex items-center justify-center">
                  {copiedLink ? <span className="text-green-400 text-xl">✓</span> : <span className="text-white text-xl">🔗</span>}
                </div>
                <span className="text-white text-xs">{copiedLink ? "Copied!" : "Copy"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <CreateModal key={String(showCreate)} soundName={selectedSound} isOpen={showCreate} onClose={() => setShowCreate(false)} />

      <SoundPage key={currentSoundName}
        soundName={currentSoundName}
        isOpen={showSoundPage}
        onClose={() => { setShowSoundPage(false); setCurrentSoundName(""); }}
        onUseSound={() => openCreate(currentSoundName)}
      />

      <HashtagPage key={currentHashtag}
        hashtag={currentHashtag}
        isOpen={showHashtagPage}
        onClose={() => { setShowHashtagPage(false); setCurrentHashtag(null); }}
      />


      <LongPressMenu
        key={longPressVideo?.id}
        isOpen={showLongPressMenu}
        onClose={() => { setShowLongPressMenu(false); setLongPressVideo(null); }}
        video={longPressVideo}
        onLike={() => longPressVideo && handleLike(longPressVideo.id)}
        onSave={() => longPressVideo && handleSave(longPressVideo.id)}
        onShare={() => { if (longPressVideo) { setShareVideoId(longPressVideo.id); setCopiedLink(false); setShowShare(true); } }}
        onReport={() => { if (longPressVideo) { setReportVideoId(longPressVideo.id); setShowReport(true); } }}
        onHide={() => longPressVideo && hideVideo(longPressVideo.id)}
        onPlaybackRateChange={setPlaybackRate}
        playbackRate={playbackRate}
        isLiked={!!longPressVideo?.me?.liked}
        isSaved={!!longPressVideo?.me?.saved}
      />

      <ReportModal key={showReport ? reportVideoId : null}
        isOpen={showReport}
        onClose={() => { setShowReport(false); setReportVideoId(null); }}
        targetType="video"
        targetId={reportVideoId || 0}
      />
    </div>
  );

  // Keep the scroll container and player mounted when crossing the breakpoint.
  return (
    <div className={framed ? "phone relative select-none" : "fixed inset-0 h-dvh bg-black"}>
      {framed && (
        <>
          {/* Side buttons */}
          <div className="absolute -left-[2.5px] top-[136px] w-[3px] h-[24px] bg-[#2c2c2e] rounded-l" />
          <div className="absolute -left-[2.5px] top-[180px] w-[3px] h-[44px] bg-[#2c2c2e] rounded-l" />
          <div className="absolute -left-[2.5px] top-[234px] w-[3px] h-[44px] bg-[#2c2c2e] rounded-l" />
          <div className="absolute -right-[2.5px] top-[196px] w-[3px] h-[68px] bg-[#2c2c2e] rounded-r" />
          {/* Body / bezel */}
          <div className="absolute inset-0 rounded-[54px] bg-[#0d0d0f] shadow-[inset_0_0_0_1.5px_rgba(255,255,255,0.14),inset_0_0_0_4px_rgba(0,0,0,0.9)]" />
        </>
      )}
      <div className={framed ? "app-screen absolute inset-[11px] rounded-[44px] bg-black overflow-hidden" : "app-screen relative h-full overflow-hidden"}>
        {screen}
        <ToastContainer />
        {sheet}
      </div>
      <FloatUpStyle />
    </div>
  );
}

function FloatUpStyle() {
  return (
    <style jsx global>{`
      @keyframes floatUp {
        0% { transform: translateY(0) scale(0.5); opacity: 0; }
        20% { transform: translateY(-20px) scale(1.2); opacity: 1; }
        100% { transform: translateY(-100px) scale(1); opacity: 0; }
      }
    `}</style>
  );
}

function RailBtn({ icon, label, action, onClick }: { action?: string; icon: React.ReactNode; label: string; onClick?: () => void }) {
  // Scale-pop the count whenever it changes (like/save), but not on first mount.
  const [pop, setPop] = useState(false);
  const prevLabel = useRef(label);
  useEffect(() => {
    if (prevLabel.current === label) return;
    prevLabel.current = label;
    setPop(true);
    const t = setTimeout(() => setPop(false), 240);
    return () => clearTimeout(t);
  }, [label]);
  return (
    <button aria-label={action && `${action}, ${label}`} onClick={(e) => { e.stopPropagation(); onClick?.(); }} className="flex flex-col items-center gap-[3px] text-white active:scale-90 transition">
      {icon}
      <span className={`text-[12px] font-semibold leading-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)] ${pop ? "animate-count-pop" : ""}`}>{label}</span>
    </button>
  );
}

function NavBtn({ icon, label, active = false, onClick }: { icon: React.ReactNode; label: string; active?: boolean; onClick?: () => void }) {
  return (
    <button onClick={onClick} className="flex flex-col items-center gap-[3px] min-w-[54px] active:scale-95 transition">
      {icon}
      <span className={`text-[10px] leading-none ${active ? "text-white font-semibold" : "text-[#7a7b82]"}`}>{label}</span>
    </button>
  );
}

/* ---------- Nat-Friedman-style personal site ---------- */

const A = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a href={href} className="whitespace-nowrap text-[#0000EE] underline visited:text-[#551A8B]"
    target="_blank" rel="noopener noreferrer">
    {children}
  </a>
);

function NatPortfolio() {
  const heading = useRef<HTMLHeadingElement>(null);
  const clicks = useRef({ count: 0, last: 0 });
  const [egg, setEgg] = useState<"chat" | "growth" | null>(null);

  useEffect(() => {
    if (!egg) return;
    const timer = window.setTimeout(() => setEgg(null), 4000);
    return () => window.clearTimeout(timer);
  }, [egg]);

  useEffect(() => {
    let lastG = -Infinity;
    function onKey(event: KeyboardEvent) {
      if (event.repeat) return;
      if (event.key === "Escape") setEgg(null);
      if (event.key.toLowerCase() !== "g" || event.defaultPrevented || event.isComposing ||
          event.metaKey || event.ctrlKey || event.altKey ||
          (event.target instanceof HTMLElement && (event.target.isContentEditable ||
            event.target.closest("input, textarea, select"))) ||
          document.querySelector('dialog[open], [aria-modal="true"]') ||
          !heading.current?.getClientRects().length) {
        lastG = -Infinity;
        return;
      }
      if (event.timeStamp - lastG < 650) {
        setEgg("chat");
        lastG = -Infinity;
      } else lastG = event.timeStamp;
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function countClick() {
    const now = performance.now();
    const count = now - clicks.current.last < 900 ? clicks.current.count + 1 : 1;
    clicks.current = { count: count % 5, last: now };
    if (count === 5) setEgg("growth");
  }

  return (
    <article className="portfolio">
      {egg && (
        <aside role="status" className="portfolio-egg">
          {egg === "chat" ? <>
            {[0, 1, 2].map(i => (
              <div key={i} style={{ animationDelay: i * 230 + "ms" }}>
                <strong>COLE</strong> What a save!
              </div>
            ))}
            <div style={{ animationDelay: "800ms" }}>Chat disabled for 3 seconds.</div>
          </> : <>
            <strong>Achievement unlocked</strong>
            <div>Five clicks. You’re in growth now.</div>
          </>}
        </aside>
      )}
      <h1 ref={heading} className="font-bold mb-7">
        <button className="select-none touch-manipulation" onClick={countClick}>Cole Gottdank</button>
      </h1>

      <p className="mb-3">Some things about me:</p>
      <ul className="list-disc mb-9">
        <li>I learned to code at 14 writing Minecraft plugins.</li>
        <li>I went from engineering to go-to-market. Now I do growth engineering at <A href="https://mintlify.com">Mintlify</A>.</li>
        <li>Before that, I helped take <A href="https://helicone.ai">Helicone</A> from zero to roughly <span className="whitespace-nowrap">$3.5M in run rate.</span></li>
        <li>I live in coding agents. Building them is half the fun, so I&rsquo;ve written a bunch from scratch.</li>
        <li>I made <A href="https://debateai.org">DebateAI</A>, <A href="https://dailyspud.colegottdank.com">Daily Spud</A>, Relay (my self-hosted version of Instinct), <A href="https://heyintern.ai">Hey Intern</A>, and this website.</li>
        <li>I&rsquo;m into 3D printing.</li>
        <li>I keep trying to get better at basketball. I keep getting injured.</li>
        <li><button className="text-left touch-manipulation" onClick={() => setEgg("chat")}>Washed-up Rocket League Grand Champ.</button></li>
      </ul>

      <p className="mb-3">Where to find me:</p>
      <ul className="list-disc">
        <li><a className="text-[#0000EE] underline" href="mailto:colegottdank@gmail.com">Email</a></li>
        <li><A href="https://github.com/colegottdank">GitHub</A></li>
        <li><A href="https://x.com/coleywoleyyy">Twitter</A></li>
        <li><A href="https://linkedin.com/in/colegottdank">LinkedIn</A></li>
      </ul>
    </article>
  );
}

// Resolve the layout breakpoint on the client to pick one layout (avoids double-mounting the feed).
function useIsDesktop(): boolean | null {
  const [isDesktop, setIsDesktop] = useState<boolean | null>(null);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 840px) and (min-height: 540px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return isDesktop;
}

export default function Page() {
  const isDesktop = useIsDesktop();
  const [showAbout, setShowAbout] = useState(false);


  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (showAbout && !isDesktop) dialog.current?.showModal();
    else dialog.current?.close();
  }, [showAbout, isDesktop]);

  return (
    <main className="homepage">
      <div className="phone-column">
        {isDesktop !== null && (
          <ViewingProvider>
            <TikTokMobile framed={isDesktop} aboutOpen={!isDesktop && showAbout} onOpenAbout={() => setShowAbout(true)} />
          </ViewingProvider>
        )}
      </div>
      <NatPortfolio />
      <dialog ref={dialog} className="about-sheet" aria-label="About Cole" onClose={() => setShowAbout(false)}>
        <div className="flex justify-end px-4 pt-2">
          <button onClick={() => dialog.current?.close()} aria-label="Close"
            className="grid place-items-center size-10 rounded-full bg-black/5 text-2xl">&times;</button>
        </div>
        <div className="overflow-y-auto overscroll-contain">
          {showAbout && <NatPortfolio />}
        </div>
      </dialog>
    </main>
  );
}
