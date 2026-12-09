# Character Report Progress — Frontend (v2.3.1)

Static web app (HTML, CSS, vanilla JS) for Sekolah Insan Cendekia Madani.
The backend is a separate Google Apps Script web app (not part of this repository).

## Setup

1. Put your Apps Script `/exec` URL in `js/config.js` (`GAS_URL`).
2. Push this folder (the one containing `index.html`) to a GitHub repository.
3. Enable **Settings → Pages → Deploy from a branch → main / (root)** and **Enforce HTTPS**.

Full step-by-step guide (Indonesian): `PANDUAN-INSTALASI.md`.

## After changing files

Bump all three version markers together: `VERSION` and `V` in `sw.js`, and every `?v=` in `index.html`. Then `git add . && git commit -m "Update" && git push`.

When upgrading an existing repository, `js/config.js` from a new package is empty: enter `GAS_URL` again before pushing.

## Structure

| Path | Content |
|---|---|
| `index.html` | App shell |
| `css/style.css` | Compiled, minified styles |
| `fonts/` | Plus Jakarta Sans |
| `js/store.js`, `js/api.js` | Local cache, sync queue, API calls |
| `js/pages/` | Student, teacher, leader, report, admin, messaging, CRM and system pages |
| `js/pwa.js` | Install button and update notice |
| `sw.js`, `manifest.webmanifest` | Offline shell and installable app |

No secrets belong in this repository. API keys are stored in Apps Script Properties.
