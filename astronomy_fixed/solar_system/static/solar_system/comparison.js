(function () {
  const language = (document.documentElement.lang || 'ru').toLowerCase().split('-')[0];
  const locale = language === 'en' ? 'en' : 'ru';
  const catalogUrl = document.body.dataset.planetCatalog;
  const picker = document.getElementById('planet-picker');
  const grid = document.getElementById('comparison-grid');

  const text = {
    ru: {
      compareEyebrow: 'СРАВНЕНИЕ НЕБЕСНЫХ ТЕЛ',
      compareTitle: 'Планетарная матрица',
      compareIntro: 'Выберите до четырёх планет и сравните физические параметры по единому источнику данных NASA/NSSDC.',
      diameter: 'Диаметр',
      mass: 'Масса',
      density: 'Плотность',
      gravity: 'Гравитация',
      rotation: 'Сидерический день',
      tilt: 'Наклон оси',
      year: 'Орбитальный период',
      distance: 'Среднее расстояние',
      moons: 'Известные спутники',
      temperature: 'Температура',
      source: 'Источник'
    },
    en: {
      compareEyebrow: 'CELESTIAL-BODY COMPARISON',
      compareTitle: 'Planetary matrix',
      compareIntro: 'Select up to four planets and compare physical parameters using the same NASA/NSSDC source data.',
      diameter: 'Diameter',
      mass: 'Mass',
      density: 'Density',
      gravity: 'Gravity',
      rotation: 'Sidereal day',
      tilt: 'Axial tilt',
      year: 'Orbital period',
      distance: 'Mean distance',
      moons: 'Known moons',
      temperature: 'Temperature',
      source: 'Source'
    }
  }[locale];

  document.title = locale === 'en' ? 'SOLARIS.nur — Planet Comparison' : 'SOLARIS.nur — Сравнение планет';
  document.querySelectorAll('[data-i18n]').forEach((element) => {
    const key = element.dataset.i18n;
    if (text[key]) element.textContent = text[key];
  });

  async function load() {
    const response = await fetch(catalogUrl);
    if (!response.ok) throw new Error('Planet catalog could not be loaded');
    return response.json();
  }

  function formatNumber(value, options = {}) {
    return new Intl.NumberFormat(locale === 'ru' ? 'ru-RU' : 'en-US', options).format(value);
  }

  function renderPlanets(planets) {
    const selected = new Set(['earth', 'mars', 'jupiter']);
    picker.replaceChildren();
    planets.forEach((planet) => {
      const label = document.createElement('label');
      label.className = 'planet-chip';
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.value = planet.id;
      checkbox.checked = selected.has(planet.id);
      checkbox.addEventListener('change', () => {
        if (checkbox.checked && picker.querySelectorAll('input:checked').length > 4) {
          checkbox.checked = false;
          return;
        }
        selected[checkbox.checked ? 'add' : 'delete'](planet.id);
        label.classList.toggle('is-selected', checkbox.checked);
        renderCards(planets);
      });
      const name = document.createElement('span');
      name.textContent = planet.names[locale];
      label.append(checkbox, name);
      label.classList.toggle('is-selected', checkbox.checked);
      picker.appendChild(label);
    });
    renderCards(planets);
  }

  function renderCards(planets) {
    const checked = new Set([...picker.querySelectorAll('input:checked')].map((input) => input.value));
    grid.replaceChildren();
    planets.filter((planet) => checked.has(planet.id)).forEach((planet) => {
      const card = document.createElement('article');
      card.className = 'planet-card';
      card.innerHTML = `
        <h2>${planet.names[locale]}</h2>
        <dl>
          <div><dt>${text.diameter}</dt><dd>${formatNumber(planet.diameter_km)} km</dd></div>
          <div><dt>${text.mass}</dt><dd>${formatNumber(planet.mass_24kg)} × 10²⁴ kg</dd></div>
          <div><dt>${text.density}</dt><dd>${formatNumber(planet.density_kgm3)} kg/m³</dd></div>
          <div><dt>${text.gravity}</dt><dd>${formatNumber(planet.gravity_ms2)} m/s²</dd></div>
          <div><dt>${text.rotation}</dt><dd>${formatNumber(Math.abs(planet.rotation_hours), { maximumFractionDigits: 3 })} h${planet.rotation_hours < 0 ? ' · retrograde' : ''}</dd></div>
          <div><dt>${text.tilt}</dt><dd>${formatNumber(planet.axial_tilt_deg)}°</dd></div>
          <div><dt>${text.year}</dt><dd>${formatNumber(planet.orbital_period_days)} d</dd></div>
          <div><dt>${text.distance}</dt><dd>${formatNumber(planet.distance_au, { maximumFractionDigits: 4 })} AU</dd></div>
          <div><dt>${text.moons}</dt><dd>${formatNumber(planet.moons_known)}</dd></div>
          <div><dt>${text.temperature}</dt><dd>${planet.temperature[locale]}</dd></div>
        </dl>
        <a class="source-link" href="${planet.source.url}" target="_blank" rel="noopener noreferrer">${text.source}: ${planet.source.name}</a>`;
      grid.appendChild(card);
    });
  }

  load().then(renderPlanets).catch((error) => {
    grid.textContent = error.message;
  });
})();
