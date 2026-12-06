import { useEffect, useRef, useState } from "react";
import { PptxViewer, RECOMMENDED_ZIP_LIMITS } from "@aiden0z/pptx-renderer";

type Props = {
  sourceUrl: string;
  title: string;
  height: number;
};

export default function PptxVisualReader({ sourceUrl, title, height }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !sourceUrl) return;
    let cancelled = false;
    let viewer: PptxViewer | null = null;
    container.replaceChildren();
    setLoading(true);
    setError("");

    void (async () => {
      try {
        const response = await fetch(sourceUrl);
        if (!response.ok) throw new Error(`Could not load the PowerPoint presentation (${response.status}).`);
        const bytes = await response.arrayBuffer();
        if (cancelled) return;
        viewer = new PptxViewer(container, {
          fitMode: "contain",
          scrollContainer: container,
          lazyMedia: true,
          lazySlides: true,
          zipLimits: RECOMMENDED_ZIP_LIMITS,
          onRenderComplete: () => {
            if (!cancelled) {
              setLoading(false);
            }
          },
          onSlideError: (_index, error) => {
            if (!cancelled) setError(error instanceof Error ? error.message : "A slide could not be rendered.");
          },
        });
        await viewer.open(bytes, {
          renderMode: "list",
          lazyMedia: true,
          lazySlides: true,
          listOptions: { windowed: true, initialSlides: 3, batchSize: 3, overscanViewport: 1.5 },
        });
      } catch (error) {
        if (!cancelled) {
          setLoading(false);
          setError(error instanceof Error ? error.message : "This PowerPoint presentation could not be rendered.");
        }
      }
    })();

    return () => {
      cancelled = true;
      viewer?.destroy();
      container.replaceChildren();
    };
  }, [sourceUrl]);

  return (
    <div className="pptx-visual-reader" style={{ height }} aria-label={`Visual preview of ${title}`}>
      {loading && <div className="pptx-visual-loading">Rendering original slide design…</div>}
      {error && <div className="pptx-visual-loading" role="status">{error}</div>}
      <div ref={containerRef} className="pptx-visual-canvas" />
    </div>
  );
}
