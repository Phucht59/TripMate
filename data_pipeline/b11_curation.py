"""Reviewed public-facing venues and original TripMate editorial copy."""

PLACE_REVIEW = {
    1001: ('National Gallery Singapore', 'Culture'),
    1002: ('Sultan Mosque', 'Culture'),
    1003: ('Sri Mariamman Temple', 'Culture'),
    1004: ('Armenian Church', 'Culture'),
    1005: ('CHIJMES', 'Culture'),
    1011: ('Thian Hock Keng Temple', 'Culture'),
    1016: ('Gardens by the Bay', 'Outdoors'),
    1022: ('Lau Pa Sat', 'Food'),
    1024: ('Peranakan Museum', 'Culture'),
    1027: ('ArtScience Museum', 'Culture'),
    1033: ('Marina Barrage', 'Waterfront'),
    1034: ('Henderson Waves', 'Outdoors'),
    1046: ('Esplanade – Theatres on the Bay', 'Waterfront'),
    1047: ('National Design Centre', 'Culture'),
    1048: ('Victoria Theatre', 'Culture'),
    1051: ('Asian Civilisations Museum', 'Culture'),
    1052: ('National Museum of Singapore', 'Culture'),
    1054: ('Dalhousie Obelisk', 'Culture'),
    1059: ('Singapore City Gallery', 'Culture'),
    965: ('Chinese Garden', 'Outdoors'),
    966: ('East Coast Park', 'Outdoors'),
    967: ('Fort Canning Park', 'Outdoors'),
    970: ('HortPark', 'Outdoors'),
    977: ('Buddha Tooth Relic Temple and Museum', 'Culture'),
    982: ('Merlion Park', 'Waterfront'),
    988: ('Singapore Botanic Gardens', 'Outdoors'),
}

# These are deliberate exclusion decisions, without merging or moving fields.
ALIAS_REVIEW = {997: 1016, 1015: 1046}

DESTINATION = {
    'id': 'singapore', 'sourceId': 'tripmate-editorial', 'name': 'Singapore',
    'area': 'Southeast Asia', 'zone': 'Asia/Singapore',
    'description': 'Choose a few places around a theme, then leave time to change the plan. Browse museums, public spaces and waterfront stops in this curated catalog.',
}

GUIDE = {
    'id': 'singapore-river-and-bay', 'version': 'v1', 'sourceId': 'tripmate-editorial',
    'name': 'Singapore by the river and bay', 'destinationId': 'singapore',
    'description': 'Start with art and the river, then spend a separate day by the bay. Pick the stops that interest you and leave room to pause or skip a venue.',
    'days': [
        {'name': 'Art and the river', 'stops': ['stb-1001', 'stb-1051', 'stb-1048']},
        {'name': 'Space by the bay', 'stops': ['stb-1046', 'stb-982', 'stb-1016']},
    ],
}

POST = {
    'id': 'sandbox-singapore-river-plan', 'sourceId': 'sandbox-social',
    'authorId': 'mira', 'title': 'Planning a day by the river',
    'body': 'Demo post from a fictional member. I would start with one museum and leave the rest of the afternoon open.',
    'version': 'v1', 'publishedAt': '2026-12-01T00:00:00Z',
    'attachment': {'kind': 'guide', 'id': 'singapore-river-and-bay', 'version': 'v1'},
}
