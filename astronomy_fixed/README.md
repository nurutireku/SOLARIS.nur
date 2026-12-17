# SOLARIS.nur — Интерактивная научная 3D-платформа Солнечной системы

**ОТ НАЧАЛА · ЧЕРЕЗ НАСТОЯЩЕЕ · В БУДУЩЕЕ**

`SOLARIS.nur` — самостоятельный научно-образовательный веб-проект на Django и Three.js, объединяющий:
- Интерактивную 3D-визуализацию Солнца, 8 планет, пояса астероидов, пояса Койпера и 454 записей орбит естественных спутников;
- Реальные научные карты поверхностей, нормалей, облаков, ночных огней Земли и радиальных систем колец (NASA, JPL, USGS);
- Реальные 3D-модели несферических спутников (Фобос, Деймос, Амальтея, Гиперион, Прометей, Пандора);
- **Путешествие во времени** по 6 космическим эпохам (от коллапса солнечной туманности −4,6 млрд лет до стадии красного гиганта +5 млрд лет);
- Встроенную **Научную энциклопедию** из 7 разделов с разделением подтверждённых измерений и астрофизических моделей.

---

## Быстрый запуск в Windows PowerShell

Откройте Windows PowerShell в корневой папке проекта (`SOLARIS.nur_REBUILT`):

```powershell
# 1. Создайте и активируйте виртуальное окружение (однократно)
python -m venv .venv
.\.venv\Scripts\Activate.ps1

# 2. Установите зависимости
python -m pip install -r .\astronomy_fixed\requirements.txt

# 3. Проверьте проект и запустите автотесты
python manage.py check
python manage.py test

# 4. Запустите локальный сервер
python manage.py runserver
```

Откройте в браузере: <http://127.0.0.1:8000/>

После установки Python-зависимостей проект работает **полностью автономно (offline)**: Three.js 0.160.0, текстуры планет/спутников, 3D-модели формы и каталоги орбит хранятся локально в `astronomy_fixed/solar_system/static/solar_system/`.

---

## Архитектура проекта

```text
SOLARIS.nur_REBUILT/
├── manage.py                              # Лаунчер из корня проекта
└── astronomy_fixed/
    ├── manage.py
    ├── requirements.txt                   # Django>=5.2,<6.0
    ├── config/                            # Настройки, URL и WSGI
    └── solar_system/
        ├── views.py                       # Главная страница (/) и редирект /orbits/ -> /
        ├── tests.py                       # Тесты маршрутов, каталогов, формул и 3D-ресурсов
        ├── templates/solar_system/
        │   └── orbits_3d.html             # Основной интерфейс платформы
        └── static/solar_system/
            ├── orbit-math.js              # Элементы NASA/JPL, уравнение Кеплера, эпохи
            ├── solar-encyclopedia.js      # 7 разделов научной энциклопедии
            ├── celestial-bodies.js        # Шейдеры, PBR-материалы, радиальные кольца, 3D-луны
            ├── orbits-3d.js               # Сцена Three.js, камера, симуляция времени, UI
            ├── orbits-3d.css              # Адаптивный минималистичный интерфейс
            ├── satellites.json            # 454 записи средних орбит спутников NASA/JPL
            ├── satellite-details.json     # Физические характеристики крупных спутников
            ├── textures/                  # Карты планет, нормалей, облаков, колец и лун
            ├── models/                    # 3D-геометрия несферических лун (.meshbin)
            └── vendor/three/              # Локальный Three.js 0.160.0 (MIT)
```

---

## Научные источники, текстуры и лицензии

- **Орбитальные элементы и физические данные планет**: [NASA/NSSDC Planetary Fact Sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/), [NASA/JPL Approximate Positions of the Planets](https://ssd.jpl.nasa.gov/planets/approx_pos.html).
- **Данные о Солнце**: [NASA — Sun Facts](https://science.nasa.gov/sun/facts/).
- **Орбиты спутников (454 записи)**: [NASA/JPL Planetary Satellite Mean Elements](https://ssd.jpl.nasa.gov/sats/elem/) (локальный снимок от 7 октября 2026 года).
- **Текстуры Земли, облака, ночные огни, нормали и зеркальная карта океанов**: NASA Blue Marble / Three.js r160 examples (MIT / NASA Public Domain).
- **Эквидистантные карты планет, Луны, Солнца и Млечного Пути**: Solar System Scope Textures (CC BY 4.0, основано на данных NASA).
- **Карты нормалей планет, карты спутников (Ио, Европа, Ганимед, Каллисто, Титан, Энцелад, Мимас, Тефия, Диона, Рея, Япет, Феба, Ариэль, Умбриэль, Титания, Оберон, Миранда, Тритон, Фобос, Деймос) и 3D-модели формы PDS/Stooke**: NASA/JPL-Caltech/ASI/USGS, Stooke Small Bodies Maps (CC0-1.0), Björn Jónsson / Askaniy Anpilogov / CelestiaContent (CC-BY-3.0 / CC-BY-4.0 / CC-BY-SA-4.0).
- **Three.js 0.160.0**: MIT License (`solar_system/static/solar_system/vendor/three/LICENSE`).
