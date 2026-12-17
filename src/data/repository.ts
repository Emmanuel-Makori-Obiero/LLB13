import { makeId } from "../lib/uuid";
import { Upload as TusUpload } from "tus-js-client";
import { createClient } from "@supabase/supabase-js";
import type {
  AdminAccount,
  ApprovedGroupLeader,
  GroupLeaderRequest,
  Assignment,
  AssignmentStatus,
  GroupAttendance,
  GroupAttendanceStatus,
  GroupAttendanceSummary,
  GroupMaterialShare,
  GroupMaterialContentKind,
  GroupAnnouncement,
  DirectoryUser,
  DirectMessage,
  DirectMessageContact,
  GroupMaterialShareScope,
  GroupSession,
  Discussion,
  ExamAnalysisDraft,
  Lesson,
  Material,
  MediaResource,
  Member,
  SavedExamAnalysis,
  Todo,
  Unit,
  TimetableProposal,
  SharedTimetableUpload,
  StudyGroup,
  StudyGroupMember,
  ClubPoster,
  LawClub,
  LawClubActivity,
  LawClubCommitteeMember,
  LawClubFeaturedActivity,
  LawClubPublicPageData,
  LawClubRegistration,
  DailyCase,
  LawReel,
} from "./types";
import { isThemeId, type ThemeId } from "../lib/appearance";
import { createVideoPoster, createVideoPosterFromUrl, normalizeCarouselImages, normalizeSinglePhotoImage } from "../lib/lawReels";

type CreateLawReelInput = {
  title: string;
  caption: string;
  topic: string;
  sortOrder: number;
  isPublished: boolean;
  onProgress?: (percent: number) => void;
} & (
  | { mediaType: "video"; video: File; cover?: File | null }
  | { mediaType: "image"; image: File }
  | { mediaType: "carousel"; images: File[]; audio?: File | null }
);

export type LibraryUploadPhase = "reading" | "checking" | "uploading" | "saving" | "indexing" | "complete" | "blocked" | "error";

export type Group13Repository = {
  getUnits: () => Promise<Unit[]>;
  getMaterials: () => Promise<Material[]>;
  getAssignments: () => Promise<Assignment[]>;
  getDiscussions: () => Promise<Discussion[]>;
  getMembers: () => Promise<Member[]>;
  getStats: () => Promise<{
    streak: number;
    completed: number;
    total: number;
    focus: string;
  }>;
  updateAssignmentStatus: (
    id: string,
    status: AssignmentStatus,
  ) => Promise<void>;
  createMaterial: (
    material: Omit<Material, "id">,
    file?: File,
    onProgress?: (phase: LibraryUploadPhase) => void,
  ) => Promise<Material>;
  updateMaterial: (
    id: string,
    material: Omit<Material, "id">,
  ) => Promise<Material>;
  updateMaterialIngestion: (id: string, status: Material["ingestion_status"], error?: string | null) => Promise<Material>;
  createAssignment: (assignment: Omit<Assignment, "id">) => Promise<Assignment>;
  getTodos: () => Promise<Todo[]>;
  createTodo: (todo: Omit<Todo, "id">) => Promise<Todo>;
  toggleTodo: (id: string, completed: boolean) => Promise<void>;
  getMedia: () => Promise<MediaResource[]>;
  createMedia: (media: Omit<MediaResource, "id">) => Promise<MediaResource>;
  isSuperAdmin: () => Promise<boolean>;
  isPrimaryAdmin: () => Promise<boolean>;
  deleteMaterial: (material: Material) => Promise<void>;
  createMeeting: (title: string, leader: string) => Promise<Discussion>;
  deleteMeeting: (id: string) => Promise<void>;
  deleteMyAccount: () => Promise<void>;
  adminListAccounts: () => Promise<AdminAccount[]>;
  adminSetAccountAdmin: (id: string, enabled: boolean) => Promise<void>;
  adminRemoveAccount: (id: string) => Promise<void>;
  adminUpdateMember: (
    name: string,
    changes: Partial<Pick<Member, "role" | "units" | "section" | "progress">>,
  ) => Promise<void>;
  adminCreateMember: (member: Member) => Promise<void>;
  adminDeleteMember: (name: string) => Promise<void>;
  adminUpdateUnitRepresentatives: (
    id: string,
    representatives: string[],
  ) => Promise<void>;
  getTimetable: () => Promise<Lesson[]>;
  getPersonalTimetable: () => Promise<Lesson[]>;
  createLesson: (lesson: Omit<Lesson, "id" | "created_by">) => Promise<Lesson>;
  createPersonalLesson: (lesson: Omit<Lesson, "id" | "created_by">) => Promise<Lesson>;
  updateLesson: (
    id: string,
    lesson: Omit<Lesson, "id" | "created_by">,
  ) => Promise<Lesson>;
  updatePersonalLesson: (id: string, lesson: Omit<Lesson, "id" | "created_by">) => Promise<Lesson>;
  deleteLesson: (id: string) => Promise<void>;
  deletePersonalLesson: (id: string) => Promise<void>;
  getTimetableProposals: () => Promise<TimetableProposal[]>;
  createTimetableProposal: (
    proposal: Pick<
      TimetableProposal,
      | "title"
      | "instruction"
      | "source_filename"
      | "proposed_lessons"
      | "rationale"
    >,
  ) => Promise<TimetableProposal>;
  approveTimetableProposal: (id: string) => Promise<number>;
  rollbackTimetableProposal: (id: string) => Promise<number>;
  rejectTimetableProposal: (id: string) => Promise<void>;
  deleteTimetableProposal: (id: string) => Promise<void>;
  getLatestTimetableUpload: () => Promise<SharedTimetableUpload | null>;
  createTimetableUpload: (upload: Pick<SharedTimetableUpload, "filename" | "mime_type" | "extracted_text" | "structured_rows">) => Promise<SharedTimetableUpload>;
  updateTimetableUpload: (id: string, structured_rows: SharedTimetableUpload["structured_rows"]) => Promise<void>;
  adminCreateUnit: (
    unit: Pick<Unit, "name" | "code" | "lead">,
  ) => Promise<Unit>;
  adminDeleteUnit: (id: string) => Promise<void>;
  getExamAnalyses: () => Promise<SavedExamAnalysis[]>;
  saveExamAnalysis: (draft: ExamAnalysisDraft) => Promise<SavedExamAnalysis>;
  getGroupMemberLimit: () => Promise<number>;
  getDefaultWallpaperTheme: () => Promise<ThemeId | null>;
  adminSetDefaultWallpaperTheme: (themeId: ThemeId | null) => Promise<void>;
  getAuthenticatedHomeDesign: () => Promise<"old" | "new">;
  adminSetAuthenticatedHomeDesign: (design: "old" | "new") => Promise<void>;
  canCreateStudyGroup: () => Promise<boolean>;
  getMyStudyGroup: () => Promise<{ group: StudyGroup; members: StudyGroupMember[] } | null>;
  getStudyGroupMembers: (groupId: string) => Promise<StudyGroupMember[]>;
  createStudyGroup: (name: string) => Promise<StudyGroup>;
  joinStudyGroup: (inviteCode: string) => Promise<string>;
  leaveStudyGroup: () => Promise<void>;
  getGroupInviteCode: (groupId: string) => Promise<string>;
  resetGroupInviteCode: (groupId: string) => Promise<string>;
  renameStudyGroup: (groupId: string, name: string) => Promise<void>;
  removeStudyGroupMember: (groupId: string, userId: string) => Promise<void>;
  deleteStudyGroup: (groupId: string) => Promise<void>;
  getGroupSessions: (groupId: string) => Promise<GroupSession[]>;
  getAllGroupSessions: () => Promise<GroupSession[]>;
  createGroupSession: (input: Pick<GroupSession, "group_id" | "kind" | "title" | "session_date" | "project_label" | "check_in_cutoff">) => Promise<void>;
  closeGroupSession: (sessionId: string) => Promise<void>;
  deleteGroupSession: (sessionId: string) => Promise<void>;
  markGroupAttendance: (sessionId: string, userId: string, status: GroupAttendanceStatus, note?: string) => Promise<void>;
  clearGroupSessionAttendance: (sessionId: string) => Promise<number>;
  checkInGroupSession: (sessionId: string) => Promise<GroupAttendanceStatus>;
  getGroupAttendanceForSessions: (sessionIds: string[]) => Promise<GroupAttendance[]>;
  getGroupAttendanceSummary: (groupId: string, from: string, to: string) => Promise<GroupAttendanceSummary[]>;
  getGroupAnnouncements: (groupId: string) => Promise<GroupAnnouncement[]>;
  createGroupAnnouncement: (groupId: string, title: string, body: string, pinned?: boolean) => Promise<GroupAnnouncement>;
  getAllStudyGroups: () => Promise<StudyGroup[]>;
  getLecturerAttendanceSummary: (from: string, to: string) => Promise<GroupAttendanceSummary[]>;
  getGroupMaterialShares: (groupId: string) => Promise<GroupMaterialShare[]>;
  createGroupMaterialShare: (input: {
    group_id: string;
    title: string;
    share_scope: GroupMaterialShareScope;
    session_id?: string | null;
    unit_name?: string | null;
    material_id?: string | null;
    content_kind?: GroupMaterialContentKind;
  }, file?: File) => Promise<GroupMaterialShare>;
  markGroupMaterialPublished: (shareId: string, libraryMaterialId: string) => Promise<void>;
  adminListGroupLeaders: () => Promise<ApprovedGroupLeader[]>;
  adminSetGroupLeaderEmail: (email: string, enabled: boolean) => Promise<void>;
  getMyGroupLeaderRequest: () => Promise<GroupLeaderRequest | null>;
  submitGroupLeaderRequest: (message?: string) => Promise<GroupLeaderRequest>;
  adminListGroupLeaderRequests: () => Promise<GroupLeaderRequest[]>;
  adminReviewGroupLeaderRequest: (id: string, decision: "approved" | "rejected") => Promise<void>;
  getActiveClubPosters: () => Promise<ClubPoster[]>;
  adminCreateClubPoster: (input: { title: string; file: File; linkUrl: string; aiAnalysis: string; onProgress?: (stage: "checking" | "uploading" | "saving") => void }) => Promise<ClubPoster>;
  adminDeleteClubPoster: (poster: ClubPoster) => Promise<void>;
  getMyLawClubs: () => Promise<LawClub[]>;
  getPublicLawClubBySlug: (slug: string) => Promise<LawClubPublicPageData | null>;
  createLawClub: (input: Pick<LawClub, "name" | "university" | "tagline" | "description" | "website_url" | "instagram_url">) => Promise<LawClub>;
  updateLawClub: (id: string, patch: Partial<Pick<LawClub, "name" | "university" | "tagline" | "description" | "website_url" | "instagram_url" | "logo_url" | "cover_url" | "is_published" | "member_registration_open">>) => Promise<LawClub>;
  getLawClubCommittee: (clubId: string) => Promise<LawClubCommitteeMember[]>;
  saveLawClubCommittee: (clubId: string, rows: Array<Pick<LawClubCommitteeMember, "name" | "role" | "photo_url" | "sort_order">>) => Promise<LawClubCommitteeMember[]>;
  getLawClubActivities: (clubId: string) => Promise<LawClubActivity[]>;
  saveLawClubActivity: (input: Omit<LawClubActivity, "id" | "created_at"> & { id?: string }) => Promise<LawClubActivity>;
  deleteLawClubActivity: (clubId: string, id: string) => Promise<void>;
  submitLawClubRegistration: (input: Pick<LawClubRegistration, "club_id" | "activity_id" | "kind" | "name" | "email" | "phone" | "message">) => Promise<void>;
  getLawClubRegistrations: (clubId: string) => Promise<LawClubRegistration[]>;
  uploadLawClubAsset: (clubId: string, file: File) => Promise<string>;
  getFeaturedLawClubActivities: () => Promise<LawClubFeaturedActivity[]>;
  getLawReels: (reelId?: string) => Promise<LawReel[]>;
  adminGetLawReels: () => Promise<LawReel[]>;
  adminGenerateLawReelCover: (reel: LawReel) => Promise<LawReel>;
  adminCreateLawReel: (input: CreateLawReelInput) => Promise<LawReel>;
  adminUpdateLawReel: (id: string, input: Pick<LawReel, "title" | "caption" | "topic" | "sort_order" | "is_published">) => Promise<LawReel>;
  adminDeleteLawReel: (reel: LawReel) => Promise<void>;
  getDailyCase: () => Promise<DailyCase | null>;
  getMyDirectoryProfile: () => Promise<DirectoryUser | null>;
  getDirectoryUser: (userId: string) => Promise<DirectoryUser | null>;
  setMyUsername: (username: string) => Promise<DirectoryUser>;
  searchDirectoryUsers: (query: string) => Promise<DirectoryUser[]>;
  getDirectMessages: (otherUserId: string) => Promise<DirectMessage[]>;
  getDirectMessageContacts: () => Promise<DirectMessageContact[]>;
  sendDirectMessage: (recipientId: string, body: string) => Promise<DirectMessage>;
  markDirectMessagesDelivered: (senderId: string) => Promise<void>;
  markDirectMessagesRead: (senderId: string) => Promise<void>;
};

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as
  | string
  | undefined;
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);
export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!)
  : null;

export async function uploadUserAsset(
  kind: "avatar" | "wallpaper",
  file: File,
): Promise<string> {
  if (!supabase) throw new Error("Supabase is not configured.");
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user)
    throw new Error("Please sign in before uploading profile images.");
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
  const path = `${user.id}/${kind}-${Date.now()}-${safeName}`;
  const upload = await supabase.storage
    .from("profiles")
    .upload(path, file, { upsert: false });
  if (upload.error)
    throw new Error(`Could not upload ${kind}: ${upload.error.message}`);
  return supabase.storage.from("profiles").getPublicUrl(path).data.publicUrl;
}

const MATERIAL_COLUMNS =
  "id,title,author,type,unit,topic,date,source,url,storage_path,owner_id,sharing_scope,university,file_sha256,target_years,archive_path,exam_year,exam_session,course_code,paper_variant,mime_type,file_size,ingestion_status,ingestion_error,metadata_confidence";
const DISCUSSION_COLUMNS =
  "id,title,day,time,leader,status,prep,topics,instant,created_by";
const LAW_CLUB_PROFILE_COLUMNS = "id,slug,name,university,tagline,description,website_url,instagram_url,logo_url,cover_url,is_published,member_registration_open,created_at";
const LAW_CLUB_COMMITTEE_COLUMNS = "id,club_id,name,role,photo_url,sort_order,created_at";
const LAW_CLUB_ACTIVITY_COLUMNS = "id,club_id,title,summary,description,cover_url,starts_at,venue,is_published,is_featured,registration_open,created_at";
const LAW_CLUB_REGISTRATION_COLUMNS = "id,club_id,activity_id,kind,name,email,phone,message,created_at";

function db() {
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase;
}

async function requireLawClubOwner(clubId: string) {
  const client = db();
  const { data: { user }, error: authError } = await client.auth.getUser();
  if (authError || !user) throw new Error("Sign in to manage a Law Club.");
  const { data: isOwner, error } = await client.rpc("is_law_club_owner", { p_club_id: clubId });
  if (error) throw new Error(`Could not verify Law Club ownership: ${error.message}`);
  if (isOwner !== true) throw new Error("You do not have permission to manage this Law Club.");
  return { client };
}

function makeLawClubSlug(name: string) {
  const slug = name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 90);
  return slug.length >= 3 ? slug : `law-${slug || "club"}`;
}

function normalizeLawClubUrl(value: string | null | undefined, kind: "website" | "instagram" | "image") {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) return null;
  let candidate = trimmed;
  if (kind === "instagram" && /^@[a-z0-9._]+$/i.test(trimmed)) {
    candidate = `https://www.instagram.com/${trimmed.slice(1)}`;
  } else if (!/^https?:\/\//i.test(trimmed)) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) throw new Error("Use an http or https link.");
    candidate = `https://${trimmed}`;
  }
  try {
    const parsed = new URL(candidate);
    if ((parsed.protocol !== "http:" && parsed.protocol !== "https:") || !parsed.hostname) throw new Error();
    return parsed.toString();
  } catch {
    throw new Error(`Enter a valid ${kind === "instagram" ? "Instagram" : kind} URL.`);
  }
}

const fileHashCache = new WeakMap<Blob, string>();
async function sha256File(file: Blob): Promise<string> {
  const cached = fileHashCache.get(file);
  if (cached) return cached;
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  const fingerprint = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  fileHashCache.set(file, fingerprint);
  return fingerprint;
}

export async function findLibraryMaterialDuplicate(
  file: File,
  title?: string,
  expectedHash?: string,
  context?: Partial<Pick<Material, "type" | "unit" | "topic" | "date" | "source" | "exam_year" | "exam_session" | "course_code" | "paper_variant">> & { id?: string },
): Promise<Material | null> {
  const client = db();
  const fileHash = expectedHash ?? await sha256File(file);
  const { data: exact, error: exactError } = await client
    .from("materials")
    .select(MATERIAL_COLUMNS)
    .eq("file_sha256", fileHash)
    .neq("id", context?.id ?? "")
    .limit(1)
    .maybeSingle();
  if (exactError) throw new Error(`Could not check Library duplicates: ${exactError.message}`);
  if (exact) return exact as Material;

  const normalize = (value?: string | null) => (value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .replace(/\.[a-z0-9]{1,5}$/i, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
  const cleanTitle = normalize(title);
  const fileName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-").toLocaleLowerCase();
  const { data: matches, error: matchesError } = await client
    .from("materials")
    .select(MATERIAL_COLUMNS)
    .neq("id", context?.id ?? "")
    .not("storage_path", "is", null)
    .limit(2000);
  if (matchesError) throw new Error(`Could not check existing Library entries: ${matchesError.message}`);
  for (const candidate of matches ?? []) {
    const legacy = candidate as Material;
    if (!legacy.storage_path) continue;
    const candidateTitle = normalize(legacy.title);
    const sameTitle = Boolean(cleanTitle && candidateTitle === cleanTitle);
    const sameType = normalize(legacy.type) === normalize(context?.type);
    const sameUnit = normalize(legacy.unit) === normalize(context?.unit);
    const samePastPaperMetadata = Boolean(
      normalize(context?.type) === "past paper" &&
      context?.course_code && legacy.course_code &&
      normalize(context.course_code) === normalize(legacy.course_code) &&
      context.exam_year && legacy.exam_year === context.exam_year &&
      normalize(context.exam_session) === normalize(legacy.exam_session) &&
      normalize(context.paper_variant || "regular") === normalize(legacy.paper_variant || "regular"),
    );
    const titleTokens = new Set(cleanTitle.split(" ").filter(Boolean));
    const candidateTokens = new Set(candidateTitle.split(" ").filter(Boolean));
    const sharedTokens = [...titleTokens].filter((token) => candidateTokens.has(token)).length;
    const similarTitle = titleTokens.size >= 3 && candidateTokens.size >= 3 && sharedTokens / Math.max(titleTokens.size, candidateTokens.size) >= 0.9;
    if (samePastPaperMetadata || (sameTitle && sameType && (sameUnit || !context?.unit)) || (similarTitle && sameType && sameUnit)) {
      return legacy;
    }
    const savedName = legacy.storage_path.split("/").pop()?.toLocaleLowerCase();
    if (legacy.file_sha256 || !legacy.url || (!sameTitle && savedName !== fileName)) continue;
    try {
      const response = await fetch(legacy.url);
      if (response.ok && await sha256File(await response.blob()) === fileHash) return legacy;
    } catch {
      // An inaccessible old file is not treated as a confirmed duplicate.
    }
  }
  return null;
}

type UserStorageFiles = { materials: string[]; media: string[]; profiles: string[] };

// Storage objects do not cascade with database rows. Collect paths read-only so
// the authoritative account-removal RPC can run before any cross-account delete.
async function collectUserFiles(userId: string, strict = false): Promise<UserStorageFiles> {
  const client = db();
  const failIfStrict = (message: string) => {
    if (strict) throw new Error(message);
  };
  const { data: rows, error: materialsError } = await client
    .from("materials")
    .select("storage_path")
    .eq("owner_id", userId);
  if (materialsError) failIfStrict(`Could not prepare account file cleanup: ${materialsError.message}`);
  const materials = (rows ?? [])
    .map((row) => row.storage_path as string | null)
    .filter((path): path is string => Boolean(path));

  const { data: mediaRows, error: mediaError } = await client
    .from("media_assets")
    .select("storage_path")
    .eq("owner_id", userId);
  if (mediaError) failIfStrict(`Could not prepare account media cleanup: ${mediaError.message}`);
  const media = (mediaRows ?? [])
    .map((row) => row.storage_path as string | null)
    .filter((path): path is string => Boolean(path));

  const { data: images, error: profileError } = await client.storage.from("profiles").list(userId);
  if (profileError) failIfStrict(`Could not prepare profile image cleanup: ${profileError.message}`);
  const profiles = (images ?? []).map((image) => `${userId}/${image.name}`);
  return { materials, media, profiles };
}

async function removeUserFiles(files: UserStorageFiles, strict = false) {
  const client = db();
  const failIfStrict = (message: string) => {
    if (strict) throw new Error(message);
  };
  if (files.materials.length) {
    const { error } = await client.storage.from("materials").remove(files.materials);
    if (error) failIfStrict(`Could not remove account materials: ${error.message}`);
  }
  if (files.media.length) {
    const { error } = await client.storage.from("media").remove(files.media);
    if (error) failIfStrict(`Could not remove account media: ${error.message}`);
  }
  if (files.profiles.length) {
    const { error } = await client.storage.from("profiles").remove(files.profiles);
    if (error) failIfStrict(`Could not remove profile images: ${error.message}`);
  }
}

async function readRequired<T>(
  table: string,
  query: () => Promise<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  if (!supabase)
    throw new Error(
      "Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local.",
    );
  const { data, error } = await query();
  if (error)
    throw new Error(`Supabase query failed for ${table}: ${error.message}`);
  return data ?? [];
}

const supabaseRepository: Group13Repository = {
  getDailyCase: async () => {
    if (!supabase) throw new Error("Not connected.");
    const { data: documents, error: documentsError } = await supabase
      .from("ai_documents")
      .select("id,title,citation,created_at")
      .eq("scope", "library")
      .order("created_at", { ascending: false })
      .limit(100);
    if (documentsError) throw new Error(`Could not load the daily case: ${documentsError.message}`);
    if (!documents?.length) return null;
    const caseLike = documents.filter((item) => /\b(v|vs|versus)\b|ex parte|republic|attorney|director|commission|case/i.test(`${item.title ?? ""} ${item.citation ?? ""}`));
    const pool = caseLike.length ? caseLike : documents;
    const dayNumber = Math.floor(Date.now() / 86400000);
    const document = pool[dayNumber % pool.length] as { id: string; title: string; citation?: string | null };
    const { data: chunks, error: chunksError } = await supabase
      .from("ai_chunks")
      .select("content")
      .eq("document_id", document.id)
      .order("idx")
      .limit(120);
    if (chunksError) throw new Error(`Could not load the daily case text: ${chunksError.message}`);
    return {
      id: document.id,
      title: document.title,
      citation: document.citation,
      content: (chunks ?? []).map((chunk) => String(chunk.content ?? "")).filter(Boolean).join("\n\n"),
      sourceCount: chunks?.length ?? 0,
    };
  },
  getTimetable: () =>
    readRequired<Lesson>("timetable", async () =>
      supabase!
        .from("timetable")
        .select(
          "id,unit,topic,lesson_date,start_time,end_time,representative,representatives,venue,created_by",
        )
        .order("lesson_date")
        .order("start_time"),
    ),
  getPersonalTimetable: () =>
    readRequired<Lesson>("personal_timetable", async () =>
      supabase!
        .from("personal_timetable")
        .select("id,unit,topic,lesson_date,start_time,end_time,representative,representatives,venue,owner")
        .order("lesson_date")
        .order("start_time"),
    ),
  createLesson: async (lesson) => {
    if (!supabase) throw new Error("Not connected.");
    const { data, error } = await supabase
      .from("timetable")
      .insert(lesson)
      .select(
        "id,unit,topic,lesson_date,start_time,end_time,representative,representatives,venue,created_by",
      )
      .single();
    if (error) throw new Error(`Could not add lesson: ${error.message}`);
    return data as Lesson;
  },
  createPersonalLesson: async (lesson) => {
    if (!supabase) throw new Error("Not connected.");
    const { data, error } = await supabase
      .from("personal_timetable")
      .insert(lesson)
      .select("id,unit,topic,lesson_date,start_time,end_time,representative,representatives,venue,owner")
      .single();
    if (error) throw new Error(`Could not add personal event: ${error.message}`);
    return { ...data, created_by: data.owner } as Lesson;
  },
  updateLesson: async (id, lesson) => {
    if (!supabase) throw new Error("Not connected.");
    const { data, error } = await supabase
      .from("timetable")
      .update(lesson)
      .eq("id", id)
      .select(
        "id,unit,topic,lesson_date,start_time,end_time,representative,representatives,venue,created_by",
      )
      .single();
    if (error) throw new Error(`Could not update lesson: ${error.message}`);
    return data as Lesson;
  },
  updatePersonalLesson: async (id, lesson) => {
    if (!supabase) throw new Error("Not connected.");
    const { data, error } = await supabase
      .from("personal_timetable")
      .update(lesson)
      .eq("id", id)
      .select("id,unit,topic,lesson_date,start_time,end_time,representative,representatives,venue,owner")
      .single();
    if (error) throw new Error(`Could not update personal event: ${error.message}`);
    return { ...data, created_by: data.owner } as Lesson;
  },
  deleteLesson: async (id) => {
    if (!supabase) throw new Error("Not connected.");
    const { error } = await supabase.from("timetable").delete().eq("id", id);
    if (error) throw new Error(`Could not delete lesson: ${error.message}`);
  },
  deletePersonalLesson: async (id) => {
    if (!supabase) throw new Error("Not connected.");
    const { error } = await supabase.from("personal_timetable").delete().eq("id", id);
    if (error) throw new Error(`Could not delete personal event: ${error.message}`);
  },
  getTimetableProposals: () =>
    readRequired<TimetableProposal>("timetable_proposals", async () =>
      supabase!
        .from("timetable_proposals")
        .select(
          "id,title,instruction,source_filename,status,proposed_lessons,rationale,created_by,created_at,approved_at",
        )
        .order("created_at", { ascending: false }),
    ),
  createTimetableProposal: async (proposal) => {
    const { data, error } = await db()
      .from("timetable_proposals")
      .insert(proposal)
      .select(
        "id,title,instruction,source_filename,status,proposed_lessons,rationale,created_by,created_at,approved_at",
      )
      .single();
    if (error)
      throw new Error(`Could not save timetable proposal: ${error.message}`);
    return data as TimetableProposal;
  },
  approveTimetableProposal: async (id) => {
    const { data, error } = await db().rpc("admin_apply_timetable_proposal_safe", {
      proposal_id: id,
    });
    if (error)
      throw new Error(`Could not approve timetable proposal: ${error.message}`);
    const { data: record, error: verifyError } = await db()
      .from("timetable_proposals")
      .select("status")
      .eq("id", id)
      .single();
    if (verifyError)
      throw new Error(
        `Approval completed but could not be verified: ${verifyError.message}`,
      );
    if (record?.status !== "approved")
      throw new Error(
        `Approval did not complete. The proposal is still ${record?.status ?? "unknown"}.`,
      );
    return Number(data ?? 0);
  },
  rollbackTimetableProposal: async (id) => {
    const { data, error } = await db().rpc(
      "admin_rollback_timetable_proposal",
      { proposal_id: id },
    );
    if (error)
      throw new Error(`Could not roll back timetable: ${error.message}`);
    return Number(data ?? 0);
  },
  rejectTimetableProposal: async (id) => {
    const { error } = await db()
      .from("timetable_proposals")
      .update({ status: "rejected" })
      .eq("id", id)
      .eq("status", "pending");
    if (error)
      throw new Error(`Could not reject timetable proposal: ${error.message}`);
  },
  deleteTimetableProposal: async (id) => {
    const { error } = await db()
      .from("timetable_proposals")
      .delete()
      .eq("id", id);
    if (error)
      throw new Error(`Could not delete timetable proposal: ${error.message}`);
  },
  getLatestTimetableUpload: async () => {
    const { data, error } = await db()
      .from("shared_timetable_uploads")
      .select("id,filename,mime_type,structured_rows,created_by,created_at")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw new Error(`Could not load shared timetable upload: ${error.message}`);
    if (!data) return null;
    const { data: admin } = await db().rpc("is_super_admin");
    if (admin) {
      const { data: raw } = await db()
        .from("timetable_uploads")
        .select("extracted_text")
        .eq("id", data.id)
        .maybeSingle();
      return { ...data, extracted_text: raw?.extracted_text ?? "" } as SharedTimetableUpload;
    }
    return data as SharedTimetableUpload;
  },
  createTimetableUpload: async (upload) => {
    const client = db();
    const { data: raw, error: rawError } = await client
      .from("timetable_uploads")
      .insert(upload)
      .select("id,filename,mime_type,extracted_text,structured_rows,created_by,created_at")
      .single();
    if (rawError) throw new Error(`Could not share timetable upload: ${rawError.message}`);
    const { data, error } = await client
      .from("shared_timetable_uploads")
      .insert({
        id: raw.id,
        filename: raw.filename,
        mime_type: raw.mime_type,
        structured_rows: raw.structured_rows,
        created_by: raw.created_by,
        created_at: raw.created_at,
      })
      .select("id,filename,mime_type,structured_rows,created_by,created_at")
      .single();
    if (error) throw new Error(`Could not publish structured timetable upload: ${error.message}`);
    return { ...data, extracted_text: raw.extracted_text } as SharedTimetableUpload;
  },
  updateTimetableUpload: async (id, structured_rows) => {
    const { error } = await db()
      .from("shared_timetable_uploads")
      .update({ structured_rows })
      .eq("id", id);
    if (error) throw new Error(`Could not update shared timetable preview: ${error.message}`);
  },
  adminCreateUnit: async (unit) => {
    if (!supabase) throw new Error("Not connected.");
    const colors = [
      "#2F5D50",
      "#C96E52",
      "#5B6FA6",
      "#B08A3E",
      "#7A5C8E",
      "#3F7F8C",
    ];
    const { count } = await supabase
      .from("units")
      .select("id", { count: "exact", head: true });
    const { data, error } = await supabase
      .from("units")
      .insert({
        ...unit,
        progress: 0,
        next: "To be scheduled",
        color: colors[(count ?? 0) % colors.length],
      })
      .select("id,name,code,lead,representatives,progress,next,color")
      .single();
    if (error) throw new Error(`Could not create unit: ${error.message}`);
    return data as Unit;
  },
  adminDeleteUnit: async (id) => {
    if (!supabase) throw new Error("Not connected.");
    const { error } = await supabase.from("units").delete().eq("id", id);
    if (error) throw new Error(`Could not delete unit: ${error.message}`);
  },
  getUnits: () =>
    readRequired<Unit>("units", async () =>
      supabase!
        .from("units")
        .select("id,name,code,lead,representatives,progress,next,color")
        .order("name"),
    ),
  getMaterials: () =>
    readRequired<Material>("materials", async () =>
      supabase!
        .from("materials")
        .select(MATERIAL_COLUMNS)
        .order("date", { ascending: false }),
    ),
  getAssignments: () =>
    readRequired<Assignment>("assignments", async () =>
      supabase!
        .from("assignments")
        .select("id,title,unit,due,status,owner,reviewer,brief,target_years")
        .order("due"),
    ),
  getDiscussions: () =>
    readRequired<Discussion>("discussions", async () =>
      supabase!.from("discussions").select(DISCUSSION_COLUMNS).order("day"),
    ),
  getMembers: () =>
    readRequired<Member>("members", async () =>
      supabase!
        .from("members")
        .select("name,initials,role,units,user_id,progress,tone,section")
        .order("name"),
    ),
  getStats: async () => ({ streak: 0, completed: 0, total: 0, focus: "" }),
  updateAssignmentStatus: async (id, status) => {
    if (!supabase) throw new Error("Supabase is not configured.");
    const { error } = await supabase
      .from("assignments")
      .update({ status })
      .eq("id", id);
    if (error) throw new Error(`Could not update assignment: ${error.message}`);
  },
  createMaterial: async (material, file, onProgress) => {
    if (!supabase) throw new Error("Supabase is not configured.");
    const id = makeId();
    onProgress?.("checking");
    const fileHash = file ? await sha256File(file) : null;
    if (fileHash) {
      const duplicate = await findLibraryMaterialDuplicate(file!, material.title, fileHash, material);
      if (duplicate) throw new Error(`This exact file is already in the Library as “${duplicate.title}”. Open the existing entry instead.`);
    }
    const record = { id, ...material, file_sha256: fileHash };
    if (record.url && !/^https?:\/\//i.test(record.url.trim()))
      throw new Error("Links must start with http:// or https://");
    if (!file && record.url?.trim()) {
      const { data: duplicate, error: duplicateError } = await supabase
        .from("materials")
        .select(MATERIAL_COLUMNS)
        .eq("url", record.url.trim())
        .limit(1)
        .maybeSingle();
      if (duplicateError) throw new Error(`Could not check Library duplicates: ${duplicateError.message}`);
      if (duplicate) throw new Error(`This link is already in the Library as “${duplicate.title}”. Open the existing entry instead.`);
    }
    let storagePath: string | null = null;
    if (file) {
      const path = `${record.id}/${file.name.replace(/[^a-zA-Z0-9._-]/g, "-")}`;
      onProgress?.("uploading");
      await uploadStorageObject("materials", path, file);
      storagePath = path;
      Object.assign(record, {
        url: supabase.storage.from("materials").getPublicUrl(path).data.publicUrl,
        storage_path: path,
      });
    }
    onProgress?.("saving");
    const { data, error } = await supabase
      .from("materials")
      .insert(record)
      .select(MATERIAL_COLUMNS)
      .single();
    if (error) {
      if (storagePath) await supabase.storage.from("materials").remove([storagePath]);
      if (error.code === "23505" && file) {
        const duplicate = await findLibraryMaterialDuplicate(file, material.title, fileHash ?? undefined, material);
        if (duplicate) throw new Error(`This exact file is already in the Library as “${duplicate.title}”. Open the existing entry instead.`);
      }
      throw new Error(`Could not add material: ${error.message}`);
    }
    return data as Material;
  },
  updateMaterial: async (id, material) => {
    if (!supabase) throw new Error("Supabase is not configured.");
    if (material.url && !/^https?:\/\//i.test(material.url.trim()))
      throw new Error("Links must start with http:// or https://");
    const { data, error } = await supabase
      .from("materials")
      .update({
        title: material.title,
        author: material.author || null,
        type: material.type,
        unit: material.unit,
        topic: material.topic,
        date: material.date,
        source: material.source,
        url: material.url || null,
        target_years: material.target_years ?? [],
        sharing_scope: material.sharing_scope ?? "all",
        university: material.university || null,
      })
      .eq("id", id)
      .select(MATERIAL_COLUMNS)
      .single();
    if (error) throw new Error(`Could not update material: ${error.message}`);
    return data as Material;
  },
  updateMaterialIngestion: async (id, status, ingestionError = null) => {
    if (!supabase) throw new Error("Supabase is not configured.");
    const { data, error } = await supabase
      .from("materials")
      .update({ ingestion_status: status ?? "ready", ingestion_error: ingestionError })
      .eq("id", id)
      .select(MATERIAL_COLUMNS)
      .single();
    if (error) throw new Error(`Could not update indexing status: ${error.message}`);
    return data as Material;
  },
  createAssignment: async (assignment) => {
    if (!supabase) throw new Error("Supabase is not configured.");
    const record = { id: makeId(), ...assignment };
    const { data, error } = await supabase
      .from("assignments")
      .insert(record)
      .select("id,title,unit,due,status,owner,reviewer,brief,target_years")
      .single();
    if (error) throw new Error(`Could not create assignment: ${error.message}`);
    return data as Assignment;
  },
  getTodos: () =>
    readRequired<Todo>("todos", async () =>
      supabase!
        .from("todos")
        .select("id,title,completed,due,assignment_id,source")
        .order("created_at"),
    ),
  createTodo: async (todo) => {
    if (!supabase) throw new Error("Supabase is not configured.");
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error("Please sign in before creating a to-do.");
    const record = { id: makeId(), user_id: user.id, ...todo };
    const { data, error } = await supabase
      .from("todos")
      .insert(record)
      .select("id,title,completed,due,assignment_id,source")
      .single();
    if (error) throw new Error(`Could not create to-do: ${error.message}`);
    return data as Todo;
  },
  toggleTodo: async (id, completed) => {
    if (!supabase) throw new Error("Supabase is not configured.");
    const { error } = await supabase
      .from("todos")
      .update({ completed })
      .eq("id", id);
    if (error) throw new Error(`Could not update to-do: ${error.message}`);
  },
  getMedia: () =>
    readRequired<MediaResource>("media_resources", async () =>
      supabase!
        .from("media_resources")
        .select("id,kind,title,url,topic,source,is_public")
        .order("title"),
    ),
  createMedia: async (media) => {
    if (!supabase) throw new Error("Supabase is not configured.");
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error("Please sign in before adding media.");
    const record = { id: makeId(), user_id: user.id, is_public: true, ...media };
    if (!/^https?:\/\//i.test(record.url.trim()))
      throw new Error("Links must start with http:// or https://");
    const { data, error } = await supabase
      .from("media_resources")
      .insert(record)
      .select("id,kind,title,url,topic,source,is_public")
      .single();
    if (error) throw new Error(`Could not add media: ${error.message}`);
    return data as MediaResource;
  },
  isSuperAdmin: async () => {
    const { data, error } = await db().rpc("is_super_admin");
    return !error && data === true;
  },
  isPrimaryAdmin: async () => {
    const { data, error } = await db().rpc("is_primary_admin");
    return !error && data === true;
  },
  deleteMaterial: async (material) => {
    const client = db();
    if (material.storage_path) {
      const removed = await client.storage
        .from("materials")
        .remove([material.storage_path]);
      if (removed.error)
        throw new Error(`Could not delete the file: ${removed.error.message}`);
    }
    const { data, error } = await client
      .from("materials")
      .delete()
      .eq("id", material.id)
      .select("id");
    if (error) throw new Error(`Could not delete material: ${error.message}`);
    if (!data?.length)
      throw new Error("You can only delete materials you uploaded.");
  },
  createMeeting: async (title, leader) => {
    const now = new Date();
    const record = {
      id: makeId(),
      title,
      day: now.toLocaleDateString("en-GB", {
        weekday: "long",
        day: "2-digit",
        month: "long",
      }),
      time: now.toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
      }),
      leader,
      status: "Live now",
      prep: "Instant room",
      topics: [] as string[],
      instant: true,
    };
    const { data, error } = await db()
      .from("discussions")
      .insert(record)
      .select(DISCUSSION_COLUMNS)
      .single();
    if (error) throw new Error(`Could not start the meeting: ${error.message}`);
    return data as Discussion;
  },
  deleteMeeting: async (id) => {
    const { data, error } = await db()
      .from("discussions")
      .delete()
      .eq("id", id)
      .select("id");
    if (error) throw new Error(`Could not end the meeting: ${error.message}`);
    if (!data?.length)
      throw new Error("Only the host or the super admin can end this meeting.");
  },
  deleteMyAccount: async () => {
    const client = db();
    const {
      data: { user },
    } = await client.auth.getUser();
    if (!user)
      throw new Error("Please sign in again before deleting your account.");
    const { data: isPrimaryAdmin, error: roleError } = await client.rpc("is_primary_admin");
    if (roleError) throw new Error(`Could not verify account deletion eligibility: ${roleError.message}`);
    if (isPrimaryAdmin !== false) {
      if (isPrimaryAdmin) throw new Error("The primary admin account cannot be deleted from the app.");
      throw new Error("Could not verify account deletion eligibility. Please try again.");
    }
    const files = await collectUserFiles(user.id, true);
    await removeUserFiles(files, true);
    const { error } = await client.rpc("delete_my_account");
    if (error) throw new Error(error.message);
    await client.auth.signOut();
  },
  adminListAccounts: async () => {
    const { data, error } = await db().rpc("admin_list_accounts_with_roles");
    if (error) throw new Error(`Could not load accounts: ${error.message}`);
    return (data ?? []) as AdminAccount[];
  },
  adminSetAccountAdmin: async (id, enabled) => {
    const { error } = await db().rpc("admin_set_account_admin", {
      target: id,
      enabled,
    });
    if (error) throw new Error(`Could not update admin access: ${error.message}`);
  },
  adminRemoveAccount: async (id) => {
    const client = db();
    const files = await collectUserFiles(id);
    const { error } = await client.rpc("admin_remove_account", { target: id });
    if (error) throw new Error(error.message);
    await removeUserFiles(files);
  },
  adminUpdateMember: async (name, changes) => {
    const { data, error } = await db()
      .from("members")
      .update(changes)
      .eq("name", name)
      .select("name");
    if (error) throw new Error(`Could not update member: ${error.message}`);
    if (!data?.length)
      throw new Error("Only the super admin can change the roster.");
  },
  adminCreateMember: async (member) => {
    const { error } = await db().from("members").insert(member);
    if (error) throw new Error(`Could not add member: ${error.message}`);
  },
  adminDeleteMember: async (name) => {
    const { data, error } = await db()
      .from("members")
      .delete()
      .eq("name", name)
      .select("name");
    if (error) throw new Error(`Could not remove member: ${error.message}`);
    if (!data?.length)
      throw new Error("Only the super admin can change the roster.");
  },
  adminUpdateUnitRepresentatives: async (id, representatives) => {
    const names = [
      ...new Set(representatives.map((name) => name.trim()).filter(Boolean)),
    ];
    const lead = names.length ? names.join(", ") : "To be assigned";
    const { data, error } = await db()
      .from("units")
      .update({ representatives: names, lead })
      .eq("id", id)
      .select("id");
    if (error)
      throw new Error(
        `Could not update the unit representatives: ${error.message}`,
      );
    if (!data?.length)
      throw new Error("Only the super admin can change unit representatives.");
  },
  getExamAnalyses: async () => {
    const client = db();
    const { data: { user }, error: authError } = await client.auth.getUser();
    if (authError || !user) throw new Error("Sign in to view your saved exam analyses.");
    const { data, error } = await client
      .from("exam_analyses")
      .select("id,paper_title,source_document_id,student_answers,analysis,created_at")
      .eq("owner", user.id)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw new Error(`Could not load saved exam analyses: ${error.message}`);
    return (data ?? []) as SavedExamAnalysis[];
  },
  saveExamAnalysis: async (draft) => {
    const client = db();
    const { data: { user }, error: authError } = await client.auth.getUser();
    if (authError || !user) throw new Error("Sign in before saving an exam analysis.");
    const { data, error } = await client
      .from("exam_analyses")
      .upsert({ ...draft, owner: user.id }, { onConflict: "id" })
      .select("id,paper_title,source_document_id,student_answers,analysis,created_at")
      .single();
    if (error) throw new Error(`Could not save exam analysis: ${error.message}`);
    return data as SavedExamAnalysis;
  },
  getDefaultWallpaperTheme: async () => {
    const { data, error } = await db()
      .from("site_appearance_settings")
      .select("default_theme_id")
      .eq("singleton", true)
      .maybeSingle();
    if (error) throw new Error(`Could not load the platform wallpaper default: ${error.message}`);
    const themeId = data?.default_theme_id;
    if (themeId == null) return null;
    if (!isThemeId(themeId)) throw new Error("The platform wallpaper default is invalid.");
    return themeId;
  },
  adminSetDefaultWallpaperTheme: async (themeId) => {
    const { error } = await db().rpc("admin_set_default_wallpaper_theme", {
      p_theme_id: themeId,
    });
    if (error) throw new Error(`Could not save the platform wallpaper default: ${error.message}`);
  },
  getAuthenticatedHomeDesign: async () => {
    const { data, error } = await db()
      .from("site_appearance_settings")
      .select("authenticated_home_design")
      .eq("singleton", true)
      .maybeSingle();
    if (error) throw new Error(`Could not load the authenticated home design: ${error.message}`);
    return data?.authenticated_home_design === "new" ? "new" : "old";
  },
  adminSetAuthenticatedHomeDesign: async (design) => {
    const { error } = await db().rpc("admin_set_authenticated_home_design", { p_design: design });
    if (error) throw new Error(`Could not save the authenticated home design: ${error.message}`);
  },
  getGroupMemberLimit: async () => {
    const { data, error } = await db().rpc("group_member_limit");
    if (error) throw new Error(`Could not load the group size limit: ${error.message}`);
    return Number(data);
  },
  canCreateStudyGroup: async () => {
    const { data, error } = await db().rpc("can_create_study_group");
    if (error) throw new Error(`Could not check group leader access: ${error.message}`);
    return data === true;
  },
  getMyStudyGroup: async () => {
    const client = db();
    const { data: { user }, error: authError } = await client.auth.getUser();
    if (authError || !user) throw new Error("Sign in to view study groups.");
    const { data: membership, error: membershipError } = await client
      .from("study_group_members")
      .select("group_id,user_id,display_name,joined_at")
      .eq("user_id", user.id)
      .maybeSingle();
    if (membershipError) throw new Error(`Could not load your group membership: ${membershipError.message}`);
    if (!membership) return null;
    const { data: group, error: groupError } = await client
      .from("study_groups")
      .select("id,name,leader_id,created_at")
      .eq("id", membership.group_id)
      .single();
    if (groupError) throw new Error(`Could not load your study group: ${groupError.message}`);
    const { data: members, error: rosterError } = await client
      .from("study_group_members")
      .select("group_id,user_id,display_name,joined_at")
      .eq("group_id", membership.group_id)
      .order("joined_at");
    if (rosterError) throw new Error(`Could not load the group roster: ${rosterError.message}`);
    return { group: group as StudyGroup, members: (members ?? []) as StudyGroupMember[] };
  },
  getStudyGroupMembers: async (groupId) => {
    const { data, error } = await db()
      .from("study_group_members")
      .select("group_id,user_id,display_name,joined_at")
      .eq("group_id", groupId)
      .order("joined_at");
    if (error) throw new Error(`Could not load the group roster: ${error.message}`);
    return (data ?? []) as StudyGroupMember[];
  },
  createStudyGroup: async (name) => {
    const client = db();
    const { data: id, error: createError } = await client.rpc("create_group", { p_name: name });
    if (createError) throw new Error(createError.message);
    const { data, error } = await client.from("study_groups")
      .select("id,name,leader_id,created_at").eq("id", id).single();
    if (error) throw new Error(`Group created, but could not reload it: ${error.message}`);
    return data as StudyGroup;
  },
  joinStudyGroup: async (inviteCode) => {
    const { data, error } = await db().rpc("join_group", { p_invite_code: inviteCode });
    if (error) throw new Error(error.message);
    return data as string;
  },
  leaveStudyGroup: async () => {
    const { error } = await db().rpc("leave_group");
    if (error) throw new Error(error.message);
  },
  getGroupInviteCode: async (groupId) => {
    const { data, error } = await db().rpc("get_invite_code", { p_group_id: groupId });
    if (error) throw new Error(error.message);
    return data as string;
  },
  resetGroupInviteCode: async (groupId) => {
    const { data, error } = await db().rpc("reset_invite_code", { p_group_id: groupId });
    if (error) throw new Error(error.message);
    return data as string;
  },
  renameStudyGroup: async (groupId, name) => {
    const { error } = await db().rpc("rename_group", { p_group_id: groupId, p_name: name });
    if (error) throw new Error(error.message);
  },
  removeStudyGroupMember: async (groupId, userId) => {
    const { error } = await db().rpc("remove_group_member", { p_group_id: groupId, p_user_id: userId });
    if (error) throw new Error(error.message);
  },
  deleteStudyGroup: async (groupId) => {
    const { error } = await db().rpc("delete_group", { p_group_id: groupId });
    if (error) throw new Error(error.message);
  },
  getGroupSessions: async (groupId) => {
    const { data, error } = await db().from("group_sessions")
      .select("id,group_id,kind,title,project_label,session_date,check_in_cutoff,status,created_by,created_at")
      .eq("group_id", groupId).order("session_date", { ascending: false }).order("created_at", { ascending: false });
    if (error) throw new Error(`Could not load group sessions: ${error.message}`);
    return (data ?? []) as GroupSession[];
  },
  getAllGroupSessions: async () => {
    const { data, error } = await db().from("group_sessions")
      .select("id,group_id,kind,title,project_label,session_date,check_in_cutoff,status,created_by,created_at")
      .order("session_date", { ascending: false }).order("created_at", { ascending: false });
    if (error) throw new Error(`Could not load group sessions: ${error.message}`);
    return (data ?? []) as GroupSession[];
  },
  createGroupSession: async (input) => {
    const { error } = await db().rpc("create_session", {
      p_group_id: input.group_id,
      p_kind: input.kind,
      p_title: input.title,
      p_session_date: input.session_date,
      p_project_label: input.project_label,
      p_check_in_cutoff: input.check_in_cutoff,
    });
    if (error) throw new Error(error.message);
  },
  closeGroupSession: async (sessionId) => {
    const { error } = await db().rpc("close_session", { p_session_id: sessionId });
    if (error) throw new Error(error.message);
  },
  deleteGroupSession: async (sessionId) => {
    const { error } = await db().rpc("delete_session", { p_session_id: sessionId });
    if (error) throw new Error(error.message);
  },
  markGroupAttendance: async (sessionId, userId, status, note = "") => {
    const { error } = await db().rpc("mark_attendance", {
      p_session_id: sessionId,
      p_user_id: userId,
      p_status: status,
      p_note: note,
    });
    if (error) throw new Error(error.message);
  },
  clearGroupSessionAttendance: async (sessionId) => {
    const { data, error } = await db().rpc("clear_group_session_attendance", { p_session_id: sessionId });
    if (error) throw new Error(error.message);
    return Number(data ?? 0);
  },
  checkInGroupSession: async (sessionId) => {
    const { data, error } = await db().rpc("check_in", { p_session_id: sessionId });
    if (error) throw new Error(error.message);
    return data as GroupAttendanceStatus;
  },
  getGroupAttendanceForSessions: async (sessionIds) => {
    if (!sessionIds.length) return [];
    const { data, error } = await db().from("group_attendance")
      .select("session_id,user_id,status,note,marked_by,marked_at")
      .in("session_id", sessionIds);
    if (error) throw new Error(`Could not load group attendance: ${error.message}`);
    return (data ?? []) as GroupAttendance[];
  },
  getGroupAttendanceSummary: async (groupId, from, to) => {
    const { data, error } = await db().rpc("group_attendance_summary", {
      p_group_id: groupId, p_from: from, p_to: to,
    });
    if (error) throw new Error(`Could not load attendance summary: ${error.message}`);
    return (data ?? []).map((row: GroupAttendanceSummary) => ({
      ...row,
      sessions_held: Number(row.sessions_held),
      present: Number(row.present),
      late: Number(row.late),
      excused: Number(row.excused),
      absent: Number(row.absent),
      attendance_percentage: Number(row.attendance_percentage),
    })) as GroupAttendanceSummary[];
  },
  getGroupAnnouncements: async (groupId) => {
    const { data, error } = await db().from("group_announcements")
      .select("id,group_id,title,body,message,created_by,pinned,created_at,updated_at")
      .eq("group_id", groupId).order("pinned", { ascending: false }).order("created_at", { ascending: false });
    if (error) throw new Error(`Could not load group announcements: ${error.message}`);
    return (data ?? []).map((row) => ({ ...row, body: row.body ?? row.message ?? "" })) as GroupAnnouncement[];
  },
  createGroupAnnouncement: async (groupId, title, body, pinned = false) => {
    const { data, error } = await db().rpc("create_group_announcement", { p_group_id: groupId, p_title: title, p_body: body, p_pinned: pinned });
    if (error) throw new Error(error.message);
    return { ...(data as GroupAnnouncement), body: (data as GroupAnnouncement).body ?? (data as { message?: string }).message ?? body };
  },
  getAllStudyGroups: async () => {
    const { data, error } = await db().from("study_groups")
      .select("id,name,leader_id,created_at").order("name");
    if (error) throw new Error(`Could not load study groups: ${error.message}`);
    return (data ?? []) as StudyGroup[];
  },
  getLecturerAttendanceSummary: async (from, to) => {
    const { data, error } = await db().rpc("lecturer_attendance_summary", {
      p_from: from, p_to: to,
    });
    if (error) throw new Error(`Could not load group attendance summary: ${error.message}`);
    return (data ?? []).map((row: GroupAttendanceSummary) => ({
      ...row,
      sessions_held: Number(row.sessions_held),
      present: Number(row.present),
      late: Number(row.late),
      excused: Number(row.excused),
      absent: Number(row.absent),
      attendance_percentage: Number(row.attendance_percentage),
    })) as GroupAttendanceSummary[];
  },
  getGroupMaterialShares: async (groupId) => {
    const client = db();
    const { data: rows, error } = await client.from("group_material_shares")
      .select("id,group_id,material_id,title,content_kind,share_scope,session_id,unit_name,storage_path,mime_type,file_size,shared_by,library_material_id,created_at")
      .eq("group_id", groupId).order("created_at", { ascending: false });
    if (error) throw new Error(`Could not load group materials: ${error.message}`);
    const shares = (rows ?? []) as Array<Omit<GroupMaterialShare, "url" | "source_label">>;
    const materialIds = shares.map((share) => share.material_id).filter((id): id is string => Boolean(id));
    const materialsById = new Map<string, Material>();
    if (materialIds.length) {
      const { data: materials, error: materialsError } = await client.from("materials").select(MATERIAL_COLUMNS).in("id", materialIds);
      if (materialsError) throw new Error(`Could not load linked Library materials: ${materialsError.message}`);
      for (const material of (materials ?? []) as Material[]) materialsById.set(material.id, material);
    }
    return Promise.all(shares.map(async (share) => {
      let url: string | null = share.material_id ? materialsById.get(share.material_id)?.url ?? null : null;
      if (share.storage_path) {
        const signed = await client.storage.from("group-materials").createSignedUrl(share.storage_path, 3600);
        if (signed.error) throw new Error(`Could not open group material: ${signed.error.message}`);
        url = signed.data.signedUrl;
      }
      return { ...share, url, source_label: share.material_id ? "Library" : "Uploaded by group leader" } as GroupMaterialShare;
    }));
  },
  createGroupMaterialShare: async (input, file) => {
    const client = db();
    let storagePath: string | null = null;
    if (file) {
      const filename = file.name.replace(/[^a-zA-Z0-9._-]/g, "-") || "group-resource";
      storagePath = `${input.group_id}/${makeId()}-${filename}`;
      await uploadStorageObject("group-materials", storagePath, file);
    }
    const { data: id, error } = await client.rpc("create_group_material_share", {
      p_group_id: input.group_id,
      p_title: input.title,
      p_share_scope: input.share_scope,
      p_session_id: input.session_id ?? null,
      p_unit_name: input.unit_name ?? null,
      p_material_id: input.material_id ?? null,
      p_storage_path: storagePath,
      p_mime_type: file?.type || null,
      p_file_size: file?.size ?? null,
      p_content_kind: input.content_kind ?? "resource",
    });
    if (error) {
      if (storagePath) await client.storage.from("group-materials").remove([storagePath]);
      throw new Error(error.message);
    }
    const shares = await supabaseRepository.getGroupMaterialShares(input.group_id);
    const created = shares.find((share) => share.id === id);
    if (!created) throw new Error("Material was shared, but could not be reloaded.");
    return created;
  },
  markGroupMaterialPublished: async (shareId, libraryMaterialId) => {
    const { error } = await db().rpc("mark_group_material_published", { p_share_id: shareId, p_library_material_id: libraryMaterialId });
    if (error) throw new Error(error.message);
  },
  adminListGroupLeaders: async () => {
    const { data, error } = await db().rpc("admin_list_group_leaders");
    if (error) throw new Error(`Could not load approved group leaders: ${error.message}`);
    return (data ?? []) as ApprovedGroupLeader[];
  },
  getMyGroupLeaderRequest: async () => {
    const { data, error } = await db().rpc("get_my_group_leader_request");
    if (error) throw new Error(`Could not load your group-leader request: ${error.message}`);
    return (data?.[0] ?? null) as GroupLeaderRequest | null;
  },
  submitGroupLeaderRequest: async (message = "") => {
    const { data, error } = await db().rpc("submit_group_leader_request", { p_message: message.trim() || null });
    if (error) throw new Error(`Could not submit your group-leader request: ${error.message}`);
    const request = data?.[0] as GroupLeaderRequest | undefined;
    if (!request) throw new Error("The group-leader request was not saved. Please try again.");
    return request;
  },
  adminListGroupLeaderRequests: async () => {
    const { data, error } = await db().rpc("admin_list_group_leader_requests");
    if (error) throw new Error(`Could not load group-leader requests: ${error.message}`);
    return (data ?? []) as GroupLeaderRequest[];
  },
  adminReviewGroupLeaderRequest: async (id, decision) => {
    const { error } = await db().rpc("admin_review_group_leader_request", { p_request_id: id, p_decision: decision });
    if (error) throw new Error(error.message);
  },
  getActiveClubPosters: async () => {
    const { data, error } = await db().from("club_posters")
      .select("id,title,image_url,storage_path,link_url,ai_analysis,created_at")
      .eq("is_active", true).order("created_at", { ascending: false }).limit(12);
    if (error) throw new Error(`Could not load club posters: ${error.message}`);
    return (data ?? []) as ClubPoster[];
  },
  adminCreateClubPoster: async ({ title, file, linkUrl, aiAnalysis, onProgress }) => {
    const client = db();
    onProgress?.("checking");
    const { data: { user }, error: authError } = await client.auth.getUser();
    if (authError || !user) throw new Error("Sign in as the super admin before uploading a poster.");
    const { data: isAdmin, error: roleError } = await client.rpc("is_super_admin");
    if (roleError) throw new Error(`Could not verify super-admin access: ${roleError.message}`);
    if (isAdmin !== true) throw new Error("Your account is not authorized to publish club posters. Sign in with the primary admin account.");
    const id = makeId();
    const extension = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
    const storagePath = `posters/${id}.${extension}`;
    onProgress?.("uploading");
    const uploaded = await client.storage.from("club-posters").upload(storagePath, file, {
      cacheControl: "3600", upsert: false, contentType: file.type || "image/jpeg",
    });
    if (uploaded.error) throw new Error(`Poster upload failed: ${uploaded.error.message}`);
    const imageUrl = client.storage.from("club-posters").getPublicUrl(storagePath).data.publicUrl;
    onProgress?.("saving");
    const { data, error } = await client.from("club_posters").insert({
      id, title: title.trim(), image_url: imageUrl, storage_path: storagePath,
      link_url: linkUrl.trim() || null, ai_analysis: aiAnalysis.trim(), is_active: true, created_by: user.id,
    }).select("id,title,image_url,storage_path,link_url,ai_analysis,created_at").single();
    if (error) { await client.storage.from("club-posters").remove([storagePath]); throw new Error(`Poster database save failed: ${error.message}`); }
    return data as ClubPoster;
  },
  adminDeleteClubPoster: async (poster) => {
    const client = db();
    const { error: storageError } = await client.storage.from("club-posters").remove([poster.storage_path]);
    if (storageError) throw new Error(`Could not delete poster file: ${storageError.message}`);
    const { error } = await client.from("club_posters").delete().eq("id", poster.id);
    if (error) throw new Error(`Could not delete poster: ${error.message}`);
  },
  getMyLawClubs: async () => {
    const client = db();
    const { data: { user }, error: authError } = await client.auth.getUser();
    if (authError || !user) throw new Error("Sign in to manage your Law Clubs.");
    const { data, error } = await client.rpc("get_my_law_clubs");
    if (error) throw new Error(`Could not load your Law Clubs: ${error.message}`);
    return (data ?? []) as LawClub[];
  },
  getPublicLawClubBySlug: async (slug) => {
    const client = db();
    const { data: clubData, error: clubError } = await client.from("law_clubs")
      .select(LAW_CLUB_PROFILE_COLUMNS).eq("slug", slug).eq("is_published", true).maybeSingle();
    if (clubError) throw new Error(`Could not open this Law Club page: ${clubError.message}`);
    if (!clubData) return null;
    const club = clubData as LawClub;
    const [committeeResult, activityResult] = await Promise.all([
      client.from("law_club_committee").select(LAW_CLUB_COMMITTEE_COLUMNS)
        .eq("club_id", club.id).order("sort_order", { ascending: true }).order("created_at", { ascending: true }).limit(100),
      client.from("law_club_activities").select(LAW_CLUB_ACTIVITY_COLUMNS)
        .eq("club_id", club.id).eq("is_published", true)
        .order("starts_at", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false }).limit(100),
    ]);
    if (committeeResult.error) throw new Error(`Could not load club leadership: ${committeeResult.error.message}`);
    if (activityResult.error) throw new Error(`Could not load club activities: ${activityResult.error.message}`);
    return {
      club,
      committee: (committeeResult.data ?? []) as LawClubCommitteeMember[],
      activities: (activityResult.data ?? []) as LawClubActivity[],
    };
  },
  createLawClub: async (input) => {
    const client = db();
    const { data: { user }, error: authError } = await client.auth.getUser();
    if (authError || !user) throw new Error("Sign in before creating a Law Club.");
    const baseSlug = makeLawClubSlug(input.name);
    const profileInput = {
      ...input,
      website_url: normalizeLawClubUrl(input.website_url, "website"),
      instagram_url: normalizeLawClubUrl(input.instagram_url, "instagram"),
    };
    for (let attempt = 0; attempt < 100; attempt += 1) {
      const suffix = attempt === 0 ? "" : `-${attempt + 1}`;
      const slug = `${baseSlug.slice(0, 100 - suffix.length)}${suffix}`;
      const { data, error } = await client.from("law_clubs")
        .insert({ ...profileInput, owner_id: user.id, slug })
        .select(LAW_CLUB_PROFILE_COLUMNS).single();
      if (!error && data) return data as LawClub;
      if (error?.code !== "23505") throw new Error(`Could not create your Law Club: ${error?.message ?? "No profile was returned."}`);
    }
    throw new Error("A unique club link could not be generated. Try a more distinctive club name.");
  },
  updateLawClub: async (id, patch) => {
    const { client } = await requireLawClubOwner(id);
    const normalizedPatch = { ...patch };
    if ("website_url" in patch) normalizedPatch.website_url = normalizeLawClubUrl(patch.website_url, "website");
    if ("instagram_url" in patch) normalizedPatch.instagram_url = normalizeLawClubUrl(patch.instagram_url, "instagram");
    if ("logo_url" in patch) normalizedPatch.logo_url = normalizeLawClubUrl(patch.logo_url, "image");
    if ("cover_url" in patch) normalizedPatch.cover_url = normalizeLawClubUrl(patch.cover_url, "image");
    const { data, error } = await client.from("law_clubs").update(normalizedPatch)
      .eq("id", id).select(LAW_CLUB_PROFILE_COLUMNS).single();
    if (error) throw new Error(`Could not update your Law Club: ${error.message}`);
    return data as LawClub;
  },
  getLawClubCommittee: async (clubId) => {
    const { client } = await requireLawClubOwner(clubId);
    const { data, error } = await client.from("law_club_committee")
      .select(LAW_CLUB_COMMITTEE_COLUMNS).eq("club_id", clubId)
      .order("sort_order", { ascending: true }).order("created_at", { ascending: true }).limit(100);
    if (error) throw new Error(`Could not load club leadership: ${error.message}`);
    return (data ?? []) as LawClubCommitteeMember[];
  },
  saveLawClubCommittee: async (clubId, rows) => {
    const { client } = await requireLawClubOwner(clubId);
    const { error: deleteError } = await client.from("law_club_committee").delete().eq("club_id", clubId);
    if (deleteError) throw new Error(`Could not update club leadership: ${deleteError.message}`);
    const cleanRows = rows.map((row, index) => ({
      club_id: clubId,
      name: row.name.trim(),
      role: row.role.trim(),
      photo_url: row.photo_url?.trim() || null,
      sort_order: index,
    })).filter((row) => row.name && row.role);
    if (!cleanRows.length) return [];
    const { data, error } = await client.from("law_club_committee").insert(cleanRows)
      .select(LAW_CLUB_COMMITTEE_COLUMNS);
    if (error) throw new Error(`Could not save club leadership: ${error.message}`);
    return (data ?? []) as LawClubCommitteeMember[];
  },
  getLawClubActivities: async (clubId) => {
    const { client } = await requireLawClubOwner(clubId);
    const { data, error } = await client.from("law_club_activities")
      .select(LAW_CLUB_ACTIVITY_COLUMNS).eq("club_id", clubId)
      .order("starts_at", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false }).limit(200);
    if (error) throw new Error(`Could not load club activities: ${error.message}`);
    return (data ?? []) as LawClubActivity[];
  },
  saveLawClubActivity: async (input) => {
    const { client } = await requireLawClubOwner(input.club_id);
    const payload = {
      club_id: input.club_id,
      title: input.title.trim(),
      summary: input.summary?.trim() || null,
      description: input.description?.trim() || null,
      cover_url: input.cover_url?.trim() || null,
      starts_at: input.starts_at || null,
      venue: input.venue?.trim() || null,
      is_published: input.is_published,
      is_featured: input.is_featured,
      registration_open: input.registration_open,
    };
    const query = input.id
      ? client.from("law_club_activities").update(payload).eq("id", input.id).eq("club_id", input.club_id)
      : client.from("law_club_activities").insert(payload);
    const { data, error } = await query.select(LAW_CLUB_ACTIVITY_COLUMNS).single();
    if (error) throw new Error(`Could not save club activity: ${error.message}`);
    return data as LawClubActivity;
  },
  deleteLawClubActivity: async (clubId, id) => {
    const { client } = await requireLawClubOwner(clubId);
    const { error } = await client.from("law_club_activities").delete()
      .eq("id", id).eq("club_id", clubId);
    if (error) throw new Error(`Could not delete club activity: ${error.message}`);
  },
  submitLawClubRegistration: async (input) => {
    const { error } = await db().from("law_club_registrations").insert({
      club_id: input.club_id,
      activity_id: input.activity_id,
      kind: input.kind,
      name: input.name.trim(),
      email: input.email.trim(),
      phone: input.phone?.trim() || null,
      message: input.message?.trim() || null,
    });
    if (error) throw new Error(`Could not send your registration: ${error.message}`);
  },
  getLawClubRegistrations: async (clubId) => {
    const { client } = await requireLawClubOwner(clubId);
    const { data, error } = await client.from("law_club_registrations")
      .select(LAW_CLUB_REGISTRATION_COLUMNS).eq("club_id", clubId)
      .order("created_at", { ascending: false }).limit(250);
    if (error) throw new Error(`Could not load club registrations: ${error.message}`);
    return (data ?? []) as LawClubRegistration[];
  },
  uploadLawClubAsset: async (clubId, file) => {
    const { client } = await requireLawClubOwner(clubId);
    const fileTypeExtensions: Record<string, string> = {
      "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp",
      "image/gif": "gif", "image/avif": "avif",
    };
    if (!fileTypeExtensions[file.type]) throw new Error("Choose a JPEG, PNG, WebP, GIF, or AVIF image.");
    if (file.size > 5 * 1024 * 1024) throw new Error("Club images must be 5 MB or smaller.");
    const path = `${clubId}/${makeId()}.${fileTypeExtensions[file.type]}`;
    const { error } = await client.storage.from("law-club-assets").upload(path, file, {
      cacheControl: "3600", upsert: false, contentType: file.type,
    });
    if (error) throw new Error(`Could not upload club image: ${error.message}`);
    return client.storage.from("law-club-assets").getPublicUrl(path).data.publicUrl;
  },
  getFeaturedLawClubActivities: async () => {
    const { data, error } = await db().from("law_club_activities")
      .select(`${LAW_CLUB_ACTIVITY_COLUMNS},law_clubs!inner(slug,name,university,logo_url)`)
      .eq("is_featured", true).eq("is_published", true).eq("law_clubs.is_published", true)
      .order("starts_at", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false }).limit(8);
    if (error) throw new Error(`Could not load featured club activities: ${error.message}`);
    return ((data ?? []) as unknown as Array<LawClubActivity & { law_clubs: LawClubFeaturedActivity["club"] }>).map(({ law_clubs, ...activity }) => ({
      activity: activity as LawClubActivity,
      club: law_clubs,
    }));
  },
  getLawReels: async (reelId?: string) => {
    const client = db();
    let query = client.from("law_reels")
      .select("id,title,caption,topic,media_type,image_path,video_path,video_url,audio_path,audio_url,cover_path,cover_url,carousel_image_paths,sort_order,is_published,created_by,created_at,updated_at")
      .eq("is_published", true);
    if (reelId) query = query.eq("id", reelId);
    const { data, error } = await query.order("sort_order", { ascending: true }).order("created_at", { ascending: false }).limit(500);
    if (error) throw new Error(`Could not load law reels: ${error.message}`);
    return Promise.all(((data ?? []) as LawReel[]).map(async (reel) => {
      let videoUrl: string | null = reel.video_url;
      const imageUrl = reel.image_path ? client.storage.from("media").getPublicUrl(reel.image_path).data.publicUrl : null;
      if (!videoUrl && reel.video_path) {
        const video = await client.storage.from("media").createSignedUrl(reel.video_path, 60 * 60);
        if (video.error) throw new Error(`Could not open law reel video: ${video.error.message}`);
        videoUrl = video.data.signedUrl;
      }
      let coverUrl = reel.cover_url;
      if (!coverUrl && reel.cover_path) {
        const cover = await client.storage.from("media").createSignedUrl(reel.cover_path, 60 * 60);
        if (cover.error) throw new Error(`Could not open law reel cover: ${cover.error.message}`);
        coverUrl = cover.data.signedUrl;
      }
      const audioUrl = reel.audio_path ? client.storage.from("media").getPublicUrl(reel.audio_path).data.publicUrl : reel.audio_url;
      const imageUrls = (reel.carousel_image_paths ?? []).map((path) => client.storage.from("media").getPublicUrl(path).data.publicUrl);
      return { ...reel, image_url: imageUrl, video_url: videoUrl, cover_url: coverUrl, audio_url: audioUrl, carousel_image_urls: imageUrls };
    }));
  },
  adminGetLawReels: async () => {
    const { data, error } = await db().from("law_reels")
      .select("id,title,caption,topic,media_type,image_path,video_path,video_url,audio_path,audio_url,cover_path,cover_url,carousel_image_paths,sort_order,is_published,created_by,created_at,updated_at")
      .order("sort_order", { ascending: true }).order("created_at", { ascending: false }).limit(500);
    if (error) throw new Error(`Could not load admin law reels: ${error.message}`);
    return (data ?? []) as LawReel[];
  },
  adminGenerateLawReelCover: async (reel) => {
    if (reel.media_type !== "video" || !reel.video_path) throw new Error("Only video Reels can generate a video preview image.");
    const client = db();
    const { data: signed, error: signError } = await client.storage.from("media").createSignedUrl(reel.video_path, 10 * 60);
    if (signError || !signed?.signedUrl) throw new Error(`Could not open the Reel video: ${signError?.message ?? "signed URL unavailable"}`);
    const poster = await createVideoPosterFromUrl(signed.signedUrl, reel.video_path.split("/").pop() ?? reel.id);
    if (!poster) throw new Error("Could not extract a video frame. Upload a cover image manually or try another video format.");
    const coverPath = `law-reels/${reel.id}/cover-generated-${makeId()}.jpg`;
    try {
      await uploadStorageObject("media", coverPath, poster);
      const coverUrl = client.storage.from("media").getPublicUrl(coverPath).data.publicUrl;
      const { data, error } = await client.from("law_reels").update({ cover_path: coverPath, cover_url: coverUrl })
        .eq("id", reel.id).is("cover_path", null)
        .select("id,title,caption,topic,media_type,image_path,video_path,video_url,audio_path,audio_url,cover_path,cover_url,carousel_image_paths,sort_order,is_published,created_by,created_at,updated_at")
        .maybeSingle();
      if (error) throw new Error(`Could not save the Reel preview image: ${error.message}`);
      if (!data) throw new Error("This Reel already has a cover image. Reload the list and try sharing its link again.");
      return data as LawReel;
    } catch (error) {
      await client.storage.from("media").remove([coverPath]);
      throw error;
    }
  },
  adminCreateLawReel: async (input) => {
    const client = db();
    const { data: { user } } = await client.auth.getUser();
    if (!user) throw new Error("Sign in before uploading a law reel.");
    const id = makeId();
    const uploadedPaths: string[] = [];
    let videoPath: string | null = null;
    let imagePath: string | null = null;
    let imageUrl: string | null = null;
    let coverPath: string | null = null;
    let carouselImagePaths: string[] = [];
    let audioPath: string | null = null;
    try {
      let coverUrl: string | null = null;
      if (input.mediaType === "video") {
        const safeName = input.video.name.replace(/[^a-zA-Z0-9._-]/g, "-") || "law-reel.mp4";
        const cover = input.cover ?? await createVideoPoster(input.video);
        videoPath = `law-reels/${id}/${safeName}`;
        uploadedPaths.push(videoPath);
        await uploadStorageObject("media", videoPath, input.video, (percent) => input.onProgress?.(Math.round(percent * (cover ? 0.9 : 1))));
        if (cover) {
          const coverName = cover.name.replace(/[^a-zA-Z0-9._-]/g, "-") || "cover.jpg";
          coverPath = `law-reels/${id}/cover-${coverName}`;
          uploadedPaths.push(coverPath);
          await uploadStorageObject("media", coverPath, cover, (percent) => input.onProgress?.(90 + Math.round(percent * 0.1)));
          coverUrl = client.storage.from("media").getPublicUrl(coverPath).data.publicUrl;
        }
      } else if (input.mediaType === "image") {
        const image = await normalizeSinglePhotoImage(input.image);
        const safeName = image.name.replace(/[^a-zA-Z0-9._-]/g, "-") || "photo.jpg";
        imagePath = `law-reels/${id}/image/${safeName}`;
        uploadedPaths.push(imagePath);
        await uploadStorageObject("media", imagePath, image, input.onProgress);
        imageUrl = client.storage.from("media").getPublicUrl(imagePath).data.publicUrl;
      } else {
        const carouselImages = await normalizeCarouselImages(input.images);
        carouselImagePaths = carouselImages.map((image, index) => {
          const safeName = image.name.replace(/[^a-zA-Z0-9._-]/g, "-") || `image-${index + 1}.jpg`;
          return `law-reels/${id}/carousel/${String(index + 1).padStart(2, "0")}-${safeName}`;
        });
        for (let index = 0; index < carouselImages.length; index += 1) {
          const path = carouselImagePaths[index];
          uploadedPaths.push(path);
          await uploadStorageObject("media", path, carouselImages[index], (percent) => input.onProgress?.(Math.round(((index + percent / 100) / carouselImages.length) * 100)));
        }
        if (input.audio) {
          if (input.audio.size > 20 * 1024 * 1024) throw new Error("Audio tracks must be 20 MB or smaller.");
          if (!input.audio.type.toLowerCase().startsWith("audio/")) throw new Error("Choose a supported audio file.");
          const safeAudioName = input.audio.name.replace(/[^a-zA-Z0-9._-]/g, "-").slice(0, 180) || "track.mp3";
          audioPath = `law-reels/${id}/audio/${safeAudioName}`;
          uploadedPaths.push(audioPath);
          await uploadStorageObject("media", audioPath, input.audio, (percent) => input.onProgress?.(Math.round(90 + percent * 0.1)));
        }
      }
      const videoUrl = videoPath ? client.storage.from("media").getPublicUrl(videoPath).data.publicUrl : null;
      const { data, error } = await client.from("law_reels").insert({
        id, title: input.title.trim() || (input.mediaType === "image" ? "Photo post" : "Untitled law reel"), caption: input.caption.trim(), topic: input.topic.trim() || "General",
        media_type: input.mediaType, image_path: imagePath, video_path: videoPath, video_url: videoUrl, audio_path: audioPath, audio_url: audioPath ? client.storage.from("media").getPublicUrl(audioPath).data.publicUrl : null, cover_path: coverPath, cover_url: coverUrl,
        carousel_image_paths: carouselImagePaths,
        sort_order: input.sortOrder, is_published: input.isPublished, created_by: user.id,
      }).select("id,title,caption,topic,media_type,image_path,video_path,video_url,audio_path,audio_url,cover_path,cover_url,carousel_image_paths,sort_order,is_published,created_by,created_at,updated_at").single();
      if (error) throw new Error(`Could not save law reel: ${error.message}`);
      return { ...(data as LawReel), image_url: imageUrl };
    } catch (error) {
      if (uploadedPaths.length) await client.storage.from("media").remove(uploadedPaths);
      throw error;
    }
  },
  adminUpdateLawReel: async (id, input) => {
    const { data, error } = await db().from("law_reels").update({
      title: input.title.trim(), caption: input.caption.trim(), topic: input.topic.trim() || "General",
      sort_order: input.sort_order, is_published: input.is_published,
    }).eq("id", id).select("id,title,caption,topic,media_type,image_path,video_path,video_url,audio_path,audio_url,cover_path,cover_url,carousel_image_paths,sort_order,is_published,created_by,created_at,updated_at").single();
    if (error) throw new Error(`Could not update law reel: ${error.message}`);
    return data as LawReel;
  },
  adminDeleteLawReel: async (reel) => {
    const client = db();
    const paths = [...(reel.image_path ? [reel.image_path] : []), ...(reel.video_path ? [reel.video_path] : []), ...(reel.cover_path ? [reel.cover_path] : []), ...(reel.audio_path ? [reel.audio_path] : []), ...(reel.carousel_image_paths ?? [])];
    const removed = await client.storage.from("media").remove(paths);
    if (removed.error) throw new Error(`Could not delete law reel file: ${removed.error.message}`);
    const { error } = await client.from("law_reels").delete().eq("id", reel.id);
    if (error) throw new Error(`Could not delete law reel: ${error.message}`);
  },
  getMyDirectoryProfile: async () => {
    const { data: { user } } = await db().auth.getUser();
    if (!user) return null;
    const { data, error } = await db().from("user_directory").select("user_id,username,display_name").eq("user_id", user.id).maybeSingle();
    if (error) throw new Error(`Could not load your username: ${error.message}`);
    return (data ?? null) as DirectoryUser | null;
  },
  getDirectoryUser: async (userId) => {
    const { data, error } = await db().rpc("get_directory_user", { p_user_id: userId });
    if (error) throw new Error(`Could not load the message sender: ${error.message}`);
    return (data ?? null) as DirectoryUser | null;
  },
  setMyUsername: async (username) => {
    const { data, error } = await db().rpc("set_my_username", { p_username: username });
    if (error) throw new Error(error.message);
    return data as DirectoryUser;
  },
  searchDirectoryUsers: async (query) => {
    const { data, error } = await db().rpc("search_user_directory", { p_query: query });
    if (error) throw new Error(`Could not search users: ${error.message}`);
    return (data ?? []) as DirectoryUser[];
  },
  getDirectMessages: async (otherUserId) => {
    const { data: { user } } = await db().auth.getUser();
    if (!user) throw new Error("Sign in to view messages.");
    const { data, error } = await db().from("direct_messages").select("id,sender_id,recipient_id,body,created_at,delivered_at,read_at")
      .or(`and(sender_id.eq.${user.id},recipient_id.eq.${otherUserId}),and(sender_id.eq.${otherUserId},recipient_id.eq.${user.id})`)
      .order("created_at", { ascending: true }).limit(200);
    if (error) throw new Error(`Could not load messages: ${error.message}`);
    return (data ?? []) as DirectMessage[];
  },
  getDirectMessageContacts: async () => {
    const { data: { user } } = await db().auth.getUser();
    if (!user) return [];
    const { data, error } = await db().from("direct_messages")
      .select("sender_id,recipient_id,body,created_at,read_at")
      .or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`)
      .order("created_at", { ascending: false }).limit(500);
    if (error) throw new Error(`Could not load message contacts: ${error.message}`);
    const summaries = new Map<string, { unread: number; last_message_at: string; last_body: string }>();
    for (const row of (data ?? []) as Array<{ sender_id: string; recipient_id: string; body: string; created_at: string; read_at: string | null }>) {
      const otherId = row.sender_id === user.id ? row.recipient_id : row.sender_id;
      const current = summaries.get(otherId);
      summaries.set(otherId, {
        unread: (current?.unread ?? 0) + (row.recipient_id === user.id && !row.read_at ? 1 : 0),
        last_message_at: current?.last_message_at ?? row.created_at,
        last_body: current?.last_body ?? row.body,
      });
    }
    const contacts = await Promise.all(Array.from(summaries.entries()).map(async ([userId, summary]) => {
      const directoryUser = await (async () => {
        const { data: profile, error: profileError } = await db().rpc("get_directory_user", { p_user_id: userId });
        if (profileError) return null;
        return profile as DirectoryUser | null;
      })();
      return directoryUser ? { user: directoryUser, ...summary } : null;
    }));
    return contacts.filter((contact): contact is DirectMessageContact => Boolean(contact)).sort((a, b) => b.last_message_at.localeCompare(a.last_message_at));
  },
  sendDirectMessage: async (recipientId, body) => {
    const { data: { user } } = await db().auth.getUser();
    if (!user) throw new Error("Sign in to send messages.");
    const { data, error } = await db().from("direct_messages").insert({ sender_id: user.id, recipient_id: recipientId, body: body.trim() })
      .select("id,sender_id,recipient_id,body,created_at,delivered_at,read_at").single();
    if (error) throw new Error(`Could not send message: ${error.message}`);
    return data as DirectMessage;
  },
  markDirectMessagesDelivered: async (senderId) => {
    const { data: { user } } = await db().auth.getUser();
    if (!user) return;
    const { error } = await db().from("direct_messages").update({ delivered_at: new Date().toISOString() }).eq("sender_id", senderId).eq("recipient_id", user.id).is("delivered_at", null);
    if (error) throw new Error(`Could not mark messages delivered: ${error.message}`);
  },
  markDirectMessagesRead: async (senderId) => {
    const { data: { user } } = await db().auth.getUser();
    if (!user) return;
    const { error } = await db().from("direct_messages").update({ read_at: new Date().toISOString() }).eq("sender_id", senderId).eq("recipient_id", user.id).is("read_at", null);
    if (error) throw new Error(`Could not mark messages read: ${error.message}`);
  },
  adminSetGroupLeaderEmail: async (email, enabled) => {
    const { error } = await db().rpc("admin_set_group_leader_email", {
      p_email: email, p_enabled: enabled,
    });
    if (error) throw new Error(error.message);
  },
};

async function uploadStorageObject(bucket: string, path: string, file: File, onProgress?: (percent: number) => void) {
  if (!supabase || !supabaseUrl) throw new Error("Supabase is not configured.");
  // Library object paths include the material ID and are never overwritten.
  // A long cache lifetime lets PDF range requests and reopen actions reuse the
  // browser/CDN cache instead of repeatedly consuming project egress.
  const cacheControl = bucket === "materials" ? "31536000" : "3600";
  const resumableThreshold = 6 * 1024 * 1024;
  if (file.size <= resumableThreshold) {
    const { error } = await supabase.storage.from(bucket).upload(path, file, { upsert: false, cacheControl });
    if (error) throw new Error(`Could not upload material: ${error.message}`);
    onProgress?.(100);
    return;
  }
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error("Your session expired. Sign in again and retry this upload.");
  // Use the project API origin rather than the separate storage hostname. The
  // project origin is the endpoint documented for browser TUS uploads and
  // consistently handles CORS/preflight on mobile browsers.
  const endpoint = `${supabaseUrl.replace(/\/$/, "")}/storage/v1/upload/resumable`;
  try {
    await new Promise<void>((resolve, reject) => {
      const upload = new TusUpload(file, {
        endpoint,
        retryDelays: [0, 3000, 5000, 10000, 20000],
        headers: { authorization: `Bearer ${session.access_token}`, apikey: supabaseAnonKey ?? "", "x-upsert": "false" },
        uploadDataDuringCreation: true,
        removeFingerprintOnSuccess: true,
        chunkSize: resumableThreshold,
        metadata: { bucketName: bucket, objectName: path, contentType: file.type || "application/octet-stream", cacheControl },
        onError: (error) => reject(error),
        onProgress: (uploaded, total) => onProgress?.(total ? Math.min(100, (uploaded / total) * 100) : 0),
        onSuccess: () => resolve(),
      });
      upload.start();
    });
  } catch (tusError) {
    // Some mobile networks/proxies reject the TUS creation POST even though
    // the normal Storage object endpoint is available. Retry transparently.
    await uploadStorageObjectDirect(bucket, path, file, session.access_token, onProgress).catch((directError) => {
      const tusMessage = tusError instanceof Error ? tusError.message : "Resumable upload failed";
      const directMessage = directError instanceof Error ? directError.message : "Direct upload failed";
      throw new Error(`${tusMessage}. Automatic fallback also failed: ${directMessage}`);
    });
  }
}

function uploadStorageObjectDirect(bucket: string, path: string, file: File, accessToken: string, onProgress?: (percent: number) => void) {
  if (!supabaseUrl || !supabaseAnonKey) throw new Error("Supabase is not configured.");
  const objectPath = path.split("/").map(encodeURIComponent).join("/");
  const endpoint = `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/${encodeURIComponent(bucket)}/${objectPath}`;
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", endpoint);
    request.setRequestHeader("authorization", `Bearer ${accessToken}`);
    request.setRequestHeader("apikey", supabaseAnonKey);
    request.setRequestHeader("x-upsert", "false");
    request.setRequestHeader("content-type", file.type || "application/octet-stream");
    request.setRequestHeader("cache-control", bucket === "materials" ? "31536000" : "3600");
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(Math.min(100, (event.loaded / event.total) * 100));
    };
    request.onerror = () => reject(new Error("The direct upload connection was interrupted."));
    request.onabort = () => reject(new Error("The direct upload was cancelled."));
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) { onProgress?.(100); resolve(); }
      else reject(new Error(`Storage returned ${request.status}: ${request.responseText || "upload rejected"}`));
    };
    request.send(file);
  });
}

export const repository: Group13Repository = supabaseRepository;
