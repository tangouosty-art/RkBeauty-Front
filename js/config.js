// Configuration front RKbeauty
// En développement local : API_BASE pointe vers votre backend local.
// En production (Netlify) : remplacez par l'URL Render de votre API.
//
// IMPORTANT : Ne jamais mettre de secrets (clés API, tokens) dans ce fichier.
// Ce fichier est public et servi par le navigateur.
export const CONFIG = {
  // Local  : "http://localhost:3001"  (ou 127.0.0.1:3001)
  // Render : "https://votre-api.onrender.com"
  API_BASE: "http://localhost:3001",
  QUOTA_MAX_MORNING: 6,
  QUOTA_MAX_AFTERNOON: 6,
};
