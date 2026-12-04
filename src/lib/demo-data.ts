import { STREAMING_PROVIDERS, getGenresForType } from "./i18n";
import type {
  CatalogItem,
  CastMember,
  DiscoverFilters,
  DiscoverResponse,
  HomeCatalogResponse,
  LanguageCode,
  MediaType,
  SearchResponse,
  TitleDetail,
} from "./types";

export interface DemoRecord {
  id: number;
  mediaType: MediaType;
  imdbId: string;
  imdbRating: string;
  imdbVotes: string;
  rated: string;
  titleEs: string;
  titleEn: string;
  originalTitle: string;
  taglineEs: string;
  taglineEn: string;
  overviewEs: string;
  overviewEn: string;
  releaseDate: string;
  rating: number;
  voteCount: number;
  genreIds: number[];
  originalLanguage: string;
  runtime: number;
  seasons?: number;
  episodes?: number;
  statusEs: string;
  statusEn: string;
  director: string;
  awardsEs: string;
  awardsEn: string;
  trailerKey: string;
  isKidFriendly: boolean;
  isNowPlaying?: boolean;
  isTrending?: boolean;
  isAnime?: boolean;
  providerIds: number[];
  popularity: number;
  palette: [string, string, string];
  cast: { name: string; character: string }[];
}

export const DEMO_RECORDS: DemoRecord[] = [
  {
    id: 693134,
    mediaType: "movie",
    imdbId: "tt15239678",
    imdbRating: "8.5",
    imdbVotes: "590,420",
    rated: "PG-13",
    titleEs: "Dune: Parte Dos",
    titleEn: "Dune: Part Two",
    originalTitle: "Dune: Part Two",
    taglineEs: "Larga vida a los guerreros.",
    taglineEn: "Long live the fighters.",
    overviewEs:
      "Paul Atreides se une a Chani y a los Fremen en un camino de venganza contra los conspiradores que destruyeron a su familia, enfrentando una elección entre el amor de su vida y el destino del universo.",
    overviewEn:
      "Paul Atreides unites with Chani and the Fremen while seeking revenge against the conspirators who destroyed his family, facing a choice between the love of his life and the fate of the known universe.",
    releaseDate: "2024-02-27",
    rating: 8.5,
    voteCount: 590420,
    genreIds: [878, 12, 28, 18],
    originalLanguage: "en",
    runtime: 166,
    statusEs: "Estrenada",
    statusEn: "Released",
    director: "Denis Villeneuve",
    awardsEs: "Ganadora de 2 Premios Óscar · Top 250 IMDb",
    awardsEn: "Winner of 2 Oscars · IMDb Top 250",
    trailerKey: "Way9Dexny3w",
    isKidFriendly: false,
    isNowPlaying: true,
    isTrending: true,
    providerIds: [1899, 9, 350],
    popularity: 99,
    palette: ["#2a1406", "#b85d19", "#f5c518"],
    cast: [
      { name: "Timothée Chalamet", character: "Paul Atreides" },
      { name: "Zendaya", character: "Chani" },
      { name: "Rebecca Ferguson", character: "Lady Jessica" },
      { name: "Javier Bardem", character: "Stilgar" },
      { name: "Austin Butler", character: "Feyd-Rautha" },
    ],
  },
  {
    id: 155,
    mediaType: "movie",
    imdbId: "tt0468569",
    imdbRating: "9.0",
    imdbVotes: "2,980,100",
    rated: "PG-13",
    titleEs: "El Caballero de la Noche",
    titleEn: "The Dark Knight",
    originalTitle: "The Dark Knight",
    taglineEs: "¿Por qué tan serio?",
    taglineEn: "Why so serious?",
    overviewEs:
      "Con la ayuda del teniente Jim Gordon y del fiscal Harvey Dent, Batman se propone desmantelar el crimen organizado en Gotham, pero se enfrenta al caos desatado por un genio criminal conocido como el Joker.",
    overviewEn:
      "When the menace known as the Joker wreaks havoc and chaos on the people of Gotham, Batman must accept one of the greatest psychological and physical tests of his ability to fight injustice.",
    releaseDate: "2008-07-16",
    rating: 9.0,
    voteCount: 2980100,
    genreIds: [18, 28, 80, 53],
    originalLanguage: "en",
    runtime: 152,
    statusEs: "Estrenada",
    statusEn: "Released",
    director: "Christopher Nolan",
    awardsEs: "Ganadora de 2 Premios Óscar · #3 Top 250 IMDb",
    awardsEn: "Winner of 2 Oscars · #3 IMDb Top 250",
    trailerKey: "EXeTwQWrcwY",
    isKidFriendly: false,
    isTrending: true,
    providerIds: [1899, 8, 9],
    popularity: 97,
    palette: ["#09131c", "#1d4261", "#f5c518"],
    cast: [
      { name: "Christian Bale", character: "Bruce Wayne / Batman" },
      { name: "Heath Ledger", character: "The Joker" },
      { name: "Aaron Eckhart", character: "Harvey Dent" },
      { name: "Gary Oldman", character: "Jim Gordon" },
      { name: "Maggie Gyllenhaal", character: "Rachel Dawes" },
    ],
  },
  {
    id: 157336,
    mediaType: "movie",
    imdbId: "tt0816692",
    imdbRating: "8.7",
    imdbVotes: "2,250,400",
    rated: "PG-13",
    titleEs: "Interestelar",
    titleEn: "Interstellar",
    originalTitle: "Interstellar",
    taglineEs: "La humanidad nació en la Tierra. Nunca estuvo destinada a morir aquí.",
    taglineEn: "Mankind was born on Earth. It was never meant to die here.",
    overviewEs:
      "Un grupo de exploradores espaciales atraviesa un agujero de gusano recién descubierto para superar las limitaciones de los viajes humanos y encontrar un nuevo hogar habitable para la humanidad.",
    overviewEn:
      "A team of explorers travel through a wormhole in space in an attempt to ensure humanity's survival across the stars.",
    releaseDate: "2014-11-05",
    rating: 8.7,
    voteCount: 2250400,
    genreIds: [12, 18, 878],
    originalLanguage: "en",
    runtime: 169,
    statusEs: "Estrenada",
    statusEn: "Released",
    director: "Christopher Nolan",
    awardsEs: "Ganadora de 1 Premio Óscar · Top 20 IMDb",
    awardsEn: "Winner of 1 Oscar · IMDb Top 20",
    trailerKey: "zSWdZVtXT7E",
    isKidFriendly: false,
    isNowPlaying: true,
    isTrending: true,
    providerIds: [531, 9, 8],
    popularity: 96,
    palette: ["#0b1021", "#203a60", "#eab308"],
    cast: [
      { name: "Matthew McConaughey", character: "Cooper" },
      { name: "Anne Hathaway", character: "Amelia Brand" },
      { name: "Jessica Chastain", character: "Murph" },
      { name: "Michael Caine", character: "Professor Brand" },
    ],
  },
  {
    id: 872585,
    mediaType: "movie",
    imdbId: "tt15398776",
    imdbRating: "8.3",
    imdbVotes: "865,120",
    rated: "R",
    titleEs: "Oppenheimer",
    titleEn: "Oppenheimer",
    originalTitle: "Oppenheimer",
    taglineEs: "El mundo cambia para siempre.",
    taglineEn: "The world forever changes.",
    overviewEs:
      "La historia del físico teórico J. Robert Oppenheimer y su papel decisivo al frente del Proyecto Manhattan durante la Segunda Guerra Mundial, que dio origen a la era atómica.",
    overviewEn:
      "The story of American scientist J. Robert Oppenheimer and his role in the development of the atomic bomb during World War II.",
    releaseDate: "2023-07-19",
    rating: 8.3,
    voteCount: 865120,
    genreIds: [18, 36, 53],
    originalLanguage: "en",
    runtime: 181,
    statusEs: "Estrenada",
    statusEn: "Released",
    director: "Christopher Nolan",
    awardsEs: "Ganadora de 7 Premios Óscar incluida Mejor Película",
    awardsEn: "Winner of 7 Oscars including Best Picture",
    trailerKey: "uYPbbksJxIg",
    isKidFriendly: false,
    isNowPlaying: true,
    isTrending: true,
    providerIds: [386, 9, 350],
    popularity: 94,
    palette: ["#1e0a05", "#992c0d", "#f59e0b"],
    cast: [
      { name: "Cillian Murphy", character: "J. Robert Oppenheimer" },
      { name: "Emily Blunt", character: "Kitty Oppenheimer" },
      { name: "Matt Damon", character: "Leslie Groves" },
      { name: "Robert Downey Jr.", character: "Lewis Strauss" },
    ],
  },
  {
    id: 1396,
    mediaType: "tv",
    imdbId: "tt0903747",
    imdbRating: "9.5",
    imdbVotes: "2,290,000",
    rated: "TV-MA",
    titleEs: "Breaking Bad",
    titleEn: "Breaking Bad",
    originalTitle: "Breaking Bad",
    taglineEs: "Cambia la ecuación.",
    taglineEn: "Remember my name.",
    overviewEs:
      "Tras ser diagnosticado con cáncer pulmonar inoperable, un profesor de química de secundaria se alía con un exalumno para asegurar el futuro financiero de su familia en un peligroso descenso hacia el inframundo.",
    overviewEn:
      "A chemistry teacher diagnosed with inoperable lung cancer turns to manufacturing and selling methamphetamine with a former student to secure his family's future.",
    releaseDate: "2008-01-20",
    rating: 9.5,
    voteCount: 2290000,
    genreIds: [18, 80],
    originalLanguage: "en",
    runtime: 47,
    seasons: 5,
    episodes: 62,
    statusEs: "Finalizada",
    statusEn: "Ended",
    director: "Vince Gilligan",
    awardsEs: "Ganadora de 16 Premios Emmy · #1 Series IMDb",
    awardsEn: "Winner of 16 Primetime Emmys · #1 IMDb TV",
    trailerKey: "HhesaQXLuRY",
    isKidFriendly: false,
    isTrending: true,
    providerIds: [8, 350],
    popularity: 98,
    palette: ["#091a12", "#165c3a", "#f5c518"],
    cast: [
      { name: "Bryan Cranston", character: "Walter White" },
      { name: "Aaron Paul", character: "Jesse Pinkman" },
      { name: "Anna Gunn", character: "Skyler White" },
      { name: "Bob Odenkirk", character: "Saul Goodman" },
    ],
  },
  {
    id: 569094,
    mediaType: "movie",
    imdbId: "tt9362722",
    imdbRating: "8.6",
    imdbVotes: "420,900",
    rated: "PG",
    titleEs: "Spider-Man: A Través del Spider-Verso",
    titleEn: "Spider-Man: Across the Spider-Verse",
    originalTitle: "Spider-Man: Across the Spider-Verse",
    taglineEs: "Es cómo llevas la máscara lo que te hace héroe.",
    taglineEn: "It's how you wear the mask that matters.",
    overviewEs:
      "Miles Morales se reencuentra con Gwen Stacy y es catapultado a través del Multiverso, donde conoce a un equipo de Spider-Personas encargadas de proteger la existencia misma de cada realidad.",
    overviewEn:
      "Miles Morales catapults across the multiverse, where he encounters a team of Spider-People charged with protecting its very existence.",
    releaseDate: "2023-05-31",
    rating: 8.6,
    voteCount: 420900,
    genreIds: [16, 28, 12, 878, 10751],
    originalLanguage: "en",
    runtime: 140,
    statusEs: "Estrenada",
    statusEn: "Released",
    director: "Joaquim Dos Santos, Kemp Powers, Justin K. Thompson",
    awardsEs: "Nominada al Óscar a Mejor Película de Animación",
    awardsEn: "Oscar Nominee for Best Animated Feature",
    trailerKey: "cqGjhVJWtEg",
    isKidFriendly: true,
    isNowPlaying: true,
    isTrending: true,
    providerIds: [8, 337, 9],
    popularity: 95,
    palette: ["#1e0a1d", "#9d174d", "#f5c518"],
    cast: [
      { name: "Shameik Moore", character: "Miles Morales" },
      { name: "Hailee Steinfeld", character: "Gwen Stacy" },
      { name: "Oscar Isaac", character: "Miguel O'Hara" },
      { name: "Brian Tyree Henry", character: "Jeff Morales" },
    ],
  },
  {
    id: 100088,
    mediaType: "tv",
    imdbId: "tt3581920",
    imdbRating: "8.7",
    imdbVotes: "612,000",
    rated: "TV-MA",
    titleEs: "The Last of Us",
    titleEn: "The Last of Us",
    originalTitle: "The Last of Us",
    taglineEs: "Cuando estés perdido en la oscuridad, busca la luz.",
    taglineEn: "When you're lost in the darkness, look for the light.",
    overviewEs:
      "Veinte años después de que una pandemia fúngica colapsara la civilización moderna, Joel es contratado para escoltar a Ellie, una joven de 14 años, a través de un país devastado.",
    overviewEn:
      "After a global pandemic destroys civilization, a hardened survivor takes charge of a 14-year-old girl who may be humanity's last hope.",
    releaseDate: "2023-01-15",
    rating: 8.7,
    voteCount: 612000,
    genreIds: [18, 10759, 10765],
    originalLanguage: "en",
    runtime: 55,
    seasons: 2,
    episodes: 16,
    statusEs: "En emisión",
    statusEn: "Returning Series",
    director: "Craig Mazin, Neil Druckmann",
    awardsEs: "Ganadora de 8 Premios Emmy",
    awardsEn: "Winner of 8 Primetime Emmys",
    trailerKey: "uLtkt8BonwM",
    isKidFriendly: false,
    isTrending: true,
    providerIds: [1899],
    popularity: 93,
    palette: ["#141b12", "#3e5435", "#eab308"],
    cast: [
      { name: "Pedro Pascal", character: "Joel Miller" },
      { name: "Bella Ramsey", character: "Ellie Williams" },
      { name: "Gabriel Luna", character: "Tommy Miller" },
      { name: "Anna Torv", character: "Tess" },
    ],
  },
  {
    id: 496243,
    mediaType: "movie",
    imdbId: "tt6751668",
    imdbRating: "8.5",
    imdbVotes: "1,040,000",
    rated: "R",
    titleEs: "Parásitos",
    titleEn: "Parasite",
    originalTitle: "기생충",
    taglineEs: "Actúa como si fuera tu propia casa.",
    taglineEn: "Act like you own the place.",
    overviewEs:
      "Toda la familia de Ki-taek está desempleada y se interesa profundamente en el estilo de vida de los adinerados Park, desencadenando una cadena de eventos inesperados e inquietantes.",
    overviewEn:
      "Greed and class discrimination threaten the newly formed symbiotic relationship between the wealthy Park family and the destitute Kim clan.",
    releaseDate: "2019-05-30",
    rating: 8.5,
    voteCount: 1040000,
    genreIds: [35, 53, 18],
    originalLanguage: "ko",
    runtime: 132,
    statusEs: "Estrenada",
    statusEn: "Released",
    director: "Bong Joon-ho",
    awardsEs: "Ganadora de 4 Premios Óscar incluida Mejor Película",
    awardsEn: "Winner of 4 Oscars including Best Picture",
    trailerKey: "5xH0HfJHsaY",
    isKidFriendly: false,
    providerIds: [15, 11, 1899],
    popularity: 90,
    palette: ["#101614", "#284c40", "#f5c518"],
    cast: [
      { name: "Song Kang-ho", character: "Kim Ki-taek" },
      { name: "Choi Woo-shik", character: "Kim Ki-woo" },
      { name: "Park So-dam", character: "Kim Ki-jung" },
      { name: "Cho Yeo-jeong", character: "Choi Yeon-gyo" },
    ],
  },
  {
    id: 27205,
    mediaType: "movie",
    imdbId: "tt1375666",
    imdbRating: "8.8",
    imdbVotes: "2,630,000",
    rated: "PG-13",
    titleEs: "El Origen",
    titleEn: "Inception",
    originalTitle: "Inception",
    taglineEs: "Tu mente es la escena del crimen.",
    taglineEn: "Your mind is the scene of the crime.",
    overviewEs:
      "Dom Cobb es un ladrón experto en extraer secretos valiosos desde el subconsciente durante el estado de sueño. Ahora recibe la misión imposible de implantar una idea en lugar de robarla.",
    overviewEn:
      "A thief who steals corporate secrets through the use of dream-sharing technology is given the inverse task of planting an idea into the mind of a C.E.O.",
    releaseDate: "2010-07-15",
    rating: 8.8,
    voteCount: 2630000,
    genreIds: [28, 878, 12, 53],
    originalLanguage: "en",
    runtime: 148,
    statusEs: "Estrenada",
    statusEn: "Released",
    director: "Christopher Nolan",
    awardsEs: "Ganadora de 4 Premios Óscar · Top 15 IMDb",
    awardsEn: "Winner of 4 Oscars · IMDb Top 15",
    trailerKey: "YoHD9XEInc0",
    isKidFriendly: false,
    providerIds: [8, 9, 1899],
    popularity: 92,
    palette: ["#0c1522", "#2b4d74", "#f5c518"],
    cast: [
      { name: "Leonardo DiCaprio", character: "Dom Cobb" },
      { name: "Joseph Gordon-Levitt", character: "Arthur" },
      { name: "Elliot Page", character: "Ariadne" },
      { name: "Tom Hardy", character: "Eames" },
    ],
  },
  {
    id: 129,
    mediaType: "movie",
    imdbId: "tt0245429",
    imdbRating: "8.6",
    imdbVotes: "890,000",
    rated: "PG",
    titleEs: "El Viaje de Chihiro",
    titleEn: "Spirited Away",
    originalTitle: "千と千尋の神隠し",
    taglineEs: "Un viaje inolvidable al mundo de los espíritus.",
    taglineEn: "The tunnel led Chihiro to a mysterious town.",
    overviewEs:
      "Durante la mudanza de su familia, la joven Chihiro deambula por un mundo gobernado por dioses, brujas y espíritus, donde los humanos son transformados en bestias.",
    overviewEn:
      "During her family's move to the suburbs, a sullen 10-year-old girl wanders into a world ruled by gods, witches, and spirits, where humans are changed into beasts.",
    releaseDate: "2001-07-20",
    rating: 8.6,
    voteCount: 890000,
    genreIds: [16, 10751, 14, 12],
    originalLanguage: "ja",
    runtime: 125,
    statusEs: "Estrenada",
    statusEn: "Released",
    director: "Hayao Miyazaki",
    awardsEs: "Ganadora del Óscar a Mejor Película de Animación",
    awardsEn: "Oscar Winner for Best Animated Feature",
    trailerKey: "ByXuk9QqQkk",
    isKidFriendly: true,
    isAnime: true,
    providerIds: [8, 1899],
    popularity: 91,
    palette: ["#101828", "#1f6c78", "#f5c518"],
    cast: [
      { name: "Rumi Hiiragi", character: "Chihiro" },
      { name: "Miyu Irino", character: "Haku" },
      { name: "Mari Natsuki", character: "Yubaba" },
    ],
  },
  {
    id: 354912,
    mediaType: "movie",
    imdbId: "tt2380307",
    imdbRating: "8.4",
    imdbVotes: "640,000",
    rated: "PG",
    titleEs: "Coco",
    titleEn: "Coco",
    originalTitle: "Coco",
    taglineEs: "La celebración de toda una vida.",
    taglineEn: "The celebration of a lifetime.",
    overviewEs:
      "A pesar de la inexplicable prohibición musical de su familia durante generaciones, Miguel sueña con convertirse en un gran músico y termina viajando a la vibrante Tierra de los Muertos.",
    overviewEn:
      "Aspiring musician Miguel, confronted with his family's ancestral ban on music, enters the Land of the Dead to find his great-great-grandfather, a legendary singer.",
    releaseDate: "2017-10-27",
    rating: 8.4,
    voteCount: 640000,
    genreIds: [10751, 16, 14, 12, 35],
    originalLanguage: "en",
    runtime: 105,
    statusEs: "Estrenada",
    statusEn: "Released",
    director: "Lee Unkrich, Adrian Molina",
    awardsEs: "Ganadora de 2 Premios Óscar",
    awardsEn: "Winner of 2 Oscars",
    trailerKey: "Ga6RYejo6Hk",
    isKidFriendly: true,
    isNowPlaying: true,
    providerIds: [337],
    popularity: 89,
    palette: ["#1e0d2e", "#b44318", "#f5c518"],
    cast: [
      { name: "Anthony Gonzalez", character: "Miguel" },
      { name: "Gael García Bernal", character: "Héctor" },
      { name: "Benjamin Bratt", character: "Ernesto de la Cruz" },
    ],
  },
  {
    id: 9806,
    mediaType: "movie",
    imdbId: "tt0317705",
    imdbRating: "8.0",
    imdbVotes: "845,000",
    rated: "PG",
    titleEs: "Los Increíbles",
    titleEn: "The Incredibles",
    originalTitle: "The Incredibles",
    taglineEs: "No hay familia más extraordinaria.",
    taglineEn: "No gut, no glory.",
    overviewEs:
      "Obligada a llevar una vida suburbana común, una familia de superhéroes encubiertos debe volver a la acción para salvar al mundo de un villano obsesionado con destruirlos.",
    overviewEn:
      "While trying to lead a quiet suburban life, a family of undercover superheroes are forced into action to save the world.",
    releaseDate: "2004-11-05",
    rating: 8.0,
    voteCount: 845000,
    genreIds: [28, 12, 16, 10751, 35],
    originalLanguage: "en",
    runtime: 115,
    statusEs: "Estrenada",
    statusEn: "Released",
    director: "Brad Bird",
    awardsEs: "Ganadora de 2 Premios Óscar",
    awardsEn: "Winner of 2 Oscars",
    trailerKey: "-UaGUdNJdRQ",
    isKidFriendly: true,
    providerIds: [337],
    popularity: 86,
    palette: ["#270909", "#9e1c1c", "#f5c518"],
    cast: [
      { name: "Craig T. Nelson", character: "Bob Parr / Mr. Incredible" },
      { name: "Holly Hunter", character: "Helen Parr / Elastigirl" },
      { name: "Samuel L. Jackson", character: "Frozone" },
    ],
  },
  {
    id: 862,
    mediaType: "movie",
    imdbId: "tt0114709",
    imdbRating: "8.3",
    imdbVotes: "1,110,000",
    rated: "G",
    titleEs: "Toy Story",
    titleEn: "Toy Story",
    originalTitle: "Toy Story",
    taglineEs: "¡Al infinito y más allá!",
    taglineEn: "To infinity and beyond!",
    overviewEs:
      "Un vaquero de juguete llamado Woody siente celos cuando un nuevo guardián espacial, Buzz Lightyear, se convierte en el favorito del cuarto de Andy.",
    overviewEn:
      "A cowboy doll is profoundly threatened and jealous when a new spaceman action figure supplants him as top toy in a boy's bedroom.",
    releaseDate: "1995-11-22",
    rating: 8.3,
    voteCount: 1110000,
    genreIds: [16, 12, 10751, 35],
    originalLanguage: "en",
    runtime: 81,
    statusEs: "Estrenada",
    statusEn: "Released",
    director: "John Lasseter",
    awardsEs: "Premio Óscar Especial de la Academia",
    awardsEn: "Special Achievement Academy Award",
    trailerKey: "v-PjgYDrg70",
    isKidFriendly: true,
    providerIds: [337],
    popularity: 85,
    palette: ["#0c1e38", "#2563eb", "#f5c518"],
    cast: [
      { name: "Tom Hanks", character: "Woody" },
      { name: "Tim Allen", character: "Buzz Lightyear" },
      { name: "Don Rickles", character: "Mr. Potato Head" },
    ],
  },
  {
    id: 603,
    mediaType: "movie",
    imdbId: "tt0133093",
    imdbRating: "8.7",
    imdbVotes: "2,120,000",
    rated: "R",
    titleEs: "Matrix",
    titleEn: "The Matrix",
    originalTitle: "The Matrix",
    taglineEs: "Bienvenido al mundo real.",
    taglineEn: "Welcome to the Real World.",
    overviewEs:
      "Un programador informático descubre que la realidad que conoce es una simulación creada por máquinas inteligentes y se une a una rebelión para liberar a la humanidad.",
    overviewEn:
      "When a beautiful stranger leads computer hacker Neo to a forbidding underworld, he discovers the shocking truth: the life he knows is the elaborate deception of an evil cyber-intelligence.",
    releaseDate: "1999-03-31",
    rating: 8.7,
    voteCount: 2120000,
    genreIds: [28, 878],
    originalLanguage: "en",
    runtime: 136,
    statusEs: "Estrenada",
    statusEn: "Released",
    director: "Lana Wachowski, Lilly Wachowski",
    awardsEs: "Ganadora de 4 Premios Óscar · Top 20 IMDb",
    awardsEn: "Winner of 4 Oscars · IMDb Top 20",
    trailerKey: "vKQi3bBA1y8",
    isKidFriendly: false,
    providerIds: [1899, 9],
    popularity: 88,
    palette: ["#04170c", "#115e32", "#4ade80"],
    cast: [
      { name: "Keanu Reeves", character: "Neo" },
      { name: "Laurence Fishburne", character: "Morpheus" },
      { name: "Carrie-Anne Moss", character: "Trinity" },
      { name: "Hugo Weaving", character: "Agent Smith" },
    ],
  },
  {
    id: 680,
    mediaType: "movie",
    imdbId: "tt0110912",
    imdbRating: "8.9",
    imdbVotes: "2,310,000",
    rated: "R",
    titleEs: "Tiempos Violentos",
    titleEn: "Pulp Fiction",
    originalTitle: "Pulp Fiction",
    taglineEs: "Historias cruzadas en el corazón criminal de Los Ángeles.",
    taglineEn: "You won't know the facts until you've seen the fiction.",
    overviewEs:
      "Las vidas de dos sicarios, un boxeador, la esposa de un gánster y dos asaltantes se entrelazan en cuatro relatos inolvidables llenos de humor negro y diálogos icónicos.",
    overviewEn:
      "The lives of two mob hitmen, a boxer, a gangster and his wife, and a pair of diner bandits intertwine in four tales of violence and redemption.",
    releaseDate: "1994-09-10",
    rating: 8.9,
    voteCount: 2310000,
    genreIds: [53, 80, 18],
    originalLanguage: "en",
    runtime: 154,
    statusEs: "Estrenada",
    statusEn: "Released",
    director: "Quentin Tarantino",
    awardsEs: "Palma de Oro en Cannes · Ganadora del Óscar a Mejor Guion",
    awardsEn: "Palme d'Or Winner · Oscar for Best Original Screenplay",
    trailerKey: "s7EdQ4FqbhY",
    isKidFriendly: false,
    providerIds: [531, 9, 11],
    popularity: 87,
    palette: ["#240b0b", "#7f1d1d", "#f5c518"],
    cast: [
      { name: "John Travolta", character: "Vincent Vega" },
      { name: "Samuel L. Jackson", character: "Jules Winnfield" },
      { name: "Uma Thurman", character: "Mia Wallace" },
      { name: "Bruce Willis", character: "Butch Coolidge" },
    ],
  },
  {
    id: 299534,
    mediaType: "movie",
    imdbId: "tt4154796",
    imdbRating: "8.4",
    imdbVotes: "1,330,000",
    rated: "PG-13",
    titleEs: "Avengers: Endgame",
    titleEn: "Avengers: Endgame",
    originalTitle: "Avengers: Endgame",
    taglineEs: "Cueste lo que cueste.",
    taglineEn: "Whatever it takes.",
    overviewEs:
      "Tras los devastadores acontecimientos de Infinity War, los Vengadores restantes se reúnen una vez más para revertir las acciones de Thanos y restaurar el equilibrio del universo.",
    overviewEn:
      "After the devastating events of Infinity War, the Avengers assemble once more in order to reverse Thanos' actions and restore balance to the universe.",
    releaseDate: "2019-04-24",
    rating: 8.4,
    voteCount: 1330000,
    genreIds: [12, 878, 28],
    originalLanguage: "en",
    runtime: 181,
    statusEs: "Estrenada",
    statusEn: "Released",
    director: "Anthony Russo, Joe Russo",
    awardsEs: "Nominada al Óscar a Mejores Efectos Visuales",
    awardsEn: "Oscar Nominee for Best Visual Effects",
    trailerKey: "TcMBFSGVi1c",
    isKidFriendly: false,
    isNowPlaying: true,
    providerIds: [337],
    popularity: 91,
    palette: ["#150d26", "#4c1d95", "#f5c518"],
    cast: [
      { name: "Robert Downey Jr.", character: "Tony Stark / Iron Man" },
      { name: "Chris Evans", character: "Steve Rogers / Captain America" },
      { name: "Scarlett Johansson", character: "Natasha Romanoff" },
      { name: "Mark Ruffalo", character: "Bruce Banner / Hulk" },
    ],
  },
  {
    id: 1429,
    mediaType: "tv",
    imdbId: "tt2560140",
    imdbRating: "9.1",
    imdbVotes: "590,000",
    rated: "TV-MA",
    titleEs: "Attack on Titan",
    titleEn: "Attack on Titan",
    originalTitle: "進撃の巨人",
    taglineEs: "La lucha por la libertad detrás de las murallas.",
    taglineEn: "That day, humanity received a grim reminder.",
    overviewEs:
      "Cuando su ciudad natal es destruida y su madre muere ante la invasión de titanes colosales, el joven Eren Jaeger jura erradicarlos de la faz de la Tierra.",
    overviewEn:
      "After his hometown is destroyed, young Eren Jaeger vows to cleanse the earth of the giant humanoid Titans that have brought humanity to the brink of extinction.",
    releaseDate: "2013-04-07",
    rating: 9.1,
    voteCount: 590000,
    genreIds: [16, 10765, 10759, 18],
    originalLanguage: "ja",
    runtime: 24,
    seasons: 4,
    episodes: 89,
    statusEs: "Finalizada",
    statusEn: "Ended",
    director: "Tetsurō Araki, Yuichiro Hayashi",
    awardsEs: "Serie de Anime #1 Mejor Valorada en IMDb",
    awardsEn: "Top-Rated Anime Series on IMDb",
    trailerKey: "MGRm4IzK1SQ",
    isKidFriendly: false,
    isAnime: true,
    isTrending: true,
    providerIds: [283, 15],
    popularity: 94,
    palette: ["#1c0c0a", "#7c2d12", "#f5c518"],
    cast: [
      { name: "Yuki Kaji", character: "Eren Jaeger" },
      { name: "Yui Ishikawa", character: "Mikasa Ackerman" },
      { name: "Marina Inoue", character: "Armin Arlert" },
    ],
  },
  {
    id: 95479,
    mediaType: "tv",
    imdbId: "tt12343534",
    imdbRating: "8.5",
    imdbVotes: "152,000",
    rated: "TV-14",
    titleEs: "Jujutsu Kaisen",
    titleEn: "Jujutsu Kaisen",
    originalTitle: "呪術廻戦",
    taglineEs: "Enfrenta la maldición.",
    taglineEn: "A boy fights for the right death.",
    overviewEs:
      "Yuji Itadori ingiere un talismán maldito para salvar a sus amigos y se convierte en el anfitrión de Sukuna, uniéndose a una escuela secreta de hechiceros.",
    overviewEn:
      "A boy swallows a cursed talisman—the finger of a demon—and becomes cursed himself, entering a shaman's school to locate the demon's other body parts.",
    releaseDate: "2020-10-03",
    rating: 8.5,
    voteCount: 152000,
    genreIds: [16, 10759, 10765],
    originalLanguage: "ja",
    runtime: 24,
    seasons: 2,
    episodes: 47,
    statusEs: "En emisión",
    statusEn: "Returning Series",
    director: "Sunghoo Park, Shōta Goshozono",
    awardsEs: "Anime del Año — Crunchyroll Anime Awards",
    awardsEn: "Anime of the Year — Crunchyroll Anime Awards",
    trailerKey: "4A_X-Dvl0ws",
    isKidFriendly: false,
    isAnime: true,
    providerIds: [283, 8],
    popularity: 90,
    palette: ["#0c1026", "#312e81", "#f5c518"],
    cast: [
      { name: "Junya Enoki", character: "Yuji Itadori" },
      { name: "Yuma Uchida", character: "Megumi Fushiguro" },
      { name: "Yuichi Nakamura", character: "Satoru Gojo" },
    ],
  },
  {
    id: 46298,
    mediaType: "tv",
    imdbId: "tt2098220",
    imdbRating: "9.0",
    imdbVotes: "160,000",
    rated: "TV-14",
    titleEs: "Hunter x Hunter",
    titleEn: "Hunter x Hunter",
    originalTitle: "ハンター×ハンター",
    taglineEs: "La aventura más grande apenas comienza.",
    taglineEn: "Every adventure begins with a single step.",
    overviewEs:
      "Gon Freecss aspira a convertirse en un Cazador legendario para encontrar a su padre desaparecido, formando lazos inquebrantables junto a Killua, Kurapika y Leorio.",
    overviewEn:
      "Gon Freecss aspires to become a Hunter, an exceptional being capable of greatness, while searching for his father across perilous lands.",
    releaseDate: "2011-10-02",
    rating: 9.0,
    voteCount: 160000,
    genreIds: [10759, 16, 10765],
    originalLanguage: "ja",
    runtime: 24,
    seasons: 1,
    episodes: 148,
    statusEs: "Finalizada",
    statusEn: "Ended",
    director: "Hiroshi Kōjina",
    awardsEs: "Top 35 Series Mejor Valoradas en IMDb",
    awardsEn: "IMDb Top 35 TV Series",
    trailerKey: "d6kBeJjTGnY",
    isKidFriendly: true,
    isAnime: true,
    providerIds: [283, 8],
    popularity: 88,
    palette: ["#091f17", "#15803d", "#f5c518"],
    cast: [
      { name: "Megumi Han", character: "Gon Freecss" },
      { name: "Mariya Ise", character: "Killua Zoldyck" },
      { name: "Miyuki Sawashiro", character: "Kurapika" },
    ],
  },
  {
    id: 246,
    mediaType: "tv",
    imdbId: "tt0417299",
    imdbRating: "9.3",
    imdbVotes: "400,000",
    rated: "TV-Y7",
    titleEs: "Avatar: La Leyenda de Aang",
    titleEn: "Avatar: The Last Airbender",
    originalTitle: "Avatar: The Last Airbender",
    taglineEs: "Agua. Tierra. Fuego. Aire.",
    taglineEn: "Water. Earth. Fire. Air.",
    overviewEs:
      "En un mundo devastado por la guerra donde algunos pueden dominar los elementos, un joven maestro aire despierta tras cien años para restaurar el equilibrio entre las cuatro naciones.",
    overviewEn:
      "In a war-torn world of elemental magic, a young boy reawakens to undertake a dangerous mystic quest to fulfill his destiny as the Avatar and bring peace to the world.",
    releaseDate: "2005-02-21",
    rating: 9.3,
    voteCount: 400000,
    genreIds: [16, 10759, 10765, 10751, 10762],
    originalLanguage: "en",
    runtime: 23,
    seasons: 3,
    episodes: 61,
    statusEs: "Finalizada",
    statusEn: "Ended",
    director: "Michael Dante DiMartino, Bryan Konietzko",
    awardsEs: "Premio Peabody · Top 10 Series IMDb",
    awardsEn: "Peabody Award Winner · IMDb Top 10 TV",
    trailerKey: "ooVvH2IYz0w",
    isKidFriendly: true,
    isAnime: true,
    providerIds: [8, 531],
    popularity: 92,
    palette: ["#091a2a", "#0369a1", "#f5c518"],
    cast: [
      { name: "Zach Tyler Eisen", character: "Aang" },
      { name: "Mae Whitman", character: "Katara" },
      { name: "Jack De Sena", character: "Sokka" },
      { name: "Dante Basco", character: "Zuko" },
    ],
  },
  {
    id: 66732,
    mediaType: "tv",
    imdbId: "tt4574334",
    imdbRating: "8.7",
    imdbVotes: "1,430,000",
    rated: "TV-14",
    titleEs: "Stranger Things",
    titleEn: "Stranger Things",
    originalTitle: "Stranger Things",
    taglineEs: "El mundo está al revés.",
    taglineEn: "One summer can change everything.",
    overviewEs:
      "Cuando un niño desaparece en un pequeño pueblo de Indiana en los años 80, sus amigos y familia destapan experimentos secretos, fuerzas sobrenaturales y a una misteriosa niña.",
    overviewEn:
      "When a young boy vanishes, a small town uncovers a mystery involving secret experiments, terrifying supernatural forces and one strange little girl.",
    releaseDate: "2016-07-15",
    rating: 8.7,
    voteCount: 1430000,
    genreIds: [18, 10765, 9648],
    originalLanguage: "en",
    runtime: 51,
    seasons: 4,
    episodes: 34,
    statusEs: "En emisión",
    statusEn: "Returning Series",
    director: "Matt Duffer, Ross Duffer",
    awardsEs: "Ganadora de 12 Premios Emmy",
    awardsEn: "Winner of 12 Primetime Emmys",
    trailerKey: "b9EkMc79ZSU",
    isKidFriendly: false,
    providerIds: [8],
    popularity: 93,
    palette: ["#1e070e", "#9f1239", "#f5c518"],
    cast: [
      { name: "Millie Bobby Brown", character: "Eleven" },
      { name: "Finn Wolfhard", character: "Mike Wheeler" },
      { name: "Winona Ryder", character: "Joyce Byers" },
      { name: "David Harbour", character: "Jim Hopper" },
    ],
  },
  {
    id: 1399,
    mediaType: "tv",
    imdbId: "tt0944947",
    imdbRating: "9.2",
    imdbVotes: "2,410,000",
    rated: "TV-MA",
    titleEs: "Juego de Tronos",
    titleEn: "Game of Thrones",
    originalTitle: "Game of Thrones",
    taglineEs: "Se acerca el invierno.",
    taglineEn: "Winter is coming.",
    overviewEs:
      "Nueve familias nobles luchan por el control de las míticas tierras de Poniente mientras un antiguo enemigo regresa tras miles de años de letargo.",
    overviewEn:
      "Nine noble families fight for control over the lands of Westeros, while an ancient enemy returns after being dormant for millennia.",
    releaseDate: "2011-04-17",
    rating: 9.2,
    voteCount: 2410000,
    genreIds: [10765, 18, 10759],
    originalLanguage: "en",
    runtime: 57,
    seasons: 8,
    episodes: 73,
    statusEs: "Finalizada",
    statusEn: "Ended",
    director: "David Benioff, D.B. Weiss",
    awardsEs: "Récord de 59 Premios Emmy · Top 15 Series IMDb",
    awardsEn: "Record 59 Primetime Emmys · IMDb Top 15 TV",
    trailerKey: "KPLWWIOCOOQ",
    isKidFriendly: false,
    providerIds: [1899],
    popularity: 95,
    palette: ["#101621", "#334155", "#f5c518"],
    cast: [
      { name: "Emilia Clarke", character: "Daenerys Targaryen" },
      { name: "Kit Harington", character: "Jon Snow" },
      { name: "Peter Dinklage", character: "Tyrion Lannister" },
      { name: "Lena Headey", character: "Cersei Lannister" },
    ],
  },
  {
    id: 2316,
    mediaType: "tv",
    imdbId: "tt0386676",
    imdbRating: "9.0",
    imdbVotes: "755,000",
    rated: "TV-14",
    titleEs: "The Office",
    titleEn: "The Office",
    originalTitle: "The Office",
    taglineEs: "Una comedia para cualquiera cuyo jefe sea un idiota.",
    taglineEn: "A comedy for anyone whose boss is an idiot.",
    overviewEs:
      "Un falso documental sigue el excéntrico día a día de los empleados de la sucursal de Scranton de la papelera Dunder Mifflin, liderados por el inolvidable Michael Scott.",
    overviewEn:
      "A mockumentary on a group of typical office workers, where the workday consists of ego clashes, inappropriate behavior, and tedium.",
    releaseDate: "2005-03-24",
    rating: 9.0,
    voteCount: 755000,
    genreIds: [35],
    originalLanguage: "en",
    runtime: 22,
    seasons: 9,
    episodes: 201,
    statusEs: "Finalizada",
    statusEn: "Ended",
    director: "Greg Daniels",
    awardsEs: "Ganadora de 5 Premios Emmy",
    awardsEn: "Winner of 5 Primetime Emmys",
    trailerKey: "LHOtME2DL4g",
    isKidFriendly: false,
    providerIds: [386, 8, 9],
    popularity: 89,
    palette: ["#111827", "#374151", "#f5c518"],
    cast: [
      { name: "Steve Carell", character: "Michael Scott" },
      { name: "Rainn Wilson", character: "Dwight Schrute" },
      { name: "John Krasinski", character: "Jim Halpert" },
      { name: "Jenna Fischer", character: "Pam Beesly" },
    ],
  },
  {
    id: 95396,
    mediaType: "tv",
    imdbId: "tt11280740",
    imdbRating: "8.7",
    imdbVotes: "290,000",
    rated: "TV-MA",
    titleEs: "Severance",
    titleEn: "Severance",
    originalTitle: "Severance",
    taglineEs: "Hay más en el trabajo que la vida.",
    taglineEn: "We're people, not parts of people.",
    overviewEs:
      "Mark dirige un equipo de oficinistas cuyos recuerdos laborales y personales han sido separados quirúrgicamente. Un misterioso colega fuera del trabajo desata dudas sobre su verdadera labor.",
    overviewEn:
      "Mark leads a team of office workers whose memories have been surgically divided between their work and personal lives.",
    releaseDate: "2022-02-17",
    rating: 8.7,
    voteCount: 290000,
    genreIds: [18, 9648, 10765],
    originalLanguage: "en",
    runtime: 50,
    seasons: 2,
    episodes: 19,
    statusEs: "En emisión",
    statusEn: "Returning Series",
    director: "Ben Stiller",
    awardsEs: "Ganadora de 2 Premios Emmy · Nominada a Mejor Drama",
    awardsEn: "Winner of 2 Emmys · Outstanding Drama Nominee",
    trailerKey: "xEQP4VVuyrY",
    isKidFriendly: false,
    isTrending: true,
    providerIds: [350],
    popularity: 92,
    palette: ["#09191f", "#0f4c5c", "#f5c518"],
    cast: [
      { name: "Adam Scott", character: "Mark Scout" },
      { name: "Britt Lower", character: "Helly R." },
      { name: "Zach Cherry", character: "Dylan George" },
      { name: "John Turturro", character: "Irving Bailiff" },
    ],
  },
];

export function getDemoRecordById(type: MediaType, id: number): DemoRecord | undefined {
  return DEMO_RECORDS.find((r) => r.mediaType === type && r.id === id);
}

export function demoRecordToItem(record: DemoRecord, lang: LanguageCode): CatalogItem {
  const title = lang === "es" ? record.titleEs : record.titleEn;
  const overview = lang === "es" ? record.overviewEs : record.overviewEn;
  const releaseYear = record.releaseDate.slice(0, 4);

  return {
    id: record.id,
    mediaType: record.mediaType,
    title,
    originalTitle: record.originalTitle,
    overview,
    posterUrl: `/api/artwork?type=${record.mediaType}&id=${record.id}&variant=poster&lang=${lang}`,
    backdropUrl: `/api/artwork?type=${record.mediaType}&id=${record.id}&variant=backdrop&lang=${lang}`,
    releaseDate: record.releaseDate,
    releaseYear,
    rating: record.rating,
    voteCount: record.voteCount,
    genreIds: record.genreIds,
    originalLanguage: record.originalLanguage,
    runtime: record.runtime,
    adult: false,
    isKidFriendly: record.isKidFriendly,
    imdbId: record.imdbId,
    providerIds: record.providerIds,
    popularity: record.popularity,
  };
}

export function getDemoHomeCatalog(lang: LanguageCode, kids: boolean): HomeCatalogResponse {
  const pool = kids ? DEMO_RECORDS.filter((r) => r.isKidFriendly) : DEMO_RECORDS;
  const toItem = (r: DemoRecord) => demoRecordToItem(r, lang);

  const heroPool = [...pool].sort((a, b) => b.popularity - a.popularity).slice(0, 6);
  const nowPlaying = pool.filter((r) => r.mediaType === "movie" && (r.isNowPlaying || r.popularity >= 90));
  const trending = pool.filter((r) => r.isTrending || r.popularity >= 90).sort((a, b) => b.popularity - a.popularity);
  const popularMovies = pool.filter((r) => r.mediaType === "movie").sort((a, b) => b.popularity - a.popularity);
  const topRated = [...pool].sort((a, b) => b.rating - a.rating).slice(0, 12);
  const popularTv = pool.filter((r) => r.mediaType === "tv").sort((a, b) => b.popularity - a.popularity);
  const anime = pool.filter((r) => r.isAnime || r.originalLanguage === "ja");

  return {
    isDemo: true,
    hero: heroPool.map(toItem),
    providers: STREAMING_PROVIDERS,
    rows: [
      { id: "now-playing", titleKey: "nowPlaying", items: nowPlaying.map(toItem) },
      { id: "trending", titleKey: "trending", items: trending.map(toItem) },
      { id: "top-rated", titleKey: "topRatedImdb", items: topRated.map(toItem) },
      { id: "popular-movies", titleKey: "popularMovies", items: popularMovies.map(toItem) },
      { id: "popular-tv", titleKey: "popularTv", items: popularTv.map(toItem) },
      { id: "anime", titleKey: "anime", items: anime.map(toItem) },
    ].filter((row) => row.items.length > 0),
  };
}

export function getDemoDiscoverCatalog(filters: DiscoverFilters): DiscoverResponse {
  let items = DEMO_RECORDS.filter((r) => r.mediaType === filters.type);

  if (filters.kids) {
    items = items.filter((r) => r.isKidFriendly);
  }
  if (filters.query && filters.query.trim().length > 0) {
    const q = filters.query.trim().toLowerCase();
    items = items.filter(
      (r) =>
        r.titleEs.toLowerCase().includes(q) ||
        r.titleEn.toLowerCase().includes(q) ||
        r.originalTitle.toLowerCase().includes(q) ||
        r.overviewEs.toLowerCase().includes(q) ||
        r.overviewEn.toLowerCase().includes(q)
    );
  }
  if (filters.genre) {
    items = items.filter((r) => r.genreIds.includes(filters.genre!));
  }
  if (filters.year) {
    items = items.filter((r) => Number(r.releaseDate.slice(0, 4)) === filters.year);
  } else if (filters.decade) {
    const startYear = Number(filters.decade);
    if (!Number.isNaN(startYear)) {
      items = items.filter((r) => {
        const y = Number(r.releaseDate.slice(0, 4));
        return y >= startYear && y <= startYear + 9;
      });
    }
  }
  if (filters.minRating) {
    items = items.filter((r) => r.rating >= filters.minRating!);
  }
  if (filters.originalLanguage) {
    items = items.filter((r) => r.originalLanguage === filters.originalLanguage);
  }
  if (filters.maxRuntime) {
    items = items.filter((r) => r.runtime <= filters.maxRuntime!);
  }
  if (filters.providerId) {
    items = items.filter((r) => r.providerIds.includes(filters.providerId!));
  }

  const sortBy = filters.sortBy || "popularity.desc";
  items = [...items].sort((a, b) => {
    switch (sortBy) {
      case "vote_average.desc":
        return b.rating - a.rating;
      case "primary_release_date.desc":
        return b.releaseDate.localeCompare(a.releaseDate);
      case "primary_release_date.asc":
        return a.releaseDate.localeCompare(b.releaseDate);
      case "title.asc": {
        const ta = filters.lang === "es" ? a.titleEs : a.titleEn;
        const tb = filters.lang === "es" ? b.titleEs : b.titleEn;
        return ta.localeCompare(tb);
      }
      default:
        return b.popularity - a.popularity;
    }
  });

  return {
    isDemo: true,
    page: 1,
    totalPages: 1,
    totalResults: items.length,
    results: items.map((r) => demoRecordToItem(r, filters.lang)),
  };
}

export function getDemoSearchCatalog(
  query: string,
  filter: "all" | MediaType,
  lang: LanguageCode,
  kids: boolean
): SearchResponse {
  const q = query.trim().toLowerCase();
  if (!q) {
    return { isDemo: true, query, results: [] };
  }

  let items = DEMO_RECORDS;
  if (kids) {
    items = items.filter((r) => r.isKidFriendly);
  }
  if (filter !== "all") {
    items = items.filter((r) => r.mediaType === filter);
  }

  const matched = items
    .filter(
      (r) =>
        r.titleEs.toLowerCase().includes(q) ||
        r.titleEn.toLowerCase().includes(q) ||
        r.originalTitle.toLowerCase().includes(q) ||
        r.director.toLowerCase().includes(q) ||
        r.cast.some((c) => c.name.toLowerCase().includes(q))
    )
    .sort((a, b) => b.popularity - a.popularity);

  return {
    isDemo: true,
    query,
    results: matched.map((r) => demoRecordToItem(r, lang)),
  };
}

export function getDemoTitleDetail(
  type: MediaType,
  id: number,
  lang: LanguageCode
): TitleDetail | null {
  const record = getDemoRecordById(type, id);
  if (!record) return null;

  const base = demoRecordToItem(record, lang);
  const genreMap = new Map(getGenresForType(type, lang).map((g) => [g.id, g.name]));
  const genres = record.genreIds
    .map((gid) => ({ id: gid, name: genreMap.get(gid) ?? String(gid) }))
    .filter((g) => g.name);

  const cast: CastMember[] = record.cast.map((c, idx) => ({
    id: record.id * 100 + idx,
    name: c.name,
    character: c.character,
    profileUrl: null,
  }));

  const watchProviders = record.providerIds
    .map((pid) => STREAMING_PROVIDERS.find((p) => p.id === pid))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .map((p) => ({ id: p.id, name: p.name }));

  const others = DEMO_RECORDS.filter((r) => !(r.id === record.id && r.mediaType === record.mediaType));
  const recommendations = others
    .filter((r) => r.mediaType === record.mediaType)
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 8)
    .map((r) => demoRecordToItem(r, lang));

  const similar = others
    .filter((r) => r.genreIds.some((g) => record.genreIds.includes(g)))
    .sort((a, b) => b.popularity - a.popularity)
    .slice(0, 8)
    .map((r) => demoRecordToItem(r, lang));

  return {
    ...base,
    tagline: lang === "es" ? record.taglineEs : record.taglineEn,
    status: lang === "es" ? record.statusEs : record.statusEn,
    genres,
    cast,
    director: record.director,
    seasons: record.seasons,
    episodes: record.episodes,
    trailerKey: record.trailerKey,
    videos: record.trailerKey
      ? [
          {
            id: `demo-${record.id}-official`,
            key: record.trailerKey,
            name: lang === "es" ? "Tráiler Oficial" : "Official Trailer",
            type: "Trailer",
            official: true,
            language: lang,
          },
        ]
      : [],
    imdbId: record.imdbId,
    imdbUrl: `https://www.imdb.com/title/${record.imdbId}/`,
    imdbRating: record.imdbRating,
    imdbVotes: record.imdbVotes,
    rated: record.rated,
    awards: lang === "es" ? record.awardsEs : record.awardsEn,
    watchProviders,
    recommendations,
    similar,
    isDemo: true,
  };
}
