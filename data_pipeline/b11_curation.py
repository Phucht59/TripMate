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

WEB_V1_GUIDES = [
    {
        'id': identity, 'version': 'v1', 'sourceId': 'tripmate-editorial',
        'name': name, 'destinationId': DESTINATION['id'], 'description': description,
        'days': [{'name': label, 'stops': [f'stb-{place}' for place in stops]}
                 for label, stops in days],
    }
    for identity, name, description, days in [
        ('singapore-civic-district-arts', 'Arts in the Civic District',
         'Choose an exhibition or a performance around the Civic District. Check venue schedules separately.',
         [('Galleries and theatre', [1001, 1048, 1051])]),
        ('singapore-chinatown-heritage', 'Chinatown heritage stops',
         'Set aside a day to explore temples and urban history. Follow each venue’s visitor guidance.',
         [('Temples and city planning', [1003, 977, 1011, 1059])]),
        ('singapore-gardens-and-parks', 'Singapore gardens and parks',
         'Spread garden visits across two days and leave room in the plan for weather.',
         [('Botanic Gardens', [988]), ('Fort Canning and HortPark', [967, 970])]),
        ('singapore-bay-outdoors', 'Open spaces at Marina Bay',
         'Pick the waterfront stops that suit your pace and confirm access before leaving.',
         [('Bay waterfront', [1016, 1033, 982])]),
        ('singapore-museums-and-design', 'Museums and design',
         'Plan two days around art, design and museum collections. Confirm exhibitions and admission separately.',
         [('Design and museums', [1047, 1052, 1024]), ('Art and science', [1027])]),
        ('singapore-neighbourhood-landmarks', 'Heritage landmarks in central Singapore',
         'Use these landmarks as starting points to explore the surrounding neighbourhoods.',
         [('Kampong Gelam', [1002]), ('Civic District landmarks', [1004, 1005, 1054])]),
        ('singapore-green-and-coastal', 'Green spaces and the coast',
         'Plan each day independently so that you can choose between the ridge and the coast.',
         [('Southern Ridges', [1034, 970]), ('East Coast Park', [966])]),
    ]
]

POST = {
    'id': 'sandbox-singapore-river-plan', 'sourceId': 'sandbox-social',
    'authorId': 'mira', 'title': 'Planning a day by the river',
    'body': 'Demo post from a fictional member. I would start with one museum and leave the rest of the afternoon open.',
    'version': 'v1', 'publishedAt': '2026-12-01T00:00:00Z',
    'attachment': {'kind': 'guide', 'id': 'singapore-river-and-bay', 'version': 'v1'},
}
