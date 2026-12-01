const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const http = require("node:http");
const { URL } = require("node:url");

const SPREADSHEET_ID = "1hWL2wXCd-QUynaiBj0BkBJPNTQOYp9QGSciQGnY0SEA";
const SCOPES = "https://www.googleapis.com/auth/spreadsheets";
const TABS = {
  tasks: { title: "tasks", headers: ["id", "name", "description", "priority", "category", "status", "start", "end", "deadline", "comments", "archive"] },
  notes: { title: "notes", headers: ["id", "title", "content", "updatedAt"] },
  preferences: { title: "preferences", headers: ["theme", "color", "grid", "positions.agenda", "positions.taches", "positions.bloc-note"] },
  app: { title: "app-data", headers: ["key", "value"] }
};

function quoteRange(title) {
  return "'" + title.replace(/'/g, "''") + "'!A:Z";
}

function serializeValue(value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "object") return JSON.stringify(value);
  return value;
}

function rowsFor(dataKey, value) {
  const tab = TABS[dataKey];
  if (!tab) throw new Error("Type de données Google Sheets inconnu.");
  const rows = [tab.headers];

  if (dataKey === "tasks" || dataKey === "notes") {
    for (const record of Array.isArray(value) ? value : []) {
      rows.push(tab.headers.map(function (header) { return serializeValue(record && record[header]); }));
    }
  } else if (dataKey === "preferences") {
    const positions = value && value.positions ? value.positions : {};
    rows.push([value && value.theme, value && value.color, value && value.grid, positions.agenda, positions.taches, positions["bloc-note"]].map(serializeValue));
  } else {
    for (const key of Object.keys(value || {})) rows.push([key, serializeValue(value[key])]);
  }

  return rows;
}

function createGoogleSheetsService(options) {
  const clientId = options.clientId;
  const clientSecret = options.clientSecret;
  const tokenPath = options.tokenPath;
  const safeStorage = options.safeStorage;
  const openExternal = options.openExternal;
  const onStatus = options.onStatus || function () {};
  let tokenData = null;
  let syncQueue = Promise.resolve();

  async function loadTokens() {
    if (tokenData) return tokenData;
    try {
      const encrypted = await fs.readFile(tokenPath);
      if (!safeStorage.isEncryptionAvailable()) throw new Error("Le stockage sécurisé des jetons est indisponible.");
      tokenData = JSON.parse(safeStorage.decryptString(encrypted));
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    return tokenData;
  }

  async function saveTokens(value) {
    if (!safeStorage.isEncryptionAvailable()) throw new Error("Le stockage sécurisé des jetons est indisponible.");
    await fs.mkdir(require("node:path").dirname(tokenPath), { recursive: true });
    await fs.writeFile(tokenPath, safeStorage.encryptString(JSON.stringify(value)));
    tokenData = value;
  }

  async function exchangeToken(parameters) {
    const body = new URLSearchParams({ ...parameters, client_id: clientId });
    if (clientSecret) body.set("client_secret", clientSecret);
    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error_description || result.error || "Échec de l’authentification Google.");
    return result;
  }

  async function connect() {
    if (!clientId) throw new Error("Configurez TPLAN_GOOGLE_CLIENT_ID avant de connecter Google.");
    const verifier = crypto.randomBytes(32).toString("base64url");
    const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");
    const state = crypto.randomBytes(24).toString("hex");
    const server = http.createServer();
    await new Promise(function (resolve, reject) {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });
    const port = server.address().port;
    // Google Desktop OAuth accepte l’URI loopback à la racine, avec un port aléatoire.
    const redirectUri = "http://127.0.0.1:" + port;

    try {
      const authorizationUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      authorizationUrl.search = new URLSearchParams({
        client_id: clientId, redirect_uri: redirectUri, response_type: "code", scope: SCOPES,
        access_type: "offline", prompt: "consent", state: state,
        code_challenge: challenge, code_challenge_method: "S256"
      }).toString();

      const callback = new Promise(function (resolve, reject) {
        const timer = setTimeout(function () { reject(new Error("Délai dépassé pendant la connexion Google.")); }, 180000);
        server.on("request", function (request, response) {
          const callbackUrl = new URL(request.url, redirectUri);
          if (callbackUrl.pathname !== "/") {
            response.writeHead(404).end();
            return;
          }
          clearTimeout(timer);
          if (callbackUrl.searchParams.get("state") !== state) {
            response.writeHead(400).end("État OAuth invalide.");
            reject(new Error("Réponse OAuth invalide."));
            return;
          }
          const code = callbackUrl.searchParams.get("code");
          const oauthError = callbackUrl.searchParams.get("error");
          response.writeHead(code ? 200 : 400, { "content-type": "text/plain; charset=utf-8" });
          response.end(code ? "Connexion Google terminée. Vous pouvez fermer cette fenêtre." : "Connexion Google annulée.");
          if (code) resolve(code);
          else reject(new Error(oauthError || "Connexion Google annulée."));
        });
      });

      await openExternal(authorizationUrl.toString());
      const code = await callback;
      const tokens = await exchangeToken({ code: code, code_verifier: verifier, redirect_uri: redirectUri, grant_type: "authorization_code" });
      await saveTokens({ ...tokens, expires_at: Date.now() + tokens.expires_in * 1000 });
      return { connected: true };
    } finally {
      server.close();
    }
  }

  async function accessToken() {
    const tokens = await loadTokens();
    if (!tokens) throw new Error("Connectez d’abord votre compte Google depuis les préférences.");
    if (tokens.expires_at > Date.now() + 60000) return tokens.access_token;
    if (!tokens.refresh_token) throw new Error("La connexion Google a expiré. Reconnectez votre compte.");
    const refreshed = await exchangeToken({ refresh_token: tokens.refresh_token, grant_type: "refresh_token" });
    const updated = { ...tokens, ...refreshed, refresh_token: tokens.refresh_token, expires_at: Date.now() + refreshed.expires_in * 1000 };
    await saveTokens(updated);
    return updated.access_token;
  }

  async function apiRequest(url, method, body) {
    const token = await accessToken();
    const response = await fetch(url, {
      method: method,
      headers: { authorization: "Bearer " + token, ...(body ? { "content-type": "application/json" } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {})
    });
    const result = response.status === 204 ? {} : await response.json();
    if (!response.ok) throw new Error(result.error && result.error.message || "Erreur Google Sheets (" + response.status + ").");
    return result;
  }

  async function ensureTabs() {
    const url = "https://sheets.googleapis.com/v4/spreadsheets/" + SPREADSHEET_ID + "?fields=sheets.properties(sheetId,title)";
    const spreadsheet = await apiRequest(url, "GET");
    const existing = new Set((spreadsheet.sheets || []).map(function (sheet) { return sheet.properties.title; }));
    const missingTabs = Object.values(TABS).filter(function (tab) { return !existing.has(tab.title); });
    if (missingTabs.length) {
      throw new Error("Onglet Google Sheets introuvable : " + missingTabs.map(function (tab) { return tab.title; }).join(", "));
    }
    return existing;
  }

  async function sync(dataKey, value) {
    if (!TABS[dataKey]) return;
    const task = syncQueue.catch(function () {}).then(async function () {
      try {
        if (!clientId) throw new Error("Synchronisation inactive : configurez TPLAN_GOOGLE_CLIENT_ID puis redémarrez tPlan.");
        if (!(await loadTokens())) throw new Error("Synchronisation inactive : connectez votre compte Google dans les préférences.");
        await ensureTabs();
        const range = encodeURIComponent(quoteRange(TABS[dataKey].title));
        const base = "https://sheets.googleapis.com/v4/spreadsheets/" + SPREADSHEET_ID + "/values/" + range;
        await apiRequest(base + ":clear", "POST", {});
        await apiRequest(base + "?valueInputOption=RAW", "PUT", { majorDimension: "ROWS", values: rowsFor(dataKey, value) });
        onStatus({ success: true, dataKey: dataKey, message: "Synchronisation Google Sheets réussie." });
      } catch (error) {
        onStatus({ success: false, dataKey: dataKey, message: error.message || String(error) });
        throw error;
      }
    });
    syncQueue = task;
    return task;
  }

  async function status() {
    return { connected: Boolean(await loadTokens()), configured: Boolean(clientId) };
  }

  return { connect: connect, sync: sync, status: status };
}

module.exports = { createGoogleSheetsService, rowsFor };
