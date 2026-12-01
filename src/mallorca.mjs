export { academyAddress, academyMap, travelRoutes } from './palma-geography.mjs';
// AEMET station B278 at Palma airport, climate normals for January 1981–2010.
export const januaryClimate = {
  meanDailyHigh: 15.2, sunshineHours: 163,
  source: 'https://www.aemet.es/en/serviciosclimaticos/datosclimatologicos/valoresclimatologicos?k=bal&l=B278'
};

export const mallorcaPhotos = [
  {file: 'mallorca-arenal.jpg', width: 594, height: 444, author: 'CivArmy', source: 'https://commons.wikimedia.org/wiki/File:El_Arenal_Beach,_Palma_de_Mallorca,_Spain.jpg'},
  {file: 'mallorca-palma.jpg', width: 594, height: 396, author: 'Foto BO55', source: 'https://commons.wikimedia.org/wiki/File:Kathedrale_Palma_de_Mallorca.jpg'}
];
export const photoLicense = 'https://creativecommons.org/licenses/by-sa/4.0/';

export const MALLORCA = {
  de: {
    title: 'Tennis auf Mallorca. Auch im Winter.',
    intro: 'An milden Januartagen kannst du in Palma draußen aufschlagen und ein ganzes Match auf rotem Sand spielen. Mallorcas Mittelmeerklima gibt dir das ganze Jahr über Gelegenheiten, unter freiem Himmel zu trainieren.',
    climateTitle: 'Palma im Januar', highLabel: 'Mittlerer Tageshöchstwert', sunshineLabel: 'Sonnenstunden im Monat',
    climateSource: 'AEMET · Flughafen Palma · Mittel 1981–2010',
    courtTitle: 'Dein Spiel auf Sand', courtText: 'Du übst mit deinem Coach, den Absprung zu lesen und den richtigen Abstand zum Ball zu finden. Im nächsten Punkt probierst du aus, wie früh du in Position kommst.',
    beachTitle: 'Athletik am Strand', beachLink: 'So trainierst du am Strand',
    beachText: 'Bei ausgewählten Einheiten geht es ans Meer. Dein Coach gibt das Zeichen zum Antritt. Du wechselst im weichen Sand die Richtung und fängst den Ball. So arbeiten wir an Reaktion und Koordination.',
    familyTitle: 'Zeit mit deiner Familie', familyText: 'Vom Flughafen ist der Weg zur Academy kurz. Nach dem letzten Ball könnt ihr an der Platja de Palma spazieren gehen oder den Abend in den Gassen rund um die Kathedrale La Seu verbringen.',
    captions: ['Auf dem Sandplatz bei Unity', 'Der Strand bei S’Arenal', 'La Seu in Palma'],
    photoAlt: ['Blick über die breite Bucht und die Strandpromenade von S’Arenal.', 'Die beleuchtete Kathedrale La Seu spiegelt sich abends im Wasser.'],
    book: 'Trainingswoche anfragen', arrival: 'Anreise und Unterkünfte', location: 'Deine Wege rund um Palma',
    mapAlt: 'Straßenkarte von Palma mit der Academy, dem Flughafen, der Altstadt und der Platja de Palma.',
    map: {
      zoomIn: 'Vergrößern', zoomOut: 'Verkleinern', overview: 'Alle Orte',
      places: {
        academy: ['Unity Tennis', 'Camí de Muntanya 293, 07199 Palma'],
        airport: ['Flughafen Palma (PMI)', 'Der Express-Parkplatz liegt direkt vor der Ankunftshalle.'],
        oldTown: ['Altstadt von Palma', 'Einfahrt zum Parkhaus Parc de la Mar, bei der Kathedrale La Seu.'],
        beach: ['Platja de Palma', 'Die Carrer d’Acapulco mündet hier in die Strandpromenade.']
      },
      privacy: 'Wenn du die Karte verschiebst oder zoomst, kann dein Browser weitere Kartenbilder vom spanischen Instituto Geográfico Nacional laden.'
    },
    mapLink: 'Trainingsort in Google Maps öffnen', routes: ['Flughafen Palma → Unity', 'Unity → Altstadt von Palma', 'Unity → Platja de Palma'], minute: 'Min.',
    travelNote: 'Ungefähre Fahrzeiten mit dem Auto. Tippe auf eine Strecke für die aktuelle Route.',
    airport: 'Vom Flughafen', airportText: 'Vom Flughafen Palma (PMI) geht es zum Camí de Muntanya 293. Die Route endet direkt an der Akademie. Für einen Besuch der Altstadt führt die zweite Route zum Parkhaus am Parc de la Mar, unterhalb der Kathedrale.',
    stay: 'Wo deine Familie wohnen kann', stayText: 'An der Platja de Palma liegen Strand und Promenade vor der Tür, und der Weg zum Training ist kurz. Wer abends zu Fuß durch Palmas Gassen gehen möchte, wohnt in der Altstadt. Beide Orte eignen sich auch für einen kurzen Besuch während deiner Trainingswoche.',
    beachStay: 'Unterkünfte an der Platja de Palma', cityStay: 'Unterkünfte in Palmas Altstadt',
    credit: 'Bildnachweise', crop: 'Die Strand- und Stadtfotos werden je nach Bildschirmformat zugeschnitten. Für beide Fotos und ihre Ausschnitte gilt dieselbe Lizenz.'
  },
  en: {
    title: 'Outdoor tennis in Mallorca, even in winter.',
    intro: 'On a mild January afternoon in Palma you can practise your serve and play a full match on red clay. Mallorca’s Mediterranean climate gives you opportunities to train outdoors throughout the year.',
    climateTitle: 'January in Palma', highLabel: 'Average daily high', sunshineLabel: 'Hours of sunshine in the month',
    climateSource: 'AEMET · Palma airport · 1981–2010 averages',
    courtTitle: 'Finding your feet on clay', courtText: 'With your coach, practise reading the bounce and giving yourself room to hit. Play out the next point and see how early you can get into position.',
    beachTitle: 'Conditioning on the beach', beachLink: 'How you train on the beach',
    beachText: 'Some sessions take you down to the sea. Sprint on your coach’s signal, change direction in the soft sand and catch the ball. Each change of direction tests your reactions and coordination.',
    familyTitle: 'Time with your family', familyText: 'It’s a short drive from the airport to the academy. After the last ball you can walk along Platja de Palma together or spend the evening in the old-town streets around La Seu cathedral.',
    captions: ['On the clay at Unity', 'The beach at S’Arenal', 'La Seu in Palma'],
    photoAlt: ['View across the bay and the beachfront promenade at S’Arenal.', 'Palma’s illuminated cathedral, La Seu, reflected in the water at night.'],
    book: 'Enquire about a training week', arrival: 'Getting here and where to stay', location: 'Getting around Palma',
    mapAlt: 'Street map of Palma with the academy, airport, old town and Platja de Palma beach.',
    map: {
      zoomIn: 'Zoom in', zoomOut: 'Zoom out', overview: 'Show all places',
      places: {
        academy: ['Unity Tennis', 'Camí de Muntanya 293, 07199 Palma'],
        airport: ['Palma airport (PMI)', 'The express pick-up area is just outside arrivals.'],
        oldTown: ['Palma old town', 'Entrance to the Parc de la Mar car park near La Seu cathedral.'],
        beach: ['Platja de Palma', 'Carrer d’Acapulco meets the beach promenade here.']
      },
      privacy: 'When you pan or zoom the map, your browser may load additional map images from Spain’s Instituto Geográfico Nacional.'
    },
    mapLink: 'Open the academy in Google Maps', routes: ['Palma airport → Unity', 'Unity → Palma old town', 'Unity → Platja de Palma'], minute: 'min',
    travelNote: 'Approximate driving times. Select a trip for the current route.',
    airport: 'From the airport', airportText: 'From Palma airport (PMI), head to Camí de Muntanya 293. The airport route ends at the academy. For a visit to the old town, the city route takes you to the Parc de la Mar car park below the cathedral.',
    stay: 'Where your family can stay', stayText: 'Stay at Platja de Palma for the beach, the promenade and a short trip to training. Choose the old town if you’d like to explore Palma’s lanes on foot in the evening. Both work for a short family visit during your training week, too.',
    beachStay: 'Places to stay at Platja de Palma', cityStay: 'Places to stay in Palma old town',
    credit: 'Photo credits', crop: 'The beach and city photographs are cropped to fit the screen. Both images and their crops share the same licence.'
  },
  es: {
    title: 'Tenis en Mallorca, también en invierno.',
    intro: 'En una tarde templada de enero en Palma puedes practicar el saque y jugar un partido entero sobre tierra batida. El clima mediterráneo de Mallorca ofrece oportunidades para entrenar al aire libre durante todo el año.',
    climateTitle: 'Enero en Palma', highLabel: 'Media de las máximas diarias', sunshineLabel: 'Horas de sol en el mes',
    climateSource: 'AEMET · Aeropuerto de Palma · Medias 1981–2010',
    courtTitle: 'Tu juego en tierra batida', courtText: 'Con tu entrenador aprendes a leer el bote y a dejar espacio para el golpe. En el siguiente punto compruebas con cuánta antelación consigues colocarte.',
    beachTitle: 'Preparación física en la playa', beachLink: 'Así entrenas en la playa',
    beachText: 'Algunas sesiones te llevan a la playa. Arrancas a la señal de tu entrenador, cambias de dirección en la arena blanda y atrapas la pelota. Así trabajas la reacción y la coordinación.',
    familyTitle: 'Tiempo en familia', familyText: 'Del aeropuerto a la academia hay un trayecto corto en coche. Después de entrenar podéis pasear por la Platja de Palma o pasar la tarde en las calles del casco antiguo que rodean la catedral de La Seu.',
    captions: ['En la tierra batida de Unity', 'La playa de S’Arenal', 'La Seu de Palma'],
    photoAlt: ['Vista de la bahía y del paseo marítimo de S’Arenal.', 'La catedral de Palma, La Seu, iluminada de noche y reflejada en el agua.'],
    book: 'Consultar una semana de entrenamiento', arrival: 'Cómo llegar y dónde alojarse', location: 'Tus trayectos por Palma',
    mapAlt: 'Mapa de calles de Palma con la academia, el aeropuerto, el casco antiguo y la Platja de Palma.',
    map: {
      zoomIn: 'Acercar', zoomOut: 'Alejar', overview: 'Ver todos los lugares',
      places: {
        academy: ['Unity Tennis', 'Camí de Muntanya 293, 07199 Palma'],
        airport: ['Aeropuerto de Palma (PMI)', 'El aparcamiento exprés de recogida está junto a la salida de llegadas.'],
        oldTown: ['Casco antiguo de Palma', 'Entrada al aparcamiento Parc de la Mar, cerca de la catedral de la Seu.'],
        beach: ['Platja de Palma', 'Aquí la calle de Acapulco desemboca en el paseo de la playa.']
      },
      privacy: 'Al desplazar el mapa o cambiar el zoom, tu navegador puede cargar más imágenes del Instituto Geográfico Nacional.'
    },
    mapLink: 'Abrir la academia en Google Maps', routes: ['Aeropuerto de Palma → Unity', 'Unity → casco antiguo de Palma', 'Unity → Platja de Palma'], minute: 'min',
    travelNote: 'Tiempos aproximados en coche. Selecciona un trayecto para ver la ruta actual.',
    airport: 'Desde el aeropuerto', airportText: 'Desde el aeropuerto de Palma (PMI), dirígete al Camí de Muntanya 293. La ruta termina en la academia. Para visitar el casco antiguo, la ruta al centro te lleva al aparcamiento del Parc de la Mar, junto a la catedral.',
    stay: 'Dónde puede alojarse tu familia', stayText: 'En la Platja de Palma tendrás la playa y el paseo marítimo a mano y un trayecto corto hasta el entrenamiento. Si prefieres recorrer a pie las calles de Palma al atardecer, elige el casco antiguo. Ambas zonas también son cómodas para una visita breve durante tu semana de tenis.',
    beachStay: 'Alojamientos en la Platja de Palma', cityStay: 'Alojamientos en el casco antiguo',
    credit: 'Créditos fotográficos', crop: 'Las fotos de la playa y la ciudad se recortan según el tamaño de la pantalla. Las dos fotografías y sus recortes comparten la misma licencia.'
  },
  ar: {
    title: 'التنس في مايوركا حتى في الشتاء',
    intro: 'في ظهيرة معتدلة من يناير في بالما، يمكنك التدرّب على الإرسال ولعب مباراة كاملة على الملاعب الترابية الحمراء. يمنحك مناخ مايوركا المتوسطي فرصًا للتدرّب في الهواء الطلق على مدار السنة.',
    climateTitle: 'يناير في بالما', highLabel: 'متوسط درجة الحرارة العظمى اليومية', sunshineLabel: 'ساعة سطوع شمس خلال الشهر',
    climateSource: 'وكالة الأرصاد الإسبانية AEMET · مطار بالما · متوسطات ١٩٨١–٢٠١٠',
    courtTitle: 'لعبك على الملاعب الترابية', courtText: 'تتدرّب مع مدرّبك على توقّع ارتداد الكرة وترك المسافة المناسبة لتنفيذ الضربة. وفي النقطة التالية تكتشف كم يمكنك أن تسبق الكرة إلى مكانها.',
    beachTitle: 'الإعداد البدني على الشاطئ', beachLink: 'كيف تتدرّب على الشاطئ',
    beachText: 'تُقام بعض الحصص على الشاطئ. تنطلق عند إشارة مدرّبك، ثم تغيّر اتجاهك على الرمل الناعم وتلتقط الكرة. هكذا تتدرّب على سرعة الاستجابة وتناسق الحركة.',
    familyTitle: 'وقت مع عائلتك', familyText: 'تقع الأكاديمية على مسافة قصيرة بالسيارة من المطار. بعد التدريب يمكنكم التمشّي معًا على شاطئ بالما أو قضاء المساء في أزقّة البلدة القديمة حول كاتدرائية لا سيو.',
    captions: ['على ملعب يونيتي الترابي', 'شاطئ سآرينال', 'كاتدرائية لا سيو في بالما'],
    photoAlt: ['منظر للخليج وممشى الشاطئ في سآرينال.', 'أضواء كاتدرائية لا سيو في بالما تنعكس على الماء ليلًا.'],
    book: 'استفسر عن أسبوع تدريبي', arrival: 'الوصول والإقامة', location: 'التنقّل في بالما',
    mapAlt: 'خريطة شوارع بالما ومواقع الأكاديمية والمطار والبلدة القديمة وشاطئ بالما.',
    map: {
      zoomIn: 'تكبير', zoomOut: 'تصغير', overview: 'عرض جميع المواقع',
      places: {
        academy: ['يونيتي تنس', 'Camí de Muntanya 293, 07199 Palma'],
        airport: ['مطار بالما (PMI)', 'تقع منطقة الاستقبال السريع أمام صالة الوصول مباشرةً.'],
        oldTown: ['بلدة بالما القديمة', 'مدخل موقف بارك دي لا مار بالقرب من كاتدرائية لا سيو.'],
        beach: ['شاطئ بالما', 'يلتقي شارع أكابولكو هنا بممشى الشاطئ.']
      },
      privacy: 'عند تحريك الخريطة أو تغيير مستوى التكبير، قد يحمّل متصفحك صور خرائط إضافية من المعهد الجغرافي الوطني الإسباني.'
    },
    mapLink: 'افتح موقع الأكاديمية في خرائط Google', routes: ['من مطار بالما إلى يونيتي', 'من يونيتي إلى بلدة بالما القديمة', 'من يونيتي إلى شاطئ بالما'], minute: 'دقيقة',
    travelNote: 'مدد تقريبية بالسيارة. اختر أحد المسارات للاطّلاع على الطريق الحالي.',
    airport: 'من المطار', airportText: 'من مطار بالما (PMI) توجّه إلى Camí de Muntanya 293. ينتهي مسار المطار عند الأكاديمية. ولزيارة البلدة القديمة، ينتهي مسار وسط المدينة عند موقف سيارات بارك دي لا مار بجوار الكاتدرائية.',
    stay: 'أين تقيم عائلتك؟', stayText: 'إذا أقمت قرب شاطئ بالما، يكون الشاطئ وممشاه على مقربة منك ويكون الطريق إلى التدريب قصيرًا. أمّا إذا أحببت استكشاف أزقّة بالما سيرًا في المساء، فالبلدة القديمة خيار مناسب. والمنطقتان ملائمتان أيضًا لزيارة عائلية قصيرة خلال أسبوع التدريب.',
    beachStay: 'أماكن إقامة قرب شاطئ بالما', cityStay: 'أماكن إقامة في بلدة بالما القديمة',
    credit: 'حقوق الصور', crop: 'تُقتصّ صورتا الشاطئ والمدينة بحسب أبعاد الشاشة. وتخضع الصورتان والنسخ المقتصّة منهما للترخيص نفسه.'
  },
  ru: {
    title: 'Теннис на Майорке даже зимой',
    intro: 'Тёплым январским днём в Пальме можно отработать подачу и сыграть целый матч на красном грунте. Средиземноморский климат Майорки позволяет тренироваться на открытых кортах в любое время года.',
    climateTitle: 'Январь в Пальме', highLabel: 'Средний дневной максимум', sunshineLabel: 'Часы солнечного сияния за месяц',
    climateSource: 'AEMET · Аэропорт Пальмы · Средние за 1981–2010 гг.',
    courtTitle: 'Твоя игра на грунте', courtText: 'Вместе с тренером ты учишься читать отскок и выбирать расстояние до мяча. В следующем розыгрыше проверяешь, насколько рано успеваешь занять позицию для удара.',
    beachTitle: 'Физподготовка на пляже', beachLink: 'Как проходят занятия на пляже',
    beachText: 'Некоторые занятия проходят у моря. По сигналу тренера ты делаешь рывок, меняешь направление на мягком песке и ловишь мяч. Так ты отрабатываешь реакцию и координацию.',
    familyTitle: 'Время с семьёй', familyText: 'От аэропорта до академии недалеко на машине. После тренировки можно вместе прогуляться по пляжу Плайя-де-Пальма или провести вечер в старом городе, на улочках вокруг собора Ла-Сеу.',
    captions: ['На грунтовом корте Unity', 'Пляж в С’Аренале', 'Собор Ла-Сеу в Пальме'],
    photoAlt: ['Вид на бухту и приморскую набережную С’Ареналя.', 'Вечерние огни собора Ла-Сеу в Пальме отражаются в воде.'],
    book: 'Оставить заявку на неделю тренировок', arrival: 'Как добраться и где остановиться', location: 'Маршруты по Пальме',
    mapAlt: 'Карта улиц Пальмы с академией, аэропортом, старым городом и пляжем Плайя-де-Пальма.',
    map: {
      zoomIn: 'Приблизить', zoomOut: 'Отдалить', overview: 'Показать все места',
      places: {
        academy: ['Unity Tennis', 'Camí de Muntanya 293, 07199 Palma'],
        airport: ['Аэропорт Пальмы (PMI)', 'Зона быстрой посадки в автомобиль находится у выхода из зала прилёта.'],
        oldTown: ['Старый город Пальмы', 'Въезд на парковку Parc de la Mar рядом с собором Ла-Сеу.'],
        beach: ['Плайя-де-Пальма', 'Здесь улица Каррер-д’Акапулько выходит на набережную пляжа.']
      },
      privacy: 'При перемещении карты или изменении масштаба браузер может загружать дополнительные карты с сервера Национального географического института Испании.'
    },
    mapLink: 'Открыть академию в Google Картах', routes: ['Аэропорт Пальмы → Unity', 'Unity → старый город Пальмы', 'Unity → Плайя-де-Пальма'], minute: 'мин',
    travelNote: 'Ориентировочное время в пути на автомобиле. Выбери направление, чтобы открыть актуальный маршрут.',
    airport: 'Из аэропорта', airportText: 'Из аэропорта Пальмы (PMI) направляйся по адресу Camí de Muntanya 293. Маршрут приведёт прямо к академии. Чтобы посетить старый город, выбери городской маршрут до парковки Парк-де-ла-Мар у собора.',
    stay: 'Где остановиться семье', stayText: 'У пляжа Плайя-де-Пальма рядом море и набережная, а дорога до тренировки короткая. Если хочется вечером гулять по улочкам Пальмы пешком, выбирай старый город. Оба района подойдут и для короткого визита во время твоей тренировочной недели.',
    beachStay: 'Жильё у пляжа Плайя-де-Пальма', cityStay: 'Жильё в старом городе Пальмы',
    credit: 'Авторы фотографий', crop: 'Фотографии пляжа и города кадрируются в зависимости от размера экрана. Обе фотографии и их кадрированные версии доступны по одной лицензии.'
  }
};
