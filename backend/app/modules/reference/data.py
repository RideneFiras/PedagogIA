"""Curated reference data for the Tunisian education context.

Kept in code (not DB) because these change rarely and the frontend needs
them anyway for dropdowns. Bump the version when the lists change so a
future cache layer can invalidate.
"""

from typing import Final

DATA_VERSION: Final = "2026-05-14"

# ---------------------------------------------------------------------------
# Education levels (programme officiel tunisien).
# ---------------------------------------------------------------------------

LEVELS: Final[list[dict[str, str]]] = [
    {"id": "primaire-1", "label": "1ère année primaire", "stage": "primaire"},
    {"id": "primaire-2", "label": "2ème année primaire", "stage": "primaire"},
    {"id": "primaire-3", "label": "3ème année primaire", "stage": "primaire"},
    {"id": "primaire-4", "label": "4ème année primaire", "stage": "primaire"},
    {"id": "primaire-5", "label": "5ème année primaire", "stage": "primaire"},
    {"id": "primaire-6", "label": "6ème année primaire", "stage": "primaire"},
    {"id": "college-7", "label": "7ème année (base)", "stage": "college"},
    {"id": "college-8", "label": "8ème année (base)", "stage": "college"},
    {"id": "college-9", "label": "9ème année (base)", "stage": "college"},
    {"id": "lycee-1", "label": "1ère année secondaire", "stage": "lycee"},
    {"id": "lycee-2", "label": "2ème année secondaire", "stage": "lycee"},
    {"id": "lycee-3", "label": "3ème année secondaire", "stage": "lycee"},
    {"id": "lycee-bac", "label": "Bac (4ème année)", "stage": "lycee"},
]


# ---------------------------------------------------------------------------
# Subjects, scoped by stage.
# A teacher's profile.subjects[] holds ids from this list.
# ---------------------------------------------------------------------------

SUBJECTS: Final[list[dict[str, str | list[str]]]] = [
    # Primaire
    {"id": "arabe",            "label": "Arabe",                   "stages": ["primaire", "college", "lycee"]},
    {"id": "francais",         "label": "Français",                "stages": ["primaire", "college", "lycee"]},
    {"id": "anglais",          "label": "Anglais",                 "stages": ["primaire", "college", "lycee"]},
    {"id": "mathematiques",    "label": "Mathématiques",           "stages": ["primaire", "college", "lycee"]},
    {"id": "eveil",            "label": "Éveil scientifique",      "stages": ["primaire"]},
    {"id": "education-islamique","label": "Éducation islamique",   "stages": ["primaire", "college"]},
    {"id": "education-civique","label": "Éducation civique",       "stages": ["primaire", "college"]},
    {"id": "education-physique","label": "Éducation physique",     "stages": ["primaire", "college", "lycee"]},
    {"id": "musique",          "label": "Musique",                 "stages": ["primaire", "college"]},
    {"id": "arts-plastiques",  "label": "Arts plastiques",         "stages": ["primaire", "college"]},

    # Collège / lycée
    {"id": "sciences-physiques","label": "Sciences physiques",     "stages": ["college", "lycee"]},
    {"id": "svt",              "label": "Sciences de la vie et de la Terre", "stages": ["college", "lycee"]},
    {"id": "technologie",      "label": "Technologie",             "stages": ["college", "lycee"]},
    {"id": "informatique",     "label": "Informatique",            "stages": ["college", "lycee"]},
    {"id": "histoire-geo",     "label": "Histoire-Géographie",     "stages": ["college", "lycee"]},
    {"id": "pensee-islamique", "label": "Pensée islamique",        "stages": ["lycee"]},
    {"id": "philosophie",      "label": "Philosophie",             "stages": ["lycee"]},
    {"id": "economie-gestion", "label": "Économie et gestion",     "stages": ["lycee"]},
    {"id": "italien",          "label": "Italien",                 "stages": ["lycee"]},
    {"id": "espagnol",         "label": "Espagnol",                "stages": ["lycee"]},
    {"id": "allemand",         "label": "Allemand",                "stages": ["lycee"]},
    {"id": "chinois",          "label": "Chinois",                 "stages": ["lycee"]},
]


# ---------------------------------------------------------------------------
# Gouvernorats — Tunisia's 24 administrative regions.
# ---------------------------------------------------------------------------

REGIONS: Final[list[dict[str, str]]] = [
    {"id": "tunis",        "label": "Tunis"},
    {"id": "ariana",       "label": "Ariana"},
    {"id": "ben-arous",    "label": "Ben Arous"},
    {"id": "manouba",      "label": "Manouba"},
    {"id": "nabeul",       "label": "Nabeul"},
    {"id": "zaghouan",     "label": "Zaghouan"},
    {"id": "bizerte",      "label": "Bizerte"},
    {"id": "beja",         "label": "Béja"},
    {"id": "jendouba",     "label": "Jendouba"},
    {"id": "kef",          "label": "Le Kef"},
    {"id": "siliana",      "label": "Siliana"},
    {"id": "sousse",       "label": "Sousse"},
    {"id": "monastir",     "label": "Monastir"},
    {"id": "mahdia",       "label": "Mahdia"},
    {"id": "sfax",         "label": "Sfax"},
    {"id": "kairouan",     "label": "Kairouan"},
    {"id": "kasserine",    "label": "Kasserine"},
    {"id": "sidi-bouzid",  "label": "Sidi Bouzid"},
    {"id": "gabes",        "label": "Gabès"},
    {"id": "medenine",     "label": "Médenine"},
    {"id": "tataouine",    "label": "Tataouine"},
    {"id": "gafsa",        "label": "Gafsa"},
    {"id": "tozeur",       "label": "Tozeur"},
    {"id": "kebili",       "label": "Kébili"},
]


# Fast-lookup sets used by validators in profiles / posts schemas.
LEVEL_IDS: Final[set[str]] = {item["id"] for item in LEVELS}
SUBJECT_IDS: Final[set[str]] = {str(item["id"]) for item in SUBJECTS}
REGION_IDS: Final[set[str]] = {item["id"] for item in REGIONS}
