const { crc32 } = require("node:zlib");
const fs = require("node:fs/promises");
const path = require("node:path");

/** Assemble un ZIP sans compression, en conservant les octets des fichiers. */
function createZipArchive(files) {
  const fileParts = [];
  const directoryParts = [];
  let fileOffset = 0;
  let directorySize = 0;

  for (let fileIndex = 0; fileIndex < files.length; fileIndex++) {
    const file = files[fileIndex];
    const fileName = Buffer.from(file.name, "utf8");
    const checksum = crc32(file.content);

    // Le format ZIP classique utilise des tailles et positions sur 32 bits.
    if (file.content.length > 0xffffffff || fileOffset + 30 + fileName.length + file.content.length > 0xffffffff) {
      throw new Error("Les données sont trop volumineuses pour cet export.");
    }

    // Chaque fichier est précédé de son nom, de sa taille et de sa somme de contrôle.
    const fileHeader = Buffer.alloc(30);
    fileHeader.writeUInt32LE(0x04034b50, 0);
    fileHeader.writeUInt16LE(20, 4);
    fileHeader.writeUInt16LE(0x0800, 6);
    fileHeader.writeUInt16LE(33, 12); // Date ZIP minimale : 1er janvier 1980.
    fileHeader.writeUInt32LE(checksum, 14);
    fileHeader.writeUInt32LE(file.content.length, 18);
    fileHeader.writeUInt32LE(file.content.length, 22);
    fileHeader.writeUInt16LE(fileName.length, 26);
    fileParts.push(fileHeader, fileName, file.content);

    // Le répertoire final indique où retrouver chaque fichier dans l’archive.
    const directoryHeader = Buffer.alloc(46);
    directoryHeader.writeUInt32LE(0x02014b50, 0);
    directoryHeader.writeUInt16LE(20, 4);
    directoryHeader.writeUInt16LE(20, 6);
    directoryHeader.writeUInt16LE(0x0800, 8);
    directoryHeader.writeUInt16LE(33, 14);
    directoryHeader.writeUInt32LE(checksum, 16);
    directoryHeader.writeUInt32LE(file.content.length, 20);
    directoryHeader.writeUInt32LE(file.content.length, 24);
    directoryHeader.writeUInt16LE(fileName.length, 28);
    directoryHeader.writeUInt32LE(fileOffset, 42);
    directoryParts.push(directoryHeader, fileName);

    fileOffset += fileHeader.length + fileName.length + file.content.length;
    directorySize += directoryHeader.length + fileName.length;
  }

  const archiveEnd = Buffer.alloc(22);
  archiveEnd.writeUInt32LE(0x06054b50, 0);
  archiveEnd.writeUInt16LE(files.length, 8);
  archiveEnd.writeUInt16LE(files.length, 10);
  archiveEnd.writeUInt32LE(directorySize, 12);
  archiveEnd.writeUInt32LE(fileOffset, 16);

  return Buffer.concat([...fileParts, ...directoryParts, archiveEnd]);
}

/** Enregistre dans Téléchargements, avec un numéro si un export du même jour existe. */
async function saveZipArchive(directory, fileName, archive) {
  let exportNumber = 1;

  while (true) {
    let availableName = fileName;

    if (exportNumber > 1) {
      availableName = fileName.replace(".zip", "_" + exportNumber + ".zip");
    }

    const exportPath = path.join(directory, availableName);
    let exportFile;

    try {
      // wx refuse de remplacer un fichier existant, même en cas d’exports simultanés.
      exportFile = await fs.open(exportPath, "wx", 0o600);
    } catch (error) {
      if (error.code === "EEXIST") {
        exportNumber++;
        continue;
      }

      throw error;
    }

    try {
      await exportFile.writeFile(archive);
    } catch (error) {
      // On retire seulement le ZIP incomplet créé par cet export.
      await exportFile.close();
      await fs.unlink(exportPath);
      throw error;
    }

    await exportFile.close();
    return availableName;
  }
}

module.exports = { createZipArchive, saveZipArchive };
