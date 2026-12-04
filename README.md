# SigmaIMDb — Catálogo de Películas y Series IMDb

**Demo en vivo:** https://sigma-imdb.vercel.app

Aplicación web en **Next.js (App Router) + TypeScript + Tailwind CSS** con el diseño oscuro cinematográfico de SigmaPlay y acento **dorado IMDb (`#f5c518`)**, enfocada exclusivamente en explorar el catálogo de películas, series y anime con fichas de IMDb y tráilers oficiales de YouTube.

## Funcionalidades

- **Tema oscuro + Dorado IMDb (`#f5c518`)** con barra flotante glassmórfica.
- **Bilingüe `ES / EN`**: cambia tanto la interfaz como los metadatos consultados en TMDB (con fallback automático a inglés si falta sinopsis o tráiler).
- **Inicio**: Hero Carousel interactivo, carrusel de plataformas de streaming y filas horizontales (*En Cartelera*, *Tendencias*, *Mejor Valoradas en IMDb*, *Películas Populares*, *Series Populares*, *Anime* y *Tu Lista*).
- **Películas y Series**: búsqueda inline, ordenamiento, chips rápidos de género y panel de **Filtros Avanzados** (género, década, año, puntaje mínimo, idioma original, duración máxima).
- **Búsqueda en vivo** en la barra superior con filtros `Todos`, `Películas` y `Series`.
- **Modo Niños**: filtra el catálogo a títulos familiares/infantiles.
- **Modal de Detalle**: tráiler oficial de YouTube embebido, calificación IMDb/TMDB, premios, reparto, botón **Abrir en IMDb**, **Mi Lista** (`localStorage`) y sección **Más como esto** (*Recomendados* / *Similares*).
- **Modo Demo automático**: funciona de inmediato sin configurar claves; al añadir `TMDB_API_KEY` en `.env.local` cambia automáticamente al catálogo completo en vivo.

## Inicio rápido

```bash
cd imdb-catalog
npm install
npm run dev
```

Abre `http://localhost:3000`.

## Configurar API Keys (Catálogo en vivo)

Edita `imdb-catalog/.env.local`:

```env
TMDB_API_KEY=tu_api_key_o_token_v4_de_tmdb
OMDB_API_KEY=tu_api_key_opcional_de_omdb
```

- `TMDB_API_KEY`: gratis en https://www.themoviedb.org/settings/api
- `OMDB_API_KEY` (opcional): gratis en https://www.omdbapi.com/apikey.aspx para mostrar puntaje exacto de IMDb, cantidad de votos y premios.
