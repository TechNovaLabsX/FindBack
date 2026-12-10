# FindBack
[Open FindBack on Vercel](https://findback-eosin.vercel.app/) | [Download the Word report](./docs/project-report.docx?raw=true)

A browser-local notebook for lost and found objects. Nothing is posted publicly or sent to anyone, and the site does not verify ownership. Use only object photos and public landmarks, without names, contact details, faces or identifying documents.

1. Add a Lost or Found record with its item name, category, date, and public landmark.
2. Optionally attach a JPEG, PNG or WebP object photo under 5 MB. It is converted to a compact JPEG on-device.
3. Search, filter, edit, or delete. Review possible pairs using the displayed reasons. A pair needs the same category, shared item or landmark words, and a found date zero to 14 days after the loss.
4. Check actual ownership before returning an item. The app does not compare photos or contact anyone. Clearing browser data erases this notebook.

Serve this folder with VS Code Live Server or a static HTTP server. HTML, CSS and JavaScript only; no backend or build. Run `python tests.py` with Python Playwright, Chromium and Pillow to verify at two viewport sizes. The local test server uses the same security headers as the deployed app.
