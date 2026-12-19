(() => {
  const t = window.SolarI18n?.t || ((key) => key);
  const J2000_JULIAN_DAY = 2451545;
  const MILLISECONDS_PER_DAY = 86400000;
  const KILOMETERS_PER_AU = 149597870.7;
  const OBLIQUITY_J2000_DEG = 23.4392911;
  const BASE_AU_METERS = 322;
  const REAL_SIZE_SCALE = 464233000;

  // IAU J2000 North Pole (RA, Dec in degrees)
  const PLANET_POLES = {
    mercury: [281.01, 61.45],
    venus: [272.76, 67.16],
    earth: [0, 90],
    mars: [317.68, 52.89],
    jupiter: [268.06, 64.50],
    saturn: [40.59, 83.54],
    uranus: [257.31, -15.18],
    neptune: [299.36, 43.46]
  };

  // Polar flattening (1 - b/a) from NASA/NSSDC Planetary Fact Sheet
  const PLANET_FLATTENING = {
    mercury: 0.000,
    venus: 0.000,
    earth: 0.00335,
    mars: 0.00589,
    jupiter: 0.06487,
    saturn: 0.09796,
    uranus: 0.02293,
    neptune: 0.01708
  };

  const SUN_DATA = {
    id: 'sun',
    name: t('sun'),
    latinName: 'Sol',
    type: t('sunType'),
    color: '#E6A45B',
    diameterKm: 1392700,
    massKg: '1,9885 × 10³⁰ кг (99,86% массы системы)',
    meanDensity: '1 408 кг/м³ (в среднем)',
    gravity: '274,0 м/с² (на фотосфере)',
    temperature: '5 500 °C (фотосфера) · ~15 млн °C (ядро)',
    rotation: 'Дифференциальное: ~25,05 сут на экваторе, ~34,4 сут у полюсов',
    age: 'Около 4,603 млрд лет',
    composition: '73,46% H, 24,85% He, ~1,69% тяжёлых элементов (по массе)',
    luminosity: '3,828 × 10²⁶ Вт',
    history: 'Сформировалось около 4,6 млрд лет назад при гравитационном коллапсе фрагмента гигантского молекулярного облака. Перешло на главную последовательность после запуска термоядерного синтеза водорода в гелий в ядре.',
    future: 'Светимость растёт примерно на 10% каждый миллиард лет. Примерно через 5 млрд лет водород в ядре иссякнет, Солнце превратится в красного гиганта (поглотив Меркурий, Венеру и, вероятно, Землю), а затем сбросит внешние оболочки в планетарную туманность и станет белым карликом.',
    sources: [
      { label: 'NASA — Sun Facts', url: 'https://science.nasa.gov/sun/facts/' },
      { label: 'NASA / NSSDC Sun Fact Sheet', url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html' }
    ]
  };

  const PLANETS = [
    {
      id: 'mercury',
      name: t('mercury'),
      type: t('rockPlanet'),
      color: '#A59B8C',
      diameterKm: 4879.4,
      mass24Kg: 0.330,
      densityKgM3: 5429,
      rotationHours: 1407.6,
      axialTiltDeg: 0.034,
      orbitalPeriodDays: 88.0,
      moonsKnown: 0,
      temperature: '167 °C в среднем (−180 °C ночью, +430 °C днём)',
      atmosphere: 'Разреженная экзосфера: O₂, Na, H₂, He, K',
      gravity: '3,7 м/с²',
      interior: 'Массивное железное ядро (~85% радиуса планеты), тонкая силикатная мантия и кора с древними кратерами (бассейн Калорис).',
      missions: 'Mariner 10 (1974–1975), MESSENGER (2011–2015), BepiColombo (ESA/JAXA, в пути / выход на орбиту в 2026).',
      history: 'Сформировался близко к протосолнцу; возможно, потерял часть внешней силикатной оболочки в гигантском столкновении или под действием солнечного ветра.',
      future: 'Через ~5 млрд лет будет поглощён расширяющейся оболочкой красного гиганта Солнца.',
      elements: {
        a: [0.38709927, 0.00000037],
        e: [0.20563593, 0.00001906],
        i: [7.00497902, -0.00594749],
        l: [252.2503235, 149472.67411175],
        peri: [77.45779628, 0.16047689],
        node: [48.33076593, -0.12534081]
      }
    },
    {
      id: 'venus',
      name: t('venus'),
      type: t('rockPlanet'),
      color: '#DDB67B',
      diameterKm: 12103.6,
      mass24Kg: 4.87,
      densityKgM3: 5243,
      rotationHours: -5832.5,
      axialTiltDeg: 177.36,
      orbitalPeriodDays: 224.7,
      moonsKnown: 0,
      temperature: '464 °C у поверхности (парниковый эффект)',
      atmosphere: '96,5% CO₂, ~3,5% N₂; плотные облака H₂SO₄ (~92 бар у поверхности)',
      gravity: '8,9 м/с²',
      interior: 'Железное ядро, каменистая мантия и вулканическая базальтовая кора (горы Максвелла, обширные лавовые равнины).',
      missions: 'Серия «Венера» (1961–1984), Magellan (1990–1994), Venus Express (ESA, 2006–2014), Akatsuki (JAXA); планируются DAVINCI, VERITAS, EnVision.',
      history: 'Вероятно, в ранней истории могла иметь умеренный климат и воду, но рост солнечной светимости запустил неуправляемый парниковый эффект.',
      future: 'По мере расширения Солнца к стадии красного гиганта Венера будет поглощена его внешней атмосферой.',
      elements: {
        a: [0.72333566, 0.0000039],
        e: [0.00677672, -0.00004107],
        i: [3.39467605, -0.0007889],
        l: [181.9790995, 58517.81538729],
        peri: [131.60246718, 0.00268329],
        node: [76.67984255, -0.27769418]
      }
    },
    {
      id: 'earth',
      name: t('earth'),
      type: t('rockPlanet'),
      color: '#4E94D4',
      diameterKm: 12742,
      mass24Kg: 5.97,
      densityKgM3: 5514,
      rotationHours: 23.934,
      axialTiltDeg: 23.439,
      orbitalPeriodDays: 365.256,
      moonsKnown: 1,
      temperature: '15 °C в среднем (от −89 °C до +56 °C)',
      atmosphere: '78% N₂, 21% O₂, 0,93% Ar, водяной пар и CO₂',
      gravity: '9,8 м/с²',
      interior: 'Твёрдое внутреннее и жидкое внешнее Fe-Ni ядро (генерирует магнитосферу), силикатная мантия, тектонические плиты и гидросфера (~71% поверхности).',
      missions: 'Тысячи орбитальных обсерваторий наблюдения Земли (Landsat, Copernicus/Sentinel, Terra, Aqua, GRACE, SWOT).',
      history: 'Сформировалась ~4,54 млрд лет назад; столкновение с протопланетой Тейей (~4,5 млрд лет назад) породило Луну. Океаны и жизнь возникли более 3,8 млрд лет назад.',
      future: 'Через ~1–1,5 млрд лет рост светимости Солнца на 10–15% приведёт к испарению океанов (влажный парниковый эффект); через ~5 млрд лет судьба зависит от потери массы Солнцем.',
      elements: {
        a: [1.00000261, 0.00000562],
        e: [0.01671123, -0.00004392],
        i: [-0.00001531, -0.01294668],
        l: [100.46457166, 35999.37244981],
        peri: [102.93768193, 0.32327364],
        node: [0, 0]
      }
    },
    {
      id: 'mars',
      name: t('mars'),
      type: t('rockPlanet'),
      color: '#D26B48',
      diameterKm: 6779,
      mass24Kg: 0.642,
      densityKgM3: 3934,
      rotationHours: 24.623,
      axialTiltDeg: 25.19,
      orbitalPeriodDays: 687.0,
      moonsKnown: 2,
      temperature: '−65 °C в среднем (от −140 °C до +20 °C)',
      atmosphere: 'Разреженная (~6 мбар): 95,3% CO₂, 2,6% N₂, 1,9% Ar',
      gravity: '3,7 м/с²',
      interior: 'Жидкое ядро с лёгкими примесями, базальтовая кора (вулкан Олимп высотой ~21,9 км, каньон Долины Маринер ~4 000 км, полярные шапки H₂O/CO₂).',
      missions: 'Viking, Mars Express (ESA), MRO, Curiosity, InSight, Perseverance & Ingenuity, Hope, Tianwen-1.',
      history: 'В Нойскую эпоху (~4,1–3,7 млрд лет назад) имел более плотную атмосферу, реки, озёра и активный вулканизм, пока утрата магнитного поля не ускорила потерю атмосферы.',
      future: 'Фобос через ~30–50 млн лет разрушится приливными силами в кольцо или упадёт на Марс. В эпоху красного гиганта Марс сильно разогреется.',
      elements: {
        a: [1.52371034, 0.00001847],
        e: [0.0933941, 0.00007882],
        i: [1.84969142, -0.00813131],
        l: [-4.55343205, 19140.30268499],
        peri: [-23.94362959, 0.44441088],
        node: [49.55953891, -0.29257343]
      }
    },
    {
      id: 'jupiter',
      name: t('jupiter'),
      type: t('gasGiant'),
      color: '#C89566',
      diameterKm: 139820,
      mass24Kg: 1898,
      densityKgM3: 1326,
      rotationHours: 9.925,
      axialTiltDeg: 3.13,
      orbitalPeriodDays: 4331,
      moonsKnown: 95,
      temperature: '−110 °C на уровне облаков (1 бар)',
      atmosphere: '~89,8% H₂, 10,2% He; аммиачные облака, полосы и Большое красное пятно',
      gravity: '23,1 м/с² на уровне 1 бар',
      interior: 'Размытое ядро из тяжёлых элементов, мощный слой жидкого металлического водорода (сильнейшее магнитное поле среди планет) и молекулярная водородно-гелиевая оболочка.',
      missions: 'Pioneer 10/11, Voyager 1/2, Galileo (1995–2003), Juno (с 2016), JUICE (ESA, в пути), Europa Clipper (в пути).',
      history: 'Первая сформировавшаяся планета-гигант (~4,5 млрд лет назад); её гравитационная миграция (модель «Гранд-Так») определила архитектуру внутренней Солнечной системы и пояса астероидов.',
      future: 'Сохранит орбиту и систему галилеевых спутников на миллиарды лет; в фазе красного гиганта Солнца разогреется, а ледяные оболочки Европы и Ганимеда могут временно оттаять.',
      elements: {
        a: [5.202887, -0.00011607],
        e: [0.04838624, -0.00013253],
        i: [1.30439695, -0.00183714],
        l: [34.39644051, 3034.74612775],
        peri: [14.72847983, 0.21252668],
        node: [100.47390909, 0.20469106]
      }
    },
    {
      id: 'saturn',
      name: t('saturn'),
      type: t('gasGiant'),
      color: '#DCC280',
      diameterKm: 116460,
      mass24Kg: 568,
      densityKgM3: 687,
      rotationHours: 10.656,
      axialTiltDeg: 26.73,
      orbitalPeriodDays: 10747,
      moonsKnown: 146,
      temperature: '−140 °C на уровне облаков (1 бар)',
      atmosphere: '~96,3% H₂, 3,25% He; полосы, полярный гексагон, следы CH₄ и NH₃',
      gravity: '9,0 м/с² на уровне 1 бар',
      interior: 'Плотное ядро (~10–20 масс Земли), слой металлического водорода и молекулярный водород. Средняя плотность ниже плотности воды. Самая развитая система колец из водяного льда.',
      missions: 'Pioneer 11, Voyager 1/2, Cassini–Huygens (2004–2017; посадка на Титан), планируемый дрон Dragonfly к Титану.',
      history: 'Сформировался вскоре после Юпитера; кольца, по современным оценкам Cassini, сравнительно молоды (десятки–сотни миллионов лет) и, вероятно, возникли при разрушении ледяного спутника.',
      future: 'Кольца постепенно выпадают на планету («кольцевой дождь») и могут исчезнуть через ~100–300 млн лет. На стадии красного гиганта Титан и Энцелад получат больше солнечного тепла.',
      elements: {
        a: [9.53667594, -0.0012506],
        e: [0.05386179, -0.00050991],
        i: [2.48599187, 0.00193609],
        l: [49.95424423, 1222.49362201],
        peri: [92.59887831, -0.41897216],
        node: [113.66242448, -0.28867794]
      }
    },
    {
      id: 'uranus',
      name: t('uranus'),
      type: t('iceGiant'),
      color: '#7BC4C4',
      diameterKm: 50724,
      mass24Kg: 86.8,
      densityKgM3: 1270,
      rotationHours: -17.24,
      axialTiltDeg: 97.77,
      orbitalPeriodDays: 30589,
      moonsKnown: 28,
      temperature: '−195 °C на уровне облаков (минимум −224 °C)',
      atmosphere: '~82,5% H₂, 15,2% He, 2,3% CH₄ (метан придаёт бирюзовый оттенок)',
      gravity: '8,7 м/с² на уровне 1 бар',
      interior: 'Каменисто-железное ядро и горячая плотная мантия из сверхкритических «льдов» воды, аммиака и метана; 13 узких тёмных колец и экстремальный наклон оси 97,8°.',
      missions: 'Voyager 2 (пролёт в январе 1986 года), наблюдения HST и JWST.',
      history: 'Вероятно, экстремальный наклон оси вращения вызван одним или несколькими столкновениями с протопланетами размером с Землю на заре Солнечной системы.',
      future: 'После потери массы Солнцем на поздних стадиях эволюции орбита Урана расширится почти вдвое.',
      elements: {
        a: [19.18916464, -0.00196176],
        e: [0.04725744, -0.00004397],
        i: [0.77263783, -0.00242939],
        l: [313.23810451, 428.48202785],
        peri: [170.9542763, 0.40805281],
        node: [74.01692503, 0.04240589]
      }
    },
    {
      id: 'neptune',
      name: t('neptune'),
      type: t('iceGiant'),
      color: '#4B74C8',
      diameterKm: 49244,
      mass24Kg: 102,
      densityKgM3: 1638,
      rotationHours: 16.11,
      axialTiltDeg: 28.32,
      orbitalPeriodDays: 59800,
      moonsKnown: 16,
      temperature: '−200 °C на уровне облаков (1 бар)',
      atmosphere: '~80% H₂, 19% He, ~1,5% CH₄; самые быстрые ветры в системе (до 2 100 км/ч)',
      gravity: '11,0 м/с² на уровне 1 бар',
      interior: 'Сильное внутреннее тепловыделение, мантия из ионизированных/сверхкритических льдов H₂O–NH₃–CH₄ и каменистое ядро; тонкие дугообразные кольца (Адамс, Леверье, Галле).',
      missions: 'Voyager 2 (пролёт в августе 1989 года), телескопы Hubble, Keck, JWST.',
      history: 'Согласно модели Ниццы, сформировался ближе к Солнцу и мигрировал наружу, рассеяв пояс Койпера и захватив крупнейший спутник Тритон.',
      future: 'Тритон движется по ретроградной орбите и через ~3,6 млрд лет пересечёт предел Роша Нептуна, образовав мощную систему колец.',
      elements: {
        a: [30.06992276, 0.00026291],
        e: [0.00859048, 0.00005105],
        i: [1.77004347, 0.00035372],
        l: [-55.12002969, 218.45945325],
        peri: [44.96476227, -0.32241464],
        node: [131.78422574, -0.00508664]
      }
    }
  ];

  // Шесть научных эпох для "Путешествия во времени"
  const COSMIC_EPOCHS = [
    {
      id: 'nebula',
      label: '−4,6 млрд лет',
      shortTitle: 'Молекулярное облако',
      title: 'Коллапс солнечной туманности (~4,6 млрд лет назад)',
      badge: 'МОДЕЛЬ ПРОИСХОЖДЕНИЯ',
      isProjection: true,
      sunScale: 2.8,
      sunTemp: 'nebula',
      summary: 'Фрагмент холодного межзвёздного облака из газа и пыли начал сжиматься под действием собственной гравитации (вероятно, после ударной волны от соседней сверхновой). Из-за сохранения углового момента облако расплющилось в вращающийся газопылевой диск вокруг горячего Протосолнца.',
      facts: [
        'Возраст древнейших кальций-алюминиевых включений в метеоритах — 4,567 млрд лет (радиоизотопное датирование).',
        'Температура в центре протозвезды росла до ~15 млн K, подготавливая термоядерный синтез.',
        'Магнитные поля и биполярные джеты уносили избыточный момент импульса.'
      ],
      source: 'NASA Solar System Exploration · Модели образования звёздных систем (ALMA / JWST)'
    },
    {
      id: 'protoplanetary',
      label: '−4,5 млрд лет',
      shortTitle: 'Протопланетный диск',
      title: 'Аккреция планет и Поздняя тяжёлая бомбардировка (~4,5–4,1 млрд лет)',
      badge: 'ГЕОХИМИЯ + МОДЕЛЬ',
      isProjection: true,
      sunScale: 0.92,
      sunTemp: 'young',
      summary: 'За «снеговой линией» конденсировались льды, позволив Юпитеру и Сатурну быстро набрать газовые оболочки. Во внутренней зоне пыль слипалась в планетезимали и протопланеты. Столкновение Земли с Тейей (~4,5 млрд лет назад) сформировало Луну.',
      facts: [
        'Луна образовалась на расстоянии в десятки раз ближе к Земле, чем сегодня.',
        'По модели Ниццы миграция гигантов дестабилизировала пояса астероидов и Койпера.',
        'Молодое Солнце излучало примерно на 25–30% меньше энергии, чем сейчас (парадокс слабого молодого Солнца).'
      ],
      source: 'NASA / Apollo образцы лунного грунта · Модели Grand Tack и Nice'
    },
    {
      id: 'early',
      label: '−3,8 млрд лет',
      shortTitle: 'Ранняя система',
      title: 'Остывание миров и первые океаны (~3,8 млрд лет назад)',
      badge: 'ПОДТВЕРЖДЁННЫЕ СЛЕДЫ',
      isProjection: false,
      sunScale: 0.95,
      sunTemp: 'early',
      summary: 'Земля и Марс остыли достаточно для существования жидкой воды на поверхности. На Земле зародилась ранняя микробная жизнь, а на Марсе формировались русла древних рек и дельты в кратере Езеро и других бассейнах.',
      facts: [
        'Вулканизм на Марсе и Луне формировал обширные базальтовые равнины и лунные моря.',
        'Поздняя интенсивная метеоритная бомбардировка оставила крупнейшие ударные бассейны на Меркурии, Луне и Марсе.',
        'Земные сутки длились около 14–16 часов из-за быстрого вращения.'
      ],
      source: 'NASA Mars Exploration (Perseverance) · Геохронология Земли и Луны'
    },
    {
      id: 'present',
      label: 'Сегодня',
      shortTitle: 'Современная система',
      title: 'Современная Солнечная система (1930–2030)',
      badge: 'ТОЧНЫЕ ЭЛЕМЕНТЫ JPL',
      isProjection: false,
      sunScale: 1.0,
      sunTemp: 'main',
      summary: 'Упорядоченная система из звезды-жёлтого карлика, 4 внутренних каменистых планет, главного пояса астероидов, 4 внешних гигантов, более 450 спутниковых записей каталога и пояса Койпера. Положения планет рассчитываются по элементам NASA/JPL для выбранной даты.',
      facts: [
        'Используются оскулирующие средние элементы NASA/JPL относительно J2000 и эклиптики.',
        'В каталоге — 454 записи средних орбит естественных спутников (снимок NASA/JPL).',
        'Учебная визуализация: расстояния орбит и размеры тел приведены в неедином масштабе для наглядности.'
      ],
      source: 'NASA/JPL Approximate Positions · NASA/NSSDC · JPL Satellites'
    },
    {
      id: 'warming',
      label: '+2 млрд лет',
      shortTitle: 'Рост светимости',
      title: 'Постепенное усиление Солнца (+1–3 млрд лет в будущем)',
      badge: 'АСТРОФИЗИЧЕСКИЙ ПРОГНОЗ',
      isProjection: true,
      sunScale: 1.25,
      sunTemp: 'warm',
      summary: 'По мере накопления гелия в ядре Солнца его плотность и температура растут, увеличивая светимость примерно на 10% каждый миллиард лет. Обитаемая зона смещается наружу: на Земле запустится влажный парниковый эффект с потерей океанов, а Марс станет заметно теплее.',
      facts: [
        'Через ~1,1 млрд лет светимость Солнца превысит современную примерно на 10%.',
        'Ультрафиолет разрушит молекулы воды в верхней атмосфере Земли, и водород уйдёт в космос.',
        'Орбита Фобоса распадётся через ~30–50 млн лет задолго до этой эпохи.'
      ],
      source: 'Модели звёздной эволюции (Schröder & Smith; NASA Exoplanet / Climate models)'
    },
    {
      id: 'red_giant',
      label: '+5 млрд лет',
      shortTitle: 'Красный гигант',
      title: 'Стадия красного гиганта и перестройка орбит (~5–7 млрд лет)',
      badge: 'ПРОГНОЗ ЭВОЛЮЦИИ ЗВЁЗД',
      isProjection: true,
      sunScale: 9.5,
      sunTemp: 'redgiant',
      summary: 'Водород в ядре Солнца иссякнет, ядро сожмётся, а внешняя оболочка расширится в сотни раз, превратив звезду в холодного по поверхности (~3 000 K), но колоссально яркого красного гиганта. Меркурий и Венера будут поглощены; Земля будет либо поглощена, либо раскалена до океана магмы.',
      facts: [
        'Из-за потери ~30–40% солнечной массы ветром орбиты уцелевших внешних планет расширятся.',
        'Ледяные спутники Юпитера (Европа, Ганимед) и Сатурна (Титан, Энцелад) временно перейдут в тёплую зону.',
        'Финал (~7,5–8 млрд лет): сброс планетарной туманности и остывающий углеродно-кислородный белый карлик.'
      ],
      source: 'NASA Science · Schröder & Connon Smith (2008), Distant Future of the Sun and Earth'
    }
  ];

  function normalizeRadians(angle) {
    return ((angle % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  }

  function degreesToRadians(degrees) {
    return degrees * Math.PI / 180;
  }

  function julianDay(dateString) {
    const parsed = Date.parse(`${dateString}T00:00:00Z`);
    if (Number.isNaN(parsed)) return J2000_JULIAN_DAY;
    return parsed / MILLISECONDS_PER_DAY + 2440587.5;
  }

  function elementsAtDate(planet, dateString) {
    const centuries = (julianDay(dateString) - J2000_JULIAN_DAY) / 36525;
    const elements = Object.fromEntries(
      Object.entries(planet.elements).map(([key, [base, rate]]) => [key, base + rate * centuries])
    );
    elements.meanAnomaly = normalizeRadians(degreesToRadians(elements.l - elements.peri));
    elements.omega = degreesToRadians(elements.peri - elements.node);
    elements.inclination = degreesToRadians(elements.i);
    elements.ascendingNode = degreesToRadians(elements.node);
    return elements;
  }

  function solveEccentricAnomaly(meanAnomaly, eccentricity) {
    let eccentricAnomaly = meanAnomaly + eccentricity * Math.sin(meanAnomaly);
    for (let iteration = 0; iteration < 12; iteration += 1) {
      const denom = 1 - eccentricity * Math.cos(eccentricAnomaly);
      if (Math.abs(denom) < 1e-12) break;
      const correction = (eccentricAnomaly - eccentricity * Math.sin(eccentricAnomaly) - meanAnomaly) / denom;
      eccentricAnomaly -= correction;
      if (Math.abs(correction) < 1e-12) break;
    }
    return eccentricAnomaly;
  }

  function positionInEcliptic(elements, meanAnomaly) {
    const eccentricAnomaly = solveEccentricAnomaly(meanAnomaly, elements.e);
    const xOrbit = elements.a * (Math.cos(eccentricAnomaly) - elements.e);
    const yOrbit = elements.a * Math.sqrt(Math.max(0, 1 - elements.e ** 2)) * Math.sin(eccentricAnomaly);
    const { omega, ascendingNode, inclination } = elements;
    const cosOmega = Math.cos(omega);
    const sinOmega = Math.sin(omega);
    const cosNode = Math.cos(ascendingNode);
    const sinNode = Math.sin(ascendingNode);
    const cosInclination = Math.cos(inclination);
    const x = (cosOmega * cosNode - sinOmega * sinNode * cosInclination) * xOrbit + (-sinOmega * cosNode - cosOmega * sinNode * cosInclination) * yOrbit;
    const y = (cosOmega * sinNode + sinOmega * cosNode * cosInclination) * xOrbit + (-sinOmega * sinNode + cosOmega * cosNode * cosInclination) * yOrbit;
    const z = Math.sin(inclination) * (sinOmega * xOrbit + cosOmega * yOrbit);
    return { x, y, z, radiusAU: Math.hypot(xOrbit, yOrbit) };
  }

  function satellitePositionInOrbit(satellite, meanAnomaly) {
    const eccentricAnomaly = solveEccentricAnomaly(meanAnomaly, satellite.eccentricity);
    const xOrbit = satellite.aKm * (Math.cos(eccentricAnomaly) - satellite.eccentricity);
    const yOrbit = satellite.aKm * Math.sqrt(Math.max(0, 1 - satellite.eccentricity ** 2)) * Math.sin(eccentricAnomaly);
    const argument = degreesToRadians(satellite.argumentOfPeriapsis);
    const node = degreesToRadians(satellite.ascendingNode);
    const inclination = degreesToRadians(satellite.inclination);
    const cosArgument = Math.cos(argument);
    const sinArgument = Math.sin(argument);
    const cosNode = Math.cos(node);
    const sinNode = Math.sin(node);
    const cosInclination = Math.cos(inclination);
    const sinInclination = Math.sin(inclination);
    return {
      xKm: (cosNode * cosArgument - sinNode * sinArgument * cosInclination) * xOrbit +
        (-cosNode * sinArgument - sinNode * cosArgument * cosInclination) * yOrbit,
      yKm: (sinNode * cosArgument + cosNode * sinArgument * cosInclination) * xOrbit +
        (-sinNode * sinArgument + cosNode * cosArgument * cosInclination) * yOrbit,
      zKm: sinArgument * sinInclination * xOrbit + cosArgument * sinInclination * yOrbit
    };
  }

  function satellitePositionInEcliptic(satellite, meanAnomaly) {
    const position = satellitePositionInOrbit(satellite, meanAnomaly);
    if (satellite.frame === 'ecliptic') return position;

    const [rightAscension, declination] = PLANET_POLES[satellite.planetId];
    const ra = degreesToRadians(rightAscension);
    const dec = degreesToRadians(declination);
    const obliquity = degreesToRadians(OBLIQUITY_J2000_DEG);
    const equatorialPole = {
      x: Math.cos(dec) * Math.cos(ra),
      y: Math.cos(dec) * Math.sin(ra),
      z: Math.sin(dec)
    };
    const pole = {
      x: equatorialPole.x,
      y: equatorialPole.y * Math.cos(obliquity) + equatorialPole.z * Math.sin(obliquity),
      z: -equatorialPole.y * Math.sin(obliquity) + equatorialPole.z * Math.cos(obliquity)
    };
    const crossX = -pole.y;
    const crossY = pole.x;
    const halfAngle = Math.acos(Math.max(-1, Math.min(1, pole.z))) / 2;
    const crossLength = Math.hypot(crossX, crossY);
    if (crossLength < 1e-12) return position;
    const scale = Math.sin(halfAngle) / crossLength;
    const qx = crossX * scale;
    const qy = crossY * scale;
    const qz = 0;
    const qw = Math.cos(halfAngle);
    const tx = 2 * (qy * position.zKm - qz * position.yKm);
    const ty = 2 * (qz * position.xKm - qx * position.zKm);
    const tz = 2 * (qx * position.yKm - qy * position.xKm);
    return {
      xKm: position.xKm + qw * tx + qy * tz - qz * ty,
      yKm: position.yKm + qw * ty + qz * tx - qx * tz,
      zKm: position.zKm + qw * tz + qx * ty - qy * tx
    };
  }

  function satelliteMeanAnomalyAtDate(satellite, dateString) {
    const daysSinceEpoch = julianDay(dateString) - satellite.epochJulianDay;
    return normalizeRadians(
      degreesToRadians(satellite.meanAnomaly) + 2 * Math.PI * daysSinceEpoch / satellite.periodDays
    );
  }

  function planetRotationRadians(planet, julianDayValue) {
    const daysSinceJ2000 = julianDayValue - J2000_JULIAN_DAY;
    const periodDays = planet.rotationHours / 24;
    return normalizeRadians((2 * Math.PI * daysSinceJ2000) / periodDays);
  }

  window.OrbitMath = Object.freeze({
    BASE_AU_METERS,
    COSMIC_EPOCHS,
    J2000_JULIAN_DAY,
    KILOMETERS_PER_AU,
    MILLISECONDS_PER_DAY,
    OBLIQUITY_J2000_DEG,
    PLANETS,
    PLANET_FLATTENING,
    PLANET_POLES,
    REAL_SIZE_SCALE,
    SUN_DATA,
    degreesToRadians,
    elementsAtDate,
    julianDay,
    normalizeRadians,
    planetRotationRadians,
    positionInEcliptic,
    satelliteMeanAnomalyAtDate,
    satellitePositionInEcliptic,
    satellitePositionInOrbit,
    solveEccentricAnomaly
  });
})();
