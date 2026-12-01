import { academyMap, mapSheets, places, travelRoutes } from '../src/palma-geography.mjs';

const symbols = {
  academy: '<circle cx="12" cy="12" r="8.5"/><path d="M5.1 6.8a8.5 8.5 0 0 1 0 10.4m13.8-10.4a8.5 8.5 0 0 0 0 10.4"/>',
  airport: '<path d="m21 3-5.6 17.4-3.6-6.2-6.1-3.6L21 3ZM11.8 14.2 21 3"/>',
  oldTown: '<path d="M3 20h18M5 20V9l3-4 3 4v11m2 0v-8h6v8M7 12h2m-2 4h2m6-1h2"/>',
  beach: '<path d="M2 9q2.5 3 5 0 2.5-3 5 0t5 0q2.5-3 5 0M2 15q2.5 3 5 0 2.5-3 5 0t5 0q2.5-3 5 0"/>'
};

function snapshotPosition([lat, lng]) {
  const [[south, west], [north, east]] = mapSheets.overview.bounds;
  const mercator = degrees => Math.asinh(Math.tan(degrees * Math.PI / 180));
  return [
    100 * (lng - west) / (east - west),
    100 * (mercator(north) - mercator(lat)) / (mercator(north) - mercator(south))
  ];
}

export function renderPalmaMap(island, closeLabel, escape) {
  const e = escape;
  const [[south, west], [north, east]] = mapSheets.region.bounds;
  const [left, top] = snapshotPosition([north, west]);
  const [right, bottom] = snapshotPosition([south, east]);
  const regionStyle = `left:${left.toFixed(4)}%;top:${top.toFixed(4)}%;width:${(right-left).toFixed(4)}%;height:${(bottom-top).toFixed(4)}%`;
  const markers = Object.entries(places).map(([id, place]) => {
    const [name, detail] = island.map.places[id];
    const route = travelRoutes.findIndex(item => item.place === id);
    const link = route < 0 ? academyMap : travelRoutes[route].href;
    const action = route < 0 ? island.mapLink : island.routes[route];
    const [x, y] = snapshotPosition(place.point);
    return `<a class="palma-static-point" style="left:${x.toFixed(4)}%;top:${y.toFixed(4)}%" data-place="${id}" data-title="${e(name)}" data-detail="${e(detail)}" data-action="${e(action)}" href="${e(link)}" target="_blank" rel="noopener noreferrer" aria-label="${e(name+' · '+action)}">
      <span class="palma-symbol palma-symbol--${id}"><span class="palma-pin"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${symbols[id]}</svg></span><span class="palma-label" dir="auto">${e(place.label)}</span></span></a>`;
  }).join('');
  return `<div class="palma-map" data-palma-map data-zoom-in="${e(island.map.zoomIn)}" data-zoom-out="${e(island.map.zoomOut)}" data-close="${e(closeLabel)}">
    <div class="palma-map-stage" data-map-stage>
      <div class="palma-map-still" data-map-still><div class="palma-map-sheet">
        <img class="palma-region" src="${mapSheets.region.url}" style="${regionStyle}" width="960" height="800" alt="" loading="lazy" decoding="async">
        <img class="palma-bay" src="${mapSheets.overview.url}" width="1400" height="840" loading="lazy" decoding="async" alt="${e(island.mapAlt)}">${markers}
      </div></div>
      <div class="palma-map-live" data-map-live role="region" aria-label="${e(island.mapAlt)}" hidden></div>
      <button class="palma-overview" data-map-reset type="button" hidden>${e(island.map.overview)}</button>
    </div>
    <div class="palma-map-footer"><a class="palma-external" href="${e(academyMap)}" target="_blank" rel="noopener noreferrer">${e(island.mapLink)}</a>
      <small dir="ltr">© <a href="https://www.scne.es/" rel="external">SCNE</a> · <a href="https://creativecommons.org/licenses/by/4.0/" rel="license">CC BY 4.0</a></small></div>
  </div>`;
}
