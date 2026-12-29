import { useState } from "react";
import { AlertTriangle, Download, X } from "lucide-react";

const ANDROID_APK_URL = "/lawhub-android.apk";

export default function AndroidDownloadButton({ className }: { className: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}><Download size={16} /> Download Android app</button>
      {open && <div className="pwa-guide-backdrop" role="presentation" onClick={() => setOpen(false)}>
        <section className="pwa-guide" role="dialog" aria-modal="true" aria-labelledby="android-download-guide-title" onClick={(event) => event.stopPropagation()}>
          <button type="button" className="pwa-guide-close" aria-label="Close Android download guide" onClick={() => setOpen(false)}><X size={18} /></button>
          <p className="pwa-guide-kicker">Android installation guide</p>
          <h2 id="android-download-guide-title">Install the Law Hub app safely.</h2>
          <ol className="pwa-guide-steps">
            <li>Tap <strong>Download APK</strong> below and wait for the download to finish.</li>
            <li>When Android shows <strong>Permission required</strong>, tap <strong>Settings</strong>.</li>
            <li>Enable <strong>Allow from this source</strong> for the browser or My Files, then return to the APK and tap it again.</li>
            <li>Complete installation, then open <strong>Law Hub</strong> from your app list.</li>
          </ol>
          <div className="pwa-guide-warning"><AlertTriangle size={18} aria-hidden="true" /><p><strong>About the “harmful app” warning:</strong> Android or Play Protect may warn because this APK is distributed directly rather than through Google Play. Only continue if you downloaded it from the official Law Hub website or GitHub release. If you do not trust the source, cancel the installation.</p></div>
          <a className="pwa-guide-done" href={ANDROID_APK_URL} download onClick={() => setOpen(false)}><Download size={15} /> Download APK</a>
        </section>
      </div>}
    </>
  );
}
