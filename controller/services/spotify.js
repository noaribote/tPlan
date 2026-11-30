/**
 * Vérifie le domaine du lien Spotify et construit l’URL destinée au lecteur intégré.
 * @param {string} spotifyLink - Lien Spotify saisi par l’utilisateur.
 * @returns {string|null} URL du lecteur, ou null si le lien est refusé.
 */
export function toSpotifyEmbedUrl(spotifyLink) {
  let spotifyUrl;

  try {
    spotifyUrl = new URL(spotifyLink.trim());
  } catch {
    return null;
  }

  if (spotifyUrl.hostname !== "open.spotify.com") {
    return null;
  }

  const pathParts = spotifyUrl.pathname.split("/");
  const nonEmptyParts = [];

  for (let partIndex = 0; partIndex < pathParts.length; partIndex++) {
    if (pathParts[partIndex] !== "") {
      nonEmptyParts.push(pathParts[partIndex]);
    }
  }

  if (nonEmptyParts[0] === "embed") {
    nonEmptyParts.shift();
  }

  if (nonEmptyParts.length === 0) {
    return null;
  }

  // Le lecteur intégré utilise /embed/ et n’a pas besoin des paramètres de partage.
  spotifyUrl.pathname = "/embed/" + nonEmptyParts.join("/");
  spotifyUrl.search = "";

  return spotifyUrl.toString();
}
