(function () {
  const dictionaries = {
    ru: {
      metaTitle: 'SOLARIS.nur — 3D Солнечная система',
      metaDescription: 'SOLARIS.nur — интерактивная научная 3D-платформа о Солнечной системе: прошлое, настоящее, будущее, планеты и 454 записи орбит спутников NASA/JPL.',
      brandAria: 'SOLARIS.nur — на главную',
      tagline: 'ОТ НАЧАЛА · ЧЕРЕЗ НАСТОЯЩЕЕ · В БУДУЩЕЕ',
      encyclopedia: 'Энциклопедия',
      platform: '3D-ПЛАТФОРМА',
      sceneAria: 'Трёхмерная модель Солнечной системы. Перетаскивайте для вращения, используйте колесо мыши для масштаба.',
      heliocentric: 'ГЕЛИОЦЕНТРИЧЕСКАЯ МОДЕЛЬ',
      today: 'Сегодня',
      cameraTop: 'Сверху',
      cameraSide: 'Сбоку',
      cameraAngle: 'Под углом',
      cameraReset: 'Сброс',
      cameraAria: 'Ракурсы камеры',
      quickJumpAria: 'Быстрый выбор небесных тел',
      timelineAria: 'Путешествие во времени по эпохам Солнечной системы',
      sceneHint: 'Перетаскивание — вращение · колесо — масштаб · клик по объекту или подписи — фокус',
      inspectEyebrow: 'ИССЛЕДУЙТЕ СИСТЕМУ',
      solarSystem: 'Солнечная система',
      solarSystemIntro: 'Выберите Солнце, планету или спутник в 3D-сцене либо на панели быстрого перехода, чтобы изучить орбиту, внутреннее строение, историю и миссии. В каталоге 454 записи орбит спутников.',
      modelLimit: 'Орбиты планет (1930–2030) вычисляются офлайн по приближённым элементам NASA/JPL. Масштабы небесных тел увеличены для наглядности; подтверждённые измерения отделены от моделей прошлого и будущего.',
      sources: 'Источники',
      timeOrbits: 'ВРЕМЯ И ОРБИТЫ (1930–2030)',
      play: 'Пуск',
      pause: 'Пауза',
      dayPerSecond: 'д / сек',
      yearPerSecond: 'год / сек',
      todayShort: 'Сегодня',
      dateAria: 'Дата наблюдения',
      timeHelp: 'Средние элементы JPL, приближённый расчёт · 1930–2030. Не эфемерида для навигации.',
      scaleLayers: 'МАСШТАБ И СЛОИ СЦЕНЫ',
      planetSize: 'Увеличение размеров тел',
      scaleHelp: 'Расстояния между орбитами сохраняются; тела увеличены:',
      orbits: 'Орбиты',
      belts: 'Пояса астероидов',
      constellations: 'Созвездия',
      labels: 'Подписи',
      satellites: 'СПУТНИКИ (454 ЗАПИСИ КАТАЛОГА)',
      satellitesHelp: 'Показываются все записи NASA/JPL для выбранной планеты (снимок 7 октября 2026). Далёкие орбиты сжаты логарифмически.',
      satellitesHidden: 'Спутники скрыты.',
      close: 'Закрыть',
      encyclopediaEyebrow: 'НАУЧНАЯ ЭНЦИКЛОПЕДИЯ SOLARIS.nur',
      encyclopediaTitle: 'От зарождения системы к далёкому будущему',
      sun: 'Солнце',
      sunType: 'звезда · жёлтый карлик (G2V)',
      mercury: 'Меркурий',
      venus: 'Венера',
      earth: 'Земля',
      mars: 'Марс',
      jupiter: 'Юпитер',
      saturn: 'Сатурн',
      uranus: 'Уран',
      neptune: 'Нептун',
      rockPlanet: 'каменистая планета',
      gasGiant: 'газовый гигант',
      iceGiant: 'ледяный гигант',
      specs: 'Данные',
      story: 'История и миссии',
      moons: 'Спутники',
      moonSearch: 'Поиск спутника по названию...',
      all: 'Все',
      major: 'Крупные',
      regular: 'Регулярные',
      irregular: 'Нерегулярные',
      comparison: 'Сравнение',
      ai: 'SOLARIS AI',
      lab: 'Лаборатория',
      loadingSatellites: 'Загружаем каталог спутников…',
      satellitesShown: 'Показано',
      physicalDataFor: 'физические данные для',
      satelliteLoadError: 'Ошибка загрузки спутников'
    },
    en: {
      metaTitle: 'SOLARIS.nur — 3D Solar System',
      metaDescription: 'SOLARIS.nur — an interactive scientific 3D platform for the Solar System: past, present, future, planets, and 454 NASA/JPL satellite-orbit records.',
      brandAria: 'SOLARIS.nur — home',
      tagline: 'FROM ORIGIN · THROUGH THE PRESENT · INTO THE FUTURE',
      encyclopedia: 'Encyclopedia',
      platform: '3D PLATFORM',
      sceneAria: 'Three-dimensional model of the Solar System. Drag to rotate and use the mouse wheel to zoom.',
      heliocentric: 'HELIOCENTRIC MODEL',
      today: 'Today',
      cameraTop: 'Top',
      cameraSide: 'Side',
      cameraAngle: 'Angle',
      cameraReset: 'Reset',
      cameraAria: 'Camera presets',
      quickJumpAria: 'Quick object selection',
      timelineAria: 'Solar System epoch timeline',
      sceneHint: 'Drag — rotate · wheel — zoom · click an object or label — focus',
      inspectEyebrow: 'EXPLORE THE SYSTEM',
      solarSystem: 'Solar System',
      solarSystemIntro: 'Select the Sun, a planet, or a moon in the 3D scene or in the quick navigation to explore its orbit, interior, history, and missions. The catalog contains 454 satellite-orbit records.',
      modelLimit: 'Planetary orbits for 1930–2030 are calculated offline from approximate NASA/JPL elements. Celestial bodies are enlarged for clarity; confirmed measurements are separated from past and future models.',
      sources: 'Sources',
      timeOrbits: 'TIME AND ORBITS (1930–2030)',
      play: 'Play',
      pause: 'Pause',
      dayPerSecond: 'd / sec',
      yearPerSecond: 'yr / sec',
      todayShort: 'Today',
      dateAria: 'Observation date',
      timeHelp: 'JPL mean elements and approximate calculations · 1930–2030. Not an ephemeris for navigation.',
      scaleLayers: 'SCALE AND SCENE LAYERS',
      planetSize: 'Celestial-body enlargement',
      scaleHelp: 'Orbital distances are preserved; bodies are enlarged:',
      orbits: 'Orbits',
      belts: 'Asteroid belts',
      constellations: 'Constellations',
      labels: 'Labels',
      satellites: 'SATELLITES (454 CATALOG RECORDS)',
      satellitesHelp: 'All NASA/JPL records for the selected planet are shown (snapshot of October 7, 2026). Distances of distant orbits are logarithmically compressed.',
      satellitesHidden: 'Satellites hidden.',
      close: 'Close',
      encyclopediaEyebrow: 'SOLARIS.nur SCIENTIFIC ENCYCLOPEDIA',
      encyclopediaTitle: 'From system formation to the distant future',
      sun: 'Sun',
      sunType: 'star · yellow dwarf (G2V)',
      mercury: 'Mercury',
      venus: 'Venus',
      earth: 'Earth',
      mars: 'Mars',
      jupiter: 'Jupiter',
      saturn: 'Saturn',
      uranus: 'Uranus',
      neptune: 'Neptune',
      rockPlanet: 'terrestrial planet',
      gasGiant: 'gas giant',
      iceGiant: 'ice giant',
      specs: 'Data',
      story: 'History and missions',
      moons: 'Moons',
      moonSearch: 'Search a moon by name...',
      all: 'All',
      major: 'Major',
      regular: 'Regular',
      irregular: 'Irregular',
      comparison: 'Comparison',
      ai: 'SOLARIS AI',
      lab: 'Science Lab',
      loadingSatellites: 'Loading the satellite catalog…',
      satellitesShown: 'Shown',
      physicalDataFor: 'physical data for',
      satelliteLoadError: 'Satellite catalog load error'
    }
  };

  const language = (document.documentElement.lang || 'ru').toLowerCase().split('-')[0];
  const locale = dictionaries[language] ? language : 'ru';
  const active = dictionaries[locale];

  function t(key) {
    return active[key] ?? dictionaries.ru[key] ?? key;
  }

  function apply() {
    document.title = t('metaTitle');
    const description = document.querySelector('meta[name="description"]');
    if (description) description.setAttribute('content', t('metaDescription'));

    document.querySelectorAll('[data-i18n]').forEach((element) => {
      element.textContent = t(element.dataset.i18n);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((element) => {
      element.setAttribute('placeholder', t(element.dataset.i18nPlaceholder));
    });
    document.querySelectorAll('[data-i18n-aria]').forEach((element) => {
      element.setAttribute('aria-label', t(element.dataset.i18nAria));
    });

    const sourceLinks = document.querySelector('.fact-sources');
    if (sourceLinks) {
      sourceLinks.dataset.sourceLinksApplied = locale;
    }
  }

  window.SolarI18n = Object.freeze({
    language: locale,
    t,
    apply
  });
  apply();
})();
