# SOLARIS.nur

Интерактивная научная 3D-платформа Солнечной системы — от начала
её формирования до далёкого будущего.

Проект построен на Django и Three.js. Он работает полностью локально:
Three.js, текстуры планет и спутников, 3D-модели и данные орбит не загружаются
из внешних CDN во время работы приложения.

## Возможности

- Интерактивная 3D-визуализация Солнца, восьми планет, пояса астероидов,
  пояса Койпера и естественных спутников.
- Каталог 454 записей орбит спутников NASA/JPL.
- Реальные текстуры поверхностей, облаков, ночной стороны Земли,
  нормалей и кольцевых систем.
- Несферические 3D-модели Фобоса, Деймоса, Амальтеи, Гипериона,
  Прометея и Пандоры.
- Путешествие во времени по шести космическим эпохам.
- Научная энциклопедия с разделением данных и астрофизических моделей.
- Информация о планетах и спутниках, управление камерой и сценой.

## Технологии

- Python
- Django 5.2+
- JavaScript
- Three.js 0.160.0
- HTML и CSS
- JSON-каталоги научных данных

## Структура проекта

```text
SOLARIS.nur_PUBLIC/
├── manage.py
├── README.md
├── .gitignore
└── astronomy_fixed/
    ├── manage.py
    ├── requirements.txt
    ├── config/
    │   ├── settings.py
    │   ├── urls.py
    │   └── wsgi.py
    └── solar_system/
        ├── templates/solar_system/
        │   └── orbits_3d.html
        ├── static/solar_system/
        │   ├── textures/
        │   ├── models/
        │   ├── vendor/three/
        │   ├── satellites.json
        │   ├── satellite-details.json
        │   └── JavaScript и CSS-модули интерфейса
        ├── views.py
        └── tests.py
```

Корневой [manage.py](manage.py) является точкой входа для запуска проекта.
Он автоматически использует приложение из каталога `astronomy_fixed`.

## Локальный запуск в Windows

Требуется Python 3.10 или новее.

Откройте PowerShell в корневой папке репозитория и выполните:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r .\astronomy_fixed\requirements.txt
python manage.py check
python manage.py test
python manage.py runserver
```

Откройте в браузере: <http://127.0.0.1:8000/>

Для остановки сервера нажмите `Ctrl+C`.

## Локальный запуск в macOS или Linux

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r astronomy_fixed/requirements.txt
python manage.py check
python manage.py test
python manage.py runserver
```

Откройте в браузере: <http://127.0.0.1:8000/>

## Тестирование

Из корня проекта выполните:

```powershell
python manage.py test
```

Тесты проверяют маршруты, каталог из 454 спутников, параметры орбит,
наличие текстур и 3D-моделей, статические модули и основную структуру страницы.

## Научные источники и ресурсы

- Орбитальные элементы и физические данные планет: NASA/NSSDC и NASA/JPL.
- Средние элементы спутников: NASA/JPL Planetary Satellite Mean Elements.
- Текстуры планет, Луны, Солнца, Земли и Млечного Пути:
  NASA, JPL, USGS, Solar System Scope и Three.js examples.
- Физические и формовые данные спутников:
  NASA/JPL-Caltech/ASI/USGS и PDS/Stooke.
- Three.js 0.160.0 распространяется по лицензии MIT; копия лицензии
  находится в `astronomy_fixed/solar_system/static/solar_system/vendor/three/LICENSE`.
