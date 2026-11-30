import { useState } from "react";

export default function RegionalArtwork({ src }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) return null;

  return (
    <img
      className="regional-background__artwork"
      src={src}
      alt=""
      aria-hidden="true"
      draggable="false"
      onError={() => setFailed(true)}
    />
  );
}
