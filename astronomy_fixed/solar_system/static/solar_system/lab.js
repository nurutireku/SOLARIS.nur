(function () {
  const language = (document.documentElement.lang || 'ru').toLowerCase().split('-')[0];
  const locale = language === 'en' ? 'en' : 'ru';
  const catalogUrl = document.body.dataset.planetCatalog;
  const text = {
    ru: {
      labEyebrow: 'ИНТЕРАКТИВНАЯ НАУЧНАЯ ЛАБОРАТОРИЯ',
      labTitle: 'Измеряйте космические процессы',
      labIntro: 'Параметрические расчёты на основе стандартных ньютоновских и кеплеровских формул.',
      keplerTitle: 'Орбитальный период Кеплера',
      semiMajor: 'Большая полуось',
      periodResult: 'Расчётный период',
      gravityTitle: 'Вес на планете',
      bodyMass: 'Масса объекта',
      planetLabel: 'Планета',
      weightResult: 'Вес объекта',
      tiltTitle: 'Наклон оси и полярное освещение',
      axialTilt: 'Наклон оси',
      latitude: 'Широта наблюдателя',
      polarDay: 'Максимальная высота Солнца',
      explorer: '3D Исследователь',
      comparison: 'Сравнение',
      lab: 'Лаборатория',
      days: 'дней',
      years: 'лет'
    },
    en: {
      labEyebrow: 'INTERACTIVE SCIENCE LAB',
      labTitle: 'Measure celestial processes',
      labIntro: 'Parametric calculations based on standard Newtonian and Keplerian formulas.',
      keplerTitle: 'Keplerian orbital period',
      semiMajor: 'Semi-major axis',
      periodResult: 'Calculated period',
      gravityTitle: 'Weight on a planet',
      bodyMass: 'Object mass',
      planetLabel: 'Planet',
      weightResult: 'Object weight',
      tiltTitle: 'Axial tilt and polar illumination',
      axialTilt: 'Axial tilt',
      latitude: 'Observer latitude',
      polarDay: 'Maximum solar altitude',
      explorer: '3D Explorer',
      comparison: 'Comparison',
      lab: 'Science Lab',
      days: 'days',
      years: 'years'
    }
  }[locale];

  document.title = locale === 'en' ? 'SOLARIS.nur — Science Lab' : 'SOLARIS.nur — Научная лаборатория';
  document.querySelectorAll('[data-i18n]').forEach((element) => {
    if (text[element.dataset.i18n]) element.textContent = text[element.dataset.i18n];
  });

  const semiMajor = document.getElementById('semi-major');
  const semiMajorOutput = document.getElementById('semi-major-output');
  const periodResult = document.getElementById('period-result');
  const bodyMass = document.getElementById('body-mass');
  const bodyMassOutput = document.getElementById('body-mass-output');
  const planetSelect = document.getElementById('gravity-planet');
  const weightResult = document.getElementById('weight-result');
  const tilt = document.getElementById('axial-tilt');
  const tiltOutput = document.getElementById('axial-tilt-output');
  const latitude = document.getElementById('latitude');
  const latitudeOutput = document.getElementById('latitude-output');
  const maxSolarHeight = document.getElementById('max-solar-height');

  function format(value, digits = 2) {
    return new Intl.NumberFormat(locale === 'ru' ? 'ru-RU' : 'en-US', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits
    }).format(value);
  }

  function updateKepler() {
    const au = Number(semiMajor.value);
    const years = au ** 1.5;
    const days = years * 365.256;
    semiMajorOutput.textContent = `${format(au, 3)} AU`;
    periodResult.textContent = `${format(days, 2)} ${text.days} · ${format(years, 3)} ${text.years}`;
  }

  let planets = [];
  async function loadPlanets() {
    const response = await fetch(catalogUrl);
    if (!response.ok) return;
    planets = await response.json();
    planetSelect.replaceChildren();
    planets.forEach((planet) => {
      const option = document.createElement('option');
      option.value = planet.id;
      option.textContent = planet.names[locale];
      planetSelect.appendChild(option);
    });
    planetSelect.value = 'earth';
    updateWeight();
  }

  function updateWeight() {
    const kg = Number(bodyMass.value);
    const planet = planets.find((item) => item.id === planetSelect.value);
    bodyMassOutput.textContent = `${format(kg, 0)} kg`;
    if (!planet) return;
    weightResult.textContent = `${format(kg * planet.gravity_ms2, 1)} N`;
  }

  function updateTilt() {
    const axialDegrees = Number(tilt.value);
    const latDegrees = Number(latitude.value);
    tiltOutput.textContent = `${format(axialDegrees, 2)}°`;
    latitudeOutput.textContent = `${format(latDegrees, 0)}°`;

    const axial = axialDegrees * Math.PI / 180;
    const lat = latDegrees * Math.PI / 180;
    const declination = Math.sin(axial);
    const noonAltitude = 90 - (latDegrees - Math.asin(declination) * 180 / Math.PI);
    maxSolarHeight.textContent = `${format(Math.max(-90, Math.min(90, noonAltitude)), 2)}°`;
  }

  semiMajor.addEventListener('input', updateKepler);
  bodyMass.addEventListener('input', updateWeight);
  planetSelect.addEventListener('change', updateWeight);
  tilt.addEventListener('input', updateTilt);
  latitude.addEventListener('input', updateTilt);

  updateKepler();
  updateTilt();
  loadPlanets();
})();
