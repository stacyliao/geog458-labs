const FIELDS = {
  tractId: 'GEOID',             // tract ID (text)
  neighborhood: 'NEIGHBORHOOD', // Community Reporting Area name (pop-up title)  
  noAC: 'PCT_NO_AC',            // % of households WITHOUT AC (from lace_king_county_tracts.csv; 0–100)
  canopy: 'CANOPY_PCT',         // existing tree canopy % (Seattle canopy tract layer; 0–100)
  ejPriority: 'EJ_PRIORITY',    // RSE priority rank, 1 (lowest) to 5 (highest priority)
  ejLabel: 'EJ_LABEL',          // RSE composite quintile as text (e.g. "Highest priority/Most disadvantaged")
  tractHeat: 'HEAT_F',          // mean afternoon temp per tract (average of the hexagons inside it)
  hexHeat: 'HEAT_F'             // afternoon temp in the hexagon file (°F; from the hexagon layer's MEAN field)
};

// ---------------------------------------------------------------------
// 2) DATA FILES — put GeoJSON (WGS 84) files in the /data folder
// ---------------------------------------------------------------------
const FILES = {
  tracts: 'data/seattle_tracts.geojson',        // joined: AC + canopy + equity (+ heat)
  hexHeat: 'data/heat_hexagons.geojson',        // Seattle 50-acre hexagons with afternoon temp
  parisGreen: 'data/paris_green_spaces.geojson',   // Paris îlots de fraîcheur: green spaces
  parisPlaces: 'data/paris_cool_places.geojson',   // Paris îlots de fraîcheur: shade, misters, cool indoor places, water
  parisFountains: 'data/paris_fountains.geojson',   // Paris drinking fountains (working only)
  cities: 'data/cities.geojson',                     // two points: Seattle and Paris (chapter 3c)
  focusLabels: 'data/focus_labels.geojson',          // neighborhood names for the 9 focus tracts (chapter 6)
  parisStations: 'data/paris_stations_2003.geojson' // 9 Paris weather stations, August 2003 (chapter 3a)
};

// Helper: color ramp that shows gray when a value is missing
function ramp(field, stops) {
  return [
    'case',
    ['==', ['get', field], null], '#d9d9d9',
    ['interpolate', ['linear'], ['to-number', ['get', field], 0], ...stops]
  ];
}

// 3x3 bivariate palette: first digit = lack of AC (3 = least AC),
// second digit = lack of shade (3 = least canopy). "33" = no AC, no shade.
const BIVAR_COLORS = {
  '11': '#e8e8e8', '12': '#ace4e4', '13': '#5ac8c8',
  '21': '#dfb0d6', '22': '#a5add3', '23': '#5698b9',
  '31': '#be64ac', '32': '#8c62aa', '33': '#3b4994'
};

// Camera boxes [west, south, east, north]. Chapters with `bounds` zoom to fit the box
// (beside the text panel) on any screen size.
const SEATTLE = [-122.44, 47.495, -122.235, 47.735];
const SOUTH_SEATTLE = [-122.40, 47.495, -122.25, 47.61];
const PARIS = [2.224, 48.815, 2.470, 48.902];          // all of Paris, both woods included
const FOCUS = [-122.346, 47.519, -122.270, 47.609];    // the 9 highest-need priority tracts

const config = {
  accessToken: 'pk.eyJ1Ijoic3RhY3lzdGFjeWxpYW9saWFvIiwiYSI6ImNtdXgwamo1eTAxeHYyenB2ZHZhdHBsbmwifQ.t4MQ8iJzIEjCks2VOP5tww',
  style: 'mapbox://styles/mapbox/light-v11',

  title: 'Cool by Design',
  subtitle: 'Can shade do what AC can\'t in Seattle?',
  byline: 'Stacy Liao · Geog 458 · December 2026',
  footer: 'Sources: U.S. Census Bureau American Housing Survey (2013–2021) and Local Air Conditioning Estimates (2023, experimental); City of Seattle 2021 Tree Canopy Assessment (OSE / UVM Spatial Analysis Lab); King County & City of Seattle 2020 heat-mapping campaign (via Seattle GeoData); Seattle OPCD Racial and Social Equity Index; Ville de Paris open data (îlots de fraîcheur). AC tract values are modeled estimates; heat values come from a single day in July 2020.',

  // AC trend chart (Seattle–Tacoma–Bellevue metro, American Housing Survey)
  acTrend: [
    { year: '2013', pct: 31 },
    { year: '2015', pct: 34 },
    { year: '2019', pct: 44 },
    { year: '2021', pct: 53 }
  ],

  // -------------------------------------------------------------------
  // 3) LAYERS — every layer starts hidden; chapters choose which to show
  // -------------------------------------------------------------------
  layers: [
    {
      id: 'no-ac', file: FILES.tracts, type: 'fill',
      paint: {
        'fill-color': ramp(FIELDS.noAC, [30, '#deebf7', 45, '#9ecae1', 60, '#4292c6', 75, '#08306b']),
        'fill-opacity': 0.8, 'fill-outline-color': '#ffffff'
      },
      legend: { title: 'Households without AC', items: [['#deebf7', '30% or less'], ['#9ecae1', '45%'], ['#4292c6', '60%'], ['#08306b', '75%']] }
    },
    {
      id: 'equity', file: FILES.tracts, type: 'fill',
      // Numeric priority, 1 (lowest) to 5 (highest)
      paint: {
        'fill-color': ramp(FIELDS.ejPriority, [1, '#f2f0f7', 3, '#9e9ac8', 5, '#54278f']),
        'fill-opacity': 0.75, 'fill-outline-color': '#ffffff'
      },
      legend: { title: 'Equity priority', items: [['#f2f0f7', 'Lowest'], ['#9e9ac8', 'Middle'], ['#54278f', 'Highest']] }
    },
    {
      // Outline for the priority level picked in the chart or on the map (chapter 2b)
      id: 'equity-focus', file: FILES.tracts, type: 'line',
      filter: ['==', ['get', 'EJ_PRIORITY'], -1],   // shows nothing until something is highlighted
      paint: { 'line-color': '#d7301f', 'line-width': 2.5 }
    },
    {
      // Dashed outline: tracts in the top third for no AC AND high equity priority (chapter 2b)
      id: 'both-high', file: FILES.tracts, type: 'line',
      filter: ['==', ['get', 'BOTH'], 1],
      paint: { 'line-color': '#1f2933', 'line-width': 1.5, 'line-dasharray': [2, 1.5] },
      legend: { title: 'High on both', items: [['#1f2933', 'Least AC (top third) + high equity priority', 'dashed']] }
    },
    {
      id: 'heat', file: FILES.hexHeat, type: 'fill',
      paint: {
        'fill-color': ramp(FIELDS.hexHeat, [82, '#ffffb2', 84.5, '#fecc5c', 87, '#fd8d3c', 89.5, '#e31a1c']),
        'fill-opacity': 0.75
      },
      legend: { title: 'Afternoon temperature, July 2020', items: [['#ffffb2', '82°F or less'], ['#fecc5c', '84.5°F'], ['#fd8d3c', '87°F'], ['#e31a1c', '89.5°F+']] }
    },
    {
      id: 'canopy', file: FILES.tracts, type: 'fill',
      paint: {
        'fill-color': ramp(FIELDS.canopy, [5, '#f7fcf5', 20, '#a1d99b', 35, '#41ab5d', 50, '#005a32']),
        'fill-opacity': 0.8, 'fill-outline-color': '#ffffff'
      },
      legend: { title: 'Tree canopy cover', items: [['#f7fcf5', '5%'], ['#a1d99b', '20%'], ['#41ab5d', '35%'], ['#005a32', '50%+']] }
    },
    {
      id: 'bivariate', file: FILES.tracts, type: 'fill',
      paint: {
        'fill-color': ['match', ['get', 'BIVAR'], ...Object.entries(BIVAR_COLORS).flat(), '#d9d9d9'],
        'fill-opacity': 0.85, 'fill-outline-color': '#ffffff'
      },
      legend: { bivariate: true }
    },
    {
      id: 'priority', file: FILES.tracts, type: 'line',
      filter: ['==', ['get', 'PRIORITY'], 1],
      paint: { 'line-color': '#d7301f', 'line-width': 3 },
      legend: { title: 'Priority tracts', items: [['#d7301f', 'Least AC + least shade + hottest + high equity priority', 'outline']] }
    },
    {
      id: 'paris', file: FILES.parisGreen, type: 'fill',
      filter: ['!=', ['get', 'SHADE_PCT'], null],
      // SHADE_PCT = share of tall vegetation (expected shade), 0–100
      paint: {
        'fill-color': ramp('SHADE_PCT', [0, '#c7e9c0', 30, '#74c476', 60, '#238b45', 90, '#00441b']),
        'fill-opacity': 0.8
      },
      legend: { title: 'Green spaces: tall-tree shade', items: [['#c7e9c0', '0%'], ['#74c476', '30%'], ['#238b45', '60%'], ['#00441b', '90%+']] }
    },
    {
      id: 'paris-places', file: FILES.parisPlaces, type: 'circle',
      // GROUP: shade (shade structures, misters), indoor (museums, libraries...), water (pools, baths), other
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 3.5, 15, 7],
        'circle-color': ['match', ['get', 'GROUP'], 'shade', '#e6550d', 'indoor', '#756bb1', 'water', '#3182bd', '#969696'],
        'circle-stroke-color': '#ffffff', 'circle-stroke-width': 1
      },
      legend: { title: 'Cool places', items: [['#e6550d', 'Shade & misters', 'dot'], ['#756bb1', 'Cool indoor places', 'dot'], ['#3182bd', 'Pools & baths', 'dot']] }
    },
    {
      id: 'paris-fountains', file: FILES.parisFountains, type: 'circle',
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 2.5, 15, 5.5],
        'circle-color': '#00b4d8', 'circle-opacity': 1,
        'circle-stroke-color': '#ffffff', 'circle-stroke-width': 0.8
      },
      legend: { title: 'Water', items: [['#00b4d8', 'Drinking fountains', 'dot']] }
    },
        {
      // Paris weather stations in August 2003, colored by the warmest night (chapter 3a)
      id: 'paris-stations', file: FILES.parisStations, type: 'circle',
      paint: {
        'circle-radius': 11,
        'circle-color': ['interpolate', ['linear'], ['get', 'WARM_NIGHT_C'], 23, '#fcbba1', 25, '#fb6a4a', 27, '#a50f15'],
        'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2
      },
      legend: { title: 'Warmest night, August 2003', items: [['#fcbba1', '73°F (23°C)', 'dot'], ['#fb6a4a', '77°F (25°C)', 'dot'], ['#a50f15', '81°F (27°C)', 'dot']] }
    },
    {
      id: 'paris-station-labels', file: FILES.parisStations, type: 'symbol',
      layout: { 'text-field': ['concat', ['to-string', ['get', 'NIGHT_F']], '°F'],
                'text-font': ['DIN Pro Bold', 'Arial Unicode MS Bold'], 'text-size': 12,
                'text-offset': [0, 1.5], 'text-anchor': 'top' },
      paint: { 'text-color': '#1f2933', 'text-halo-color': '#ffffff', 'text-halo-width': 2 }
    },
    {
      // Seattle and Paris on the globe (chapter 3c)
      id: 'cities', file: FILES.cities, type: 'circle',
      paint: { 'circle-radius': 7, 'circle-color': '#d7301f', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2 }
    },
    {
      id: 'city-labels', file: FILES.cities, type: 'symbol',
      layout: { 'text-field': ['get', 'LABEL'], 'text-font': ['DIN Pro Medium', 'Arial Unicode MS Regular'],
                'text-size': 15, 'text-offset': [0, 1.3], 'text-anchor': 'top' },
      paint: { 'text-color': '#1f2933', 'text-halo-color': '#ffffff', 'text-halo-width': 2 }
    },
    {
      // Grays out every tract except the 9 focus tracts (chapter 6)
      id: 'dim-others', file: FILES.tracts, type: 'fill',
      filter: ['!=', ['get', 'FOCUS'], 1],
      paint: { 'fill-color': '#f2f2f2', 'fill-opacity': 0.85 }
    },
    {
      id: 'focus-outline', file: FILES.tracts, type: 'line',
      filter: ['==', ['get', 'FOCUS'], 1],
      paint: { 'line-color': '#d7301f', 'line-width': 3 },
      legend: { title: 'Highest-need tracts', items: [['#d7301f', 'Priority tracts with the highest equity priority', 'outline']] }
    },
    {
      // Neighborhood names on the 9 focus tracts (chapter 6)
      id: 'focus-labels', file: FILES.focusLabels, type: 'symbol',
      layout: { 'text-field': ['get', 'LABEL'], 'text-font': ['DIN Pro Bold', 'Arial Unicode MS Bold'],
                'text-size': 13, 'text-line-height': 1.1,
                'text-variable-anchor': ['center', 'top', 'bottom', 'left', 'right'], 'text-radial-offset': 0.4 },
      paint: { 'text-color': '#ffffff', 'text-halo-color': '#1f2933', 'text-halo-width': 1.5 }
    }
  ],

  // -------------------------------------------------------------------
  // 4) CHAPTERS — scroll order.
  //    location: { bounds: [w, s, e, n] } OR { center: [lng, lat], zoom }, plus pitch/bearing
  // -------------------------------------------------------------------
  chapters: [
    {
      id: 'ac-boom',
      title: '1. The AC boom',
      mapTitle: 'Seattle',
      chart: true,
      description: `
        <p class="lead">Seattle is buying its way out of the heat.</p>
        <div class="stat"><b>31% → 53%</b><span>of Seattle-area homes with AC, 2013 to 2021</span></div>
        <p>For decades Seattle was the least air-conditioned big metro in the U.S. Summers are getting hotter, so people are installing AC fast.</p>
        <p class="why">When cooling is something you buy, who gets left out?</p>`,
      location: { bounds: SEATTLE, pitch: 0, bearing: 0 },
      layers: []
    },
    {
      id: 'left-out',
      title: '2a. Who is left out',
      mapTitle: 'Households without AC · 2023 Census estimates',
      description: `
        <p class="lead">About half of Seattle's homes still have no AC, and the gap is deepest in the dense city center.</p>
        <div class="stat"><b>54%</b><span>of Seattle households have no AC, about 181,000 homes</span></div>
        <p>The darkest tracts are in Pioneer Square and the International District, First Hill, Capitol Hill and the University District, where up to 74% of homes lack AC. These areas have many apartments and renters. In Magnolia, Madrona and Broadview it's closer to 30%.</p>
        <p class="why">These are some of Seattle's densest neighborhoods, so one hot afternoon affects many people at once.</p>`,
      location: { bounds: SEATTLE, pitch: 0, bearing: 0 },
      layers: ['no-ac']
    },
    {
      id: 'equity',
      title: '2b. Who lives there',
      mapTitle: 'Racial and Social Equity priority · City of Seattle',
      equityChart: true,   // linked D3 bar chart (see story.js)
      description: `
                <p class="lead">The higher a tract's equity priority, the more likely its homes lack AC: 46% at the lowest level, 58% at the highest.</p>
        <p>Equity priority areas have more residents of color, lower incomes or health disadvantages. Dashed outlines mark the <b>{bothCount} tracts</b> high on both. Income, renting and building age drive both patterns, so one doesn't cause the other.</p>
        <p class="why">The people most at risk from heat are the least likely to have AC.</p>`,
      location: { bounds: SEATTLE, pitch: 0, bearing: 0 },
      layers: ['equity', 'both-high', 'equity-focus'],
      legendLayers: ['both-high'] 
    },
    {
      id: 'paris-history',
      title: '3a. Paris learned the hard way',
      mapTitle: 'Paris weather stations · August 2003 · Météo-France',
      description: `
        <p class="lead">Paris built its heat plan after a disaster, and its summers keep getting hotter.</p>
        <div class="stat"><b>~1,100</b><span>Parisians died in the August 2003 heat wave</span></div>
                <p>A year later, France launched a national heat plan. The dots show each station's warmest night that August; deaths tracked hot nights more than hot days. Click a dot for details.</p>`,
      barChart: {
        label: 'Days at 30°C or hotter each year in Paris, 1950 to 2026',
        labels: ["1950", "1951", "1952", "1953", "1954", "1955", "1956", "1957", "1958", "1959", "1960", "1961", "1962", "1963", "1964", "1965", "1966", "1967", "1968", "1969", "1970", "1971", "1972", "1973", "1974", "1975", "1976", "1977", "1978", "1979", "1980", "1981", "1982", "1983", "1984", "1985", "1986", "1987", "1988", "1989", "1990", "1991", "1992", "1993", "1994", "1995", "1996", "1997", "1998", "1999", "2000", "2001", "2002", "2003", "2004", "2005", "2006", "2007", "2008", "2009", "2010", "2011", "2012", "2013", "2014", "2015", "2016", "2017", "2018", "2019", "2020", "2021", "2022", "2023", "2024", "2025", "2026"],
        values: [10, 2, 10, 9, 4, 8, 3, 8, 1, 16, 2, 12, 1, 2, 13, 1, 3, 7, 2, 7, 3, 5, 1, 12, 4, 11, 23, 0, 1, 1, 2, 7, 10, 13, 7, 2, 10, 5, 3, 9, 16, 10, 13, 3, 16, 23, 7, 16, 11, 14, 8, 12, 9, 23, 8, 19, 21, 5, 5, 13, 17, 9, 12, 18, 6, 21, 14, 17, 26, 20, 23, 12, 23, 26, 15, 22, 48],
        highlight: ['2003', '2026'],
        color: '#c9cfd6', highlightColor: '#d7301f',
        title: 'Hot days per year in Paris, 1950–2026<span>Days at 86°F (30°C) or hotter: about 6 a year then, 22 a year since 2015</span>',
        unit: 'days at 86°F (30°C) or hotter',
        yTitle: '',
        note: 'Red bars: 2003 and 2026 · Paris-Montsouris station, Météo-France'
      },
      location: { bounds: PARIS, pitch: 0, bearing: 0, pad: { bottom: 240 } },
      duration: 4500,
      layers: ['paris-stations', 'paris-station-labels']
    },
    {
      id: 'paris-2026',
      title: '3b. Summer 2026: I was there',
      mapTitle: 'Paris green spaces · Ville de Paris open data',
      images: [
        { src: 'images/paris-heatwave.jpg', caption: 'Paris during the June 2026 heat wave' }
      ],
        description: `
        <p class="lead">My Paris summer set a record for hot days.</p>        
        <div class="stat"><b>40.6°C</b><span>(105°F) on June 24, 2026, hotter than any day in 2003</span></div>
        <p>I arrived in mid-June, just as the first heat wave hit. The metro and unshaded streets were stifling. Back home, my instinct in the heat is to head indoors to the AC, but most Paris cafés and restaurants don't have any. Instead they prop their doors open, and people sit outside in the shade, where it's cooler than inside.</p>
        <p>Summer 2026 had 48 days at 86°F+, twice 2003's count. Its June 17 – July 2 heat wave caused 5,764 excess deaths in France (vs. about 15,000 in August 2003), nearly 2,000 of them around Paris (vs. about 4,900).</p>        
        <p class="why">Paris taught me how much difference shade makes, and the city is now redesigning itself around it.</p>`,
      location: { bounds: PARIS, pitch: 0, bearing: 0, pad: { bottom: 240 } },
      layers: ['paris']
    },
    {
      id: 'paris',
      title: '3c. Living without AC: Paris',
      mapTitle: 'Paris cool spaces · Ville de Paris open data',
      images: [
        { src: 'images/place-des-vosges.jpg', caption: 'Place des Vosges: shaded arcades and trees' }
      ],
      description: `
        <p class="lead">Paris has less shade than Seattle, but it maps where to cool off.</p>
        <div class="stat"><b>~1,500</b><span>mapped cool spaces (<i>îlots de fraîcheur</i>), plus 1,200+ working drinking fountains</span></div>
        <p>Parks, shaded squares like Place des Vosges, misters, pools, and air-conditioned museums and libraries, all open to everyone and mapped since 2017. 130+ schoolyards are now "Oasis" cool spots. Click a dot or park for details.</p>        <p class="why">Paris's goal: a cool place within a 7-minute walk of every home.</p>`,
      location: { bounds: PARIS, pitch: 0, bearing: 0, pad: { bottom: 240 } },
      layers: ['paris', 'paris-fountains', 'paris-places']
    },
    {
      id: 'two-cities',
      title: '3d. Two cities, two kinds of cool',
      mapTitle: 'Seattle and Paris',
      noLegend: true,
      description: `
        <p class="lead">Seattle has the trees. Paris has the plan.</p>
        <table class="compare">
          <tr><th></th><th>Seattle</th><th>Paris</th></tr>
          <tr><td>Built</td><td>Founded 1851; most homes built after 1900</td><td>58% of buildings date from the 1800s</td></tr>          
          <tr><td>Green</td><td>28% tree canopy</td><td>About 9.5% park space (a different measure)</td></tr>
          <tr><td>Why</td><td>Wet climate, native forest, Olmsted parks, yard trees</td><td>Narrow streets leave little room for trees</td></tr>          
          <tr><td>Wake-up call</td><td>2021 heat dome: 108°F, 30+ deaths in King County</td><td>2003 heat wave: ~1,100 deaths in Paris</td></tr>
          <tr><td>Response</td><td>30% canopy goal by 2037; cooling centers</td><td>Heat plan, cool-spaces map, Oasis schoolyards</td></tr>
        </table>
        <p class="why">Neither is enough alone: shade only helps if people can reach it, and a plan works better with trees.</p>`,
      location: { center: [-60, 52], zoom: 1.9, pitch: 0, bearing: 0 },
      duration: 4000,
      layers: ['cities', 'city-labels']
    },
    {
      id: 'shade-gap',
      title: '4a. Seattle\'s shade gap',
      mapTitle: 'Afternoon temperature · July 27, 2020',
      description: `
        <p class="lead">Back in Seattle, some neighborhoods run 10°F hotter than others on the same afternoon.</p>
        <div class="stat"><b>81–91°F</b><span>range of afternoon temperatures across Seattle on July 27, 2020</span></div>        
        <p>The hottest areas, like SODO, the International District and South Park, are paved and industrial, with few trees. Areas with no color had no temperature data. Click a hexagon to see its temperature.</p>
        <p class="why">Heat isn't spread evenly, so cooling shouldn't be either.</p>`,
      location: { bounds: SEATTLE, pitch: 0, bearing: 0 },
      duration: 4500,
      layers: ['heat']
    },
    {
      id: 'canopy',
      title: '4b. Where the trees are',
      mapTitle: 'Tree canopy cover · 2021',
      description: `
        <p class="lead">Seattle is green, but not evenly.</p>
        <div class="stat"><b>28%</b><span>of Seattle is under tree canopy (2021)</span></div>        <p>Canopy ranges from 5% in some tracts to over 60% in others. Nearly half of it grows in residential neighborhoods, so wealthier areas with big yards get the most shade. Canopy fell from 28.6% in 2016 to 28.1% in 2021, and equity priority neighborhoods, which started with less, lost more than average.</p>
        <p class="why">Trees are Seattle's built-in advantage, but they're missing where AC is missing too.</p>`,
      location: { bounds: SEATTLE, pitch: 0, bearing: 0 },
      layers: ['canopy']
    },
    {
      id: 'no-ac-no-shade',
      title: '5. No AC, no shade',
      mapTitle: 'No AC, no shade · priority tracts',
      description: `
        <p class="lead">Some tracts have the least AC, the least shade and the most heat, all at once.</p>
        <div class="stat"><b>{priorityCount}</b><span>priority tracts (red outlines): least AC, least canopy, hottest third, and high equity priority</span></div>
        <p>They cluster in two places: the downtown core (Belltown, Downtown, First Hill, Capitol Hill, Eastlake, Pioneer Square/International District, University District) and the south end (Beacon Hill, Columbia City, Judkins Park, SODO, South Park).</p>
        <p class="why">For many people here, public shade is the only cooling they can count on.</p>`,
      location: { bounds: SEATTLE, pitch: 0, bearing: 0 },
      layers: ['bivariate', 'priority']
    },
    {
      id: 'cool-by-design',
      title: '6. Cool by design',
      mapTitle: 'Highest-need tracts',
      noLegend: true,
      description: `
        <p class="lead">Start with the neighborhoods that need it most.</p>
        <div class="stat"><b>{focusCount}</b><span>tracts with the City's highest equity priority, home to about 18,800 households</span></div>
        <ul>
          <li><b>Pioneer Square/International District</b> (2 tracts): least AC in the city (73–74%), under 12% canopy</li>
          <li><b>Duwamish/SODO</b>: hottest (88°F), 9% canopy</li>
          <li><b>South Park</b>: 87°F, 15% canopy</li>
          <li><b>First Hill</b>, <b>Judkins Park</b>: ~65% without AC</li>
          <li><b>Columbia City</b>, <b>North Beacon Hill</b> and <b>South Beacon Hill/NewHolly</b>: over 60% without AC, about 87°F</li>
        </ul>
        <p class="why">Seattle could borrow from Paris here first: street trees, shaded bus stops, misters, open schoolyards and a public map of cool places.</p>        
        <p><b>Can shade do what AC can't?</b> Not indoors. But on streets, bus stops and parks, shade is cooling everyone can reach. Search an address or click a tract to explore.</p>`,      
        location: { bounds: FOCUS, pitch: 0, bearing: 0 },
      layers: ['bivariate', 'dim-others', 'focus-outline', 'focus-labels']
    },
    {
      id: 'about',
      title: 'About the data & sources',
      noLegend: true,
      description: `
        <p class="small"><b>Data</b></p>
        <ul class="small">
          <li>AC: U.S. Census Bureau, American Housing Survey (2013–2021) and Local Air Conditioning Estimates (2023, experimental, modeled by tract)</li>
          <li>Green space: World Cities Culture Forum; heat dome: King County; building ages: Apur, HistoryLink, Census</li>
          <li>Tree canopy: City of Seattle 2021 Tree Canopy Assessment</li>
          <li>Heat: King County and City of Seattle heat-mapping campaign, July 27, 2020 (Seattle GeoData)</li>
          <li>Equity: Seattle OPCD Racial and Social Equity Index</li>
          <li>Neighborhoods: Seattle Community Reporting Areas</li>
          <li>Paris: Ville de Paris open data (îlots de fraîcheur, drinking fountains)</li>
          <li>Paris temperatures: Météo-France daily station data, 1950–2026 (data.gouv.fr)</li>
        </ul>
        <p class="small"><b>Method.</b> Tracts are split into thirds (least to most) for AC and canopy. Priority tracts are in the worst third for both, the hottest third, and equity priority 4–5. AC values are modeled estimates; 7 tracts are approximated because boundaries changed in 2020. Seattle heat comes from a single day. The Eiffel Tower station is left off the Paris map because it sits 330 m up the tower. 30 small Paris green spaces with no shade data are not shown.</p>
        <p class="small"><b>History sources:</b> Santé publique France (2003 deaths; 2026 heat-wave excess deaths); City of Paris Climate Plan; Apur; Seattle Urban Forest Stewardship Plan.</p>`,
      location: { bounds: FOCUS, pitch: 0, bearing: 0 },
      layers: ['bivariate', 'dim-others', 'focus-outline']
    }
  ]
};
