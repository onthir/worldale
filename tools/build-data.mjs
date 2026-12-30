// Generates data.js (map shapes, names, capitals and accepted spellings) and the flags folder. Run: npm install && npm run data
import { createRequire } from 'node:module';
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { feature, merge } from 'topojson-client';
import { geoPath } from 'd3-geo';
import { geoMiller } from 'd3-geo-projection';
import polylabel from 'polylabel';
const require = createRequire(import.meta.url);
const all = require('world-countries');
const w50 = require('world-atlas/countries-50m.json');
const w10 = require('world-atlas/countries-10m.json');

const W = 1000;
const countries = all.filter(c => c.unMember || ['VAT', 'PSE', 'TWN', 'UNK'].includes(c.cca3));
if (countries.length !== 197) throw new Error(`expected 197 countries, got ${countries.length}`);

// Extra spellings people commonly type, keyed by ISO code.
const extra = {
  US: ['US', 'America'], GB: ['Britain'], CZ: ['Czech Republic'], TR: ['Turkey'], CV: ['Cabo Verde'],
  VA: ['Holy See'], BA: ['Bosnia'], TT: ['Trinidad'], AG: ['Antigua'], KN: ['St Kitts'], VC: ['St Vincent'],
  CD: ['Congo Kinshasa', 'Democratic Republic of the Congo', 'DROC'], CF: ['CAR'], PG: ['PNG'], ST: ['Sao Tome'],
  NZ: ['NZ'], MK: ['Macedonia'], CH: ['Swiss'], BY: ['Byelorussia'], KG: ['Kyrgystan'], KZ: ['Kazakstan'],
  FM: ['FSM'], CI: ["Cote d'Ivoire"], AE: ['United Arab Emirates'], ES: ['España'], IT: ['Italia'],
  DE: ['Deutschland'], MX: ['México'], MA: ['Maroc'], LT: ['Lietuva'], LV: ['Latvija'], PL: ['Polska'],
  HU: ['Magyarorszag'], GR: ['Hellas'], NP: ['Nepaal'], IN: ['Bharat'], PH: ['Phillipines', 'Philipines'],
  KP: ['N Korea'], KR: ['S Korea'], SS: ['S Sudan'], ZA: ['S Africa'],
};
const vague = new Set(['SA', 'Thai', 'Swiss', 'Island', 'the Abode of Peace', 'Prathet']);

// Capitals: the first name is shown, every name is accepted. Overrides fix or extend the source data.
const capitals = {
  AG: ["Saint John's"], AE: ['Abu Dhabi'], BI: ['Gitega'], BJ: ['Porto-Novo', 'Cotonou'],
  BN: ['Bandar Seri Begawan', 'BSB'], BO: ['Sucre', 'La Paz'], CI: ['Yamoussoukro'], CN: ['Beijing', 'Peking'],
  CO: ['Bogotá', 'Santa Fe de Bogota'], CL: ['Santiago', 'Santiago de Chile'], CV: ['Praia', 'Cidade da Praia'],
  CY: ['Nicosia', 'Lefkosia', 'Lefkosa'], DJ: ['Djibouti', 'Djibouti City'], DK: ['Copenhagen', 'Kobenhavn'],
  DZ: ['Algiers', 'Alger'], ER: ['Asmara', 'Asmera'], FM: ['Palikir'], GD: ["Saint George's"],
  GQ: ['Ciudad de la Paz', 'Malabo', 'Oyala', 'Djibloho', 'City of Peace'], GT: ['Guatemala City', 'Ciudad de Guatemala', 'Guatemala'],
  ID: ['Jakarta', 'Djakarta'], IL: ['Jerusalem', 'Tel Aviv'], IN: ['New Delhi', 'Delhi'], IT: ['Rome', 'Roma'],
  KG: ['Bishkek'], KI: ['South Tarawa', 'Tarawa', 'Bairiki'], KW: ['Kuwait City', 'Kuwait'], KZ: ['Astana', 'Nur-Sultan'],
  LK: ['Sri Jayawardenepura Kotte', 'Kotte', 'Sri Jayawardenapura Kotte', 'Sri Jayewardenepura Kotte', 'Colombo'], LU: ['Luxembourg', 'Luxembourg City'],
  MC: ['Monaco', 'Monaco Ville'], MD: ['Chișinău', 'Kishinev'], MM: ['Naypyidaw', 'Nay Pyi Taw', 'Naypyitaw'],
  MN: ['Ulaanbaatar', 'Ulan Bator'], MX: ['Mexico City', 'Ciudad de Mexico', 'CDMX'], MY: ['Kuala Lumpur', 'KL', 'Putrajaya'],
  NL: ['Amsterdam', 'The Hague'], NR: ['Yaren', 'Yaren District'], PA: ['Panama City', 'Ciudad de Panama', 'Panama'],
  PS: ['Ramallah', 'East Jerusalem', 'Jerusalem'], PT: ['Lisbon', 'Lisboa'], PW: ['Ngerulmud', 'Melekeok'],
  RO: ['Bucharest', 'Bucuresti'], RS: ['Belgrade', 'Beograd'], RU: ['Moscow', 'Moskva'], SG: ['Singapore', 'Singapore City'],
  SM: ['San Marino', 'City of San Marino', 'San Marino City'], ST: ['São Tomé'], SZ: ['Mbabane', 'Lobamba'],
  AT: ['Vienna', 'Wien'], BE: ['Brussels', 'Bruxelles', 'Brussel'], CH: ['Bern', 'Berne'], CZ: ['Prague', 'Praha'],
  GR: ['Athens', 'Athina'], IR: ['Tehran', 'Teheran'], PL: ['Warsaw', 'Warszawa'], CU: ['Havana', 'La Habana'],
  TL: ['Dili'], TM: ['Ashgabat', 'Ashkhabad'], TT: ['Port of Spain'], TZ: ['Dodoma'],
  UA: ['Kyiv', 'Kiev'], US: ['Washington, D.C.', 'Washington', 'Washington District of Columbia'],
  VA: ['Vatican City', 'Vatican'], WS: ['Apia'], XK: ['Pristina', 'Prishtina'], YE: ["Sana'a", 'Aden'],
  ZA: ['Pretoria', 'Cape Town', 'Bloemfontein', 'Tshwane'], KP: ['Pyongyang'], TD: ["N'Djamena"], VN: ['Hanoi', 'Ha Noi'],
  MV: ['Malé'], NP: ['Kathmandu', 'Katmandu'], ET: ['Addis Ababa', 'Addis Abeba'], SO: ['Mogadishu', 'Muqdisho'], IS: ['Reykjavik'],
};

// Areas the source map draws separately, joined to the country they are listed under in this quiz.
const joins = { Somaliland: '706', 'N. Cyprus': '196' };
const geoms = w50.objects.countries.geometries;
const parts = new Map();
const other = [];
for (const g of geoms) {
  const name = g.properties.name;
  if (name === 'Antarctica') continue;
  const c = name === 'Kosovo' ? 'KOS' : joins[name] || g.id;
  const hit = c === 'KOS' ? 'KOS' : countries.find(x => x.ccn3 && x.ccn3 === c)?.ccn3;
  if (hit) parts.set(hit, [...(parts.get(hit) || []), g]);
  else other.push(g);
}

const frame = { type: 'MultiPoint', coordinates: [[-180, 0], [180, 0], [0, 83.7], [0, -56]] };
const projection = geoMiller().rotate([-11, 0]).precision(0.1);
projection.fitWidth(W, { type: 'Sphere' });
const top = projection([11, 83.7])[1], bottom = projection([11, -56])[1];
const [tx, ty] = projection.translate();
projection.translate([tx, ty - top]);
const H = Math.round(bottom - top);
const path = geoPath(projection).digits(2);

// Biggest projected polygon of a path string: where the label belongs.
function anchor(d) {
  const rings = d.split('M').filter(Boolean).map(s => s.replace('Z', '').split('L').map(p => p.split(',').map(Number)));
  const area = r => Math.abs(r.reduce((a, p, i) => { const q = r[(i + 1) % r.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
  const big = rings.reduce((a, b) => (area(b) > area(a) ? b : a));
  const xs = big.map(p => p[0]), ys = big.map(p => p[1]);
  const w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
  const p = polylabel([big], Math.max(w, h) / 100 || 0.01);
  return { at: [p[0], p[1]].map(n => +n.toFixed(2)), size: +Math.max(w, h).toFixed(2), area: +area(big).toFixed(2) };
}

const flagDir = new URL('../flags/', import.meta.url);
mkdirSync(flagDir, { recursive: true });
const out = countries.map(c => {
  let shape;
  if (c.cca2 === 'TV') {
    shape = feature(w10, w10.objects.countries.geometries.find(g => g.id === '798'));
  } else {
    const list = parts.get(c.cca3 === 'UNK' ? 'KOS' : c.ccn3);
    if (!list) throw new Error(`no shape for ${c.name.common}`);
    shape = list.length > 1 ? merge(w50, list) : feature(w50, list[0]);
  }
  const d = path(shape);
  const names = [c.name.common, c.name.official, ...c.altSpellings.slice(1),
    ...Object.values(c.name.native || {}).flatMap(n => [n.common]), ...(extra[c.cca2] || [])]
    .filter(n => n && !vague.has(n));
  copyFileSync(require.resolve(`flag-icons/flags/4x3/${c.cca2.toLowerCase()}.svg`), new URL(`${c.cca2.toLowerCase()}.svg`, flagDir));
  return { id: c.cca2, name: c.name.common, region: c.region, names: [...new Set(names)].slice(1), capitals: capitals[c.cca2] || c.capital,
    borders: c.borders.map(b => countries.find(x => x.cca3 === b)?.cca2).filter(Boolean), ...anchor(d), d };
}).sort((a, b) => a.name.localeCompare(b.name));

writeFileSync(new URL('../data.js', import.meta.url),
  '// Generated by tools/build-data.mjs. Do not edit by hand.\n' +
  `window.WORLD = {"w":${W},"h":${H},"miller":${JSON.stringify({ k: projection.scale(), x: projection.translate()[0], y: projection.translate()[1], lon: 11 })},\n"other":${JSON.stringify(other.map(g => path(feature(w50, g))).filter(Boolean).join(''))},\n"countries":[\n` +
  out.map(c => JSON.stringify(c)).join(',\n') + '\n]};\n');
console.log(`${out.length} countries, map ${W}x${H}`);
