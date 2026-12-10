import hashlib
import json

from django.http import JsonResponse
from django.shortcuts import render
from django.templatetags.static import static
from calculator.service import calculate
from .forms import ExposureForm


# ---------- HTML pages (DTL) ----------
def index(request):
    form = ExposureForm(request.GET or None)
    result = calculate(form.cleaned_data) if form.is_valid() else None
    return render(request, "calculator/index.html", {"form": form, "result": result})

def about(request):
    return render(request, "calculator/about.html")

# ---------- JSON API ----------
def api_exposure(request):
    form = ExposureForm(request.GET)
    if not form.is_valid():
        return JsonResponse({"errors": form.errors}, status=400)
    return JsonResponse(calculate(form.cleaned_data))

# ---------- Installable app (PWA) ----------
# Served from the site root: a service worker only controls pages under its own path.
PWA_ASSETS = [
    "style.css", "js/exposure.js", "js/app.js",
    "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png", "icons/favicon-32.png",
    "icons/favicon.svg", "icons/logo.svg",
]

def manifest(request):
    return render(request, "pwa/manifest.webmanifest", content_type="application/manifest+json")

def service_worker(request):
    assets = [static(a) for a in PWA_ASSETS]  # hashed names in production
    version = hashlib.sha256("".join(assets).encode()).hexdigest()[:12]
    response = render(request, "pwa/sw.js", {"assets": json.dumps(assets), "version": version},
                      content_type="text/javascript")
    response["Cache-Control"] = "no-cache"  # browsers must always check for a new version
    return response
