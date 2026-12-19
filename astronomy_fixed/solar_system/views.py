from django.shortcuts import render
from django.utils.translation import get_language
from django.http import JsonResponse

from .data_repository import load_satellite_catalog, load_satellite_details
from .planet_catalog import PLANETS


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
