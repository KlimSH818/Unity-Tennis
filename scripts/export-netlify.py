#!/usr/bin/env python3
"""Export the static site with Netlify Forms enabled in its runtime config."""
from pathlib import Path
from urllib.parse import urlsplit, unquote
from html.parser import HTMLParser
import argparse
import json
import re
import shutil
import tempfile
import zipfile

parser = argparse.ArgumentParser()
parser.add_argument('--output', required=True)
args = parser.parse_args()
project = Path(__file__).resolve().parents[1]
archive = Path(args.output).resolve()
archive.parent.mkdir(parents=True, exist_ok=True)

class LocalReferences(HTMLParser):
    def __init__(self):
        super().__init__()
        self.refs = []
    def handle_starttag(self, tag, attrs):
        for key, value in attrs:
            if key in {'src', 'href', 'action', 'poster', 'data-src'} and value:
                self.refs.append(value)

with tempfile.TemporaryDirectory(prefix='unity-netlify-', dir=archive.parent) as tmp:
    site = Path(tmp)
    shutil.copytree(project / 'public', site, dirs_exist_ok=True)
    (site / 'runtime-config.js').write_text('window.UNITY_CONFIG = { formMode: "netlify", backend: "local" };\n')
    send_labels = {'de': 'Anfrage senden', 'en': 'Send enquiry', 'es': 'Enviar consulta', 'ar': 'أرسل الاستفسار', 'ru': 'Отправить запрос'}
    for page in site.rglob('*.html'):
        text = page.read_text()
        text = re.sub(r'(<p[^>]*data-mode="preview"[^>]*)(>)', r'\1 hidden\2', text)
        text = re.sub(r'(<p[^>]*data-mode="netlify") hidden', r'\1', text)
        text = text.replace('data-submit disabled', 'data-submit')
        lang = re.search(r'<html lang="([a-z]+)"', text).group(1)
        text = re.sub(r'(<button[^>]*data-submit[^>]*><span>)[^<]+', lambda m: m.group(1)+send_labels[lang], text)
        page.write_text(text)
    (site / 'netlify.toml').write_text('''[build]
  publish = "."

[[headers]]
  for = "/assets/*"
  [headers.values]
    Cache-Control = "public, max-age=86400"
''')
    (site / 'NETLIFY-START.txt').write_text('''UNITY TENNIS — NETLIFY BETA

DIREKT HOCHLADEN
1. ZIP vollständig entpacken.
2. https://app.netlify.com/drop öffnen.
3. Den entpackten Ordner mit index.html direkt in die Upload-Fläche ziehen.
4. /de/index.html öffnen, Verwaltung: /admin/index.html
Kein npm, Build-Befehl oder Server-Build erforderlich. Publish-Verzeichnis: .

WAS DIESE FASSUNG KANN
- Deutsch, Englisch, Spanisch, Arabisch (RTL) und Russisch.
- Leitgedanke Train. Learn. Live. aus der TO17-Vision von Detlef Held.
- TO17 / toao und Sauter+Held mit Original-Logos als Partner; eigener Sponsorenbereich.
- Individuelle Trainerprofile, Geschichte, Programme, Spieler und Erfahrungen.
- Open Court, Match Day und Academy Week mit editierbaren Beta-Planpreisen.
- Anfragen für Einzelpersonen, Trainingsgruppen, Vereine und Mannschaften.
- Automatische erste Planung nach Kapazität, Format, Belag, Spielniveau,
  Zeitfenster, Trainerprofil, Trainingszielen und Sprachwünschen.
- Admin mit Tages-/Wochenkalender, fünf Trainings- und fünf Matchplätzen,
  eigenständigem Fitnessstudio, Personenplanung und Konfliktprüfung.
- Einzelne Spieler und Trainer per Drag-and-drop oder mit zwei Klicks verschieben.
  Auf eine Person ziehen oder tippen tauscht beide; Trainer tauschen ihre Einheiten.
- Namen pro Person; Krafttraining mit Coach auch ohne Tennisbuchung, mit eigener
  Dauer, Gruppe und Kapazität. Studiopreise werden persönlich vereinbart.
- Anpassbare Buchungskriterien, Trainerprofile, Kapazitäten und Planpreise.
- 36 neue Originalfotos, optimierte Bildgrößen und Galerie mit Themenfiltern,
  Vollbildansicht, Tastaturnavigation und Wischgesten auf dem Smartphone.
- Journal & Presse mit datierten historischen Berichten und Quellenlinks.
- 42 zentrale Medienplätze mit Suche, Upload und direkter Datei-URL.

WICHTIGER UNTERSCHIED ZUR GEHOSTETEN BETA
Dieses direkt per Netlify Drop hochladbare Paket ist eine Geräte-Beta.
Buchungsanfragen, Kalender, Regeln und Medienänderungen bleiben in genau dem
Browser, in dem sie eingegeben werden. Buchungsdaten liegen im Browser-Speicher,
hochgeladene Mediendateien in IndexedDB. Ein anderer Rechner sieht diese
Änderungen nicht. Das ist in der Oberfläche ausdrücklich gekennzeichnet.

Die gehostete private Beta verwendet dagegen eine gemeinsame serverseitige
Datenbank und einen gemeinsamen Medienspeicher. Dort sind neue Anfragen in der
Verwaltung derselben Beta verfügbar. Diese Serverdienste sind keine Bestandteile
eines statischen Netlify-Drop-Uploads und werden durch diesen Upload nicht
mitgenommen. Für gemeinsame produktive Netlify-Planung ist eine Backend-
Bereitstellung erforderlich. Dieses Paket behauptet keinen Live-Buchungsversand.

Die Admin-Login-Maske ist wie gewünscht ein Platzhalter. Nur Testdaten verwenden.
Einträge mit DEMO sind Beispieldaten. Ein gespeicherter Plan ist keine verbindliche
Buchungsbestätigung. Es gibt keine Zahlung und keine automatische Benachrichtigung.

PREISE
Open Court: 32 EUR pro Platz/Stunde; optionaler Trainer: 45 EUR/Stunde je Platz.
Match Day: 95 EUR pro Person/Tag als Planungswert für einen zweistündigen Matchblock.
Academy Week: 590 EUR pro Person für fünf Trainingstage à zwei Stunden Tennis und
drei betreute Kraft- und Athletikeinheiten im Fitnessstudio. Unter Planungsregeln & Preise änderbar.
Diese Beträge sind Vorschläge für die Beta und keine bestätigte Academy-Preisliste.
Unterkunft, Transfers, Spielpartner und Zusatzleistungen werden persönlich geklärt.

ALLGEMEINES KONTAKTFORMULAR — OPTIONAL NETLIFY FORMS
Das separate Kontaktformular kann unabhängig von der lokalen Buchungsplanung
Nachrichten über Netlify Forms empfangen:
1. Forms > Enable form detection aktivieren und den Ordner erneut bereitstellen.
2. unity-training-de, -en, -es, -ar und -ru müssen unter Forms erkannt werden.
3. Forms > Submission notifications für E-Mail-Benachrichtigungen einrichten und
   den Empfänger gegebenenfalls bestätigen.
4. Selbst eine Testnachricht absenden und Eingang sowie Benachrichtigung prüfen.
Ein echter Versand wurde hier nicht durchgeführt.

EINSTIEGE
/de/index.html — Deutsch
/en/index.html — English
/es/index.html — Español
/ar/index.html — العربية
/ru/index.html — Русский
/admin/index.html — Verwaltung; ebenfalls in fünf Sprachen.
Die Einstiege /?lang=de usw. funktionieren weiterhin.

MEDIEN
JPG, PNG, WebP, AVIF, MP4 oder WebM, maximal 20 MB pro Upload.
Alternativ eine direkte HTTPS-Dateiadresse verwenden, keine YouTube-Seitenadresse.
Namen, Bildausschnitt und Beschreibung werden zentral für die verknüpften Seiten
übernommen. Originale lassen sich wiederherstellen. Die Grundmedien sind vollständig
lokal enthalten. Das atmosphärische Video ist Pexels-Material, kein Unity-Originalfilm.

Vor dem öffentlichen Betrieb sind Leistungen, Preise, Verfügbarkeit, tatsächliche
Anlage, Trainerprofile für die Einsatzplanung, Betreiberangaben und die endgültigen
Datenschutzinformationen zu bestätigen. noindex bleibt für die Beta gesetzt.
Dokumentation: https://docs.netlify.com/manage/forms/setup/
''')
    shutil.copy2(project / 'MEDIA-CREDITS.md', site / 'MEDIA-CREDITS.md')
    for file in site.rglob('*'):
        if not file.is_file():
            continue
        if file.suffix in {'.html', '.css', '.js', '.mjs', '.toml'}:
            text = file.read_text()
            assert not re.search(r'chatgpt\.site|appgprj_|signin-with-chatgpt|\[object Object\]', text), file
        if file.suffix == '.html':
            refs = LocalReferences()
            refs.feed(file.read_text())
            for ref in refs.refs:
                parsed = urlsplit(ref)
                if parsed.scheme or parsed.netloc or not parsed.path:
                    continue
                target = site / unquote(parsed.path).lstrip('/') if parsed.path.startswith('/') else file.parent / unquote(parsed.path)
                assert target.is_file(), (file, ref)
    with zipfile.ZipFile(archive, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for file in sorted(site.rglob('*')):
            if file.is_file():
                z.write(file, file.relative_to(site).as_posix())
with zipfile.ZipFile(archive) as z:
    assert z.testzip() is None
    assert 'index.html' in z.namelist()
    assert not any(name.startswith(('.git', '.openai')) for name in z.namelist())
    print(json.dumps({'archive':str(archive),'bytes':archive.stat().st_size,'files':len(z.namelist()),'root_index':True}))
