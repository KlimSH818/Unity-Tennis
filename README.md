# Unity Tennis Academy beta

A five-language academy website with a person-centred homepage, shared people planner and central media editing.
English, German, Spanish, Arabic (RTL) and Russian cover the website, enquiry flow and admin interface.

## Website and concept

The site retains the Unity brand, history and program information. The current image collection
uses 35 photographs supplied by the user on 18 November 2026, replacing the earlier photos.
A three-image homepage selection leads to a gallery with Training / On Tour / Together filters,
a full-image viewer, keyboard navigation and swipe support. Five locales cover gallery labels
and alternative text. A Journal & Press page separates dated historical reports from the
current academy offer and clearly identifies an unverified archive-clipping direct link.
The silent opening film shows tennis balls dropping onto clay. One rebounds toward the camera and fills the frame. The impact cuts to photographs from the academy archive. The header and opening use the Unity green and white wordmark.
The team of seven to eight coaches and the weekly personal review appear alongside the player limit.
Four steps explain how an individual training plan works. The 30:40 match example illustrates
behaviour, development and performance goals and connects tennis with life off court.
The coaching conversation on grass follows the film. The closing invitation leads to a personal enquiry. TO17 / toao and Sauter+Held appear
as partners. Public and staff scheduling share a maximum of 20 players training simultaneously
across courts and fitness. Larger enquiries can be scheduled in successive groups.

Coaching profiles distinguish Vini's technique and fitness work from Matías's tactical and
mental match preparation. Historical credentials and sources are documented in MEDIA-CREDITS.md.
No current rankings, PhD qualification, available accommodation or sporting result is invented.

## Booking and planning

Public entry: /de/booking.html (also en, es, ar, ru). Admin: /admin/index.html.

- Open Court: court-hour requests, with optional coaching.
- Match Day: planned two-hour match blocks with coaching, optional fitness.
- Academy Week: five weekday training blocks of two hours and three fitness blocks.
- Individuals, groups, teams and clubs; up to 100 requested players.
- Editable beta planning prices: EUR 32/court/hour, EUR 95/person/day,
  EUR 590/person/week; optional court coaching EUR 45/hour/court.
  These are proposals, not verified published academy fees or binding bookings.
- Five training courts, five match courts and a capacity-controlled fitness area.
  This is the user-requested planning model, not a verified description of the built facility.
- Allocation uses availability, group size, singles/doubles/drills, surface, level,
  time window, coaching strengths, language requirements and coach preferences.
- Named participant rosters keep stable identities even when people change groups.
- Coaches and individual players move between sessions by drag and drop or two taps.
  Dropping onto another person swaps them, including when both courts are full.
  Coaches swap duties atomically; uncovered duties remain visibly pending.
- The fitness studio has its own view and independently created strength, conditioning
  and mobility sessions, with a fitness coach or explicitly independent exercise.
  It needs no tennis booking or email. Existing tennis participants can also be reused.
  Duration, names, room capacity and coach duties are editable; no gym fee is invented.
- Groups split into court-sized units. Fitness respects player and coach availability.
  Full-stay allocation is atomic; unavailable requests remain waiting without orphan holds.
- Requested sessions hold capacity until changed, cancelled or declined. Admin confirmation
  changes planning status; it does not send an email, take payment or issue a contract.
- Day and week views, drag-and-drop moves plus an accessible edit dialog. Court, coach,
  individual player, capacity and opening-hour conflicts are checked on the server.
- All tennis criteria, plan, dates, group size and preferences can be edited and replanned.
- Resource capacities, coach duties, availability, languages, strengths and rates are editable.
  Changes invalidating existing reservations are rejected.

## Unified planning workspace

The Planning tab combines player/coach assignments, a day/week court calendar and
fitness resources. Compact date controls, area filters, direct coach selectors and
player cards support two-tap or drag-and-drop swaps. A searchable team drawer keeps
the board uncluttered. New courts/areas and fixed-time sessions can be created from
the board without a customer contact form. Empty internal sessions remain available
when their last player moves out. All writes retain capacity and conflict validation.

An explicit demo action adds 16 fictional named players, four marked demo coaches
and 56 assignments across seven days. Demo reset reuses stable booking IDs so the
Netlify database replaces those rows rather than accumulating old demo rosters.
It preserves other records and visiting non-demo players. New manual sessions can
be marked as tests. No messages or payments are triggered.

## Shared hosted beta

The existing private Site audience is preserved. The admin opens directly without
an extra entry dialog. The platform's owner-only gate remains.
Use test data; production role-based admin authorization is not implemented in this beta.

Cloudflare D1 stores the planning document with optimistic revision guards. Competing
booking creates retry against current capacity. A repeated request id is idempotent.
R2 stores uploaded images and videos. There are no client-side repository or storage keys.
Public availability does not contain booking names, emails, notes or contact records.
The private admin view contains the full records behind the existing private Site gate.

Client modules live in src/. The same pure booking-core.mjs runs in client previews and
server validation. API handlers live under app/api/ and lib/academy-api.ts. D1 schema and
immutable generated migrations live in db/ and drizzle/. Framework hosting retains the
Sites Vite integration and the existing project identity.

## Build and export

```sh
node scripts/prepare-photos.mjs # only after changing the source collection
node scripts/build.mjs
node /absolute/path/to/sites/scripts/build-site.mjs
python scripts/export-netlify.py --output /absolute/path/Unity-Tennis-Netlify.zip
# Existing Netlify project with its own shared server/database:
python scripts/export-netlify-server.py --output /absolute/path/Unity-Tennis-Netlify-Server.zip
```

The source generator renders static pages into public/. Vinext produces the Worker and
static client directory under dist/. Run npm run db:generate after a schema change;
Sites applies the committed hosted migrations during publication.

The manual Netlify Drop ZIP is intentionally a self-contained device preview: bookings,
planning and settings use that browser's local storage, media uploads use IndexedDB.
It explicitly states that it is not a shared server installation. Its general contact
form can use Netlify Forms after account activation. The shared hosted booking database
and R2 storage do not transfer through a static folder upload. Do not represent the
Netlify Drop version as a cross-device live reservation system.

The actual `unity-tennis-mallorca` Netlify project was subsequently extended with
Netlify Server, Database and Blobs. Its current source was downloaded from the
published deployment before the photo update. `hosting/netlify/` preserves that
application's adapters, Identity integration, access policy, schema and migrations.
The server exporter merges the new static website with those files and retains the
open beta administration setting. Upload the complete **server source ZIP** to the
existing signed-in Netlify project's Deploys page; do not upload its public folder
alone. It is a separate backend from the private Sites beta. Neither export contains
account credentials. The server export describes this hosting mode in its UI/privacy
copy and retains the original shared booking and media behavior.

## Media editing

Forty-one central media slots, including all 35 editorial photographs and the original Sauter+Held SVG, cover the public photography, opening film/poster, logos
and partner artwork. Upload JPEG, PNG, WebP, AVIF, MP4 or WebM (max 20 MiB), or set a
direct HTTPS file URL. Image descriptions and focal positions are editable; originals
can be restored. The opening film autoplays inline with muted audio and no player controls.
Small screens use a 640-pixel video. Browsers that block video playback show an animated
WebP with the same ball drop and photo timings. To rebuild both videos, the animation and
the posters, run `python3 scripts/prepare-opening-film.py` with FFmpeg, NumPy, SciPy and Pillow installed.

## Verification

```sh
node --test tests/*.test.mjs
```

Core tests cover individual moves, player swaps, coach swaps, named rosters, legacy data upgrades,
standalone gym sessions, group weeks, pricing, court/coach/player conflicts, unavailable surfaces,
language requirements, fitness planning, cancellation, reallocation, rule changes,
request retries and media URL validation. API tests use the generated migration in an
in-memory SQLite database to check competing writes, revision conflicts and redaction.
The conversation QA runtime checks static routes, responsive image references, category
filters, full-image navigation, journal links and interactive booking/admin flows
in all five locales, including media changes and editable planning criteria.
All test submissions are local or mocked; no messages are sent to the academy.
The managed local preview relay is unavailable; browser QA uses the published Netlify
site after deployment instead.
The site remains noindex until academy services and launch details are confirmed.
