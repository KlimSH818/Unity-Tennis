"""Package the existing academy site with the Spark beta and no account credentials."""
import argparse
import shutil
import subprocess
import tempfile
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FIREBASE = ROOT / 'hosting' / 'firebase'


def export_beta(output):
    with tempfile.TemporaryDirectory(dir=output.parent) as temp:
        release = Path(temp) / 'Unity-Tennis-Firebase'
        shutil.copytree(FIREBASE, release)
        public = release / 'public'
        for item in ('assets', 'licenses'):
            shutil.copytree(ROOT / 'public' / item, public / item)
        subprocess.run(['node', 'scripts/build.mjs', '--firebase-public', str(public)], cwd=ROOT, check=True)
        (public / 'academy-store.mjs').replace(public / 'common-store.mjs')
        shutil.copytree(FIREBASE / 'public', public, dirs_exist_ok=True)
        (public / 'runtime-config.js').write_text('window.UNITY_CONFIG = {formMode:"firebase",backend:"firebase",sampleWeek:true,betaRoom:"WVxcZ62YULoo7ZEu5pFU"};\n')
        with (public / 'admin-v2.css').open('a') as css:
            css.write((ROOT / 'hosting/netlify/admin-auth.css').read_text())
            css.write('\n.admin-auth{display:grid;gap:1rem}.admin-auth a{color:white}.admin-auth [role=status]:empty{display:none}')
        for file in public.rglob('*.html'):
            markup = file.read_text().replace('data-netlify="true"', '').replace('data-netlify-honeypot="company-website"', '')
            file.write_text(markup)
        shutil.copy2(ROOT / 'MEDIA-CREDITS.md', release / 'BILDNACHWEISE.md')
        staged = Path(temp) / 'complete.zip'
        with zipfile.ZipFile(staged, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
            for file in sorted(release.rglob('*')):
                if file.is_file():
                    archive.write(file, file.relative_to(release.parent))
        staged.replace(output)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('output', type=Path)
    output = parser.parse_args().output.resolve()
    output.parent.mkdir(parents=True, exist_ok=True)
    export_beta(output)
