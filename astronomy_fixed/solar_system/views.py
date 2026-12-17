from django.shortcuts import render


def home(request):
    return render(request, "solar_system/orbits_3d.html")
