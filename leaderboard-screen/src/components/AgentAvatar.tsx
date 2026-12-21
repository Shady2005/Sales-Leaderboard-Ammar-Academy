import { useState } from "react";
import { getInitials } from "../lib/ranking";

interface AgentAvatarProps {
  name: string;
  photoUrl: string | null;
  variant: "podium-first" | "podium" | "row";
  overtaking?: boolean;
}

/**
 * Renders the agent's circular profile photo with crisp brand rings when `photoUrl` is present,
 * falling back cleanly to initials in a navy circle if `photoUrl` is null or fails to load.
 */
export function AgentAvatar({
  name,
  photoUrl,
  variant,
  overtaking = false,
}: AgentAvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const trimmedUrl = photoUrl?.trim() ?? "";
  const showPhoto = Boolean(trimmedUrl) && failedUrl !== trimmedUrl;

  const classNames = [
    "aa-avatar",
    `aa-avatar--${variant}`,
    showPhoto ? "aa-avatar--photo" : "aa-avatar--initials",
    overtaking ? "aa-avatar--overtaking" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={classNames} aria-hidden="true">
      {showPhoto ? (
        <img
          className="aa-avatar__img"
          src={trimmedUrl}
          alt=""
          draggable={false}
          decoding="async"
          onError={() => setFailedUrl(trimmedUrl)}
        />
      ) : (
        <span className="aa-avatar__initials">{getInitials(name)}</span>
      )}
    </div>
  );
}
