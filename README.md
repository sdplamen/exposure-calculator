# Exposure calculator

<img src="static/icons/icon-192.png" alt="" width="96" align="right">

A small web app for photographers. Pick the light you're shooting in, set two of **aperture**, **shutter speed** and **ISO**, and leave the third empty: the app works it out and rounds it to the nearest setting your camera actually has.

It runs as a website and can be installed on a phone as an app (PWA) that works offline.

**Live:** https://exposure-photocalculator.onrender.com

## Features

- **12 light presets**, from snow in bright sun (EV 16) to a moonlit landscape (EV −2)
- **Solves any one of the three settings** from the other two
- **Camera-ready answers**: the result snaps to standard 1/3-stop values (f/5.6, 1/250, ISO 400 …) and says how many stops it is off from the exact value
- **Out-of-range warning** when the answer falls outside normal camera settings
- **Installable and offline**: add it to your home screen on iPhone or Android
- **JSON API** (Django, plus an optional FastAPI version)
- **Command-line tool** for converting between equivalent exposures

## How it works

Exposure value at ISO 100 is

```
EV100 = log2(N² / t) − log2(ISO / 100)
```

where `N` is the f-number and `t` the shutter time in seconds. Each light preset fixes `EV100`, so once two settings are known the third follows. The "How it works" page in the app explains this in more detail.

## Tech stack

- Python 3.14, Django 6.1
- WhiteNoise for static files, Gunicorn in production
- FastAPI + Uvicorn (optional second API)
- pytest + pytest-django
- Docker, published to GitHub Container Registry by GitHub Actions

Then open http://127.0.0.1:8000.

`DEBUG` is off in `config/settings.py`, so static files are served by WhiteNoise from `staticfiles/`. Run `collectstatic` again after changing anything in `static/`.

## API

### Django

`GET /api/exposure/` with query parameters:

| Parameter  | Example | Notes                                      |
|------------|---------|--------------------------------------------|
| `light`    | `12`    | EV100 of one of the light presets          |
| `aperture` | `5.6`   | f-number                                   |
| `shutter`  | `1/250` | fraction or seconds (`2`)                  |
| `iso`      | `200`   |                                            |

Give `light` and exactly two of the other three.

```bash
curl "http://127.0.0.1:8000/api/exposure/?light=12&aperture=5.6&iso=200"
```

```json
{
  "ev100": 12,
  "solved": "shutter",
  "exact":  {"aperture": 5.6, "shutter": "1/261", "iso": 200},
  "camera": {"aperture": 5.6, "shutter": "1/250", "iso": 200},
  "stops_off": 0.06,
  "out_of_range": false
}
```

Invalid input returns `400`:

```json
{"errors": {"__all__": ["Fill in two settings and leave one empty: that one gets calculated."]}}
```

### FastAPI (optional)

The same calculation, with the same errors, also available as a `POST` with a JSON body:

```bash
uvicorn api.main:app --reload
```

Interactive docs are at http://127.0.0.1:8000/docs.

## Command line

Find an equivalent exposure after changing the aperture or ISO:

```bash
python -c "from calculator.cli import main; main()" 8 1/125 100 --new-aperture 4
```

```
EV100 = 12.97
Equivalent: f/4  1/500  ISO 100
```

## Tests

```bash
pytest
```

## Docker

```bash
docker build -t exposure-calculator .
```

```bash
docker run -p 8000:8000 exposure-calculator
```

To run the FastAPI app instead:

```bash
docker run -p 8000:8000 exposure-calculator uvicorn api.main:app --host 0.0.0.0 --port 8000
```

Every push to `main` builds an `amd64` + `arm64` image and publishes it to `ghcr.io/sdplamen/exposure-calculator` (see `.github/workflows/docker.yml`).

## Project layout

```
calculator/        Django app: pages, form, JSON API, PWA views
  core.py          exposure maths (EV100, solving for the missing setting)
  service.py       calculation used by both APIs and the page
  stops.py         standard aperture, shutter and ISO values
  scenes.py        light presets
  cli.py           command-line tool
api/               FastAPI version of the API
config/            Django settings and URLs
templates/         HTML pages, web manifest and service worker
static/            CSS, JavaScript and icons
```
