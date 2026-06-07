# Smart DOM Cleaner — INSTALL

This document explains how to install, test and use the extension in Chrome (or Chromium-based browsers).

1) Install in Chrome (Developer mode)

- Open Chrome and go to `chrome://extensions`.
- Enable `Developer mode` (toggle in the top-right).
- Click `Load unpacked` and select the folder: the root of this project (the folder containing `manifest.json`).

2) Loading the extension

- After loading, the extension icon will appear in the toolbar. Click it to open the popup.

3) Enable/Disable

- To temporarily disable the extension, open `chrome://extensions`, find "Smart DOM Cleaner" and toggle it off.

4) DevTools and Logs

- Open the page you want to test (for example, Avito, Yandex or Mail.ru).
- Open DevTools (F12). The heuristic and debug logs are printed in the page console when `Debug logs` is enabled in the popup.

5) Project build / changes

- This project is plain JavaScript and does not require building. After editing files, reload the extension in `chrome://extensions` (click the reload icon) and reload the target page.

6) Testing on example sites

- Avito (avito.ru): open listing pages — look for blocks labelled "Реклама". Open the popup, enable debug if needed, then observe autosuppression.
- Yandex (yandex.ru): search pages and news pages contain promoted items; the heuristic will try to detect markers like "Sponsored" or class names containing `ad`.
- Mail.ru: news and listing pages often have banners; check that elements with class/id containing `advert` or `banner` are hidden.

Notes:

- No external services are used: all heuristics run locally in the page.
- Saved rules are stored per-domain in `chrome.storage.local`.
- To inspect saved rules, open the Console and call `chrome.storage.local.get(null, console.log)`.
