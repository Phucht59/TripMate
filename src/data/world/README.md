# World directory

The API reads `cities.bin` on demand. The web build does not ship this file to a visitor. The current index contains 238,033 named places in 246 countries and territories. The curated guide collection remains independent.

The index adapts [GeoNames](https://www.geonames.org/export/) data under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The build retains identifiers, names, selected aliases, coordinates rounded to five decimals, time zones and regional lookup fields. The generated search partitions normalize names and order matches using population and capital status. The input data changes over time.

To rebuild, extract [cities500.zip](https://download.geonames.org/export/dump/cities500.zip) and put [countryInfo.txt](https://download.geonames.org/export/dump/countryInfo.txt) next to cities500.txt. From src with Node 24, run `node scripts/build-world-directory.mjs .local/world` with that directory as the argument. Run the API world tests and package the resulting binary with the API.

A separate feature looks up a street or landmark only after a signed-in person requests it. [Photon](https://github.com/komoot/photon) uses [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under the [ODbL](https://opendatacommons.org/licenses/odbl/). Selected features keep the OSM type, ID and source link. The app stores those public features separately from GeoNames and personal check-ins. The shared Photon endpoint is throttled to at most one request per 1.1 seconds across instances. Configure TRIPMATE_PHOTON_ENDPOINT to use an HTTPS Photon deployment for larger volumes. City lookup does not depend on the availability of Photon.
