from django.urls import path
from django.views.generic import RedirectView

from solar_system import views


urlpatterns = [
    path("", views.home, name="home"),
    path("orbits/", RedirectView.as_view(pattern_name="home", permanent=False)),
]
