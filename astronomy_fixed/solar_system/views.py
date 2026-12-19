from django.shortcuts import render
from django.utils.translation import get_language


def home(request):
    return render(
        request,
        "solar_system/orbits_3d.html",
        {"active_language": get_language() or "ru"},
    )
