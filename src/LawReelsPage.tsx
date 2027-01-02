import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Heart,
  MessageCircle,
  Music2,
  Pause,
  Play,
  Plus,
  Search,
  Send,
  Share2,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
  FolderOpen,
  Image as ImageIcon,
  Images,
  Video,
} from "lucide-react";
import { repository, supabase } from "./data/repository";
import type { LawReel } from "./data/types";
import {
  validateCarouselImages,
  validateSinglePhotoImage,
} from "./lib/lawReels";
import "./law-reels.css";

type Props = { onBack?: () => void };

export default function LawReelsPage({ onBack }: Props) {
  const [allReels, setReels] = useState<LawReel[]>([]);
  const [tab, setTab] = useState("all");
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [progress, setProgress] = useState(0);
  const [active, setActive] = useState(0);
  const [muted, setMuted] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [carouselIndexes, setCarouselIndexes] = useState<
    Record<string, number>
  >({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [userId, setUserId] = useState<string | null>(null);
  const [engagement, setEngagement] = useState<
    Record<
      string,
      { likes: number; comments: number; liked: boolean; saved: boolean }
    >
  >({});
  const [likers, setLikers] = useState<
    Record<
      string,
      Array<{ user_id: string; username: string; display_name: string }>
    >
  >({});
  const [likersOpen, setLikersOpen] = useState<LawReel | null>(null);
  const [comments, setComments] = useState<
    Array<{ id: string; username: string; body: string }>
  >([]);
  const [commentText, setCommentText] = useState("");
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadCaption, setUploadCaption] = useState("");
  const [uploadTopic, setUploadTopic] = useState("");
  const [uploadVideo, setUploadVideo] = useState<File | null>(null);
  const [uploadAudio, setUploadAudio] = useState<File | null>(null);
  const [uploadMediaType, setUploadMediaType] = useState<
    "video" | "image" | "carousel"
  >("video");
  const [uploadImages, setUploadImages] = useState<File[]>([]);
  const [uploadReviewOpen, setUploadReviewOpen] = useState(false);
  const [uploadVideoPreview, setUploadVideoPreview] = useState("");
  const [uploadImagePreviews, setUploadImagePreviews] = useState<string[]>([]);
  const [uploadImageLightbox, setUploadImageLightbox] = useState<number | null>(
    null,
  );
  const [uploadImageZoom, setUploadImageZoom] = useState(1);
  const [shareReel, setShareReel] = useState<LawReel | null>(null);
  const [shareImageIndex, setShareImageIndex] = useState(0);
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const reelRefs = useRef<Record<string, HTMLElement | null>>({});
  const swipeStart = useRef<{
    x: number;
    y: number;
    reelId: string;
    pointerId: number;
  } | null>(null);
  const likeHoldTimer = useRef<number | null>(null);
  const suppressLikeClick = useRef(false);
  const sharedReelParams = new URLSearchParams(window.location.search);
  const sharedReelId = sharedReelParams.get("reel");
  const sharedReelSlide = Number(sharedReelParams.get("slide"));
  const savedKey =
    tab === "saved"
      ? allReels
          .filter((reel) => engagement[reel.id]?.saved)
          .map((reel) => reel.id)
          .join()
      : "";
  const topics = [
    ...new Set(
      allReels
        .map((reel) => reel.topic)
        .filter((topic) => topic && topic !== "General"),
    ),
  ];
  const reels = useMemo(() => {
    const words = query.trim().toLowerCase();
    return allReels.filter(
      (reel) =>
        (tab === "all" ||
          (tab === "saved"
            ? savedKey.split(",").includes(reel.id)
            : reel.topic === tab)) &&
        (!words ||
          `${reel.title} ${reel.caption} ${reel.topic}`
            .toLowerCase()
            .includes(words)),
    );
  }, [allReels, tab, query, savedKey]);
  useEffect(() => {
    setActive(0);
    setProgress(0);
  }, [tab, query]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 4200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    void Promise.all([
      repository.getLawReels(sharedReelId ?? undefined),
      supabase?.auth.getUser(),
    ])
      .then(async ([loaded, auth]) => {
        setReels(loaded);
        const id = auth?.data.user?.id ?? null;
        setUserId(id);
        if (sharedReelId) {
          const sharedReel = loaded.find((reel) => reel.id === sharedReelId);
          if (
            sharedReel?.media_type === "carousel" &&
            Number.isSafeInteger(sharedReelSlide) &&
            sharedReelSlide > 0
          ) {
            const slideCount = Math.max(
              1,
              sharedReel.carousel_image_urls?.length ?? 1,
            );
            setCarouselIndexes((current) => ({
              ...current,
              [sharedReelId]: Math.min(sharedReelSlide - 1, slideCount - 1),
            }));
          }
          window.setTimeout(
            () =>
              document
                .getElementById(`law-reel-${sharedReelId}`)
                ?.scrollIntoView({ block: "start" }),
            250,
          );
        }
        if (!supabase || !id || !loaded.length) return;
        const ids = loaded.map((reel) => reel.id);
        const [likes, saves, likerRows] = await Promise.all([
          supabase
            .from("law_reel_likes")
            .select("reel_id,user_id")
            .in("reel_id", ids)
            .limit(5000),
          supabase
            .from("law_reel_saves")
            .select("reel_id,user_id")
            .eq("user_id", id)
            .in("reel_id", ids)
            .limit(500),
          supabase.rpc("get_law_reel_likers", { p_reel_ids: ids }),
        ]);
        const mine = new Set(
          (likes.data ?? [])
            .filter((row) => row.user_id === id)
            .map((row) => row.reel_id),
        );
        const saved = new Set((saves.data ?? []).map((row) => row.reel_id));
        setEngagement(
          Object.fromEntries(
            loaded.map((reel) => [
              reel.id,
              {
                likes: (likes.data ?? []).filter(
                  (row) => row.reel_id === reel.id,
                ).length,
                comments: 0,
                liked: mine.has(reel.id),
                saved: saved.has(reel.id),
              },
            ]),
          ),
        );
        const likerMap: Record<
          string,
          Array<{ user_id: string; username: string; display_name: string }>
        > = {};
        for (const row of (likerRows.data ?? []) as Array<{
          reel_id: string;
          user_id: string;
          username: string;
          display_name: string;
        }>) {
          (likerMap[row.reel_id] ??= []).push(row);
        }
        setLikers(likerMap);
        const { data: commentRows } = await supabase
          .from("law_reel_comments")
          .select("reel_id")
          .in("reel_id", ids)
          .limit(5000);
        if (commentRows)
          setEngagement((state) =>
            Object.fromEntries(
              Object.entries(state).map(([reelId, value]) => [
                reelId,
                {
                  ...value,
                  comments: commentRows.filter((row) => row.reel_id === reelId)
                    .length,
                },
              ]),
            ),
          );
      })
      .catch((e: unknown) =>
        setError(
          e instanceof Error ? e.message : "Could not load the video feed.",
        ),
      );
  }, [sharedReelId]);

  const loadLikers = async (reelId: string) => {
    if (!supabase) return;
    const { data, error: likerError } = await supabase.rpc(
      "get_law_reel_likers",
      { p_reel_ids: [reelId] },
    );
    if (likerError) return;
    setLikers((current) => ({
      ...current,
      [reelId]: (data ?? []) as Array<{
        user_id: string;
        username: string;
        display_name: string;
      }>,
    }));
  };

  const toggleEngagement = async (kind: "like" | "save") => {
    const reel = reels[active];
    if (!supabase || !userId || !reel) return;
    const current = engagement[reel.id] ?? {
      likes: 0,
      comments: 0,
      liked: false,
      saved: false,
    };
    const field = kind === "like" ? "liked" : "saved";
    const next = !current[field];
    const table = kind === "like" ? "law_reel_likes" : "law_reel_saves";
    const result = next
      ? await supabase.from(table).insert({ reel_id: reel.id, user_id: userId })
      : await supabase
          .from(table)
          .delete()
          .eq("reel_id", reel.id)
          .eq("user_id", userId);
    if (result.error) return;
    setEngagement((state) => ({
      ...state,
      [reel.id]: {
        ...current,
        [field]: next,
        likes:
          kind === "like" ? current.likes + (next ? 1 : -1) : current.likes,
      },
    }));
    if (kind === "like") void loadLikers(reel.id);
  };
  const startLikeHold = (reel: LawReel) => {
    if (!userId) return;
    if (likeHoldTimer.current !== null)
      window.clearTimeout(likeHoldTimer.current);
    likeHoldTimer.current = window.setTimeout(() => {
      suppressLikeClick.current = true;
      likeHoldTimer.current = null;
      setLikersOpen(reel);
    }, 550);
  };
  const cancelLikeHold = () => {
    if (likeHoldTimer.current !== null) {
      window.clearTimeout(likeHoldTimer.current);
      likeHoldTimer.current = null;
    }
  };
  const loadComments = async (reelId: string) => {
    if (!supabase) return;
    const { data } = await supabase.rpc("get_law_reel_comments", {
      p_reel_id: reelId,
    });
    const rows = (data ?? []) as Array<{
      id: string;
      username: string;
      body: string;
    }>;
    setComments(rows);
    setEngagement((state) => ({
      ...state,
      [reelId]: {
        ...(state[reelId] ?? { likes: 0, liked: false, saved: false }),
        comments: rows.length,
      },
    }));
  };
  const submitComment = async () => {
    const reel = reels[active];
    const body = commentText.trim();
    if (!supabase || !userId || !reel || !body) return;
    const { error: saveError } = await supabase
      .from("law_reel_comments")
      .insert({ reel_id: reel.id, user_id: userId, body });
    if (!saveError) {
      setCommentText("");
      await loadComments(reel.id);
    }
  };
  const reviewUpload = (event: React.FormEvent) => {
    event.preventDefault();
    if (uploadMediaType === "video" && !uploadVideo) {
      setError("Choose a video first.");
      return;
    }
    if (uploadMediaType === "carousel") {
      const validationError = validateCarouselImages(uploadImages);
      if (validationError) {
        setError(validationError);
        return;
      }
    }
    if (uploadMediaType === "image") {
      const validationError =
        uploadImages.length === 1
          ? validateSinglePhotoImage(uploadImages[0])
          : "Choose one photo for this post.";
      if (validationError) {
        setError(validationError);
        return;
      }
    }
    setUploadReviewOpen(true);
  };
  const submitUpload = async () => {
    if (uploadMediaType === "video" && !uploadVideo) return;
    if (uploadMediaType === "carousel" && validateCarouselImages(uploadImages))
      return;
    if (
      uploadMediaType === "image" &&
      (uploadImages.length !== 1 || validateSinglePhotoImage(uploadImages[0]))
    )
      return;
    setUploadBusy(true);
    setUploadProgress(0);
    try {
      const uploaded =
        uploadMediaType === "video"
          ? await repository.adminCreateLawReel({
              mediaType: "video",
              title: uploadTitle,
              caption: uploadCaption,
              topic: uploadTopic,
              sortOrder: 0,
              isPublished: true,
              video: uploadVideo!,
              onProgress: setUploadProgress,
            })
          : uploadMediaType === "image"
            ? await repository.adminCreateLawReel({
                mediaType: "image",
                title: uploadTitle,
                caption: uploadCaption,
                topic: uploadTopic,
                sortOrder: 0,
                isPublished: true,
                image: uploadImages[0],
                onProgress: setUploadProgress,
              })
            : await repository.adminCreateLawReel({
                mediaType: "carousel",
                title: uploadTitle,
                caption: uploadCaption,
                topic: uploadTopic,
                sortOrder: 0,
                isPublished: true,
                images: uploadImages,
                audio: uploadAudio,
                onProgress: setUploadProgress,
              });
      setReels((current) => {
        const nextIndex = current.length;
        window.setTimeout(() => {
          setActive(nextIndex);
          document
            .getElementById(`law-reel-${uploaded.id}`)
            ?.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 80);
        return [...current, uploaded];
      });
      setUploadOpen(false);
      setUploadReviewOpen(false);
      setUploadTitle("");
      setUploadCaption("");
      setUploadTopic("");
      setUploadVideo(null);
      setUploadAudio(null);
      setUploadImages([]);
      setUploadMediaType("video");
      setUploadVideoPreview("");
      setUploadImagePreviews([]);
      setError("");
      setNotice("Your law reel is live — ready to watch and share.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not upload this reel.");
      setNotice("");
    } finally {
      setUploadBusy(false);
      setUploadProgress(0);
    }
  };
  const chooseUploadMediaType = (mediaType: "video" | "image" | "carousel") => {
    setUploadMediaType(mediaType);
    setUploadReviewOpen(false);
    setUploadImages([]);
    setUploadImagePreviews([]);
    setError("");
  };
  const chooseUploadVideo = (file: File | null) => {
    if (uploadVideoPreview) URL.revokeObjectURL(uploadVideoPreview);
    setUploadVideo(file);
    setUploadVideoPreview(file ? URL.createObjectURL(file) : "");
    setUploadReviewOpen(false);
  };
  const chooseUploadImages = (files: File[]) => {
    const validationError =
      uploadMediaType === "image"
        ? files.length === 1
          ? validateSinglePhotoImage(files[0])
          : "Choose one photo for this post."
        : validateCarouselImages(files);
    if (validationError) {
      setUploadImages([]);
      setUploadImagePreviews([]);
      setError(validationError);
      return;
    }
    setUploadImages(files);
    setUploadImagePreviews(files.map((file) => URL.createObjectURL(file)));
    setError("");
    setUploadReviewOpen(false);
  };
  const moveUploadImage = (index: number, direction: -1 | 1) => {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= uploadImages.length) return;
    setUploadImages((current) => {
      const next = [...current];
      [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
      return next;
    });
    setUploadImagePreviews((current) => {
      const next = [...current];
      [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
      return next;
    });
  };
  const openUploadImage = (index: number) => {
    setUploadImageLightbox(index);
    setUploadImageZoom(1);
  };
  const closeUploadImage = () => {
    setUploadImageLightbox(null);
    setUploadImageZoom(1);
  };
  const changeUploadImage = (delta: -1 | 1) => {
    if (uploadImageLightbox === null || !uploadImagePreviews.length) return;
    const next = Math.max(
      0,
      Math.min(uploadImagePreviews.length - 1, uploadImageLightbox + delta),
    );
    setUploadImageLightbox(next);
    setUploadImageZoom(1);
  };
  const removeUploadImage = (index: number) => {
    setUploadImages((current) =>
      current.filter((_, itemIndex) => itemIndex !== index),
    );
    setUploadImagePreviews((current) =>
      current.filter((_, itemIndex) => itemIndex !== index),
    );
    if (uploadImageLightbox === index) closeUploadImage();
    else if (uploadImageLightbox !== null && uploadImageLightbox > index)
      setUploadImageLightbox(uploadImageLightbox - 1);
  };
  const closeUpload = () => {
    if (uploadBusy) return;
    setUploadOpen(false);
    setUploadReviewOpen(false);
  };
  useEffect(
    () => () => {
      if (uploadVideoPreview) URL.revokeObjectURL(uploadVideoPreview);
      uploadImagePreviews.forEach((url) => URL.revokeObjectURL(url));
    },
    [uploadVideoPreview, uploadImagePreviews],
  );
  const reelLink = (reel: LawReel, imageIndex = 0) => {
    const params = new URLSearchParams({ preview: "3" });
    if (reel.media_type === "carousel")
      params.set("slide", String(imageIndex + 1));
    return `${window.location.origin}/share/reel/${encodeURIComponent(reel.id)}?${params.toString()}`;
  };
  const copyReelLink = async (reel: LawReel, imageIndex = shareImageIndex) => {
    await navigator.clipboard.writeText(reelLink(reel, imageIndex));
    setError("");
    setNotice("Reel link copied to your clipboard.");
    setShareReel(null);
  };
  const shareNative = async (reel: LawReel) => {
    if (navigator.share)
      await navigator.share({
        title: reel.title,
        text: `From LawHub: ${reel.title}${reel.caption ? ` — ${reel.caption}` : ""}`,
        url: reelLink(reel, shareImageIndex),
      });
    else await copyReelLink(reel, shareImageIndex);
  };

  useEffect(() => {
    if (!reels.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const index = Number((entry.target as HTMLElement).dataset.index);
          const video = videoRefs.current[reels[index]?.id];
          if (entry.isIntersecting && entry.intersectionRatio >= 0.65) {
            setActive(index);
            if (video) {
              video.muted = muted;
              void video
                .play()
                .then(() => setPlaying(true))
                .catch(() => setPlaying(false));
            } else setPlaying(false);
          } else {
            video?.pause();
            if (video) video.currentTime = 0;
          }
        });
      },
      { threshold: [0.65] },
    );
    reels.forEach((reel, index) => {
      const element = reelRefs.current[reel.id];
      if (element) {
        element.dataset.index = String(index);
        observer.observe(element);
      }
    });
    return () => observer.disconnect();
  }, [muted, reels]);

  const go = (next: number) => {
    const index = Math.max(0, Math.min(reels.length - 1, next));
    document
      .getElementById(`law-reel-${reels[index]?.id}`)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const togglePlay = () => {
    const video = videoRefs.current[reels[active]?.id];
    if (!video) return;
    if (video.paused) void video.play().then(() => setPlaying(true));
    else {
      video.pause();
      setPlaying(false);
    }
  };
  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    const video = videoRefs.current[reels[active]?.id];
    if (video) video.muted = next;
  };
  const changeCarouselImage = (reel: LawReel, delta: number) => {
    const imageCount = reel.carousel_image_urls?.length ?? 0;
    if (imageCount < 2) return;
    setCarouselIndexes((current) => ({
      ...current,
      [reel.id]: Math.max(
        0,
        Math.min(imageCount - 1, (current[reel.id] ?? 0) + delta),
      ),
    }));
  };

  return (
    <main className="law-reels-page">
      <header className="law-reels-header">
        <div className="law-reels-bar">
          <button
            type="button"
            className="law-reels-back"
            aria-label="Back"
            onClick={onBack}
          >
            <ArrowLeft size={22} />
          </button>
          <strong className="law-reels-title">Law Reels</strong>
          {userId && (
            <button
              className="law-reels-add"
              type="button"
              onClick={() => setUploadOpen(true)}
            >
              <Plus size={17} />
              <span>Create post</span>
            </button>
          )}
          <button
            type="button"
            className="law-reels-back"
            aria-label={searching ? "Close search" : "Search reels"}
            onClick={() => {
              setSearching(!searching);
              setQuery("");
            }}
          >
            {searching ? <X size={22} /> : <Search size={22} />}
          </button>
        </div>
        {searching && (
          <input
            className="law-reels-search"
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search title, topic or caption"
            aria-label="Search reels"
          />
        )}
        <nav className="law-reels-tabs" aria-label="Reel filters">
          {[
            ["all", "For you"],
            ...(userId ? [["saved", "Saved"]] : []),
            ...topics.map((topic) => [topic, topic]),
          ].map(([id, name]) => (
            <button
              type="button"
              key={id}
              aria-pressed={tab === id}
              onClick={() => setTab(id)}
            >
              {name}
            </button>
          ))}
        </nav>
      </header>
      {error && (
        <div className="law-reels-toast law-reels-toast-error" role="alert">
          <X size={18} />
          <span>{error}</span>
          <button
            type="button"
            aria-label="Dismiss error"
            onClick={() => setError("")}
          >
            <X size={16} />
          </button>
        </div>
      )}
      {notice && (
        <div className="law-reels-toast law-reels-toast-success" role="status">
          <CheckCircle2 size={19} />
          <span>{notice}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setNotice("")}
          >
            <X size={16} />
          </button>
        </div>
      )}
      {!reels.length && (
        <div className="law-reels-empty">
          <strong>
            {allReels.length
              ? "Nothing here yet."
              : "No lessons have been published yet."}
          </strong>
          <span>
            {allReels.length
              ? "Try another tab or search."
              : "Check back when the first law reel is added."}
          </span>
        </div>
      )}
      <section className="law-reels-feed" aria-label="Law video feed">
        {reels.map((reel, index) => (
          <article
            ref={(node) => {
              reelRefs.current[reel.id] = node;
            }}
            className="law-reel"
            id={`law-reel-${reel.id}`}
            key={reel.id}
            onDoubleClick={() => {
              setActive(index);
              if (userId) void toggleEngagement("like");
            }}
          >
            {reel.media_type === "carousel" ? (
              (() => {
                const images = reel.carousel_image_urls ?? [];
                const imageIndex = Math.min(
                  carouselIndexes[reel.id] ?? 0,
                  Math.max(0, images.length - 1),
                );
                return (
                  <div
                    className="law-reel-carousel"
                    aria-label={`Photo carousel, image ${imageIndex + 1} of ${images.length}`}
                    onPointerDown={(event) => {
                      if (event.pointerType === "mouse" && event.button !== 0)
                        return;
                      if (
                        event.target instanceof Element &&
                        event.target.closest("button")
                      )
                        return;
                      swipeStart.current = {
                        x: event.clientX,
                        y: event.clientY,
                        reelId: reel.id,
                        pointerId: event.pointerId,
                      };
                      event.currentTarget.setPointerCapture(event.pointerId);
                    }}
                    onPointerUp={(event) => {
                      const start = swipeStart.current;
                      swipeStart.current = null;
                      if (
                        !start ||
                        start.reelId !== reel.id ||
                        start.pointerId !== event.pointerId
                      )
                        return;
                      const dx = event.clientX - start.x;
                      const dy = event.clientY - start.y;
                      if (
                        Math.abs(dx) > 48 &&
                        Math.abs(dx) > Math.abs(dy) * 1.25
                      )
                        changeCarouselImage(reel, dx < 0 ? 1 : -1);
                    }}
                    onPointerCancel={() => {
                      swipeStart.current = null;
                    }}
                  >
                    {images[imageIndex] ? (
                      <img
                        className="law-reel-carousel-image"
                        src={images[imageIndex]}
                        alt={`${reel.title || "Law Reel"}, image ${imageIndex + 1} of ${images.length}`}
                        draggable={false}
                      />
                    ) : (
                      <div className="law-reel-media-error">
                        Carousel images could not be loaded.
                      </div>
                    )}
                    {images.length > 1 && (
                      <>
                        <button
                          type="button"
                          className="law-carousel-arrow previous"
                          aria-label="Previous image"
                          disabled={imageIndex === 0}
                          onClick={() => changeCarouselImage(reel, -1)}
                        >
                          <ChevronLeft />
                        </button>
                        <button
                          type="button"
                          className="law-carousel-arrow next"
                          aria-label="Next image"
                          disabled={imageIndex === images.length - 1}
                          onClick={() => changeCarouselImage(reel, 1)}
                        >
                          <ChevronRight />
                        </button>
                        <div
                          className="law-carousel-dots"
                          role="group"
                          aria-label="Choose carousel image"
                        >
                          {images.map((_, dotIndex) => (
                            <button
                              key={dotIndex}
                              type="button"
                              aria-label={`Show image ${dotIndex + 1}`}
                              aria-current={
                                dotIndex === imageIndex ? "true" : undefined
                              }
                              onClick={() =>
                                setCarouselIndexes((current) => ({
                                  ...current,
                                  [reel.id]: dotIndex,
                                }))
                              }
                            />
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                );
              })()
            ) : reel.media_type === "image" ? (
              <img
                className="law-reel-single-image"
                src={reel.image_url ?? undefined}
                alt={reel.title || "Law Reel photo"}
                draggable={false}
              />
            ) : (
              <video
                ref={(node) => {
                  videoRefs.current[reel.id] = node;
                }}
                className="law-reel-video"
                src={reel.video_url ?? undefined}
                poster={reel.cover_url ?? undefined}
                playsInline
                loop
                muted={muted}
                preload={index < 2 ? "auto" : "metadata"}
                onClick={togglePlay}
                onTimeUpdate={(event) => {
                  const video = event.currentTarget;
                  if (active === index && video.duration)
                    setProgress((video.currentTime / video.duration) * 100);
                }}
              />
            )}
            {reel.media_type === "carousel" && reel.audio_url && (
              <div className="law-reel-audio">
                <Music2 size={16} />
                <span>From LawHub</span>
                <audio controls preload="metadata" src={reel.audio_url}>
                  Your browser does not support audio playback.
                </audio>
              </div>
            )}
            <div className="law-reel-shade" />
            <div className="law-reel-copy">
              {reel.topic !== "General" && (
                <span className="law-reel-topic">{reel.topic}</span>
              )}
              {reel.title !== "Untitled law reel" && <h2>{reel.title}</h2>}
              {reel.caption && (
                <p>
                  {reel.caption.split(/(#\w+)/g).map((part, i) =>
                    part.startsWith("#") ? (
                      <span key={i} className="law-reel-tag">
                        {part}
                      </span>
                    ) : (
                      part
                    ),
                  )}
                </p>
              )}
              {userId && (engagement[reel.id]?.likes ?? 0) > 0 && (
                <button
                  type="button"
                  className="law-liked-by"
                  onClick={() => setLikersOpen(reel)}
                >
                  <Heart size={13} fill="currentColor" />{" "}
                  <span>
                    Liked by{" "}
                    {(likers[reel.id] ?? [])
                      .slice(0, 2)
                      .map((liker) => `@${liker.username}`)
                      .join(", ")}
                    {(likers[reel.id]?.length ?? 0) > 2
                      ? ` and ${(likers[reel.id]?.length ?? 0) - 2} more`
                      : ""}
                  </span>
                </button>
              )}
            </div>
            <div className="law-reel-actions">
              {userId && (
                <>
                  <button
                    type="button"
                    className={
                      engagement[reel.id]?.liked ? "engaged liked" : ""
                    }
                    aria-label="Like Reel. Long press to see who liked it"
                    onPointerDown={() => startLikeHold(reel)}
                    onPointerUp={cancelLikeHold}
                    onPointerLeave={cancelLikeHold}
                    onPointerCancel={cancelLikeHold}
                    onContextMenu={(event) => event.preventDefault()}
                    onClick={() => {
                      if (suppressLikeClick.current) {
                        suppressLikeClick.current = false;
                        return;
                      }
                      setActive(index);
                      void toggleEngagement("like");
                    }}
                  >
                    <Heart
                      fill={
                        engagement[reel.id]?.liked ? "currentColor" : "none"
                      }
                    />
                    <small>{engagement[reel.id]?.likes ?? 0}</small>
                  </button>
                  <button
                    type="button"
                    aria-label="Comments"
                    onClick={() => {
                      setCommentsOpen(true);
                      void loadComments(reel.id);
                    }}
                  >
                    <MessageCircle />
                    <small>{engagement[reel.id]?.comments ?? 0}</small>
                  </button>
                  <button
                    type="button"
                    className={engagement[reel.id]?.saved ? "engaged" : ""}
                    aria-label="Save Reel"
                    onClick={() => void toggleEngagement("save")}
                  >
                    <Bookmark
                      fill={
                        engagement[reel.id]?.saved ? "currentColor" : "none"
                      }
                    />
                    <small>Save</small>
                  </button>
                </>
              )}
              <button
                type="button"
                aria-label="Share Reel"
                onClick={() => {
                  setShareImageIndex(carouselIndexes[reel.id] ?? 0);
                  setShareReel(reel);
                }}
              >
                <Share2 />
                <small>Share</small>
              </button>
              {reel.media_type === "video" && (
                <button
                  type="button"
                  aria-label={muted ? "Unmute video" : "Mute video"}
                  onClick={toggleMute}
                >
                  {muted ? <VolumeX /> : <Volume2 />}
                </button>
              )}
            </div>
            {reel.media_type === "video" && (
              <div className="law-reel-seek">
                <button
                  type="button"
                  aria-label={
                    playing && active === index ? "Pause video" : "Play video"
                  }
                  onClick={togglePlay}
                >
                  {playing && active === index ? (
                    <Pause size={20} />
                  ) : (
                    <Play size={20} />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={0.1}
                  aria-label="Seek"
                  value={active === index ? progress : 0}
                  onChange={(event) => {
                    const video = videoRefs.current[reel.id];
                    if (video?.duration) {
                      video.currentTime =
                        (Number(event.target.value) / 100) * video.duration;
                      setProgress(Number(event.target.value));
                    }
                  }}
                />
              </div>
            )}
          </article>
        ))}
      </section>
      {commentsOpen && (
        <div
          className="law-comments-backdrop"
          onClick={() => setCommentsOpen(false)}
        >
          <aside
            className="law-comments"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="law-comments-head">
              <strong>Comments</strong>
              <button type="button" onClick={() => setCommentsOpen(false)}>
                <Check size={16} />
              </button>
            </div>
            <div className="law-comments-list">
              {comments.length ? (
                comments.map((comment) => (
                  <div className="law-comment" key={comment.id}>
                    <strong>@{comment.username}</strong>
                    <span>{comment.body}</span>
                  </div>
                ))
              ) : (
                <p>No comments yet. Start the discussion.</p>
              )}
            </div>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void submitComment();
              }}
            >
              <input
                value={commentText}
                onChange={(event) => setCommentText(event.target.value)}
                maxLength={500}
                placeholder="Add a useful legal note…"
                aria-label="Add a comment"
              />
              <button type="submit" aria-label="Post comment">
                <Send size={17} />
              </button>
            </form>
          </aside>
        </div>
      )}
      {likersOpen && (
        <div
          className="law-comments-backdrop"
          onClick={() => setLikersOpen(null)}
        >
          <aside
            className="law-likers"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="law-comments-head">
              <strong>People who liked this reel</strong>
              <button type="button" onClick={() => setLikersOpen(null)}>
                <Check size={16} />
              </button>
            </div>
            <div className="law-likers-list">
              {(likers[likersOpen.id] ?? []).length ? (
                (likers[likersOpen.id] ?? []).map((liker) => (
                  <div className="law-liker" key={liker.user_id}>
                    <span className="law-liker-avatar">
                      {(liker.username || "l").slice(0, 1).toUpperCase()}
                    </span>
                    <span>
                      <strong>@{liker.username}</strong>
                      {liker.display_name &&
                        liker.display_name !== liker.username && (
                          <small>{liker.display_name}</small>
                        )}
                    </span>
                  </div>
                ))
              ) : (
                <p>No usernames are available yet.</p>
              )}
            </div>
          </aside>
        </div>
      )}
      {uploadOpen && (
        <div className="law-comments-backdrop" onClick={closeUpload}>
          <form
            className="law-upload-sheet"
            onClick={(event) => event.stopPropagation()}
            onSubmit={reviewUpload}
          >
            <div className="law-comments-head">
              <strong>
                {uploadReviewOpen ? "Review your law reel" : "Share a law reel"}
              </strong>
              <button type="button" disabled={uploadBusy} onClick={closeUpload}>
                <X size={17} />
              </button>
            </div>
            {!uploadReviewOpen ? (
              <>
                <p>
                  Choose your media and details first. Nothing is posted until
                  you review and confirm it.
                </p>
                <span className="law-field-name">Post type</span>
                <div
                  className="law-post-types"
                  role="group"
                  aria-label="Post type"
                >
                  {(
                    [
                      ["video", "Video", Video],
                      ["image", "Single photo", ImageIcon],
                      ["carousel", "Photo carousel", Images],
                    ] as const
                  ).map(([value, name, Icon]) => (
                    <button
                      type="button"
                      key={value}
                      aria-pressed={uploadMediaType === value}
                      onClick={() => chooseUploadMediaType(value)}
                    >
                      <Icon size={17} /> {name}
                    </button>
                  ))}
                </div>
                <span className="law-field-name">
                  {uploadMediaType === "video"
                    ? "Upload video from your device"
                    : uploadMediaType === "image"
                      ? "Upload a photo from your device"
                      : "Upload photos from your device"}
                </span>
                <div className="law-dropzone">
                  <Upload size={26} aria-hidden="true" />
                  <strong>Tap to select media from your device</strong>
                  <div>
                    {(["gallery", "files"] as const).map((source) => (
                      <label
                        className="law-pick"
                        key={`${source}-${uploadMediaType}`}
                      >
                        {source === "gallery" ? (
                          <Images size={16} />
                        ) : (
                          <FolderOpen size={16} />
                        )}
                        {source === "gallery"
                          ? "Choose from gallery"
                          : "Browse files"}
                        <input
                          type="file"
                          accept={
                            uploadMediaType === "video"
                              ? source === "gallery"
                                ? "video/*"
                                : ".mp4,.mov,.webm,.m4v"
                              : source === "gallery"
                                ? "image/*"
                                : ".jpg,.jpeg,.png,.webp,.heic,.heif"
                          }
                          multiple={uploadMediaType === "carousel"}
                          onChange={(event) => {
                            const files = Array.from(event.target.files ?? []);
                            event.currentTarget.value = "";
                            if (!files.length) return;
                            if (uploadMediaType === "video")
                              chooseUploadVideo(files[0]);
                            else chooseUploadImages(files);
                          }}
                        />
                      </label>
                    ))}
                  </div>
                  <small>
                    {uploadMediaType === "video"
                      ? (uploadVideo?.name ?? "MP4, MOV or WEBM video")
                      : uploadImages.length
                        ? `${uploadImages.length} selected`
                        : uploadMediaType === "image"
                          ? "One JPG, PNG, WEBP or HEIC photo"
                          : "2–10 photos"}
                  </small>
                </div>
                {uploadMediaType === "carousel" && (
                  <label>
                    Song for this carousel <span>(optional)</span>
                    <input
                      type="file"
                      accept="audio/*"
                      onChange={(event) =>
                        setUploadAudio(event.target.files?.[0] ?? null)
                      }
                    />
                    <small>
                      {uploadAudio
                        ? `${uploadAudio.name} will play while students swipe through the carousel.`
                        : "Add an MP3, M4A, WAV, or other audio file for background music."}
                    </small>
                  </label>
                )}
                {uploadMediaType === "video" && uploadVideoPreview && (
                  <div className="law-upload-mini-preview">
                    <video
                      src={uploadVideoPreview}
                      controls
                      muted
                      playsInline
                    />
                    <span>{uploadVideo?.name}</span>
                  </div>
                )}
                {uploadMediaType === "image" && uploadImagePreviews[0] && (
                  <div className="law-upload-single-photo-preview">
                    <img
                      src={uploadImagePreviews[0]}
                      alt="Single photo post preview"
                    />
                  </div>
                )}
                {uploadMediaType === "carousel" &&
                  uploadImagePreviews.length > 0 && (
                    <div
                      className="law-upload-arranger"
                      aria-label="Arrange carousel images"
                    >
                      <span className="law-preview-label">
                        Display order · first image appears first · click an
                        image to enlarge
                      </span>
                      <div className="law-upload-image-strip">
                        {uploadImagePreviews.map((url, index) => (
                          <div className="law-upload-image-item" key={url}>
                            <button
                              type="button"
                              className="law-upload-image-button"
                              onClick={() => openUploadImage(index)}
                              aria-label={`View selected image ${index + 1} larger`}
                            >
                              <img
                                src={url}
                                alt={`Selected carousel image ${index + 1}`}
                              />
                            </button>
                            <span className="law-upload-image-number">
                              {index + 1}
                            </span>
                            <div className="law-upload-image-controls">
                              <button
                                type="button"
                                aria-label={`Move image ${index + 1} earlier`}
                                title="Move earlier"
                                disabled={index === 0}
                                onClick={() => moveUploadImage(index, -1)}
                              >
                                <ChevronLeft size={15} />
                              </button>
                              <button
                                type="button"
                                aria-label={`Move image ${index + 1} later`}
                                title="Move later"
                                disabled={
                                  index === uploadImagePreviews.length - 1
                                }
                                onClick={() => moveUploadImage(index, 1)}
                              >
                                <ChevronRight size={15} />
                              </button>
                              <button
                                type="button"
                                aria-label={`Remove image ${index + 1}`}
                                title="Remove image"
                                onClick={() => removeUploadImage(index)}
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                <label>
                  Title <span>(optional)</span>
                  <input
                    value={uploadTitle}
                    onChange={(event) => setUploadTitle(event.target.value)}
                    placeholder="Add a title (optional)"
                    maxLength={160}
                  />
                </label>
                <label>
                  Caption <span>(optional)</span>
                  <textarea
                    value={uploadCaption}
                    onChange={(event) => setUploadCaption(event.target.value)}
                    placeholder="What should students remember? Add a description and hashtags…"
                    maxLength={1200}
                    rows={3}
                  />
                  <span className="law-count">
                    {uploadCaption.length} / 1200
                  </span>
                </label>
                <label>
                  Topic / course unit <span>(optional)</span>
                  <input
                    value={uploadTopic}
                    onChange={(event) => setUploadTopic(event.target.value)}
                    placeholder="Add a topic (optional)"
                    maxLength={80}
                    list="law-reel-topics"
                  />
                </label>
                <datalist id="law-reel-topics">
                  {topics.map((topic) => (
                    <option key={topic} value={topic} />
                  ))}
                </datalist>
                {topics.length > 0 && (
                  <div className="law-topic-chips">
                    {topics.map((topic) => (
                      <button
                        type="button"
                        key={topic}
                        aria-pressed={uploadTopic === topic}
                        onClick={() =>
                          setUploadTopic(uploadTopic === topic ? "" : topic)
                        }
                      >
                        {topic}
                      </button>
                    ))}
                  </div>
                )}
                <button
                  className="primary-button"
                  type="submit"
                  disabled={uploadBusy}
                >
                  <Check size={16} /> Review before posting
                </button>
              </>
            ) : (
              <>
                <div className="law-upload-preview-grid">
                  {uploadMediaType === "video" && uploadVideoPreview && (
                    <div>
                      <span className="law-preview-label">Video preview</span>
                      <video
                        src={uploadVideoPreview}
                        controls
                        muted
                        playsInline
                      />
                    </div>
                  )}
                  {uploadMediaType === "image" && uploadImagePreviews[0] && (
                    <div className="law-upload-single-photo-review">
                      <span className="law-preview-label">
                        Single photo preview
                      </span>
                      <img
                        src={uploadImagePreviews[0]}
                        alt="Single photo post preview"
                      />
                    </div>
                  )}
                  {uploadMediaType === "carousel" && (
                    <div className="law-upload-carousel-review">
                      <span className="law-preview-label">
                        Photo preview · swipe order (click an image to enlarge)
                      </span>
                      <div>
                        {uploadImagePreviews.map((url, index) => (
                          <figure key={url}>
                            <button
                              type="button"
                              className="law-upload-review-image-button"
                              onClick={() => openUploadImage(index)}
                              aria-label={`View carousel image ${index + 1} larger`}
                            >
                              <img
                                src={url}
                                alt={`Carousel image ${index + 1}`}
                              />
                            </button>
                            <figcaption>{index + 1}</figcaption>
                          </figure>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                <div className="law-upload-post-card">
                  <span className="law-upload-post-topic">
                    {uploadTopic.trim() || "General"}
                  </span>
                  <h3>{uploadTitle.trim() || "Untitled law reel"}</h3>
                  <p>{uploadCaption.trim() || "No caption"}</p>
                </div>
                <section
                  className="law-upload-criteria"
                  aria-label="Posting criteria"
                >
                  <strong>How this will be posted</strong>
                  <ul>
                    <li>
                      {uploadMediaType === "carousel"
                        ? `Your photos will be published as a swipeable carousel in the order shown above${uploadAudio ? " with the selected song" : ""}.`
                        : uploadMediaType === "image"
                          ? "This photo will be published as its own independent post."
                          : "Your video will be published immediately to the Law Reels feed."}
                    </li>
                    <li>
                      The title is limited to 160 characters and the caption to
                      1,200 characters.
                    </li>
                    <li>
                      The topic appears as the category label; blank topic
                      becomes “General”.
                    </li>
                    <li>
                      Law Hub members can watch or swipe, like, comment, save,
                      and share the published reel.
                    </li>
                  </ul>
                </section>
                <div className="law-upload-review-actions">
                  <button
                    type="button"
                    onClick={() => setUploadReviewOpen(false)}
                    disabled={uploadBusy}
                  >
                    Back to edit
                  </button>
                  <button
                    className="primary-button"
                    type="button"
                    onClick={() => void submitUpload()}
                    disabled={uploadBusy}
                  >
                    <Upload size={16} /> Post now
                  </button>
                </div>
              </>
            )}
          </form>
        </div>
      )}
      {uploadImageLightbox !== null &&
        uploadImagePreviews[uploadImageLightbox] && (
          <div
            className="law-upload-lightbox"
            role="dialog"
            aria-modal="true"
            aria-label={`Selected image ${uploadImageLightbox + 1} of ${uploadImagePreviews.length}`}
            onClick={closeUploadImage}
          >
            <div
              className="law-upload-lightbox-card"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="law-upload-lightbox-toolbar">
                <span>
                  Image {uploadImageLightbox + 1} of{" "}
                  {uploadImagePreviews.length}
                </span>
                <div>
                  <button
                    type="button"
                    aria-label="Zoom out"
                    onClick={() =>
                      setUploadImageZoom((zoom) =>
                        Math.max(1, Number((zoom - 0.25).toFixed(2))),
                      )
                    }
                    disabled={uploadImageZoom <= 1}
                  >
                    <ZoomOut size={18} />
                  </button>
                  <button
                    type="button"
                    aria-label="Zoom in"
                    onClick={() =>
                      setUploadImageZoom((zoom) =>
                        Math.min(3, Number((zoom + 0.25).toFixed(2))),
                      )
                    }
                    disabled={uploadImageZoom >= 3}
                  >
                    <ZoomIn size={18} />
                  </button>
                  <button
                    type="button"
                    aria-label="Close enlarged image"
                    onClick={closeUploadImage}
                  >
                    <X size={19} />
                  </button>
                </div>
              </div>
              <div className="law-upload-lightbox-stage">
                <button
                  type="button"
                  className="law-upload-lightbox-arrow"
                  aria-label="Previous selected image"
                  onClick={() => changeUploadImage(-1)}
                  disabled={uploadImageLightbox === 0}
                >
                  <ChevronLeft />
                </button>
                <img
                  src={uploadImagePreviews[uploadImageLightbox]}
                  alt={`Selected carousel image ${uploadImageLightbox + 1}`}
                  style={{ transform: `scale(${uploadImageZoom})` }}
                />
                <button
                  type="button"
                  className="law-upload-lightbox-arrow"
                  aria-label="Next selected image"
                  onClick={() => changeUploadImage(1)}
                  disabled={
                    uploadImageLightbox === uploadImagePreviews.length - 1
                  }
                >
                  <ChevronRight />
                </button>
              </div>
              <small>
                Use the zoom controls to inspect this image before posting.
              </small>
            </div>
          </div>
        )}
      {uploadBusy && (
        <div className="law-upload-loader" role="status" aria-live="polite">
          <span className="law-spinner" />
          <strong>
            {uploadMediaType !== "video" && uploadProgress === 0
              ? "Preparing your photo…"
              : `Uploading your law reel… ${uploadProgress}%`}
          </strong>
          <small>
            {uploadMediaType !== "video" && uploadProgress === 0
              ? "Converting HEIC/HEIF photos when needed. Keep this screen open."
              : uploadProgress < 100
                ? "Your media is transferring. Please keep this screen open."
                : "Saving the reel details…"}
          </small>
        </div>
      )}
      {shareReel && (
        <div
          className="law-comments-backdrop"
          onClick={() => setShareReel(null)}
        >
          <aside
            className="law-share-sheet"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="law-comments-head">
              <strong>Share this law reel</strong>
              <button type="button" onClick={() => setShareReel(null)}>
                <X size={17} />
              </button>
            </div>
            <button type="button" onClick={() => void shareNative(shareReel)}>
              <Share2 size={18} /> Share with another app
            </button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`${shareReel.title} — ${reelLink(shareReel, shareImageIndex)}`)}`}
              target="_blank"
              rel="noreferrer"
            >
              <strong className="law-share-whatsapp">WhatsApp</strong> Send on
              WhatsApp
            </a>
            <button
              type="button"
              onClick={() => {
                void copyReelLink(shareReel);
                window.open(
                  "https://www.instagram.com/",
                  "_blank",
                  "noopener,noreferrer",
                );
              }}
            >
              <strong className="law-share-instagram">Instagram</strong> Copy
              link and open Instagram
            </button>
            <button type="button" onClick={() => void copyReelLink(shareReel)}>
              Copy link
            </button>
          </aside>
        </div>
      )}
    </main>
  );
}
