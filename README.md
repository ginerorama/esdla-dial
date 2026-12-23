# ESDLA Tracker (móvil)

Marcador para *El Señor de los Anillos: El juego de cartas*: amenaza de cada jugador, cálculo de la fase de misión y recuento de rondas. Mismo estilo que `../LOTR`.

- `npm run dev`: abre la app también en la red local (en el móvil: `http://<IP-del-Mac>:5173`, con el móvil en la misma wifi).
- `npm run build`: genera `dist/`, que se puede subir tal cual a cualquier hosting estático. Servida por HTTPS funciona sin conexión.
- `npm run deploy`: compila y publica en GitHub Pages (rama `gh-pages`): https://ginerorama.github.io/esdla-dial/
- En el móvil: Compartir → «Añadir a pantalla de inicio» (iPhone) o menú → «Instalar aplicación» (Android).

La partida se guarda sola en el propio móvil (localStorage).

## Música (Melodice)

La pestaña Música usa las listas de [Melodice.org](https://melodice.org) (vídeos de YouTube). La lista de *The Lord of the Rings: The Card Game* va incluida en `src/data/lotr-lcg-playlist.json`, así que siempre está disponible.
Buscar otros juegos necesita un intermediario porque Melodice no admite peticiones desde otras webs (CORS):
- con `npm run dev`, lo hace el propio servidor (`vite.config.ts`);
- publicada en Netlify, lo hace la regla de `public/_redirects`. En otros hostings (GitHub Pages…) la búsqueda no funcionará, pero la lista de ESDLA sí.

## Licencia

[CC BY-NC 4.0](LICENSE.md) © 2026 Joaquin Giner Lamia. No incluye el material de terceros.
