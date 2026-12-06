// Oseille : hôte iPhone pour Scriptable
// ---------------------------------------------------------------------------
// Ce script affiche l'application « Oseille » et fait le lien avec ton
// classeur dans iCloud Drive, sans fenêtre de choix de fichier :
//   - au lancement, il donne le classeur à l'application ;
//   - à chaque modification, l'application lui renvoie le classeur et il l'écrit ;
//   - toutes les 20 secondes, il regarde si un autre appareil a écrit le classeur.
//
// Fichiers utilisés (iCloud Drive › Scriptable › MesComptes) :
//   - index.html   : copie de l'application. Elle ne change jamais toute seule :
//                    « Rechercher une mise à jour » (onglet Données) te demande ton accord.
//   - comptes.xlsx : ton classeur, le même que sur le Mac (synchronisé par iCloud).
//
// Le script ne contacte Internet que pour télécharger l'application
// (première installation, ou mise à jour acceptée). Tes données n'en sortent jamais.
// ---------------------------------------------------------------------------

const SITE = "https://boom-boom-guy.github.io/sous/";
const NOM_CLASSEUR = "comptes.xlsx";

const fm = FileManager.iCloud();
const dossier = fm.joinPath(fm.documentsDirectory(), "MesComptes");
if (!fm.fileExists(dossier)) fm.createDirectory(dossier, true);
const cheminApp = fm.joinPath(dossier, "index.html");
const cheminClasseur = fm.joinPath(dossier, NOM_CLASSEUR);

const vue = new WebView();
let derniereDate = 0;   // date du classeur que l'application connaît
let ouverte = false;

const versionDe = (html) => ((html || "").match(/const VERSION_APP = "([^"]+)"/) || [])[1] || "";

// Petite fenêtre de message. Renvoie l'index du bouton choisi, -1 = Annuler.
async function alerte(titre, message, boutons) {
  const a = new Alert();
  a.title = titre;
  a.message = message;
  if (!boutons.length) { a.addAction("OK"); return a.present(); }
  boutons.forEach((b) => a.addAction(b));
  a.addCancelAction("Annuler");
  return a.present();
}

// Télécharge l'application en ligne (sans l'installer)
async function telechargerApp() {
  const req = new Request(SITE + "index.html?v=" + Date.now());
  const html = await req.loadString();
  if (!req.response || req.response.statusCode !== 200 || !versionDe(html)) {
    throw new Error("Téléchargement de l'application impossible. Es-tu connecté à Internet ?");
  }
  return html;
}

// Sur iPhone, un fichier iCloud pas encore téléchargé n'existe que sous forme de « fantôme »
// nommé .comptes.xlsx.icloud : il faut le télécharger avant de pouvoir le lire.
const cheminFantome = fm.joinPath(dossier, "." + NOM_CLASSEUR + ".icloud");
const classeurPresent = () => fm.fileExists(cheminClasseur) || fm.fileExists(cheminFantome);

// Lit le classeur. Renvoie null s'il n'existe vraiment pas.
async function lireClasseur() {
  if (!classeurPresent()) return null;
  await fm.downloadFileFromiCloud(cheminClasseur);
  if (!fm.fileExists(cheminClasseur)) throw new Error("Le classeur n'a pas pu être téléchargé depuis iCloud. Vérifie ta connexion et relance.");
  return { b64: fm.read(cheminClasseur).toBase64String(), t: fm.modificationDate(cheminClasseur).getTime() };
}

// Pas de classeur : on ne crée un classeur neuf qu'avec ton accord
async function classeurOuCreation() {
  const c = await lireClasseur();
  if (c) return c;
  console.log("Contenu du dossier MesComptes : " + JSON.stringify(fm.listContents(dossier)));
  const choix = await alerte("Classeur introuvable",
    "Aucun « " + NOM_CLASSEUR + " » dans iCloud Drive › Scriptable › MesComptes. Si tu viens de l'y mettre, " +
    "annule, attends qu'iCloud le synchronise, puis relance. Sinon, l'application peut en créer un nouveau, vide.",
    ["Créer un classeur vide"]);
  if (choix === -1) throw new Error("Pas de classeur : relance quand il sera dans le dossier MesComptes.");
  return { b64: "", t: 0 };
}

// 1. Première installation : on demande avant de télécharger
async function installerSiBesoin() {
  if (fm.fileExists(cheminApp)) await fm.downloadFileFromiCloud(cheminApp);
  if (fm.fileExists(cheminApp)) return true;
  const choix = await alerte("Installer Oseille",
    "Télécharger l'application depuis " + SITE + " ? Elle sera gardée dans iCloud Drive › Scriptable › MesComptes.",
    ["Installer"]);
  if (choix === -1) return false;
  fm.writeString(cheminApp, await telechargerApp());
  return true;
}

// 2. Charge l'application et lui donne le classeur
// (chaque code envoyé à la page finit par « 0 » : Scriptable refuse de recevoir une promesse)
async function chargerPage() {
  await vue.loadHTML(fm.readString(cheminApp), SITE);
  // Copie trop ancienne (d'avant la prise en charge de Scriptable) : proposer la dernière version
  const compatible = await vue.evaluateJavaScript("typeof pontScriptable !== 'undefined'", false);
  if (!compatible) {
    const choix = await alerte("Mise à jour nécessaire",
      "Ta copie de l'application est trop ancienne pour fonctionner dans Scriptable. Télécharger la dernière version ?",
      ["Télécharger"]);
    if (choix === -1) throw new Error("Application trop ancienne : mise à jour refusée.");
    fm.writeString(cheminApp, await telechargerApp());
    await vue.loadHTML(fm.readString(cheminApp), SITE);
    if (!(await vue.evaluateJavaScript("typeof pontScriptable !== 'undefined'", false))) {
      throw new Error("La version en ligne ne prend pas encore en charge Scriptable. Réessaie dans quelques minutes.");
    }
  }
  const c = await classeurOuCreation();
  derniereDate = c.t;
  const r = await vue.evaluateJavaScript(
    "pontScriptable.init(" + JSON.stringify(c.b64) + ", " + c.t + ", " + JSON.stringify(NOM_CLASSEUR) + ")" +
    ".then((x) => completion(x), (e) => completion('erreur : ' + e)); 0", true);
  if (r !== "ok") console.error("Démarrage de l'application : " + r);
  console.log("Démarrage : " + r + ", classeur " + (c.b64 ? Math.round(c.b64.length * 0.75 / 1024) + " Ko, modifié le " + new Date(c.t).toLocaleString() : "absent ou vide"));
  // Diagnostic : fichiers présents dans le dossier, et ce que l'application trouve dans le classeur
  const fichiers = fm.listContents(dossier).map((n) => {
    const ch = fm.joinPath(dossier, n);
    return n + " (" + fm.fileSize(ch) + " Ko, " + (fm.isFileDownloaded(ch) ? "téléchargé" : "pas téléchargé") + ", " + fm.modificationDate(ch).toLocaleString() + ")";
  });
  console.log("Dossier " + dossier + " : " + fichiers.join(" | "));
  const contenu = await vue.evaluateJavaScript(
    "lireClasseur(versOctets(fichierPont.b64).buffer).then((f) => analyserClasseur(f))" +
    ".then((x) => completion('transactions ' + x.transactions.length + ', catégories ' + x.categories.length)," +
    " (e) => completion('lecture impossible : ' + e)); 0", true);
  console.log("Dans le classeur : " + contenu);
  // Diagnostic dans le journal de Scriptable, 3 secondes plus tard (lancer le script depuis l'éditeur)
  await new Promise((ok) => Timer.schedule(3000, false, ok));
  const etat = await vue.evaluateJavaScript(
    "JSON.stringify({ stockage: typeof base !== 'undefined' && !!base, transactions: typeof toutes !== 'undefined' ? toutes.length : -1, " +
    "recu: typeof fichierPont !== 'undefined' ? fichierPont.b64.length : -1, synchro: typeof etatAuto !== 'undefined' ? etatAuto : '?', " +
    "erreur: typeof erreurAuto !== 'undefined' ? erreurAuto : '?', message: (document.getElementById('toast') || {}).textContent || '' })", false);
  console.log("État : " + etat);
}

// 3. Un autre appareil a-t-il écrit le classeur ?
async function surveillerClasseur() {
  if (!ouverte || !classeurPresent()) return;
  try {
    await fm.downloadFileFromiCloud(cheminClasseur);
    if (!fm.fileExists(cheminClasseur) || fm.modificationDate(cheminClasseur).getTime() === derniereDate) return;
    const c = await lireClasseur();
    derniereDate = c.t;
    await vue.evaluateJavaScript("pontScriptable.maj(" + JSON.stringify(c.b64) + ", " + c.t + "); 1", false);
  } catch (e) {
    console.error("Lecture du classeur : " + e);
  }
}

// 3 bis. « Synchroniser maintenant » : relire le classeur tout de suite, même s'il n'a pas changé
async function relireMaintenant() {
  try {
    const c = await lireClasseur();
    if (c && c.t !== derniereDate) {
      derniereDate = c.t;
      await vue.evaluateJavaScript("pontScriptable.maj(" + JSON.stringify(c.b64) + ", " + c.t + "); 1", false);
    } else {
      await vue.evaluateJavaScript("pontScriptable.inchange(); 1", false);
    }
  } catch (e) {
    console.error("Relecture du classeur : " + e);
    await vue.evaluateJavaScript("pontScriptable.inchange(); 1", false);
  }
}

// 4. « Rechercher une mise à jour » dans l'application
async function rechercherMiseAJour(versionActuelle) {
  try {
    const html = await telechargerApp();
    const v = versionDe(html);
    if (v === versionActuelle) {
      await alerte("Oseille", "Tu as déjà la dernière version (" + v + ").", []);
      return;
    }
    const choix = await alerte("Nouvelle version " + v,
      "Version actuelle : " + versionActuelle + ". Installer la nouvelle version ?", ["Installer"]);
    if (choix === -1) return;
    fm.writeString(cheminApp, html);
    await chargerPage();
  } catch (e) {
    await alerte("Mise à jour impossible", String(e.message || e), []);
  }
}

// 5. Programme principal : afficher, puis traiter les messages jusqu'à la fermeture
async function principal() {
  if (!(await installerSiBesoin())) return;
  // On ouvre l'écran AVANT d'y charger l'application : chargée hors écran, la page restait noire
  ouverte = true;
  const fermeture = vue.present(true).then(() => { ouverte = false; return null; });
  await chargerPage();
  const minuteur = Timer.schedule(20000, true, surveillerClasseur);
  while (ouverte) {
    const message = await Promise.race([vue.evaluateJavaScript("pontScriptable.attendre(); 0", true), fermeture]);
    if (!message) break;
    if (message.type === "ecrire") {
      fm.write(cheminClasseur, Data.fromBase64String(message.b64));
      derniereDate = fm.modificationDate(cheminClasseur).getTime();
    } else if (message.type === "maj") {
      await rechercherMiseAJour(message.version);
    } else if (message.type === "relire") {
      await relireMaintenant();
    }
  }
  minuteur.invalidate();
}

try {
  await principal();
} catch (e) {
  await alerte("Oseille", "Erreur : " + (e.message || e), []);
}
Script.complete();
