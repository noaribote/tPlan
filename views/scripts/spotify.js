/**
 * Types métier partagés pour la documentation ; aucune importation à l’exécution.
 * @typedef {import('../../controller/types').AppData} AppData
 */
import { saveSpotifyLink, toSpotifyEmbedUrl } from "../../controller/spotify.js";
/**
 * Valide une URL open.spotify.com, charge sa version intégrée et déclenche la sauvegarde du lien dans les données de l’application.
 * @param {string} url - URL Spotify saisie.
 * @returns {boolean} true si le lecteur est chargé, false si le lecteur ou le lien est invalide ; la sauvegarde reste asynchrone.
 * @description Types utilisés : string, boolean, HTMLElement, URL, number.
 */
export function chargerSpotify(url) {
  const player = document.getElementById("playerSpotify");
  if (!player || !url) return false;
  const embedUrl = toSpotifyEmbedUrl(url);
  if (!embedUrl) return false;
  player.src = embedUrl;
  saveSpotifyLink(url).catch(console.error);
  return true;
}
