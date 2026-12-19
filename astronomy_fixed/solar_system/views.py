from django.shortcuts import render
from django.utils.translation import get_language
from django.http import JsonResponse
from django.views.decorators.http import require_POST
import json

from .data_repository import load_satellite_catalog, load_satellite_details
from .planet_catalog import PLANETS
from .ai_service import answer_question


def home(request):
    return render(
        request,
        "solar_system/orbits_3d.html",
        {"active_language": get_language() or "ru"},
    )


def satellite_catalog(request):
    return JsonResponse(load_satellite_catalog(), safe=False)


def satellite_details(request):
    return JsonResponse(load_satellite_details())


def planet_catalog(request):
    return JsonResponse(PLANETS, safe=False)


def comparison(request):
    return render(
        request,
        "solar_system/compare.html",
        {"active_language": get_language() or "ru"},
    )


def ai_companion(request):
    return render(
        request,
        "solar_system/ai.html",
        {"active_language": get_language() or "ru"},
    )


def science_lab(request):
    return render(
        request,
        "solar_system/lab.html",
        {"active_language": get_language() or "ru"},
    )


@require_POST
def ai_chat(request):
    try:
        payload = json.loads(request.body or "{}")
    except json.JSONDecodeError:
        return JsonResponse({"error": "Invalid JSON"}, status=400)

    message = str(payload.get("message", "")).strip()
    if not message:
        return JsonResponse({"error": "Message is required"}, status=400)
    if len(message) > 2000:
        return JsonResponse({"error": "Message is too long"}, status=413)

    context = payload.get("context")
    if not isinstance(context, dict):
        context = {}
    language = str(payload.get("language", get_language() or "ru")).lower().split("-")[0]
    if language not in {"ru", "en"}:
        language = "ru"

    return JsonResponse(answer_question(message, context, language))
