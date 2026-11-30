// Vérifie la syntaxe sans exécuter le code de l’application.
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const projectDirectory = path.join(__dirname, "..");
const pendingPaths = ["main.js", "controller", "views", "tests"];
let checkedFiles = 0;
let syntaxErrors = 0;

for (let pathIndex = 0; pathIndex < pendingPaths.length; pathIndex++) {
  const relativePath = pendingPaths[pathIndex];
  const absolutePath = path.join(projectDirectory, relativePath);

  if (fs.statSync(absolutePath).isDirectory()) {
    const fileNames = fs.readdirSync(absolutePath);

    for (let fileIndex = 0; fileIndex < fileNames.length; fileIndex++) {
      pendingPaths.push(path.join(relativePath, fileNames[fileIndex]));
    }

    continue;
  }

  if (!relativePath.endsWith(".js") && !relativePath.endsWith(".cjs") && !relativePath.endsWith(".html")) {
    continue;
  }

  const source = fs.readFileSync(absolutePath, "utf8");
  const sourcesToCheck = [];

  if (relativePath.endsWith(".html")) {
    const inlineScripts = source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g);

    for (const script of inlineScripts) {
      if (script[1].trim()) {
        sourcesToCheck.push({ source: script[1], module: true });
      }
    }
  } else {
    sourcesToCheck.push({ source: source, module: /^\s*(import|export)\s/m.test(source) });
  }

  for (const script of sourcesToCheck) {
    const commandArguments = ["--check"];

    if (script.module) {
      commandArguments.push("--input-type=module");
    }

    const result = spawnSync(process.execPath, commandArguments, { input: script.source, encoding: "utf8" });
    checkedFiles++;

    if (result.status !== 0) {
      syntaxErrors++;
      console.error(relativePath + "\n" + result.stderr);
    }
  }
}

console.log(checkedFiles + " scripts vérifiés ; " + syntaxErrors + " erreur de syntaxe.");

if (syntaxErrors > 0) {
  process.exitCode = 1;
}
