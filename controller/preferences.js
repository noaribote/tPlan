import { readData, writeData } from "./app-data.js";

export function readPreferences() {
  return readData("preferences");
}

export function writePreferences(changes) {
  return writeData("preferences", changes);
}
