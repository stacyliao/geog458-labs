# Cool by Design: Can shade do what AC can't in Seattle?

A scrolling story map about who in Seattle is left without cooling, and what the city could learn from Paris.

By Stacy Liao for Geog 458, University of Washington, December 2026.

**Live site:** [ADD YOUR GITHUB PAGES LINK]

![Opening view of the story map](images/screenshot-1.png)
![Chapter 6: the nine highest-need tracts](images/screenshot-6.png)

## Inspiration

This project started with my summer in Paris. I studied abroad there from mid-June to mid-July 2026 and arrived just as a record heat wave hit. The metro and unshaded streets were stifling. Back home in Seattle, my instinct in the heat is to head indoors to the AC, but most Paris cafés and restaurants don't have any. Instead, they propped their doors open and people sat outside in the shade, where it was cooler than inside.

That made me wonder about home. Seattle is installing AC fast, but not everyone can afford it or is allowed to install it. If Paris can stay livable through heat waves with shade and public cool spaces, could shade do some of what AC can't in Seattle?

## About the project

Seattle used to be the least air-conditioned big metro in the U.S. That is changing quickly: the share of Seattle-area homes with AC rose from 31% in 2013 to 53% in 2021. But when cooling is something you buy, the people who can't afford it, or who rent and can't install it, get left behind.

This project asks whether shade can do what AC can't. Using census, canopy, heat and equity data, it finds the Seattle neighborhoods that lack AC *and* shade *and* sit in the hottest parts of the city. It then compares Seattle with Paris, a city with even less AC that treats cooling as a public service.

## Audience

The map is written for non-specialists. Its main audiences are:

- **City planners and agencies**, such as the Office of Sustainability & Environment and Seattle Parks, who decide where trees, cooling centers and shade go.
- **City Council and other decision-makers**, who fund programs like the City's 30% canopy goal.
- **Public health officials**, such as Public Health – Seattle & King County, who issue heat warnings and run cooling centers and need to know where people are most exposed.
- **Housing providers and renter advocates**, such as the Seattle Housing Authority and tenant groups, since the AC gap is deepest where people rent and often can't install AC themselves.
- **Community organizations** working on heat, housing and environmental justice in the neighborhoods most affected.
- **Anyone interested**, especially Seattle residents who want to see how their own neighborhood compares.

Every chapter leads with one plain-language finding and one key number, so a reader can follow the story without reading the legends. Readers who want more detail can click any tract, station or cool space, or search their own address.

## Design

![Design sketch](images/sketch.png)

The map is a scrolling story with 11 chapters. A text card on the left changes the map on the right as the reader scrolls:

- **1. The AC boom:** a bar chart of AC adoption in the Seattle area, 2013–2021.
- **2a. Who is left out:** households without AC by census tract.
- **2b. Who lives there:** the City's equity priority areas, with a linked D3 chart that highlights each priority level on the map. Dashed outlines mark tracts high on both.
- **3a. Paris learned the hard way:** the 2003 heat wave by weather station, plus a chart of hot days per year in Paris since 1950.
- **3b. Summer 2026: I was there:** my own experience of the record summer, over a map of Paris green spaces.
- **3c. Living without AC: Paris:** Paris's network of cool spaces, misters, pools and drinking fountains.
- **3d. Two cities, two kinds of cool:** a Seattle/Paris comparison table on a globe.
- **4a. Seattle's shade gap:** afternoon temperature hexagons from July 27, 2020.
- **4b. Where the trees are:** tree canopy by tract.
- **5. No AC, no shade:** a 3×3 bivariate map of AC × canopy, with the 15 priority tracts outlined.
- **6. Cool by design:** a close-up of the 9 highest-need tracts, labeled by neighborhood, with suggestions borrowed from Paris.

Design choices:

- One color family per topic: blues for AC, purples for equity, yellow-red for heat, greens for shade.
- Legends sit under each text card, so the map stays uncovered.
- Each card fits on one screen, in the same order: a bold finding, a key number, then why it matters.
- A small globe in the corner shows where the map is looking during the jumps between Seattle and Paris.
- Temperatures are in °F first for a U.S. audience, with °C kept where the source data was in Celsius.

## Data

| Data | Source | Used for |
|---|---|---|
| Local Air Conditioning Estimates (2023, experimental, tract level) | U.S. Census Bureau | % of households without AC |
| American Housing Survey, Seattle metro (2013–2021) | U.S. Census Bureau | AC trend chart |
| 2021 Tree Canopy Assessment (tract level) | City of Seattle | Canopy % |
| Heat-mapping campaign, July 27, 2020 (50-acre hexagons) | King County / City of Seattle, via Seattle GeoData | Afternoon temperature |
| Racial and Social Equity Index | Seattle OPCD | Equity priority (1–5) |
| Community Reporting Areas | City of Seattle | Neighborhood names in pop-ups |
| Îlots de fraîcheur (cool green spaces, cool places), drinking fountains | Ville de Paris open data | Paris maps |
| Daily station temperatures, 1950–2026 | Météo-France (data.gouv.fr) | Paris hot-day chart, 2003 station map |
| Heat-wave mortality, 2003 and 2026 | Santé publique France; Fouillet et al. 2006; Dousset et al. 2011 | Death counts |

Other figures come from the sources listed in the map's "About the data" card: Apur, HistoryLink, the World Cities Culture Forum, and King County.

## How it was made

1. **Joining the Seattle data.** I joined the AC estimates, canopy, equity index and neighborhood names to 2020 census tracts by GEOID. Then I averaged the heat hexagons inside each tract to get a tract temperature. Files were exported as GeoJSON in WGS 84 and simplified in mapshaper so they load quickly.
2. **Classifying tracts in the browser.** `story.js` splits tracts into thirds for AC and canopy to build the bivariate classes. A tract is a "priority" tract if it is in the worst third for both, in the hottest third, and at equity priority 4–5. The 9 "focus" tracts are the priority tracts at the highest equity level.
3. **Processing the Paris data.** From Météo-France's daily files I counted days at 30°C or hotter per year at Paris-Montsouris. I also took each station's warmest night and hottest day in August 2003. I left out the Eiffel Tower station because it sits 330 m up the tower.
4. **Building the site.** It uses Mapbox GL JS v3, Scrollama for scrolling, Chart.js for the bar charts, D3 for the linked equity chart, and the Mapbox Geocoder for address search. `config.js` holds all the text, layers and camera positions, so the story can be edited without touching the code.
5. **Testing and publishing.** I tested with VS Code Live Server, checked every chapter at laptop screen size, and published with GitHub Pages.

### Files

```
cool-by-design/
├── index.html   page layout and styles
├── config.js    chapter text, layers, legends and camera positions
├── story.js     map, charts, pop-ups and scrolling
├── data/        GeoJSON layers for Seattle and Paris
└── images/      photos and screenshots
```

To run it locally, open the folder in VS Code and start Live Server on `index.html`. Opening the file directly won't work, because the browser blocks loading the data files.

## Reflection

The story wasn't fully planned at the start. It grew while I worked on the project: each time I looked at a map, I noticed something missing or something that made me curious, and I added a chapter to fill that gap.

**Where I started.** My original storyline was Seattle only: AC is rising, about half of homes still don't have it, heat and tree canopy are uneven, and the story ended with a general "what comes next." Paris was going to be one short side chapter.

**What was missing, and how I filled it:**

- **Who is left out?** The no-AC map showed the gap was deepest in dense, renter-heavy neighborhoods. That made me wonder whether it was also an equity issue, so I added chapter 2b with the City's equity index and a linked chart. It showed the share of homes without AC rising step by step with equity priority.
- **Why does Paris have a plan at all?** Once Paris was in the story, I wanted to know why it treats cooling as a public service. That led me to the 2003 heat wave, which became chapter 3a.
- **Are summers really getting hotter?** I was curious whether my summer in Paris was unusual, so I downloaded Météo-France's daily records back to 1950 and counted hot days per year. My summer of 2026 had 48 days at 86°F or hotter, twice as many as 2003. That turned my own experience into chapter 3b: cafés without AC kept their doors open, and people sat outside in the shade because it was cooler than inside.
- **Why is Seattle so much greener than Paris?** Looking at the two maps side by side, I wanted to explain the difference, so I added a comparison table (3d) on how the cities were built, why they have the trees they do, and how each responded to its own heat disaster.
- **Where exactly should Seattle act?** The original ending was too general. Combining the layers showed that low AC, low canopy, high heat and equity priority overlap in two areas, the downtown core and the south end. So the final chapter now names 9 specific neighborhoods and the Paris ideas that could work there.

In the end, Paris went from a side chapter to the bridge of the story. It shows that cooling can be public, which sets up the question of where Seattle should do the same.

I also learned to fact-check my own text. Several early sentences overstated things. For example, I first wrote that the least-shaded neighborhoods lost the most canopy; the City's report actually says equity priority neighborhoods lost more than average. I also made the Seattle/Paris comparison more honest: Seattle's 28% is tree canopy, while Paris's 9.5% is park space, which is a different measure.

## Problems and limitations

Solved:

- **Census tract boundaries changed in 2020.** The AC estimates and the other layers didn't line up for 7 tracts. I combined the older tracts to match the 2020 ones and flagged those values as estimated in the pop-ups.
- **The camera drifted right after the Paris chapters.** Mapbox's padding setting was carrying over from one camera move to the next. I fixed it by resetting the padding before every move.
- **Pop-ups hid under the text card** near the left edge. They now open to the right when a click is close to the card.
- **Copy-and-paste errors** broke the code a few times, for example a missing backtick or bracket. I learned to read VS Code's error count and check that every opening bracket and quote has a closing one.

Still open:

- The AC data is a modeled, experimental estimate, and the heat data comes from a single afternoon, so tract values are approximate.
- The 2003 and 2026 death counts use slightly different time windows and methods, so they can only be compared loosely.
- The layout is designed for laptop screens. On phones it works, but the reading experience is simpler.

## Acknowledgments

[If your course requires it, note any tools or AI assistance you used here.]