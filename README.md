# Worldale

Name every country in the world. Each correct guess turns green and gets its name written on the map.

Play: https://onthir.github.io/worldale/

Plain HTML, CSS and JavaScript with no build step, so GitHub Pages serves it as is.
Run it locally with `npm start`, then open http://localhost:8000.

`data.js` is generated. To rebuild it: `npm install && npm run data`.

## Credits

* Map shapes: [Natural Earth](https://www.naturalearthdata.com/) (public domain) through [world-atlas](https://github.com/topojson/world-atlas)
* Country data: [mledoze/countries](https://github.com/mledoze/countries), under the Open Database License. The country data in `data.js` is a modified copy under the same license.
* Game idea: [Geogger](https://www.geogger.com/)
