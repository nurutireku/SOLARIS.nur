import json
import os
import urllib.request
from urllib.error import HTTPError, URLError


from .planet_catalog import PLANETS


def _planet_by_id(planet_id):
    return next((planet for planet in PLANETS if planet["id"] == planet_id), None)


def local_answer(message, context, language):
    locale = "en" if language == "en" else "ru"
    planet = _planet_by_id(context.get("planetId")) if context else None
    text = message.lower()

    if planet:
        name = planet["names"][locale]
        planet_answer = {
            "ru": (
                f"{name}: диаметр {planet['diameter_km']:,} км, средняя плотность "
                f"{planet['density_kgm3']:,} кг/м³, гравитация {planet['gravity_ms2']} м/с², "
                f"наклон оси {planet['axial_tilt_deg']}°. Температура: "
                f"{planet['temperature']['ru']}. Известно спутников: {planet['moons_known']}."
            ),
            "en": (
                f"{name}: diameter {planet['diameter_km']:,} km, mean density "
                f"{planet['density_kgm3']:,} kg/m³, gravity {planet['gravity_ms2']} m/s², "
                f"axial tilt {planet['axial_tilt_deg']}°. Temperature: "
                f"{planet['temperature']['en']}. Known moons: {planet['moons_known']}."
            ),
        }[locale]
        source = planet["source"]
        source_answer = {
            "ru": f"Источник: {source['name']}.",
            "en": f"Source: {source['name']}.",
        }[locale]

        if "red" in text or "красн" in text or "цвет" in text:
            if planet["id"] == "mars":
                return (
                    ("Красный цвет Марса связан с окисленными минералами и оксидами железа в пыли и поверхностном грунте." if locale == "ru"
                     else "Mars appears red because oxidized iron minerals and iron oxides are abundant in its dust and surface material.")
                    + " "
                    + source_answer,
                    [
                        "Как формировалась поверхность Марса?" if locale == "ru" else "How did Mars's surface form?",
                        "Почему Марс потерял атмосферу?" if locale == "ru" else "Why did Mars lose much of its atmosphere?",
                        "Сравнить Марс и Землю" if locale == "ru" else "Compare Mars and Earth",
                    ],
                )

        return planet_answer + " " + source_answer, [
            ("Сравнить с другой планетой" if locale == "ru" else "Compare it with another planet"),
            ("Изучить орбитальные параметры" if locale == "ru" else "Explore orbital parameters"),
            ("Показать актуальные научные источники" if locale == "ru" else "Show authoritative sources"),
        ]

    if locale == "ru":
        return (
            "Я работаю с научной базой SOLARIS.nur. Внешняя AI-модель не настроена, поэтому я могу точно ответить по локальному каталогу планет, орбит и спутников. Укажите планету или откройте страницу объекта.",
            ["Сравнить планеты", "Изучить Солнечную систему", "Показать источники данных"],
        )
    return (
        "I use the SOLARIS.nur scientific database. No external AI model is configured, so I can answer accurately from the local planet, orbit, and satellite catalog. Select a planet or open an object page.",
        ["Compare planets", "Explore the Solar System", "Show data sources"],
    )


def provider_answer(message, context, language):
    api_url = os.environ.get("SOLARIS_AI_API_URL")
    api_key = os.environ.get("SOLARIS_AI_API_KEY")
    model = os.environ.get("SOLARIS_AI_MODEL")
    if not api_url or not api_key or not model:
        return None

    planet = _planet_by_id(context.get("planetId")) if context else None
    scientific_context = {
        "language": language,
        "page": context,
        "planet": planet,
        "sources": ["NASA", "NSSDC", "JPL", "ESA", "IAU"] ,
    }
    system_prompt = (
        "You are SOLARIS AI, a scientific astronomy companion. "
        "Use only supplied scientific context and authoritative sources. "
        "Clearly distinguish facts, models, hypotheses, and uncertainty. "
        "Never invent missions, values, dates, or links. "
        "Answer in the user's requested language."
    )
    payload = {
        "model": model,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "system", "content": json.dumps(scientific_context, ensure_ascii=False)},
            {"role": "user", "content": message},
        ],
        "temperature": 0.2,
    }
    request = urllib.request.Request(
        api_url,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            result = json.loads(response.read().decode("utf-8"))
    except (HTTPError, URLError, TimeoutError, json.JSONDecodeError) as error:
        return {"error": str(error)}

    choices = result.get("choices") or []
    if not choices:
        return {"error": "Provider returned no answer"}
    answer = choices[0].get("message", {}).get("content")
    if not isinstance(answer, str) or not answer.strip():
        return {"error": "Provider returned an empty answer"}
    return {"answer": answer.strip(), "suggestions": []}


def answer_question(message, context=None, language="ru"):
    provider = provider_answer(message, context or {}, language)
    if provider:
        if "error" in provider:
            locale = "en" if language == "en" else "ru"
            return {
                "answer": (
                    "Не удалось получить ответ от AI-провайдера. Данные каталога остаются доступными."
                    if locale == "ru"
                    else "The AI provider did not return an answer. Catalog data remains available."
                ),
                "suggestions": (
                    ["Повторить запрос", "Открыть сравнение планет", "Показать источники"]
                    if locale == "ru"
                    else ["Retry", "Open planet comparison", "Show sources"]
                ),
                "providerError": provider["error"],
            }
        return provider

    answer, suggestions = local_answer(message, context or {}, language)
    return {"answer": answer, "suggestions": suggestions}
