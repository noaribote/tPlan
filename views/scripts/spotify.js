import { saveSpotifyLink, toSpotifyEmbedUrl } from "../../controller/spotify.js";

/**
 * Charge un lien Spotify valide dans le lecteur et déclenche sa sauvegarde.
 * @param {string} spotifyLink - Lien Spotify saisi par l’utilisateur.
 * @returns {boolean} true si le lecteur a reçu une URL valide, sinon false.
 */
export function chargerSpotify(spotifyLink) {
  const spotifyPlayer = document.getElementById("playerSpotify");

  if (!spotifyPlayer || !spotifyLink) {
    return false;
  }

  const embedUrl = toSpotifyEmbedUrl(spotifyLink);

  if (!embedUrl) {
    return false;
  }

  spotifyPlayer.src = embedUrl;
  /** Signale un échec de sauvegarde du lien Spotify. */
  saveSpotifyLink(spotifyLink).catch(function (error) {
    console.error(error);
  });

  return true;
}
