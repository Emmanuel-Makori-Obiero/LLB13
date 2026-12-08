import type { CSSProperties, ReactNode } from "react";
import "./cartoon-illustrations.css";

export const ANIMAL_AVATARS = [
  ["lion", "Lion", "#d8904e"], ["elephant", "Elephant", "#8ca7a1"], ["giraffe", "Giraffe", "#e7b65d"], ["zebra", "Zebra", "#dce1dc"], ["cheetah", "Cheetah", "#d9a04e"],
  ["rhino", "Rhino", "#92a2a2"], ["monkey", "Monkey", "#a96d50"], ["owl", "Owl", "#b87755"], ["fox", "Fox", "#d57949"], ["panda", "Panda", "#f1eee5"],
  ["penguin", "Penguin", "#638995"], ["cat", "Cat", "#d3a47b"], ["dog", "Dog", "#c79163"], ["rabbit", "Rabbit", "#d6a6a0"], ["turtle", "Turtle", "#70a477"],
  ["dolphin", "Dolphin", "#6c9fb4"], ["bear", "Bear", "#9b704f"], ["koala", "Koala", "#a5aaa2"], ["parrot", "Parrot", "#4fa57e"], ["flamingo", "Flamingo", "#dc8a9b"],
  ["hippo", "Hippo", "#928eae"], ["crocodile", "Crocodile", "#6e996d"], ["frog", "Frog", "#72ae73"], ["seal", "Seal", "#7898a8"], ["meerkat", "Meerkat", "#c99a67"],
  ["goat", "Goat", "#ded7c8"], ["panda-red", "Red panda", "#bc704e"], ["wolf", "Wolf", "#87939c"], ["hedgehog", "Hedgehog", "#b9855d"], ["bee", "Bee", "#e1b543"],
] as const;

export type AnimalAvatarId = typeof ANIMAL_AVATARS[number][0];
export type AvatarMood = "idle" | "happy" | "sad" | "leader";

export const avatarLabel = (id: string) => ANIMAL_AVATARS.find((item) => item[0] === id)?.[1] ?? "Animal avatar";

export function stableAvatarId(seed: string | null | undefined): AnimalAvatarId {
  const value = seed || "guest";
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  return ANIMAL_AVATARS[hash % ANIMAL_AVATARS.length][0];
}

function face(id: AnimalAvatarId, fill: string) {
  const ears = id === "elephant" ? <><ellipse cx="25" cy="46" rx="13" ry="21" /><ellipse cx="75" cy="46" rx="13" ry="21" /></> : id === "rabbit" ? <><ellipse cx="39" cy="18" rx="8" ry="22" /><ellipse cx="61" cy="18" rx="8" ry="22" /></> : id === "owl" ? <><path d="M22 31 31 17 39 29Z" /><path d="m61 29 8-12 9 14Z" /></> : id === "penguin" || id === "dolphin" || id === "seal" ? null : <><path d="M27 31 31 15 43 27Z" /><path d="m57 27 12-12 4 18Z" /></>;
  const special = id === "giraffe" ? <path d="M43 27V8h14v19" fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" /> : id === "flamingo" ? <path d="M57 57c18-20 14-38-1-39-8 0-11 8-5 12" fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" /> : id === "dolphin" ? <path d="M27 45c-19-2-21 9-9 15 6 3 12-1 16-7" fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round" /> : null;
  return <><g className="cartoon-avatar-ears" fill={fill}>{ears}</g>{special}<ellipse cx="50" cy="52" rx="29" ry="28" fill={fill} /><ellipse cx="39" cy="49" rx="4" ry="5" className="cartoon-avatar-eye" /><ellipse cx="61" cy="49" rx="4" ry="5" className="cartoon-avatar-eye" /><path d="M44 63q6 5 12 0" className="cartoon-avatar-mouth" />{id === "zebra" && <path d="M34 30 42 39m-1-13 7 10m7-10-6 11m15-11-8 13" className="cartoon-avatar-stripe" />}{id === "cheetah" && <g className="cartoon-avatar-spots"><circle cx="32" cy="39" r="3" /><circle cx="69" cy="39" r="3" /><circle cx="72" cy="60" r="3" /></g>}{id === "bee" && <path d="M27 42h46m-48 15h46" className="cartoon-avatar-stripe" />}</>;
}

export function AnimalAvatar({ id, mood = "idle", size = 54, label, className = "" }: { id: string; mood?: AvatarMood; size?: number; label?: string; className?: string }) {
  const selected = (ANIMAL_AVATARS.some((item) => item[0] === id) ? id : stableAvatarId(id)) as AnimalAvatarId;
  const fill = ANIMAL_AVATARS.find((item) => item[0] === selected)?.[2] ?? "#c98b5a";
  return <span className={`cartoon-avatar cartoon-avatar--${mood} ${className}`} style={{ "--avatar-size": `${size}px`, "--avatar-fill": fill } as CSSProperties} aria-label={label ?? avatarLabel(selected)} role="img"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="M19 87c3-18 15-27 31-27s28 9 31 27" className="cartoon-avatar-body" />{face(selected, fill)}{mood === "leader" && <path d="m25 25 8-18 17 9 17-9 8 18" className="cartoon-avatar-crown" />}</svg></span>;
}

export function AvatarPicker({ value, onChange }: { value: AnimalAvatarId; onChange: (id: AnimalAvatarId) => void }) {
  return <div className="cartoon-avatar-picker" role="group" aria-label="Choose an animal avatar">{ANIMAL_AVATARS.map(([id, name]) => <button type="button" key={id} className={value === id ? "selected" : ""} aria-label={`Choose ${name} avatar`} aria-pressed={value === id} onClick={() => onChange(id)}><AnimalAvatar id={id} size={48} /><span>{name}</span></button>)}</div>;
}

type IllustrationKind = "study-desk" | "library-desk" | "case-trail" | "papers" | "assistant" | "groups" | "messages" | "calendar";
export function CartoonIllustration({ kind, label, className = "" }: { kind: IllustrationKind; label: string; className?: string }) {
  const scenes: Record<IllustrationKind, ReactNode> = {
    "study-desk": <><path d="M15 82h70" /><path d="M29 73V47h42v26" /><path d="M36 47c4-19 25-19 29 0" /><path d="M40 61h20" /><circle cx="50" cy="38" r="8" /><path d="M50 30v-9m-8 9-6-6m14 6 7-7" /></>,
    "library-desk": <><path d="M18 79h64" /><path d="M24 68h52M29 68V29h42v39" /><path d="M37 37h26M37 47h26M37 57h18" /><circle cx="66" cy="21" r="7" /></>,
    "case-trail": <><path d="M19 75h62" /><path d="M27 69V37h46v32Z" /><path d="M35 45h30M35 53h22" /><path d="m49 28 6-14 6 14" /><path d="M55 14 45 29" /></>,
    papers: <><path d="M28 75h44V27H28Z" /><path d="M34 20h38v48" /><path d="M38 39h24M38 49h18M38 59h25" /><path d="m23 67 8 8-13 8Z" /></>,
    assistant: <><circle cx="50" cy="43" r="24" /><path d="M27 43h-9v16h9m46-16h9v16h-9" /><circle cx="42" cy="43" r="3" /><circle cx="58" cy="43" r="3" /><path d="M43 54q7 6 14 0" /><path d="M39 20q11-14 22 0" /></>,
    groups: <><circle cx="50" cy="30" r="12" /><circle cx="27" cy="43" r="9" /><circle cx="73" cy="43" r="9" /><path d="M31 78c2-18 12-25 19-25s17 7 19 25M11 78c1-13 8-19 16-19m46 0c8 0 15 6 16 19" /></>,
    messages: <><path d="M18 28h48v32H35L23 70v-10h-5Z" /><path d="M34 42h18" /><circle cx="72" cy="68" r="13" /><path d="m66 68 4 4 8-9" /></>,
    calendar: <><rect x="23" y="25" width="54" height="49" rx="3" /><path d="M23 39h54M35 19v12m30-12v12M34 51h6m8 0h6m8 0h6M34 62h6m8 0h6" /></>,
  };
  return <svg className={`cartoon-illustration ${className}`} viewBox="0 0 100 100" role="img" aria-label={label}><rect x="10" y="10" width="80" height="80" rx="20" className="cartoon-scene-paper" /><g className="cartoon-scene-ink">{scenes[kind]}</g><circle cx="78" cy="23" r="5" className="cartoon-scene-accent" /></svg>;
}
