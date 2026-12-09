from django.urls import path
from . import views

app_name = "calculator"

urlpatterns = [
    path("", views.index, name="index"),
    path("about/", views.about, name="about"),
    path("api/exposure/", views.api_exposure, name="api_exposure"),
    path("manifest.webmanifest", views.manifest, name="manifest"),
    path("sw.js", views.service_worker, name="service_worker"),
]