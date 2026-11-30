import { readData, writeData } from "./app-data.js";
import { toSpotifyEmbedUrl } from "./services/spotify.js";

export { toSpotifyEmbedUrl };

/**
 * Sauvegarde le lien Spotify en conservant les autres données de l’application.
 * @param {string} spotifyLink - Lien Spotify saisi par l’utilisateur.
 */
export async function saveSpotifyLink(spotifyLink) {
  const appData = await readData("app");
  const updatedAppData = { ...appData };
  updatedAppData.spotify = spotifyLink.trim();

  await writeData("app", updatedAppData);
}
