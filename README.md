# Game Hub

The main page for GrayRose Creations games. It is one plain page, `index.html`, with pictures in `art/`. There is nothing to install or build.

- **Put it online:** Settings > Pages > Source: "Deploy from a branch", branch `main`, folder `/ (root)`.
- **Add a game:** copy one `<a class="game ...">` block in `index.html`, then change its link, words, pictures and colors.
- **Add ads:** paste the ad code inside either `<aside class="ad">`. Each one stays hidden while it is empty.
- **Add a coming soon game:** copy the `<div class="game soon">` block out of its comment in `index.html` and change the name and description. The workers picture (`art/coming_soon_1.png` and `_2.png`) fits any game.
- **Suggestions:** they go to the same Google Sheet as the games. The hub reads the login and sheet address from Killer Escape's `connect.json`, so set the `VITE_...` secrets in the `killer-escape` repo only.

`track.js` counts how every game is played and sends it to the "Log" tabs of the owner's Google Sheet. It keeps no names. Players can turn it off with "What we count" at the bottom of the page.
