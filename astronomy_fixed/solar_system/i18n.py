SUPPORTED_LANGUAGES = ("ru", "en")
DEFAULT_LANGUAGE = "ru"


def normalize_language(language):
    if not language:
        return DEFAULT_LANGUAGE
    language = language.lower().replace("_", "-").split("-")[0]
    return language if language in SUPPORTED_LANGUAGES else DEFAULT_LANGUAGE
