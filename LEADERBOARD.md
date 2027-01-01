# Turning on the shared leaderboard

GitHub Pages cannot store scores, so they go in a free Google Firestore database. Players never log in.

1. Open https://console.firebase.google.com and choose **Create a project**. Any name works, and Google Analytics can be off.
2. In the project, open **Firestore Database** and choose **Create database**. Pick a location near your players and start in **production mode**.
3. Open the **Rules** tab, replace everything with the contents of `firestore.rules`, and choose **Publish**.
4. Open **Project settings** and copy the **Project ID**. Put it in `config.js`:

   ```js
   window.WORLDALE = { project: 'your-project-id' };
   ```

The project ID is public by design. The rules only let the game read scores and add believable ones.

## Good to know

* To remove a score, delete its document in the Firebase console under `scores_countries`, `scores_flags`, `scores_capitals`, `scores_shapes` or `scores_mystery_` followed by the date. Pinpoint shares that last kind, with 50 years added: its scores for 1 January 2027 are in `scores_mystery_20770101`.
* The game runs in the player's browser, so a determined person could still send a fake score. The rules block impossible ones, such as more than 197 correct or two answers a second.
