import { User } from "lucide-react";

/**
 * Round profile avatar. When the user has no profile picture it shows a
 * blank grey head silhouette on a grey circle — never initials.
 */
export default function ProfileAvatar({
  image,
  size = 52,
  className = "",
}: {
  image?: string | null;
  size?: number;
  className?: string;
}) {
  if (image) {
    return (
      <img
        src={image}
        alt=""
        className={`profile-avatar ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      className={`profile-avatar profile-avatar-empty ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <User size={Math.round(size * 0.58)} strokeWidth={1.6} />
    </span>
  );
}
