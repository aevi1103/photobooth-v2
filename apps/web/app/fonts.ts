import {
  Bebas_Neue,
  Caveat,
  Cormorant_Garamond,
  Dancing_Script,
  Figtree,
  Great_Vibes,
  Inter,
  Lora,
  Montserrat,
  Nunito,
  Oswald,
  Pacifico,
  Playfair_Display,
  Poppins,
} from "next/font/google";

// Google Fonts, downloaded at build time and served by the app, so the booth needs no internet.
// Only the default two load at once. The others load when a theme uses them. Next.js needs every call written out.
const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const montserrat = Montserrat({
  subsets: ["latin"],
  variable: "--font-montserrat",
  preload: false,
});
const poppins = Poppins({
  weight: ["400", "500", "700"],
  subsets: ["latin"],
  variable: "--font-poppins",
  preload: false,
});
const nunito = Nunito({ subsets: ["latin"], variable: "--font-nunito", preload: false });
const oswald = Oswald({ subsets: ["latin"], variable: "--font-oswald", preload: false });
const bebasNeue = Bebas_Neue({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-bebas-neue",
  preload: false,
});
const playfairDisplay = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair-display",
  preload: false,
});
const lora = Lora({ subsets: ["latin"], variable: "--font-lora", preload: false });
const cormorantGaramond = Cormorant_Garamond({
  subsets: ["latin"],
  variable: "--font-cormorant-garamond",
  preload: false,
});
const dancingScript = Dancing_Script({
  subsets: ["latin"],
  variable: "--font-dancing-script",
  preload: false,
});
const greatVibes = Great_Vibes({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-great-vibes",
  preload: false,
});
const pacifico = Pacifico({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-pacifico",
  preload: false,
});

const caveat = Caveat({ subsets: ["latin"], variable: "--font-caveat", preload: false });

export const fontVariables = [
  figtree,
  inter,
  montserrat,
  poppins,
  nunito,
  oswald,
  bebasNeue,
  playfairDisplay,
  lora,
  cormorantGaramond,
  dancingScript,
  greatVibes,
  pacifico,
  caveat,
]
  .map(({ variable }) => variable)
  .join(" ");
