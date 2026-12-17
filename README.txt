WAVEBOUND - how to put it on Netlify (with the online leaderboard)

The leaderboard runs on a small Netlify Function that saves scores in
Netlify Blobs. Functions need Netlify to "build" the site, so use one of
these ways to upload (the old plain drag-and-drop may skip the function):

EASIEST - GitHub:
 1. Make a new GitHub repository and upload everything in this folder
    (index.html, package.json, netlify.toml, and the netlify folder).
 2. On netlify.com: Add new site > Import an existing project > pick the repo.
 3. Click Deploy. Netlify installs what it needs and turns on the function.

OR - Netlify CLI (on a computer with Node.js):
   npm install -g netlify-cli
   netlify login
   netlify deploy --prod      (run it inside this folder)

To check it works: open  https://YOUR-SITE.netlify.app/api/leaderboard
You should see  []  (an empty list) or the scores.

Notes
 - Players type a name (up to 12 letters/numbers) the first time they post.
 - Each player keeps only their best score per hero on each difficulty.
 - The game still works offline; the online tab only works on the Netlify site.
