# Small towns on Mars

Small craters on Mars are named after small towns and villages on Earth. This 3D globe shows all 923 of them, with a close-up picture of each crater.

Perseverance landed in one of them: Jezero is also a town in Bosnia and Herzegovina.

**[Open the globe in the browser](https://sssenaa.github.io/small-towns-on-mars/)**

![A globe of Mars with white dots for the named craters and a blue road sign for the crater Tarsus](docs/img/preview.jpg)

## What you can do

- Turn the globe and zoom in with a mouse, a finger or the keyboard.
- Choose a country and see its towns on Mars. There are 209 countries and territories.
- Fly to a crater and read its road sign: name, width, and the year it was named.

## How it is made

| File | Job |
|---|---|
| `src/towns.py` | Reads the official list of Mars names and keeps the craters named after towns |
| `src/get_maps.py` | Makes the globe's colour map and its slopes from NASA data |
| `src/closeups.py` | Downloads one picture for each crater |
| `docs/` | The web page: plain HTML, CSS and JavaScript with three.js |

```
pip install -r requirements.txt
python src/towns.py
python src/get_maps.py
python src/closeups.py
python -m pytest
python -m http.server --directory docs
```

## Limits

- The list says "town" for some places that are ports or capitals, such as Lisboa and Vaduz. They are included.
- Some old country names from the list are updated, such as Zaire to DR Congo. Czechoslovakia is left as it is, because the list does not say which country the town is in today.
- Hills on the globe are exaggerated so that they can be seen.
- Close-ups show about 100 m per pixel, so the smallest craters are only marked with a circle.

## Sources

- Names: [Gazetteer of Planetary Nomenclature](https://planetarynames.wr.usgs.gov/), IAU and USGS Astrogeology Science Center
- Colour: Viking MDIM 2.1 mosaic, NASA. Heights: MOLA, NASA
- Close-ups: THEMIS daytime infrared mosaic, NASA/JPL/ASU, served by USGS
- 3D drawing: [three.js](https://threejs.org/) (MIT licence)

Made by Sena Yakıcılar.
