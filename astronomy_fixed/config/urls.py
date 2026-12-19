from django.urls import include, path
from django.views.generic import RedirectView

from solar_system import views


urlpatterns = [
    path("", views.home, name="home"),
    path("orbits/", RedirectView.as_view(pattern_name="home", permanent=False)),
    path("api/catalog/satellites/", views.satellite_catalog, name="satellite-catalog"),
    path("api/catalog/satellite-details/", views.satellite_details, name="satellite-details"),
    path("api/catalog/planets/", views.planet_catalog, name="planet-catalog"),
    path("compare/", views.comparison, name="comparison"),
    path("i18n/", include("django.conf.urls.i18n")),
]
