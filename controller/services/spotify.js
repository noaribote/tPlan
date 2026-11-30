export function toSpotifyEmbedUrl(value) {
  let parsed;
  try {
    parsed = new URL(value.trim());
  } catch {
    return null;
  }
  if (parsed.hostname !== "open.spotify.com") return null;
  const parts = parsed.pathname.split("/").filter(Boolean);
  if (parts[0] === "embed") parts.shift();
  if (parts.length === 0) return null;
  parsed.pathname = `/embed/${parts.join("/")}`;
  parsed.search = "";
  return parsed.toString();
}
