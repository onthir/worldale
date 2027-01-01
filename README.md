# Worldale

Six separate timed games about the countries of the world. Enter a name, pick a game and climb its leaderboard. Each correct answer lights up in its continent's color and gets labeled on the map.

* **Countries**: name every country in the world
* **Flags**: name the country for each flag
* **Capitals**: name each capital city
* **Shapes**: name the country from its outline (168 countries, without the smallest ones)
* **Mystery**: find the hidden country of the day on a globe, guided by how hot or cold each guess is
* **Pinpoint**: click where the named country of the day is on the map, with the distance and a heat color for each miss

Play: https://onthir.github.io/worldale/

Plain HTML, CSS and JavaScript with no build step, so GitHub Pages serves it as is.
Run it locally with `npm start`, then open http://localhost:8000.

`data.js` and `flags/` are generated. To rebuild it: `npm install && npm run data`.

After changing a script, style or icon, run `npm run stamp`. It updates the links in `index.html` so browsers fetch the new files right away instead of mixing them with saved old ones.

The shared leaderboard needs a one time setup: see [LEADERBOARD.md](LEADERBOARD.md).

The leaderboard page ranks players in each game and across all games, where every game is worth up to 100 points. Link straight to it with `#leaderboard`.

Practice mode works with every game: a button shows the answer, there is no clock, and nothing goes on the leaderboard.

The home page is an animated valley with a real spinning globe (`scene.js`). Players can build an avatar and change music, sound, animation and distance settings (`settings.js`). The music and sound effects are original and made live in the browser, with no audio files (`sound.js`).

## Credits

* Map shapes: [Natural Earth](https://www.naturalearthdata.com/) (public domain) through [world-atlas](https://github.com/topojson/world-atlas)
* Country data: [mledoze/countries](https://github.com/mledoze/countries), under the Open Database License. The country data in `data.js` is a modified copy under the same license.
* Flags: [flag-icons](https://github.com/lipis/flag-icons) by Panayiotis Lipiridis, MIT license (see `flags/LICENSE`)
* Game ideas: [Geogger](https://www.geogger.com/) and [Globle](https://globle-game.com/)
