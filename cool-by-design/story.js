mapboxgl.accessToken = config.accessToken;

const first = config.chapters[0].location;
const map = new mapboxgl.Map({
  container: 'map',
  style: config.style,
  attributionControl: false,   // replaced by the compact version below
  // Start on the first chapter's view (a bounding box or a center/zoom)
  ...(first.bounds
    ? { bounds: first.bounds, fitBoundsOptions: { padding: window.innerWidth > 700 ? { top: 50, bottom: 50, left: 470, right: 60 } : 20 } }
    : { center: first.center, zoom: first.zoom }),
  pitch: first.pitch || 0,
  bearing: first.bearing || 0
});
map.scrollZoom.disable(); // page scroll drives the story, not the map
map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'top-right');
map.addControl(new mapboxgl.ScaleControl({ unit: 'imperial', maxWidth: 120 }), 'bottom-right');
map.addControl(new mapboxgl.AttributionControl({ compact: true }), 'bottom-right');

// ---------------------------------------------------------------------
// Locator inset: a small globe that shows where the main map is looking
// ---------------------------------------------------------------------
const inset = new mapboxgl.Map({
  container: 'inset',
  style: 'mapbox://styles/mapbox/light-v11',
  projection: 'globe',
  center: map.getCenter(),
  zoom: 1.2,
  interactive: false,
  attributionControl: false
});
const insetDot = document.createElement('div');
insetDot.style.cssText = 'width:12px;height:12px;border-radius:50%;background:#d7301f;border:2px solid #fff;';
const insetMarker = new mapboxgl.Marker({ element: insetDot }).setLngLat(map.getCenter()).addTo(inset);
map.on('moveend', () => {
  const c = map.getCenter();
  insetMarker.setLngLat(c);
  inset.easeTo({ center: c, duration: 1200 });
});

// ---------------------------------------------------------------------
// Build the story panel from config
// ---------------------------------------------------------------------
const story = document.getElementById('story');

const header = document.createElement('div');
header.id = 'header';
header.innerHTML = `<h1>${config.title}</h1><h2>${config.subtitle}</h2>
  <div class="byline">${config.byline}</div>
  <div class="hint">Scroll to begin ↓</div>`;
story.appendChild(header);

config.chapters.forEach(ch => {
  const step = document.createElement('div');
  step.className = 'step';
  step.id = ch.id;
  let html = `<div class="card"><h3>${ch.title}</h3>`;
  (ch.images || []).forEach(img => {
    // Figures hide themselves if the photo file isn't there yet
    html += `<figure><img src="${img.src}" alt="${img.caption}" onerror="this.parentElement.style.display='none'">
             <figcaption>${img.caption}</figcaption></figure>`;
  });
  if (ch.chart) {
    html += `<div class="chart-wrap"><canvas id="acChart" aria-label="Share of Seattle-area homes with AC by year"></canvas></div>
             <div class="chart-note">Seattle–Tacoma–Bellevue metro, U.S. Census Bureau American Housing Survey.</div>`;
  }
    html += ch.description;
  if (ch.barChart) {
    html += `<div class="chart-title">${ch.barChart.title || ''}</div>
             <div class="chart-wrap short"><canvas id="chart-${ch.id}" aria-label="${ch.barChart.label || ''}"></canvas></div>             <div class="chart-note">${ch.barChart.note || ''}</div>`;
  }
  if (ch.equityChart) {
    html += `<div id="eqChart" class="eq-chart" aria-label="Share of homes without AC by equity priority level"></div>
    <p id="eqReadout">Hover a bar to highlight those tracts · click any tract for details.</p>`;
  }
  html += '</div>';
  step.innerHTML = html;
  story.appendChild(step);
});

// ---------------------------------------------------------------------
// AC trend chart
// ---------------------------------------------------------------------
const chartEl = document.getElementById('acChart');
if (chartEl && window.Chart) {
  new Chart(chartEl, {
    type: 'bar',
    data: {
      labels: config.acTrend.map(d => d.year),
      datasets: [{ data: config.acTrend.map(d => d.pct), backgroundColor: '#2b6cb0' }]
    },
    options: {
      maintainAspectRatio: false,
      plugins: { legend: { display: false },
                 tooltip: { callbacks: { label: c => `${c.parsed.y}% of homes had AC` } } },
      scales: { y: { min: 0, max: 100, title: { display: true, text: '% of homes with AC' } } }
    }
  });
}

// Extra bar charts set per chapter with `barChart` in config.js (e.g. Paris hot days, chapter 3a).
// Bars listed in `highlight` get the highlight color.
config.chapters.filter(ch => ch.barChart).forEach(ch => {
  const el = document.getElementById(`chart-${ch.id}`);
  const b = ch.barChart;
  if (!el || !window.Chart) return;
  new Chart(el, {
    type: 'bar',
    data: {
      labels: b.labels,
      datasets: [{ data: b.values, backgroundColor: b.labels.map(l => (b.highlight || []).includes(l) ? b.highlightColor : b.color) }]
    },
    options: {
      maintainAspectRatio: false,
      plugins: { legend: { display: false },
                 tooltip: { callbacks: { label: c => `${c.parsed.y} ${b.unit || ''}` } } },
      scales: { x: { ticks: { maxTicksLimit: 9, maxRotation: 0 } },
                y: { beginAtZero: true, title: { display: !!b.yTitle, text: b.yTitle } } }
    }
  });
});

// ---------------------------------------------------------------------
// Data loading + derived fields
// ---------------------------------------------------------------------
const status = document.getElementById('status');
function showStatus(msg) { status.innerHTML = msg; status.style.display = 'block'; }

async function loadFiles() {
  const files = [...new Set(config.layers.map(l => l.file))];
  const loaded = {};
  const missing = [];
  for (const f of files) {
    try {
      const res = await fetch(f);
      if (!res.ok) throw new Error(res.status);
      loaded[f] = await res.json();
    } catch (e) {
      missing.push(f);
    }
  }
  if (missing.length) {
    showStatus(`Waiting for data: <b>${missing.join(', ')}</b>. Layers that use these files are skipped for now.`);
  }
  return loaded;
}

function num(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

// Tertile breaks (33rd and 67th percentiles) for one field
function tertiles(features, field) {
  const vals = features.map(f => num(f.properties[field])).filter(v => v !== null).sort((a, b) => a - b);
  if (vals.length < 3) return null;
  return [vals[Math.floor(vals.length / 3)], vals[Math.floor(2 * vals.length / 3)]];
}

// Adds BIVAR ("11".."33") and PRIORITY (0/1) to every tract.
// BIVAR first digit  = lack of AC   (3 = highest % without AC)
// BIVAR second digit = lack of shade (3 = lowest canopy %)
// PRIORITY = "33" AND in the hottest third (if heat exists) AND equity priority 4–5.
function addDerivedFields(geojson) {
  const feats = geojson.features;
  const acBreaks = tertiles(feats, FIELDS.noAC);
  const canBreaks = tertiles(feats, FIELDS.canopy);
  const heatBreaks = tertiles(feats, FIELDS.tractHeat);
  if (!acBreaks || !canBreaks) {
    console.warn(`Could not compute bivariate classes. Check FIELDS.noAC ("${FIELDS.noAC}") and FIELDS.canopy ("${FIELDS.canopy}") in config.js.`);
    return;
  }
  let nPriority = 0, nFocus = 0, nBoth = 0;  
  feats.forEach(f => {
    const p = f.properties;
    const ac = num(p[FIELDS.noAC]);
    const can = num(p[FIELDS.canopy]);
    if (ac === null || can === null) { p.BIVAR = null; p.PRIORITY = 0; return; }
    const acClass = ac < acBreaks[0] ? 1 : ac < acBreaks[1] ? 2 : 3;
    const shadeClass = can < canBreaks[0] ? 3 : can < canBreaks[1] ? 2 : 1;
    p.BIVAR = `${acClass}${shadeClass}`;
    const heat = num(p[FIELDS.tractHeat]);
    const hot = heatBreaks && heat !== null ? heat >= heatBreaks[1] : true;
    const ej = num(p[FIELDS.ejPriority]);
    const highEquity = ej === null ? true : ej >= 4; // 4–5 = second highest / highest priority
    p.PRIORITY = (p.BIVAR === '33' && hot && highEquity) ? 1 : 0;
    p.FOCUS = (p.PRIORITY === 1 && ej === 5) ? 1 : 0; // highest equity priority only (chapter 6)
    p.BOTH = (acClass === 3 && ej !== null && ej >= 4) ? 1 : 0; // least AC + high equity priority (chapter 2b)
    nBoth += p.BOTH;
    nPriority += p.PRIORITY;
    nFocus += p.FOCUS;
  });
  window.PRIORITY_COUNT = nPriority;
  window.FOCUS_COUNT = nFocus;
  window.BOTH_COUNT = nBoth
  console.log(`Tertile breaks. % without AC: ${acBreaks}; canopy %: ${canBreaks}` +
              (heatBreaks ? `; heat °F: ${heatBreaks}` : ' (no tract heat field, so heat is not used)') +
              `. Priority tracts: ${nPriority}`);
}

// ---------------------------------------------------------------------
// Layers, legend, pop-ups
// ---------------------------------------------------------------------
function setVisibleLayers(ids) {
  config.layers.forEach(l => {
    if (map.getLayer(l.id)) {
      map.setLayoutProperty(l.id, 'visibility', ids.includes(l.id) ? 'visible' : 'none');
    }
  });
}

// Builds the legend HTML for one chapter's layers
function legendHTML(ids) {
  const blocks = config.layers
    .filter(l => ids.includes(l.id) && map.getLayer(l.id) && l.legend)
    .map(l => {
      if (l.legend.bivariate) {
        // rows top→bottom: lack of AC 3→1; columns left→right: lack of shade 1→3
        let cells = '';
        for (const a of [3, 2, 1]) for (const s of [1, 2, 3]) {
          cells += `<div style="background:${BIVAR_COLORS[`${a}${s}`]}"></div>`;
        }
        return `<div class="block"><h4>AC × shade</h4>
          <div class="bivar-wrap"><div class="bivar-y">Less AC →</div>
            <div><div class="bivar">${cells}</div><div class="bivar-x">Less shade →</div></div>
            <div class="bivar-note">Darkest corner:<br>least AC and<br>least shade</div></div></div>`;
      }
      // item = [color, label, style]; style 'outline' = empty box with colored border, 'dot' = circle
      const rows = l.legend.items.map(([c, label, style]) =>
        `<div class="row"><span class="sw ${style || ''}" style="background:${c};border-color:${c}"></span>${label}</div>`).join('');
      return `<div class="block"><h4>${l.legend.title}</h4><div class="rows">${rows}</div></div>`;    });
    return blocks;
}

// Adds a legend card (map title + legend) under each chapter's text card
function addLegendCards() {
  config.chapters.forEach(ch => {
    // A chapter can list `legendLayers` to show only some of its layers' legends
    const blocks = legendHTML(ch.legendLayers || ch.layers || []);    if (!blocks.length|| ch.noLegend) return; // no layers (or legend turned off), no legend card
    // Only one legend? The map title already names it, so drop the repeated heading
    const html = blocks.length === 1 ? blocks[0].replace(/<h4>[\s\S]*?<\/h4>/, '') : blocks.join('');
    const card = document.createElement('div');
    card.className = 'legend-card';
    card.innerHTML = `${ch.mapTitle ? `<div class="lg-title">${ch.mapTitle}</div>` : ''}${html}`;
    document.getElementById(ch.id).appendChild(card);
  });
}

function fmt(v, suffix = '') {
  const n = num(v);
  return n === null ? 'n/a' : `${Math.round(n * 10) / 10}${suffix}`;
}

const TRACT_LAYERS = ['no-ac', 'equity', 'canopy', 'bivariate'];
const EQUITY_TEXT = { 1: 'Lowest', 2: 'Low', 3: 'Middle', 4: 'High', 5: 'Highest' };
let CITY = {}; // Seattle "typical tract" (median) values, filled in on load

function median(features, field) {
  const v = features.map(f => num(f.properties[field])).filter(x => x !== null).sort((a, b) => a - b);
  return v.length ? v[Math.floor(v.length / 2)] : null;
}

// One comparison bar: value bar + a tick for Seattle's typical tract
function barRow(label, value, unit, typical, min, max, color) {
  const v = num(value);
  if (v === null) return `<div class="pp-row"><span>${label}</span><span>n/a</span></div>`;
  const pct = x => Math.max(0, Math.min(100, (x - min) / (max - min) * 100));
  const tick = typical !== null && typical !== undefined
    ? `<u style="left:${pct(typical)}%" title="Seattle typical tract: ${Math.round(typical)}${unit}"></u>` : '';
  return `<div class="pp-row"><span>${label}</span><span>${Math.round(v)}${unit}</span></div>
          <div class="pp-bar"><i style="width:${pct(v)}%;background:${color}"></i>${tick}</div>`;
}

function tractPopup(p) {
  const eq = EQUITY_TEXT[num(p[FIELDS.ejPriority])];
  const sub = [p.PRIORITY === 1 ? '<b class="pp-tag">Priority</b>' : '',
               eq ? `${eq} equity priority` : ''].filter(Boolean).join(' ');
  return `<div class="pp">
    <div class="pp-title">${p[FIELDS.neighborhood] || p[FIELDS.tractName] || 'Census tract'}</div>
    <div class="pp-sub">${sub}</div>
    ${barRow('No AC (share of homes)', p[FIELDS.noAC], '%', CITY.noAC, 0, 100, '#378ADD')}
    ${barRow('Tree canopy', p[FIELDS.canopy], '%', CITY.canopy, 0, 70, '#639922')}
    ${p[FIELDS.tractHeat] !== undefined ? barRow('Afternoon temp', p[FIELDS.tractHeat], '°F', CITY.heat, 80, 92, '#E24B4A') : ''}
    <div class="pp-note">| = typical Seattle tract${p.AC_APPROX === 1 ? '<br>AC value estimated (tract boundaries changed in 2020)' : ''}</div>
  </div>`;
}

function placePopup(p) {
  const free = p.FREE === 'yes' ? 'Free' : p.FREE === 'no' ? 'Paid entry' : '';
  return `<div class="pp">
    <div class="pp-title">${p.NAME || p.TYPE}</div>
    <div class="pp-sub">${p.TYPE}${free ? ' · ' + free : ''}${p.ADDRESS ? '<br>' + p.ADDRESS : ''}</div>
  </div>`;
}

function fountainPopup(p) {
  return `<div class="pp"><div class="pp-title">${p.TYPE}</div><div class="pp-sub">${p.STREET || ''}</div></div>`;
}

function stationPopup(p) {
  return `<div class="pp">
    <div class="pp-title">${p.NAME}</div>
    <div class="pp-sub">Weather station · August 2003</div>
    <div class="pp-tiles">
      <div class="pp-tile"><b>${p.NIGHT_F}°F</b><span>Warmest night</span><small>${p.WARM_NIGHT_C}°C · ${p.WARM_NIGHT}</small></div>
      <div class="pp-tile"><b>${p.HOT_DAY_F}°F</b><span>Hottest day</span><small>${p.HOT_DAY_C}°C · ${p.HOT_DAY}</small></div>
    </div>
    <div class="pp-note">${p.DAYS_35} days at 95°F (35°C) or hotter</div>
  </div>`;
}

function parisPopup(p) {
  return `<div class="pp">
    <div class="pp-title">${p.NAME || 'Green space'}</div>
    <div class="pp-sub">${p.KIND || ''}${p.OPEN_24H === 'Oui' ? ' · open 24 hours' : ''}${p.HEATWAVE_OPEN === 'Oui' ? ' · longer hours in heat waves' : ''}</div>
    ${barRow('Tall-tree shade', p.SHADE_PCT, '%', null, 0, 100, '#31a354')}
  </div>`;
}

// Keep the map's focus to the right of the text panel on wide screens
function cameraPadding() {
  if (window.innerWidth <= 700) return { top: 40, bottom: Math.round(window.innerHeight * 0.45), left: 20, right: 20 };
  const panel = document.querySelector('.step .card');
  const panelRight = panel ? panel.getBoundingClientRect().right : 440;
  return { top: 50, bottom: 50, left: panelRight + 30, right: 60 };
}

function moveCamera(ch) {
  const loc = ch.location;
  const pad = { ...cameraPadding(), ...(loc.pad || {}) };
  const base = { pitch: loc.pitch || 0, bearing: loc.bearing || 0,
                 duration: ch.duration || 2500, essential: true };
  map.setPadding({ top: 0, bottom: 0, left: 0, right: 0 });
  if (loc.bounds) {
    map.fitBounds(loc.bounds, { ...base, padding: pad });
  } else {
    const offset = [(pad.left - pad.right) / 2, (pad.top - pad.bottom) / 2];
    map.flyTo({ ...base, center: loc.center, zoom: loc.zoom, offset });
  }
}

// ---------------------------------------------------------------------
// Linked D3 chart (chapter 2b): % without AC by equity priority level.
// Hover a bar -> map highlights that level. Hover a tract -> its bar lights up.
// Same idea as Lab 6: one function updates the map, the chart and the text together.
// ---------------------------------------------------------------------
const EQ_COLORS = { 1: '#f2f0f7', 2: '#c8c6e0', 3: '#9e9ac8', 4: '#7961ac', 5: '#54278f' };
let eqStats = [];

function buildEquityChart(features) {
  const el = document.getElementById('eqChart');
  if (!el || !window.d3) return;
  // Group tracts by priority level (1-5) and average their % without AC
  eqStats = d3.range(1, 6).map(level => {
    const vals = features.map(f => f.properties)
      .filter(p => num(p[FIELDS.ejPriority]) === level && num(p[FIELDS.noAC]) !== null)
      .map(p => num(p[FIELDS.noAC]));
    return { level, label: EQUITY_TEXT[level], n: vals.length, avg: vals.length ? d3.mean(vals) : 0 };
  });

  const W = 360, H = 150, m = { top: 20, right: 8, bottom: 32, left: 34 };
  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img');
  const x = d3.scaleBand().domain(eqStats.map(d => d.level)).range([m.left, W - m.right]).padding(0.25);
  const y = d3.scaleLinear().domain([0, 70]).range([H - m.bottom, m.top]);

  svg.append('g').attr('transform', `translate(${m.left},0)`)
    .call(d3.axisLeft(y).ticks(4).tickFormat(d => d + '%'));
  svg.append('g').attr('transform', `translate(0,${H - m.bottom})`)
    .call(d3.axisBottom(x).tickFormat(l => EQUITY_TEXT[l]));
  svg.append('text').attr('x', (m.left + W) / 2).attr('y', H - 2).attr('text-anchor', 'middle')
    .text('City equity priority level');

  svg.selectAll('.bar').data(eqStats).join('rect')
    .attr('class', 'bar')
    .attr('x', d => x(d.level)).attr('width', x.bandwidth())
    .attr('y', d => y(d.avg)).attr('height', d => y(0) - y(d.avg))
    .attr('fill', d => EQ_COLORS[d.level])
    .on('mouseenter', (e, d) => highlightLevel(d.level))
    .on('mouseleave', () => highlightLevel(null));

  svg.selectAll('.val').data(eqStats).join('text')
    .attr('class', 'val').attr('text-anchor', 'middle')
    .attr('x', d => x(d.level) + x.bandwidth() / 2).attr('y', d => y(d.avg) - 4)
    .text(d => Math.round(d.avg) + '%');
}

// The one shared update: map + chart + text
function highlightLevel(level) {
  const F = ['to-number', ['get', FIELDS.ejPriority], 0];
  if (map.getLayer('equity')) {
    map.setPaintProperty('equity', 'fill-opacity', level ? ['case', ['==', F, level], 0.85, 0.15] : 0.75);
  }
  if (map.getLayer('equity-focus')) {
    map.setFilter('equity-focus', ['==', F, level || -1]);
  }
  d3.selectAll('.eq-chart .bar').classed('active', d => d.level === level);
  const s = eqStats.find(d => d.level === level);
  const out = document.getElementById('eqReadout');
  if (out) {
    out.innerHTML = s
      ? `<b>${s.label} equity priority:</b> on average ${Math.round(s.avg)}% of homes have no AC (${s.n} tracts, outlined in red).`
      : 'Hover a bar to highlight those tracts · click any tract for details.';
  }
}

// One shared pop-up: opening a new one replaces the old, and it closes on chapter change
const popup = new mapboxgl.Popup({ maxWidth: '280px' });
// If a pop-up would open under the text card, open it to the right of the click instead
const _setLngLat = popup.setLngLat.bind(popup);
popup.setLngLat = lngLat => {
  const card = document.querySelector('.step.active .card') || document.querySelector('.step .card');
  const cardRight = card && window.innerWidth > 700 ? card.getBoundingClientRect().right : 0;
  popup.options.anchor = map.project(lngLat).x < cardRight + 300 ? 'left' : undefined;
  return _setLngLat(lngLat);
};

map.on('load', async () => {
  const data = await loadFiles();
  if (data[FILES.tracts]) {
    addDerivedFields(data[FILES.tracts]);
    const f = data[FILES.tracts].features;
    CITY = { noAC: median(f, FIELDS.noAC), canopy: median(f, FIELDS.canopy), heat: median(f, FIELDS.tractHeat) };
    buildEquityChart(f);
  }
    // Fill in the counts ({priorityCount}, {focusCount}, {bothCount}).
  // Only the text is changed, so charts and other elements in the cards are left alone.
  const COUNTS = { priorityCount: window.PRIORITY_COUNT, focusCount: window.FOCUS_COUNT, bothCount: window.BOTH_COUNT };
  const walker = document.createTreeWalker(story, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const t = walker.currentNode;
    if (t.nodeValue.includes('{')) {
      t.nodeValue = t.nodeValue.replace(/\{(\w+Count)\}/g, (m, k) => COUNTS[k] ?? 'several');
    }
  }

  config.layers.forEach(l => {
    if (!data[l.file]) return;
    const src = 'src-' + l.file;
    if (!map.getSource(src)) map.addSource(src, { type: 'geojson', data: data[l.file] });
    const layer = { id: l.id, type: l.type, source: src, paint: l.paint, layout: { ...(l.layout || {}), visibility: 'none' } };
    if (l.filter) layer.filter = l.filter;
    // Insert under road labels (if the style has them) so place names stay readable
    map.addLayer(layer, map.getLayer('road-label') ? 'road-label' : undefined);
  });

  addLegendCards();

  // Map -> chart: hovering a tract in chapter 2b lights up its priority level
  if (map.getLayer('equity')) {
    map.on('mousemove', 'equity', e => {
      const level = num(e.features[0].properties[FIELDS.ejPriority]);
      if (level) highlightLevel(level);
    });
    map.on('mouseleave', 'equity', () => highlightLevel(null));
  }

  // Pop-ups on tract layers
  TRACT_LAYERS.filter(id => map.getLayer(id)).forEach(id => {
    map.on('click', id, e => {
      popup.setLngLat(e.lngLat).setHTML(tractPopup(e.features[0].properties)).addTo(map);
    });
    map.on('mouseenter', id, () => { map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', id, () => { map.getCanvas().style.cursor = ''; });
  });
  // Heat hexagons: just the temperature
  if (map.getLayer('heat')) {
    map.on('click', 'heat', e => {
      popup.setLngLat(e.lngLat)
        .setHTML(`<div class="pp-title">${fmt(e.features[0].properties[FIELDS.hexHeat], '°F')}</div>`).addTo(map);
    });
    map.on('mouseenter', 'heat', () => { map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', 'heat', () => { map.getCanvas().style.cursor = ''; });
  }

  if (map.getLayer('paris')) {
    map.on('click', 'paris', e => {
      const p = e.features[0].properties;
      popup.setLngLat(e.lngLat).setHTML(parisPopup(p)).addTo(map);
    });
    map.on('mouseenter', 'paris', () => { map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', 'paris', () => { map.getCanvas().style.cursor = ''; });
  }
    // Paris points: the top-most point wins, so its pop-up replaces the green-space one
    [['paris-places', placePopup], ['paris-fountains', fountainPopup], ['paris-stations', stationPopup]].forEach(([id, fn]) => {
    if (!map.getLayer(id)) return;
    map.on('click', id, e => { popup.setLngLat(e.lngLat).setHTML(fn(e.features[0].properties)).addTo(map); });
    map.on('mouseenter', id, () => { map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', id, () => { map.getCanvas().style.cursor = ''; });
  });

  // Address search, limited to Seattle
    if (window.MapboxGeocoder) {
    map.addControl(new MapboxGeocoder({
      accessToken: mapboxgl.accessToken, mapboxgl,
      bbox: [-122.46, 47.48, -122.22, 47.74], placeholder: 'Search a Seattle address',
      zoom: 14   
    }), 'top-right');
  }

  // Scroll-driven chapters
  const scroller = scrollama();
  scroller.setup({ step: '.step', offset: 0.5 })
    .onStepEnter(({ element }) => {
      const ch = config.chapters.find(c => c.id === element.id);
      element.classList.add('active');
      popup.remove();
      // const title = document.getElementById('map-title');
      // title.textContent = ch.mapTitle || '';
      // title.style.display = ch.mapTitle ? 'block' : 'none';
      moveCamera(ch);
      setVisibleLayers(ch.layers || []);
    })
    .onStepExit(({ element }) => element.classList.remove('active'));
  window.addEventListener('resize', scroller.resize);
});
