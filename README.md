# FC Mobile H2H Tracker

Lifetime head-to-head stats: record, goals scored/conceded charts, top scorer, assists and POTM awards.

## Files
- `index.html`: the app
- `manifest.webmanifest`: install details
- `sw.js`: offline support
- `logo-192.png`, `logo-512.png`: app icons

## Screenshot scanner
Uses PaddleOCR (PP-OCRv6 tiny) on ONNX Runtime Web, not Tesseract. The first scan downloads the library and models, so it needs internet. Images are processed on your phone.

It tries to fill the score, your scorers (left side, names with goal minutes) and POTM. Assists are added by tapping the detected words. Check everything before saving.

## Put it on Android
1. Upload all files to the same folder on an HTTPS host (for example, GitHub Pages).
2. Open the address in Chrome.
3. Menu > Add to Home screen > Install.

Opening `index.html` straight from the phone's storage will not install it or work as a full app.

## Test on a computer
`python3 -m http.server 8000`, then open http://localhost:8000

## Data
Matches are kept in IndexedDB on your phone, with no 100-match limit. Earlier saved matches at the same web address are moved over automatically.

Clearing Chrome's site data or losing the phone still deletes them, so use Download backup often.
