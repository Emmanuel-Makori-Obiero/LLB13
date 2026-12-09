import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Film, Image as ImageIcon, Trash2, Upload } from "lucide-react";
import { repository } from "./data/repository";
import type { LawReel } from "./data/types";
import { validateCarouselImages } from "./lib/lawReels";

type Props = { setNotice: (notice: string) => void };

export default function AdminLawReels({ setNotice }: Props) {
  const [reels, setReels] = useState<LawReel[]>([]);
  const [busy, setBusy] = useState(false);
  const [coveringId, setCoveringId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [topic, setTopic] = useState("General");
  const [sortOrder, setSortOrder] = useState("0");
  const [published, setPublished] = useState(true);
  const [video, setVideo] = useState<File | null>(null);
  const [cover, setCover] = useState<File | null>(null);
  const [mediaType, setMediaType] = useState<"video" | "carousel">("video");
  const [images, setImages] = useState<File[]>([]);
  const [audio, setAudio] = useState<File | null>(null);

  const moveImage = (index: number, direction: -1 | 1) => {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= images.length) return;
    setImages((current) => {
      const next = [...current];
      [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
      return next;
    });
  };

  const load = () => void repository.adminGetLawReels()
    .then(setReels)
    .catch((error: unknown) => setNotice(error instanceof Error ? error.message : "Could not load law reels."));
  useEffect(load, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return setNotice("Add a title first.");
    if (mediaType === "video" && !video) return setNotice("Choose a video first.");
    if (mediaType === "carousel") {
      const validationError = validateCarouselImages(images);
      if (validationError) return setNotice(validationError);
    }
    setBusy(true);
    try {
      const common = { title, caption, topic, sortOrder: Number(sortOrder) || 0, isPublished: published };
      const created = mediaType === "video"
        ? await repository.adminCreateLawReel({ ...common, mediaType: "video", video: video!, cover })
        : await repository.adminCreateLawReel({ ...common, mediaType: "carousel", images });
      setReels((current) => [...current, created].sort((a, b) => a.sort_order - b.sort_order));
      setTitle(""); setCaption(""); setVideo(null); setCover(null); setImages([]); setAudio(null); setMediaType("video");
      (event.currentTarget as HTMLFormElement).reset();
      setNotice("Law reel uploaded.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  };

  const generateCover = async (reel: LawReel) => {
    setCoveringId(reel.id);
    try {
      const updated = await repository.adminGenerateLawReelCover(reel);
      setReels((current) => current.map((item) => item.id === updated.id ? updated : item));
      setNotice("Video preview thumbnail generated. Share the Reel link again to show it in WhatsApp.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not generate a preview thumbnail.");
    } finally {
      setCoveringId(null);
    }
  };

  const remove = async (reel: LawReel) => {
    if (!window.confirm(`Delete “${reel.title}”?`)) return;
    try {
      await repository.adminDeleteLawReel(reel);
      setReels((current) => current.filter((item) => item.id !== reel.id));
      setNotice("Law reel deleted.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not delete law reel.");
    }
  };

  return <section className="card card-pad admin-law-reels">
    <div className="section-heading"><div><span className="section-label">FEATURES · LAW REELS</span><h2>Upload teaching videos or carousels</h2></div><Film size={22} /></div>
    <p className="field-hint">A carousel is one Reel post with 2–10 ordered images and one shared title, caption, topic, and engagement thread.</p>
    <form className="admin-planner-grid" onSubmit={(event) => void submit(event)}>
      <label className="field-label">Title<input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={160} required /></label>
      <label className="field-label">Topic / category<input value={topic} onChange={(event) => setTopic(event.target.value)} maxLength={80} /></label>
      <label className="field-label">Caption<textarea value={caption} onChange={(event) => setCaption(event.target.value)} maxLength={1200} rows={3} /></label>
      <label className="field-label">Order<input type="number" value={sortOrder} onChange={(event) => setSortOrder(event.target.value)} /></label>
      <fieldset className="law-upload-kind"><legend>Post type</legend><label><input type="radio" name="admin-law-reel-type" checked={mediaType === "video"} onChange={() => setMediaType("video")} /> Video</label><label><input type="radio" name="admin-law-reel-type" checked={mediaType === "carousel"} onChange={() => setMediaType("carousel")} /> Photo carousel</label></fieldset>
      {mediaType === "video" ? <>
        <label className="upload-drop"><Upload size={20} /><span>{video ? video.name : "Choose video"}<small>MP4/WebM recommended</small></span><input type="file" accept="video/*" onChange={(event) => setVideo(event.target.files?.[0] ?? null)} /></label>
        <label className="upload-drop"><Upload size={20} /><span>{cover ? cover.name : "Optional cover image"}<small>JPG/PNG/WebP</small></span><input type="file" accept="image/*" onChange={(event) => setCover(event.target.files?.[0] ?? null)} /></label>
      </> : <><label className="upload-drop"><Upload size={20} /><span>{images.length ? `${images.length} carousel images selected` : "Choose 2–10 images in order"}<small>JPEG/PNG/WebP/HEIC/HEIF · HEIC converted to JPEG · 10 MB each · 50 MB total</small></span><input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" multiple onChange={(event) => { const files = Array.from(event.target.files ?? []); const validationError = validateCarouselImages(files); if (validationError) { setImages([]); setNotice(validationError); } else { setImages(files); setNotice(""); } event.currentTarget.value = ""; }} /></label><label className="upload-drop"><Upload size={20} /><span>{audio ? audio.name : "Optional song / audio track"}<small>Audio only · 20 MB maximum</small></span><input type="file" accept="audio/*" onChange={(event) => setAudio(event.target.files?.[0] ?? null)} /></label>{images.length > 0 && <div className="law-upload-arranger" aria-label="Arrange carousel images"><span className="field-hint">Display order · first image appears first</span><div className="law-upload-image-strip">{images.map((file, index) => <div className="law-upload-image-item" key={`${file.name}-${file.lastModified}`}><div className="law-upload-image-file" title={file.name}>{file.name}</div><span className="law-upload-image-number">{index + 1}</span><div className="law-upload-image-controls"><button type="button" aria-label={`Move image ${index + 1} earlier`} title="Move earlier" disabled={index === 0} onClick={() => moveImage(index, -1)}><ChevronLeft size={15} /></button><button type="button" aria-label={`Move image ${index + 1} later`} title="Move later" disabled={index === images.length - 1} onClick={() => moveImage(index, 1)}><ChevronRight size={15} /></button></div></div>)}</div></div>}</>}
      <label className="admin-inline"><input type="checkbox" checked={published} onChange={(event) => setPublished(event.target.checked)} /> Publish immediately</label>
      <button className="primary-button" type="submit" disabled={busy}><Upload size={15} />{busy ? "Uploading…" : "Upload law reel"}</button>
    </form>
    <p className="field-hint">For older videos without a cover, generate a preview thumbnail below so WhatsApp can show the Reel image instead of the site logo.</p>
    <div className="proposal-list">{reels.map((reel) => <div className="proposal-card" key={reel.id}>
      <div className="admin-member-head"><strong>{reel.title}</strong><span className="admin-reel-actions">
        {reel.media_type === "video" && !reel.cover_path && <button className="small-admin-action" type="button" disabled={coveringId !== null} onClick={() => void generateCover(reel)}><ImageIcon size={14} />{coveringId === reel.id ? "Creating preview…" : "Generate preview"}</button>}
        <button className="small-danger" type="button" onClick={() => void remove(reel)}><Trash2 size={14} /> Delete</button>
      </span></div>
      <p>{reel.media_type === "carousel" ? "Photo carousel" : reel.media_type === "image" ? "Single photo" : "Video"} · {reel.topic} · order {reel.sort_order} · {reel.is_published ? "published" : "hidden"}</p>
    </div>)}</div>
  </section>;
}
