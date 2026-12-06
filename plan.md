

## Law Reels feature

### Product and design
Create an Android-first, authenticated vertical video feed for law students. The feed uses a full-height snap-scrolling stage with one video per viewport, muted autoplay when visible, pause/play, mute/unmute, progress, captions, topic labels, and previous/next controls. Reuse the hub's forest, oxblood, cream, and moss palette: focused, editorial, and low-distraction rather than a generic social-media clone.

The administrator gets a management panel inside Admin with upload fields for video, title, caption, topic, optional cover image, order, and visibility. Videos use the existing `media` bucket and signed URLs; only super administrators can create, update, publish, or delete feed items.

### Implementation
- Add a `law_reels` migration with metadata, ordering, visibility, timestamps, indexes, RLS, grants, and storage policies.
- Add `LawReel` shared type and repository methods for student listing, admin listing, upload, update, and deletion.
- Add `/reels` route and navigation entry. Load signed video/cover URLs and use IntersectionObserver to control playback.
- Add `AdminLawReels` to the authenticated admin dashboard.
- Update the public feature catalog and route manifest.
- Validate with `npm run build` and `git diff --check`, then commit and push to `origin/main`.

### Project structure
`src/LawReelsPage.tsx` owns the student feed; `src/AdminLawReels.tsx` owns admin upload and management; `src/data/types.ts` and `src/data/repository.ts` own the data contract; `supabase/migrations/` owns database and RLS; `src/law-reels.css` owns responsive feed styling.

## Case-law search across Kenya and the UK

### Product and source constraints
Keep the existing phone-first case-law page and its All / Kenya / UK scope control. One interactive UK query uses The National Archives Find Case Law Atom API, identifies UK results and their source, and links to the original case. Search should be on demand only; do not bulk-download or index judgments. Remove BAILII and generic web-search scraping from automated UK discovery. A curated starter collection supplies only verified case title, citation, date, subject labels, and an outbound source link for older foundational cases that the live archive may not return. Show the Open Justice Licence v2.0 attribution and be clear that Find Case Law coverage is incomplete.

UK judgment text must not be fetched or sent to AI by this feature until the applicable National Archives computational-analysis licence has been granted. Keep the existing Kenya Law judgment brief unchanged. The UK summary request remains an open requirement; do not claim that it is delivered before permission is confirmed.

### Implementation
- Keep the existing Kenya search and cause-list behavior. For case-law scope `all`, combine Kenyan results with one official Find Case Law Atom query; `uk` uses that UK query alone.
- Parse only official Find Case Law Atom metadata and validate canonical judgment links. Return a source and jurisdiction badge for each result.
- Add a bounded curated UK landmark metadata set and match it against the user’s query; store no judgment text or copied search results.
- Keep UK result actions link-only and reject UK judgment-text retrieval in the Edge Function until a licence is confirmed.
- Update the existing case-law page copy, no-results and attribution text, and regression tests. Keep the present visual design and responsive styles.

### Project structure
`src/KenyaLawCasesPage.tsx` owns case search and source-link presentation; `src/lib/kenyaLaw.ts` merges cached/curated metadata with live Edge Function results; `src/lib/ukCases.ts` contains curated metadata only; `supabase/functions/kenya-law-search/index.ts` orchestrates source-specific searches and blocks UK judgment-text extraction; `supabase/functions/kenya-law-search/sources.ts` parses and validates official UK Atom entries alongside Kenya links; `tests/kenya-law-search.test.mjs` covers the combined search and source boundaries.

## Law Clubs feature

### Product and design
Build club pages inside Law Hub on the selected subdirectory URL, `lawhub.co.ke/clubs/<slug>`. Clubs enter and update their details from the signed-in Law Clubs workspace; the public page fills its template from that saved profile, committee, and activity data. Each club receives a shareable link as soon as its profile is saved. Club activities may be individually featured in a carousel on the public Law Hub landing page.

Public pages support open club-member and activity registration forms. Submissions are associated with the club and optional activity, then visible only in that club owner's authenticated inbox. The public page shows club identity, images, leadership roles, activities, and chosen links; registration contact details remain private. The current MVP uses the account that created the club as its manager. It does not include the WhatsApp bot, wildcard subdomains, or any DNS changes.

### Implementation
- Add additive Supabase tables for club profiles, committee/roles, activities, and private registration submissions with explicit grants, owner/public RLS, bounded form fields, and a dedicated image bucket.
- Add shared club data types and owner-scoped/public-safe repository methods for profiles, committee, activities, uploads, featured activities, and registrations.
- Add the authenticated `/clubs` manager, including profile editing, image upload, share-link copy, committee management, activity publishing/featuring, and a private registration inbox.
- Add anonymous-accessible `/clubs/:slug` pages with member and activity forms that write submissions to the connected Law Hub database.
- Add a separate public landing-page carousel for featured club activities; keep the existing admin-managed club-poster carousel unchanged.
- Update routes, feature discovery, tests, and this backlog. Validate with project checks, focused tests, and the production build; apply only the reviewed additive migration after checking live migration history, then push the validated code to `origin/main`.
