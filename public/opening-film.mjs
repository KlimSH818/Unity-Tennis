const film = document.querySelector('#hero-film');
const animation = document.querySelector('[data-film-animation]');
let fallbackTimer;

function showAnimation() {
  clearTimeout(fallbackTimer);
  if (document.hidden) return;
  animation.media = 'all';
  film.classList.remove('is-playing');
}

function showVideo() {
  if (film.paused || film.readyState < 2) return;
  clearTimeout(fallbackTimer);
  film.classList.add('is-playing');
  animation.media = 'not all';
}

function waitForVideo() {
  clearTimeout(fallbackTimer);
  if (!document.hidden) fallbackTimer = setTimeout(showAnimation, 2500);
}

function start() {
  if (document.hidden) return;
  if (!film.paused && film.readyState >= 3) {
    showVideo();
    return;
  }
  waitForVideo();
  film.muted = true;
  film.play()?.then(showVideo).catch(error => {
    // Changing the video in the media library aborts the previous play request.
    if (error.name !== 'AbortError' && film.paused) showAnimation();
  });
}

// A muted inline video can start directly from the HTML. If the browser
// requires a gesture, the picture shows the same ball drop and timed photos.
film.addEventListener('playing', showVideo);
film.addEventListener('error', showAnimation, true);
film.addEventListener('waiting', waitForVideo);
film.addEventListener('pause', () => {
  if (film.paused && film.readyState >= 2) showAnimation();
});
film.addEventListener('loadstart', () => {
  film.classList.remove('is-playing');
  start();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearTimeout(fallbackTimer);
  else start();
});
window.addEventListener('pageshow', event => {
  if (event.persisted) start();
});
start();
