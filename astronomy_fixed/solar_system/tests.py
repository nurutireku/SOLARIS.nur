import json
import re
from collections import Counter
from pathlib import Path

from django.test import SimpleTestCase
from django.urls import reverse

from .data_repository import load_satellite_catalog, load_satellite_details
from .i18n import normalize_language


STATIC_DIR = Path(__file__).parent / "static" / "solar_system"


class SolarSystemPageTests(SimpleTestCase):
    def test_home_is_the_offline_solaris_3d_demo(self):
        response = self.client.get(reverse("home"))

        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "<title>SOLARIS.nur — 3D Солнечная система</title>")
        self.assertContains(response, 'id="orbit-scene"')
        self.assertContains(response, 'id="planet-facts"')
        self.assertContains(response, 'id="epoch-timeline-track"')
        self.assertContains(response, 'id="encyclopedia-modal"')
        self.assertContains(response, "Выберите Солнце")
        self.assertContains(response, "science.nasa.gov/sun/facts/")
        self.assertContains(response, "454 запис")
        self.assertContains(response, "NASA / NSSDC")
        self.assertContains(response, "nssdc.gsfc.nasa.gov/planetary/factsheet/")
        self.assertContains(response, "ssd.jpl.nasa.gov/planets/approx_pos.html")
        self.assertContains(response, "solar_system/vendor/three/build/three.module.js")
        self.assertContains(response, "solar_system/vendor/three/examples/jsm/")
        self.assertContains(response, "/static/solar_system/orbit-math.js")
        self.assertContains(response, "/static/solar_system/solar-encyclopedia.js")
        self.assertContains(response, "/static/solar_system/orbits-3d.js")
        self.assertContains(response, "/static/solar_system/i18n.js")
        self.assertNotContains(response, "fonts.googleapis.com")
        self.assertNotContains(response, "unpkg.com/three")
        self.assertNotContains(response, "/map/")
        self.assertNotContains(response, "/presentation/")
        self.assertNotContains(response, "Our City Model")

    def test_old_3d_route_redirects_to_the_only_page(self):
        response = self.client.get("/orbits/")

        self.assertRedirects(response, reverse("home"), fetch_redirect_response=False)
        self.assertEqual(self.client.get("/map/").status_code, 404)
        self.assertEqual(self.client.get("/presentation/").status_code, 404)

    def test_satellite_orbit_catalog_contains_all_454_records(self):
        satellites = json.loads((STATIC_DIR / "satellites.json").read_text(encoding="utf-8"))
        counts = Counter(satellite["planetId"] for satellite in satellites)

        self.assertEqual(len(satellites), 454)
        self.assertEqual(len({satellite["code"] for satellite in satellites}), 454)
        self.assertEqual(
            counts,
            {
                "earth": 1,
                "mars": 2,
                "jupiter": 115,
                "saturn": 291,
                "uranus": 29,
                "neptune": 16,
            },
        )
        self.assertTrue(
            all(
                satellite["aKm"] > 0
                and 0 <= satellite["eccentricity"] < 1
                and satellite["periodDays"] > 0
                for satellite in satellites
            )
        )

    def test_planet_facts_and_satellite_physical_data_keep_unknowns_explicit(self):
        details = json.loads(
            (STATIC_DIR / "satellite-details.json").read_text(encoding="utf-8")
        )
        satellite_codes = {
            satellite["code"]
            for satellite in json.loads(
                (STATIC_DIR / "satellites.json").read_text(encoding="utf-8")
            )
        }
        orbit_math = (STATIC_DIR / "orbit-math.js").read_text(encoding="utf-8")
        orbit_scene = (STATIC_DIR / "orbits-3d.js").read_text(encoding="utf-8")

        self.assertTrue(set(details).issubset(satellite_codes))
        self.assertTrue(
            all(
                item["diameterKm"] > 0
                and item["massKg"] > 0
                and item["type"]
                for item in details.values()
            )
        )
        self.assertEqual(orbit_math.count("mass24Kg:"), 8)
        self.assertEqual(orbit_math.count("densityKgM3:"), 8)
        self.assertIn("NASA / NSSDC", orbit_scene)
        self.assertIn("NASA / JPL — средние элементы спутников", orbit_scene)
        self.assertIn('href="https://ssd.jpl.nasa.gov/sats/elem/"', orbit_scene)
        self.assertIn("нет данных", orbit_scene)

    def test_all_referenced_textures_and_3d_models_exist_locally(self):
        celestial_js = (STATIC_DIR / "celestial-bodies.js").read_text(encoding="utf-8")
        orbits_js = (STATIC_DIR / "orbits-3d.js").read_text(encoding="utf-8")
        combined = celestial_js + "\n" + orbits_js
        asset_paths = set(re.findall(r"'(textures/[^']+|models/[^']+)'", combined))

        self.assertGreater(len(asset_paths), 40)
        for rel_path in sorted(asset_paths):
            full_path = STATIC_DIR / rel_path
            self.assertTrue(full_path.is_file(), f"Missing local 3D asset: {rel_path}")
            self.assertGreater(full_path.stat().st_size, 100, f"Empty 3D asset: {rel_path}")

    def test_static_js_modules_are_reachable(self):
        from django.contrib.staticfiles import finders

        for rel in (
            "solar_system/i18n.js",
            "solar_system/comparison.js",
            "solar_system/compare.css",
            "solar_system/ai.js",
            "solar_system/ai.css",
            "solar_system/lab.js",
            "solar_system/lab.css",
            "solar_system/orbit-math.js",
            "solar_system/solar-encyclopedia.js",
            "solar_system/celestial-bodies.js",
            "solar_system/orbits-3d.js",
            "solar_system/orbits-3d.css",
            "solar_system/favicon.svg",
        ):
            found = finders.find(rel)
            self.assertIsNotNone(found, f"Static file not resolved by Django finders: {rel}")
            self.assertTrue(Path(found).is_file())

    def test_language_switch_foundation_is_available(self):
        response = self.client.post(
            "/i18n/setlang/",
            {"language": "en", "next": "/"},
        )

        self.assertEqual(response.status_code, 302)
        self.assertEqual(self.client.cookies["solaris_language"].value, "en")
        response = self.client.get("/")
        self.assertContains(response, '<html lang="en">')
        self.assertContains(response, 'value="en" selected')

    def test_server_data_repository_reads_existing_catalogs(self):
        records = load_satellite_catalog()
        details = load_satellite_details()

        self.assertEqual(len(records), 454)
        self.assertIsInstance(details, dict)
        self.assertEqual(normalize_language("ru-RU"), "ru")
        self.assertEqual(normalize_language("en-US"), "en")
        self.assertEqual(normalize_language("de"), "ru")

    def test_satellite_catalog_api_uses_the_shared_repository(self):
        catalog = self.client.get(reverse("satellite-catalog"))
        details = self.client.get(reverse("satellite-details"))

        self.assertEqual(catalog.status_code, 200)
        self.assertEqual(details.status_code, 200)
        self.assertEqual(catalog["Content-Type"], "application/json")
        self.assertEqual(len(catalog.json()), 454)
        self.assertIsInstance(details.json(), dict)

    def test_comparison_page_and_planet_api_are_available(self):
        page = self.client.get(reverse("comparison"))
        planets = self.client.get(reverse("planet-catalog"))

        self.assertEqual(page.status_code, 200)
        self.assertContains(page, 'id="planet-picker"')
        self.assertContains(page, 'id="comparison-grid"')
        self.assertEqual(planets.status_code, 200)
        self.assertEqual(len(planets.json()), 8)
        self.assertTrue(all("names" in planet and "source" in planet for planet in planets.json()))

    def test_ai_companion_page_and_contextual_local_answer(self):
        page = self.client.get(reverse("ai-companion"))
        answer = self.client.post(
            reverse("ai-chat"),
            data=json.dumps({
                "message": "Почему Марс красный?",
                "context": {"page": "ai", "planetId": "mars"},
                "language": "ru",
            }),
            content_type="application/json",
        )
        missing = self.client.post(
            reverse("ai-chat"),
            data=json.dumps({"message": ""}),
            content_type="application/json",
        )

        self.assertEqual(page.status_code, 200)
        self.assertContains(page, 'id="ai-messages"')
        self.assertEqual(answer.status_code, 200)
        self.assertIn("оксидами железа", answer.json()["answer"])
        self.assertTrue(answer.json()["suggestions"])
        self.assertEqual(missing.status_code, 400)

    def test_science_lab_page_is_available(self):
        page = self.client.get(reverse("science-lab"))

        self.assertEqual(page.status_code, 200)
        self.assertContains(page, 'id="semi-major"')
        self.assertContains(page, 'id="gravity-planet"')
        self.assertContains(page, 'id="axial-tilt"')
