import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const windows = process.platform === 'win32';
const result = spawnSync(windows ? 'firebase.cmd' : 'firebase', [
  'deploy', '--only', 'hosting:academy-beta', '--project', 'unity-tennis', '--non-interactive'
], {
  cwd: fileURLToPath(new URL('.', import.meta.url)),
  stdio: 'inherit',
  shell: windows
});

if (result.error || result.status !== 0) {
  if (result.error?.code === 'ENOENT') {
    console.error('Die Firebase CLI fehlt. In der Google Cloud Shell ist sie bereits installiert.');
  } else if (result.error) {
    console.error(result.error.message);
  }
  process.exitCode = result.status || 1;
} else {
  const address = 'https://unity-tennis-academy-beta.web.app';
  const files = [
    'index.html', 'de/index.html', 'de/team.html', 'opening-film.mjs', 'story.css',
    'assets/tennis-film.mp4', 'assets/tennis-film-640.mp4', 'assets/tennis-film-loop.webp',
    'admin/index.html', 'planning-board.mjs', 'court-rules.mjs', 'firebase-room.mjs'
  ];
  let verified = false;
  for (let attempt = 0; attempt < 3 && !verified; attempt++) {
    if (attempt) await delay(1500);
    try {
      const checks = await Promise.all(files.map(async file => {
        const local = await readFile(new URL('public/' + file, import.meta.url));
        const res = await fetch(address + '/' + file + '?release=' + Date.now(), {cache:'no-store', signal:AbortSignal.timeout(12000)});
        return res.ok && local.equals(Buffer.from(await res.arrayBuffer()));
      }));
      verified = checks.every(Boolean);
    } catch { /* The CLI can succeed before every public URL responds. */ }
  }
  if (verified) console.log('Intro und Tagesplan live bestätigt.');
  else {
    console.error('Firebase hat das Release abgeschlossen. Der anschließende Vergleich der öffentlichen Dateien ist noch offen.');
    process.exitCode = 2;
  }
  console.log('Website', address);
  console.log('Gemeinsamer Testplan', address + '/admin/');
  console.log('Interner Teambereich', address + '/admin/?team=1');
}
