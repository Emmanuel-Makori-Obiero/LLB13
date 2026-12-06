# TODO

## Multi-admin access and secure account management
- The original verified primary administrator can grant and revoke administrator access for existing verified registered accounts from the Admin dashboard.
- Newly designated administrators are recognized by the application and server-side authorization checks, can use the existing admin dashboard, and can create, update and delete shared timetable lessons and proposals.
- Non-primary administrators cannot grant or revoke admin roles, delete the primary admin, or delete another admin account; the primary admin cannot accidentally remove their own primary role.
- Role status is visible beside each registered account, and account removal does not delete files before an authorization rejection.

## Shared timetable editing and history
- Administrators can update existing shared timetable lessons and revise saved timetable proposals using the existing admin workflow.
- An earlier saved proposal remains in history when edited; the revised draft is separately reviewable and only changes the live timetable after approval.
- Routine new/current timetable proposals continue rejecting invalid weekend dates and accidental past schedules; an explicitly historical proposal can be edited intentionally.

## AI timetable proposer fallback reliability
- Default and environment-configured fallback chains remove duplicate entries before calls while preserving intentional alternative API keys.
- The `exam_analysis` feature makes one bounded attempt per model; a failure, 400/429, network error or timeout immediately advances to the next model with the same request. Rotate to the next configured key slot on the next route for that provider, without retrying the same model or sibling keys. Use an eight-second cap for ordinary prompts and a longer bounded cap for large document analyses.
- Keep currently supported Gemini, Groq, and OpenRouter model IDs, remove model routes that return confirmed 404s, and preserve useful provider/model/status diagnostics when all fallbacks fail.
- Try configured independent-provider fallbacks before slower routes; each request starts at the newest numbered key slot (such as `GEMINI_API_KEY_7`) and rotates through older slots only as later models are attempted. Diagnostics identify missing key names and the exact attempted slot without exposing values.


## Exam-analysis persistence
- Every successful question-by-question exam analysis is saved automatically to the requesting user's private history with paper title, source-document reference, supplied answers, result and timestamp.
- Users can reopen prior saved analyses after navigating away or refreshing; records remain owner-scoped with database-enforced RLS.
- A failed save leaves the generated analysis visible, reports that it was not saved, restores an account-keyed tab draft after navigation or refresh, warns on page exit, and provides an idempotent retry; the UI never shows success until Supabase confirms.
- No exam paper or analysis is silently copied into the shared Library. Run typecheck, all tests and production build; verify the live table, grants and owner policy without mutating real analysis data.
- Exam analysis uses document-wide retrieval for exactly one selected paper instead of embedding the full paper twice in one request; it includes every indexed chunk up to the explicit 24-chunk cap and rejects larger papers rather than silently sampling. Submitted answers are preserved up to the visible 17,000-character limit; a 10,000-character paper receives the longer bounded timeout.

## Legal Arena debate persistence and legal-scope quality
- Signed-in participants can return to a list of up to 25 saved debate rooms; the app automatically restores an in-progress room once per visit and offers explicit reopen/review controls for other rooms.
- Invite-link opening/sharing is not represented as a join. A join is acknowledged only after the invitee signs in, selects the opposing side, and successfully invokes the secured join operation; the host sees the participant name, side, and live status, including through polling when realtime notifications are unavailable.
- Keep the legal motion visible throughout the match and persist the generated court question—not a broad topic label—as the room motion.
- Case generation accepts legal topics only, cites only provided verified Kenya Law results, requires all six balanced case-packet sections, rejects irrelevant Boolean/search/computer jargon, and retries an invalid draft once before discarding it.
- Constrain case-setter, live-opponent/commentator, and final-evaluator prompts to material legal issues, evidence, authority, inference, procedure, and remedies. Validate with the full test suite, project check, and production build.


## Legal notes review and transcript rerun
- A student can paste or upload typed/transcribed legal notes and receive a researched review that corrects spelling and meaning and checks case names, citations, legal claims, and omissions; the original is retained separately and the corrected notes remain editable.
- AI-generated search phrases are checked against opened official Kenya Law judgments/legislation; each authority is labelled verified only when the official document was readable, while not-found/not-checked authorities and unresolved law stay explicit. Do not claim 100% accuracy or treat a search result title as proof of a holding.
- Do not silently sample the note: include every indexed section up to the bounded 24-chunk cap and give a clear split-and-retry message above it. Failed research or malformed model output must not overwrite the user's notes or appear as a completed review.
- Save review history privately with owner-scoped RLS; allow reopening prior reports and corrected notes. Do not share anything with the group automatically.
- Let a student explicitly publish edited corrected notes to the shared Library with AI indexing, and show a success/failure status.
- In Transcript, open a notes review from generated notes and allow a rerun using those generated/edited notes instead of only the original transcript. Run project check, full tests, and build.


## Wallpaper rendering and member default
- Built-in theme wallpapers and separately uploaded personal wallpapers render as page backgrounds in both light and dark themes; profile avatars are never backgrounds.
- The primary admin can choose or clear a platform-default theme from the Admin page. It applies only when an account has no explicit personal theme or custom wallpaper; personal themes, uploaded wallpapers, and avatars remain untouched, and the default is stored server-side.


## Timetable editing and AI proposal reliability
- Admins can manually update shared group timetable lessons through the existing interface, with clear errors for invalid dates or actual save failures.
- An AI timetable proposal continues through the configured provider fallback chain when an individual provider/model is unavailable, then saves a usable proposal for admin review; no provider credential values are exposed.

## Library controls
- Remove the Library AI/Librarian search control and its output panel, and remove the per-material Summarise button and summary panel; keep unrelated Library search, reading, indexing, editing, and admin organization features intact.


## Law Reels feature
- [ ] Students can open a signed-in `/reels` feature from the workspace and watch administrator-published law videos in a phone-first vertical snap-scroll feed.
- [ ] Each video supports muted visibility-based autoplay, pause/play, mute/unmute, progress, captions, topic label, and next/previous navigation without leaving the feed.
- [ ] The administrator can upload many videos with title, caption, topic/category, optional cover image, ordering, and visibility controls, and can update or delete existing videos.
- [ ] Database RLS ensures students can read only visible published feed items and only authorized administrators can manage feed rows and files.
- [ ] The public Features directory explains the feature and the route manifest includes `/reels`.

## UK and Kenyan case-law search
- [ ] Students can search All, Kenya, or UK from the Case Laws feature; an All search combines existing Kenya Law results with a live, single-query search of The National Archives Find Case Law API, and a UK-only search uses that official UK source.
- [ ] Search results clearly identify jurisdiction and source, include case title and available citation/date/court metadata, and link to the original judgment; results are not represented as exhaustive, and UK coverage limits are explained.
- [ ] A curated starter list includes verified foundational UK case metadata (including Donoghue v Stevenson) so older authorities can be found when the live API does not return them; the curated list contains metadata and outbound source links only, not copied judgment text or copied search results.
- [ ] Automated discovery does not scrape or store BAILII search results or judgment pages, bulk-download UK judgments, or build a UK judgment index. The Find Case Law search runs only in response to a user query, and the page displays the Open Justice Licence v2.0 attribution.
- [ ] Kenyan case briefs continue to work. UK judgment text is not fetched or sent to AI until the applicable National Archives computational-analysis licence is granted; the student-requested UK AI summary remains incomplete until that permission is confirmed.

## Integrated Law Clubs feature
- [x] A signed-in club manager can create a club profile in Law Hub and immediately copy a shareable `lawhub.co.ke/clubs/<slug>` link; club details, logo/cover, committee roles/photos, and activities can be edited later.
- [x] Public `/clubs/:slug` routes load directly without signing in and fill the page template from the saved club profile, leadership, and published activities; there is no wildcard subdomain or DNS setup.
- [x] Clubs can publish/unpublish activities, choose whether each activity appears in the public landing-page carousel, and open or close activity registration.
- [x] Public member and activity forms submit to the Law Hub database with club/activity associations; the club owner can review submissions in an authenticated inbox, while anonymous visitors and other clubs cannot read them.
- [x] Storage rules restrict club image uploads/management to the owning club account; public access is limited to published club-facing content and public images.
- [x] The existing administrator-managed club-poster carousel remains separate and unchanged; the WhatsApp bot is not part of this feature.
- [x] Route manifest and feature guide include both management and public club paths. Run focused tests, `npm run check`, and `npm run build`; inspect RLS grants and policies before applying the additive migration to the live project.
