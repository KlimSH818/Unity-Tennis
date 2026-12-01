// The club's own contact map identifies this Google place. The other pins
// mark the arrivals pick-up, the car-park entrance and the beach promenade.
export const places = {
  academy: { point: [39.5433112, 2.7498211], label: 'Unity Tennis' },
  airport: { point: [39.546123, 2.729840], label: 'PMI' },
  oldTown: { point: [39.565095, 2.648801], label: 'Palma' },
  beach: { point: [39.5224215, 2.7382179], label: 'Platja de Palma' }
};

export const academyAddress = 'Unity Tennis S.C, Camí de Muntanya 293, 07199 Palma, Mallorca, España';
const clubPlaceId = 'ChIJ6Yaey1aJlxIRGSoDs8ovGzM';
export const academyMap = 'https://www.google.com/maps/search/?' +
  new URLSearchParams({ api: '1', query: academyAddress, query_place_id: clubPlaceId });

function drivingRoute(from, to, min, max) {
  const query = new URLSearchParams({
    api: '1', travelmode: 'driving',
    origin: from === 'academy' ? academyAddress : places[from].point.join(','),
    destination: to === 'academy' ? academyAddress : places[to].point.join(',')
  });
  query.set(from === 'academy' ? 'origin_place_id' : 'destination_place_id', clubPlaceId);
  return { place: from === 'academy' ? to : from, href: 'https://www.google.com/maps/dir/?' + query, min, max };
}

export const travelRoutes = [
  drivingRoute('airport', 'academy', 15, 25),
  drivingRoute('academy', 'oldTown', 15, 25),
  drivingRoute('academy', 'beach', 5, 10)
];

// IGNBaseTodo WMS, EPSG:3857. Each WebP uses these exact south-west and
// north-east bounds; the regional sheet also covers narrow/tall viewports.
export const mapSheets = {
  region: { url: '/assets/palma-map/region.webp', bounds: [[39.4536078705, 2.54], [39.6463749811, 2.84]] },
  overview: { url: '/assets/palma-map/overview.webp', bounds: [[39.5091749977, 2.6168634174], [39.5898015793, 2.7911365826]] },
  academy: { url: '/assets/palma-map/academy.webp', bounds: [[39.5384818348, 2.7403713210], [39.5502580656, 2.7590562790]] }
};

// Spain's official TMS numbers rows from the south.
export const streetTiles = 'https://tms-ign-base.idee.es/1.0.0/IGNBaseTodo/{z}/{x}/{-y}.jpeg';
