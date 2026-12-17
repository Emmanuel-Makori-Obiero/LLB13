import { useEffect, useState } from "react";
import { Copy, Film, Play, Share2, Upload, Youtube } from "lucide-react";
import type { MediaResource } from "./data/types";
import { getMediaAssetUrl, listMediaAssets, createMediaShare, uploadMediaAsset, type MediaAsset } from "./lib/cloudMedia";
import { toEmbedUrl, youtubeVideoId } from "./links";

type Props = {
  media: MediaResource[];
  onCreate: (media: Omit<MediaResource, "id">) => Promise<void>;
};

export default function VideosPage({ media, onCreate }: Props) {
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [assetUrls, setAssetUrls] = useState<Record<string, string>>({});
  const [title, setTitle] = useState("");
  const [topic, setTopic] = useState("OSCOLA referencing");
  const [url, setUrl] = useState("");
  const [source, setSource] = useState("YouTube");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const loadAssets = async () => {
    try {
      const loaded = (await listMediaAssets()).filter((asset) => asset.kind === "film_clip" && asset.status === "ready");
      setAssets(loaded);
      const urls = await Promise.all(loaded.map(async (asset) => [asset.id, await getMediaAssetUrl(asset)] as const));
      setAssetUrls(Object.fromEntries(urls.filter((item): item is [string, string] => Boolean(item[1]))));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load uploaded videos.");
    }
  };

  useEffect(() => { void loadAssets(); }, []);

  const addYoutube = async (event: React.FormEvent) => {
    event.preventDefault();
    const cleanUrl = url.trim();
    if (!title.trim() || !topic.trim() || !youtubeVideoId(cleanUrl)) {
      setError("Enter a valid YouTube video link, a title, and a law topic.");
      return;
    }
    setBusy(true); setError(""); setNotice("");
    try {
      await onCreate({ kind: "youtube", title: title.trim(), url: cleanUrl, topic: topic.trim(), source: source.trim() || "YouTube", is_public: true });
      setTitle(""); setUrl(""); setNotice("YouTube lesson added. Students can watch it inside LawHub.");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Could not add the YouTube lesson."); }
    finally { setBusy(false); }
  };

  const upload = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!file || !title.trim() || !topic.trim()) { setError("Choose a video file and enter its title and topic."); return; }
    if (!file.type.startsWith("video/")) { setError("Choose a video file."); return; }
    setBusy(true); setError(""); setNotice("");
    try {
      await uploadMediaAsset({ file, title: title.trim(), kind: "film_clip", metadata: { visibility: "public", topic: topic.trim(), source: "LawHub upload" } });
      await loadAssets();
      setTitle(""); setFile(null); setNotice("Video uploaded and shared with signed-in LawHub students.");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Could not upload the video."); }
    finally { setBusy(false); }
  };

  const share = async (asset: MediaAsset) => {
    try {
      const result = await createMediaShare({ assetId: asset.id, visibility: "group" });
      await navigator.clipboard.writeText(result.url);
      setNotice("A student-sharing link was copied to your clipboard.");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Could not create a sharing link."); }
  };

  const sharePage = async (item: MediaResource) => {
    const shareUrl = `${window.location.origin}/videos`;
    const text = `${item.title} · ${item.topic}\nWatch on LawHub: ${shareUrl}`;
    try {
      if (navigator.share) await navigator.share({ title: item.title, text, url: shareUrl });
      else { await navigator.clipboard.writeText(text); setNotice("LawHub video link copied to your clipboard."); }
    } catch { /* the user may cancel the native share sheet */ }
  };

  const youtubeVideos = media.filter((item) => item.kind === "youtube" || item.kind === "court");
  return <>
    <div className="page-heading"><div><span className="eyebrow">WATCH · LEARN · SHARE</span><h1>Learning videos.</h1><p className="subheading">A focused learning space for legal lessons, including OSCOLA referencing, advocacy, case analysis, and study skills.</p></div></div>
    {error && <div className="connection-error" role="alert"><strong>Videos</strong><span>{error}</span></div>}
    {notice && <div className="callout" role="status"><strong>Done.</strong> {notice}</div>}
    <div className="grid grid-two">
      <form className="card card-pad data-form" onSubmit={(event) => void addYoutube(event)}>
        <div className="card-header"><span className="section-label"><Youtube size={16} /> Add YouTube lesson</span><span className="quiet">Embedded on LawHub</span></div>
        <label>Title<input required value={title} onChange={(event) => setTitle(event.target.value)} placeholder="OSCOLA referencing: footnotes and bibliography" /></label>
        <label>Law topic<input required value={topic} onChange={(event) => setTopic(event.target.value)} placeholder="OSCOLA referencing" /></label>
        <label>YouTube link<input required type="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://www.youtube.com/watch?v=..." /></label>
        <label>Source<input value={source} onChange={(event) => setSource(event.target.value)} /></label>
        <button className="primary-button" type="submit" disabled={busy}><Youtube size={15} /> {busy ? "Adding…" : "Add lesson"}</button>
      </form>
      <form className="card card-pad data-form" onSubmit={(event) => void upload(event)}>
        <div className="card-header"><span className="section-label"><Upload size={16} /> Upload lesson video</span><span className="quiet">Shared with students</span></div>
        <p className="field-hint">Uploaded videos are stored in LawHub and available to signed-in students. Do not upload confidential or copyrighted material without permission.</p>
        <label>Title<input required value={title} onChange={(event) => setTitle(event.target.value)} placeholder="OSCOLA referencing workshop" /></label>
        <label>Law topic<input required value={topic} onChange={(event) => setTopic(event.target.value)} /></label>
        <label className="primary-button upload-button"><Upload size={15} /> {file ? file.name : "Choose video file"}<input required type="file" accept="video/*" onChange={(event) => setFile(event.target.files?.[0] ?? null)} /></label>
        <button className="secondary-button" type="submit" disabled={busy}>{busy ? "Uploading…" : "Upload and share"}</button>
      </form>
    </div>
    <section className="media-grid videos-grid" aria-label="YouTube learning videos">
      {youtubeVideos.map((item) => <article className="card media-card" key={item.id}>
        <div className="media-frame"><iframe src={toEmbedUrl(item.url)} title={item.title} loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen /></div>
        <div className="card-pad"><span className="chip">{item.topic}</span><h3>{item.title}</h3><p>{item.source}</p><div className="media-actions"><button className="secondary-button" type="button" onClick={() => void sharePage(item)}><Share2 size={14} /> Share</button><a className="material-link" href={item.url} target="_blank" rel="noreferrer"><Play size={14} /> Open YouTube</a></div></div>
      </article>)}
      {assets.map((asset) => <article className="card media-card" key={asset.id}>
        <div className="media-frame">{assetUrls[asset.id] ? <video src={assetUrls[asset.id]} controls playsInline preload="metadata" /> : <div className="media-link-card"><Film size={24} /><span>Preparing video…</span></div>}</div>
        <div className="card-pad"><span className="chip">{String(asset.metadata.topic || "Legal learning")}</span><h3>{asset.title}</h3><p>Uploaded to LawHub</p><div className="media-actions"><button className="secondary-button" type="button" onClick={() => void share(asset)}><Copy size={14} /> Share with students</button></div></div>
      </article>)}
    </section>
    {!youtubeVideos.length && !assets.length && <div className="card card-pad empty">No learning videos yet. Add an OSCOLA lesson above to get started.</div>}
  </>;
}
