# Cool by Design: story web map

This is a scroll-driven story map built with Mapbox GL JS, Scrollama, and Chart.js. You only need to edit **`config.js`**, which holds the text, camera positions, layers, and field names.

```
cool-by-design/
├── index.html     page layout and styles
├── config.js      ← edit this
├── story.js       story logic (no need to edit)
├── data/          ← your GeoJSON files go here
└── images/        ← your Paris photos go here
```

## Run it locally
Browsers block loading data files when you open `index.html` by double-clicking it, so start a small local server instead:

```
cd cool-by-design
python -m http.server 8000
```
Then open http://localhost:8000. Until the data is in place, a yellow banner lists the missing files. The chapters, the AC chart, and the Paris text all work without data.

## Day 1: get data onto the map
1. **Tracts file → `data/seattle_tracts.geojson`.** In ArcGIS Pro or QGIS, join the LACE AC estimates to the Seattle canopy tracts on GEOID. Make sure both GEOID fields are text. Export as GeoJSON in **WGS 84 (EPSG:4326)**. Then go to mapshaper.org, drop the file in, Simplify to about 10–20%, and Export as GeoJSON.
2. **Heat → `data/heat_hexagons.geojson`.** Download the 50-acre hexagon layer with average maximum afternoon temperature from Seattle GeoData as GeoJSON.
3. **Paris → `data/paris_cool_spaces.geojson`.** Download "Îlots de fraîcheur – espaces verts frais" from opendata.paris.fr as GeoJSON.
4. **Field names.** Open `config.js` and set `FIELDS` to the real column names from your attribute tables. If LACE gives counts rather than a percentage, add a field in Pro or QGIS before exporting: `PCT_NO_AC = households without AC ÷ total households × 100`.
5. Reload the page. Open the browser console (F12) to see the tertile breaks and the number of priority tracts.

## How the "no AC, no shade" map works
`story.js` computes the classes in the browser, so you don't need a classification step in GIS:
- `BIVAR` first digit is lack of AC, where 3 is the third of tracts with the most households without AC.
- `BIVAR` second digit is lack of shade, where 3 is the third of tracts with the lowest canopy.
- `PRIORITY = 1` for tracts in class "33". If you add a tract heat field (`HEAT_F`, from Summarize Within on the hexagons), a priority tract must also be in the hottest third.

## Photos
Add your photos to `images/` and list them in the Paris chapter in `config.js`. Resize them to about 1200 px wide first so the page loads quickly. Figures whose photo files are missing are hidden automatically.

## Publish (GitHub Pages)
Push the folder to a GitHub repo, then go to Settings → Pages → Deploy from branch → `main` / root.
**Token tip:** in your Mapbox account, add a URL restriction to this token (your `https://<username>.github.io` address plus `http://localhost:8000`) so nobody else can use it.
