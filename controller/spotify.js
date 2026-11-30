import { readData, writeData } from "./app-data.js";
import { toSpotifyEmbedUrl } from "./services/spotify.js";

export { toSpotifyEmbedUrl };

export async function saveSpotifyLink(url) {
  const appData = await readData("app");
  await writeData("app", { ...appData, spotify: url.trim() });
}
