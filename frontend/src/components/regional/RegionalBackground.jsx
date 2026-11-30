import RegionalArtwork from "./RegionalArtwork.jsx";
import RegionalMonumentArt from "./RegionalMonumentArt.jsx";

// Add only authentic, licensed local sketches; fallback uses built-in SVG monument watermarks.
const REGIONAL_ARTWORK_BY_STATE = Object.freeze({});

export default function RegionalBackground({ region }) {
  const src = REGIONAL_ARTWORK_BY_STATE[region.state];

  return (
    <div className="regional-background" aria-hidden="true">
      {src ? (
        <RegionalArtwork key={region.value} src={src} />
      ) : (
        <RegionalMonumentArt key={region.value} art={region.art} />
      )}
    </div>
  );
}
