import { mapSheets, places, streetTiles } from './palma-geography.mjs';

function popupContent(source) {
  const content = document.createElement('div');
  const name = document.createElement('strong');
  name.textContent = source.dataset.title;
  const detail = document.createElement('p');
  detail.textContent = source.dataset.detail;
  detail.dir = 'auto';
  const link = document.createElement('a');
  link.href = source.href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = source.dataset.action;
  content.append(name, detail, link);
  return content;
}

export function showPalmaMap(root, L) {
  const view = root.querySelector('[data-map-live]');
  const reset = root.querySelector('[data-map-reset]');
  const fallback = root.querySelector('[data-map-still]');
  view.hidden = false;
  const map = L.map(view, {
    zoomControl: false, attributionControl: false, scrollWheelZoom: false,
    trackResize: !('ResizeObserver' in window),
    minZoom: 10, maxZoom: 18, zoomSnap: .25, zoomDelta: 1,
    maxBounds: mapSheets.region.bounds, maxBoundsViscosity: 1,
    zoomAnimation: !matchMedia('(prefers-reduced-motion: reduce)').matches
  });

  // Keep the actual local cartography underneath the live tiles. It remains
  // visible while a tile is loading or when the visitor's network blocks it.
  const paper = map.createPane('palmaPaper');
  paper.style.zIndex = '150';
  const sheet = (image, zIndex) => L.imageOverlay(image.url, image.bounds, { pane: 'palmaPaper', zIndex, alt: '' });
  sheet(mapSheets.region, 0).addTo(map);
  sheet(mapSheets.overview, 1).addTo(map);
  const detail = sheet(mapSheets.academy, 2);
  const streets = L.tileLayer(streetTiles, {
    maxZoom: 18, updateWhenIdle: true, keepBuffer: 1,
    crossOrigin: 'anonymous', referrerPolicy: 'no-referrer'
  });
  streets.on('tileerror', event => { event.tile.style.visibility = 'hidden'; });

  const bounds = L.latLngBounds(Object.values(places).map(place => place.point));
  let arranging = false;
  let inOverview = true;
  function overview() {
    arranging = true;
    try {
      map.closePopup();
      const compact = view.clientWidth < 500;
      map.fitBounds(bounds, {
        paddingTopLeft: compact ? [27, 60] : [46, 58],
        paddingBottomRight: compact ? [44, 43] : [60, 46],
        maxZoom: 13.25, animate: false
      });
      inOverview = true;
    } finally {
      arranging = false;
    }
  }

  try {
    overview();
    L.control.zoom({ zoomInTitle: root.dataset.zoomIn, zoomOutTitle: root.dataset.zoomOut }).addTo(map);
    L.control.scale({ imperial: false, position: 'bottomleft', maxWidth: 84 }).addTo(map);

    for (const source of fallback.querySelectorAll('[data-place]')) {
      const id = source.dataset.place;
      const marker = L.marker(places[id].point, {
        title: source.dataset.title,
        icon: L.divIcon({
          className: 'palma-live-marker', html: source.firstElementChild.cloneNode(true),
          iconSize: [32, 36], iconAnchor: [16, 36], popupAnchor: [0, -34]
        }),
        zIndexOffset: id === 'academy' ? 100 : 0,
        autoPanOnFocus: false
      }).addTo(map);
      marker.getElement().setAttribute('aria-label', source.dataset.title);
      marker.bindPopup(() => popupContent(source), { maxWidth: 230, minWidth: 150, className: 'palma-popup' });
    }

    map.on('popupopen', ({ popup }) => {
      const close = popup.getElement().querySelector('.leaflet-popup-close-button');
      close?.setAttribute('aria-label', root.dataset.close);
      close?.setAttribute('title', root.dataset.close);
      if (map.getZoom() < 15) map.setView(popup.getLatLng(), 15, { animate: false });
    });
    map.on('movestart zoomstart', () => {
      if (arranging) return;
      inOverview = false;
      if (!map.hasLayer(streets)) streets.addTo(map);
    });
    map.on('moveend', () => {
      const needsDetail = map.getZoom() >= 14 && map.getBounds().intersects(mapSheets.academy.bounds);
      if (needsDetail && !map.hasLayer(detail)) detail.addTo(map);
      if (!needsDetail && map.hasLayer(detail)) map.removeLayer(detail);
    });
    reset.addEventListener('click', overview);
    reset.hidden = false;
    fallback.hidden = true;

    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(() => {
        const wasInOverview = inOverview;
        arranging = true;
        map.invalidateSize({ animate: false, pan: false });
        arranging = false;
        if (wasInOverview) overview();
      });
      observer.observe(view);
    }
    return map;
  } catch (error) {
    map.remove();
    view.hidden = true;
    reset.hidden = true;
    fallback.hidden = false;
    throw error;
  }
}

function loadMapStyle() {
  return new Promise((resolve, reject) => {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = '/assets/leaflet-1.9.4/leaflet.css';
    css.onload = resolve;
    css.onerror = reject;
    document.head.append(css);
  });
}

const root = document.querySelector('[data-palma-map]');
if (root) {
  const activate = async () => {
    try {
      await Promise.all([loadMapStyle(), import('/assets/leaflet-1.9.4/leaflet.js')]);
      showPalmaMap(root, window.L);
    } catch {
      root.querySelector('[data-map-live]').hidden = true;
      root.querySelector('[data-map-still]').hidden = false;
    }
  };
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect();
        activate();
      }
    }, { rootMargin: '320px' });
    observer.observe(root);
  } else {
    activate();
  }
}
