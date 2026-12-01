# Unity Tennis Academy · Firebase-Beta

Die Academy ist in Palma de Mallorca. Alle gemeinsamen Daten dieser Beta liegen im Firebase-Projekt `unity-tennis`. Die Firestore-Datenbank liegt in Madrid.

## Die Beta veröffentlichen

1. Öffne die [Google Cloud Shell für Unity Tennis](https://shell.cloud.google.com/?project=unity-tennis) mit deinem für das Firebase-Projekt freigegebenen Konto.
2. Lade **Unity-Tennis-Intro.zip** über das Dateimenü von Cloud Shell in dein Home-Verzeichnis hoch.
3. Führe diesen Befehl aus.

```sh
cd ~ && unzip -oq Unity-Tennis-Intro.zip -d unity-intro && node unity-intro/Unity-Tennis-Firebase/beta.mjs
```

Das Paket enthält die fertige Website. Die Firebase CLI lädt sie auf die Hosting-Site **unity-tennis-academy-beta**. Das Skript vergleicht anschließend die veröffentlichten Startseiten, Intro-Dateien, die deutsche Teamseite und den Tagesplan mit diesem Paket. Bei Übereinstimmung erscheint **Intro und Tagesplan live bestätigt.**

## Zugänge nach der Veröffentlichung

| Einstieg | Wer hat Zugriff? |
| --- | --- |
| https://unity-tennis-academy-beta.web.app | Gäste sehen die Website mit Film, Galerie, Programmen und Buchungsformular. |
| https://unity-tennis-academy-beta.web.app/admin/ | Jeder mit dem Link kann ohne Anmeldung denselben fiktiven Plan bearbeiten. |
| https://unity-tennis-academy-beta.web.app/admin/?team=1 | Das freigegebene Team erhält nach Bestätigung der E-Mail-Adresse Zugang zu den internen Anfragen, zur Planung und zur Medienverwaltung. |

## Drei Dinge zum Ausprobieren

- Öffne **Planung → Tagesplan**. Die festen Zeilen zeigen T1–T5, M1–M5, Fitness und Sand. Die Spalten zeigen die Startzeiten. Weitere Zeiten kannst du oben einblenden.
- Ziehe die Überschrift **Academy A** von T1 auf das freie T3. Gruppe, Trainer und Dauer wechseln gemeinsam. Ziehe sie anschließend auf **Academy B** auf T2. Beide Einheiten tauschen die Plätze. Zwei Spielernamen oder zwei Trainer lassen sich ebenfalls aufeinanderziehen. Auf dem Handy kannst du erst die Quelle und dann das Ziel antippen.
- Wähle **Matchplätze**. Die zwei gemeinsamen Matchtrainer stehen über den fünf Plätzen. Schalte eine Einheit zwischen Einzel und Doppel um. Im Training und im Match passen zwei Spieler ins Einzel und vier ins Doppel. Im Fitnessstudio betreut ein Coach bis zu fünf Spieler, an einer Sandstation bis zu zwei.
- **Testdaten zurücksetzen** erstellt eine Beispielwoche ab dem ausgewählten Tag, frühestens ab heute. Auf einem freien Plan enthält sie 17 fiktive Spieler, sechs Demo-Trainer und 84 Einheiten. Eigene Einheiten bleiben erhalten. Im geöffneten gemeinsamen Gastplan ist die Bearbeitung für andere Besucher sichtbar.

Alle Besucher des Gastlinks bearbeiten das gleiche Beispiel. Gib dort ausschließlich fiktive Daten ein. Die Zugriffsregeln halten den internen Plan, den Posteingang und die Medienverwaltung getrennt. Um die Gastfreigabe zu schließen, setze in Firestore im Einladungsdokument unter `unityBetaRooms` den Feldwert `workspace` auf `closed`.

## Betrieb des Teamzugangs

Anfragen aus dem Kontakt- und Buchungsformular gehen in den privaten Firestore-Posteingang. Beim Öffnen oder Aktualisieren der internen Planung prüft die Anwendung neue Buchungen und plant sie nach den Academy-Regeln ein. Ist kein Termin verfügbar, kommt die Anfrage auf die Warteliste. Kontaktanfragen stehen im Reiter **Buchungsanfragen**.

Für den internen Zugang benötigt eine Person eine verifizierte E-Mail-Adresse und einen vom Projekteigentümer freigegebenen Eintrag in `unityBetaMembers`. Der Dokumentname entspricht der kleingeschriebenen E-Mail-Adresse. Das Feld `active` hat den Typ Boolean. Die Domain der Beta ist in Firebase Authentication zugelassen.

Die Website, der Film, die Kartenansicht und die Galeriebilder werden mit Firebase Hosting ausgeliefert. Uploads der Medienverwaltung werden in Firestore gespeichert. Die Beta unterstützt Dateien bis 20 MB. Der Betrieb nutzt den Spark-Tarif mit dessen Nutzungskontingenten.
