#!/usr/bin/env python3
"""Update the existing Netlify application without replacing its shared backend."""
from pathlib import Path
import argparse
import html
import json
import re
import shutil
import tempfile
import zipfile

parser = argparse.ArgumentParser()
parser.add_argument('--output', required=True)
args = parser.parse_args()
project = Path(__file__).resolve().parents[1]
template = project / 'hosting/netlify'
archive = Path(args.output).resolve()
archive.parent.mkdir(parents=True, exist_ok=True)

records = {
 'de': 'Buchungsanfragen und Planungsänderungen werden in dieser Netlify-Beta gemeinsam auf dem Server gespeichert. Dazu gehören Kontaktangaben, Gruppen- und Tennisprofil, Wünsche, Platzzeiten und Trainerzuordnungen. Hochgeladene Medien werden im gemeinsamen Medienspeicher abgelegt. Die Daten dienen der Anfragebearbeitung und Planung. Die Verwaltung ist für diese Vorschau geöffnet; bitte verwende nur Testdaten.',
 'en': 'Booking requests and planning changes are saved on the shared server in this Netlify beta. They include contact details, group and tennis profile, preferences, court times and coach allocations. Uploaded media is saved in shared media storage. Data is used to handle requests and planning. Administration is open for this preview; please use test data only.',
 'es': 'Las solicitudes y los cambios de planificación de esta beta de Netlify se guardan en un servidor compartido: contacto, grupo, perfil de tenis, preferencias, horarios y entrenadores. Los medios subidos se guardan en un almacenamiento compartido. Los datos se utilizan para gestionar solicitudes y planificación. La administración está abierta en esta vista previa; utiliza solo datos de prueba.',
 'ar': 'تُحفظ طلبات الحجز وتغييرات التخطيط في هذه النسخة التجريبية من Netlify على خادم مشترك، بما يشمل بيانات التواصل والمجموعة وملف التنس والتفضيلات وأوقات الملاعب وتوزيع المدرّبين. تُحفظ الوسائط المرفوعة في مخزن مشترك. تُستخدم البيانات لمعالجة الطلبات والتخطيط. الإدارة مفتوحة لهذه المعاينة؛ يرجى استخدام بيانات تجريبية فقط.',
 'ru': 'Заявки и изменения плана в этой бета-версии Netlify сохраняются на общем сервере: контакты, группа, теннисный профиль, предпочтения, время кортов и тренеры. Загруженные медиа сохраняются в общем хранилище. Данные нужны для обработки заявок и планирования. Управление открыто для этой предварительной версии; используйте только тестовые данные.'
}

def escaped(value):
    return html.escape(value, quote=True).replace('&#x27;', '&#39;')

with tempfile.TemporaryDirectory(prefix='unity-netlify-server-', dir=archive.parent) as tmp:
    site = Path(tmp)
    shutil.copytree(template, site, dirs_exist_ok=True)
    shutil.copytree(project / 'public', site / 'public', dirs_exist_ok=True)
    # These adapters are downloaded from the currently published Netlify application.
    # Do not overwrite its storage, Identity integration, preview policy or migrations.
    shutil.copytree(template / 'public', site / 'public', dirs_exist_ok=True)
    public = site / 'public'
    copy_source = (public / 'academy-copy.js').read_text()
    copies = json.loads(copy_source.removeprefix('window.ACADEMY_COPY = ').strip().removesuffix(';'))
    send_labels = {'de':'Anfrage senden','en':'Send enquiry','es':'Enviar consulta','ar':'أرسل الاستفسار','ru':'Отправить запрос'}
    for page in public.rglob('*.html'):
        text = page.read_text()
        lang = re.search(r'<html lang="([a-z]+)"', text).group(1)
        text = text.replace(escaped(copies[lang]['recordsPrivacy']), escaped(records[lang]))
        text = re.sub(r'(<p[^>]*data-mode="preview"[^>]*)(>)', r'\1 hidden\2', text)
        text = re.sub(r'(<p[^>]*data-mode="netlify") hidden', r'\1', text)
        text = text.replace('data-submit disabled', 'data-submit')
        text = re.sub(r'(<button[^>]*data-submit[^>]*><span>)[^<]+', lambda m:m.group(1)+send_labels[lang], text)
        page.write_text(text)
    for lang in records:
        copies[lang]['recordsPrivacy'] = records[lang]
    (public / 'academy-copy.js').write_text('window.ACADEMY_COPY = '+json.dumps(copies, ensure_ascii=False, separators=(',', ':'))+';\n')
    with (public / 'academy.css').open('a') as f:
        f.write('\n'+(site/'admin-auth.css').read_text())
    (site / 'admin-auth.css').unlink()
    shutil.copy2(project / 'MEDIA-CREDITS.md', site / 'MEDIA-CREDITS.md')
    (site / 'NETLIFY-START.txt').write_text('''UNITY TENNIS — NETLIFY SERVER APPLICATION

This source package updates the existing unity-tennis-mallorca Netlify project.
Upload the complete ZIP in that project's Deploys page while signed in.
Netlify builds the source and publishes public/ plus netlify/server/.
Node 24, Netlify Database and Blobs use the existing project configuration.
The original database schema, migrations, server adapter and access policy are retained. Shared planning actions run through the updated conflict checks.
Do not upload only public/: that would omit the shared server.

This is the shared Netlify beta, not the standalone browser-local demo ZIP.
The current preview admin policy remains unchanged. Use test data only.
No payment or automatic booking email is sent. Prices remain planning estimates.

Administration: In the schedule, drag the grip to move a session while keeping
its duration. Drag a player or coach by name, or tap the name and its destination.
Drop on a player to swap, on a session to assign, or on empty time to start a
session. New courts and empty/named sessions are available. The demo
action supplies 16 fictional players, four demo coaches and seven days of sessions.
Reset replaces only that preset and preserves other entries.

Media: The gallery opens with selected encounters from the professional tours.
It includes named captions, a tour selection filter, responsive photographs
and a full-image viewer in five languages. The media manager supports shared
uploads and image-position edits.

Website: /de/   Gallery: /de/gallery   Journal: /de/journal
Administration: /admin/

The separate private ChatGPT Sites beta uses its own D1/R2 backend. Data does
not synchronize between the two hosts. This archive contains no account tokens.
''')
    with zipfile.ZipFile(archive, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for file in sorted(site.rglob('*')):
            if file.is_file():
                z.write(file, file.relative_to(site).as_posix())
with zipfile.ZipFile(archive) as z:
    assert z.testzip() is None
    assert {'public/index.html','netlify/server/index.mjs','db/schema.ts','package.json','netlify.toml'} <= set(z.namelist())
    assert not any(name.startswith(('.git','.openai')) for name in z.namelist())
    for file in ['netlify/server/app.mjs','netlify/server/storage.mjs','netlify/server/index.mjs','db/schema.ts','db/index.mjs','public/preview-config.mjs','public/academy-store.mjs','public/runtime-config.js']:
        assert z.read(file) == (template / file).read_bytes(), file
    print(json.dumps({'archive':str(archive),'bytes':archive.stat().st_size,'files':len(z.namelist()),'backend':'preserved Netlify Database + Blobs'}))
