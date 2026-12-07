import type { StaticImageData } from "next/image";
import banff from "../assets/destinations/banff.jpg";
import bali from "../assets/destinations/bali.jpg";
import capeTown from "../assets/destinations/cape-town.jpg";
import hero from "../assets/destinations/hero.jpg";
import iceland from "../assets/destinations/iceland.jpg";
import jaipur from "../assets/destinations/jaipur.jpg";
import kyoto from "../assets/destinations/kyoto.jpg";
import machuPicchu from "../assets/destinations/machu-picchu.jpg";
import marrakech from "../assets/destinations/marrakech.jpg";
import newYork from "../assets/destinations/new-york.jpg";
import positano from "../assets/destinations/positano.jpg";
import queenstown from "../assets/destinations/queenstown.jpg";
import santorini from "../assets/destinations/santorini.jpg";

/** Photo credit: every image is under the Unsplash License (free, self-hosted; credit given anyway). */
export type Credit = { photographer: string; url: string };

export type Destination = {
  slug: string;
  name: string;
  country: string;
  /** WGS84 degrees. Hand-entered public coordinates, not geocoding results (DECISIONS "Map provider"). */
  lat: number;
  lng: number;
  hook: string;
  bestSeason: string;
  image: StaticImageData;
  imageAlt: string;
  credit: Credit;
};

const unsplash = (photographer: string, id: string): Credit => ({
  photographer,
  url: `https://unsplash.com/photos/${id}`,
});

export const HERO = {
  image: hero,
  alt: "Snow-covered mountain ridge glowing pink under a dusk sky",
  credit: unsplash("Tomasz Smal", "_HJNQCoXVkU"),
};

export const DESTINATIONS: Destination[] = [
  {
    slug: "kyoto",
    name: "Kyoto",
    country: "Japan",
    lat: 35.0116,
    lng: 135.7681,
    hook: "Lantern-lit lanes, temples and a thousand torii gates.",
    bestSeason: "Mar–May, Oct–Nov",
    image: kyoto,
    imageAlt: "Rows of orange torii gates along a path in Kyoto",
    credit: unsplash("David Emrich", "EJvGBYjrwEA"),
  },
  {
    slug: "santorini",
    name: "Santorini",
    country: "Greece",
    lat: 36.4618,
    lng: 25.3753,
    hook: "Whitewashed cliffs above a flooded volcanic caldera.",
    bestSeason: "May–Oct",
    image: santorini,
    imageAlt: "Cliffside village of Oia at sunset",
    credit: unsplash("Massimiliano Morosinotto", "YlsAD_HA5rw"),
  },
  {
    slug: "iceland",
    name: "South Coast",
    country: "Iceland",
    lat: 64.2553,
    lng: -15.0103,
    hook: "Black-sand beaches, glaciers and the northern lights.",
    bestSeason: "Jun–Aug, Sep–Mar for aurora",
    image: iceland,
    imageAlt: "Vestrahorn mountain reflected on a wet black-sand beach",
    credit: unsplash("Luca Micheli", "ruWkmt3nU58"),
  },
  {
    slug: "machu-picchu",
    name: "Machu Picchu",
    country: "Peru",
    lat: -13.1631,
    lng: -72.545,
    hook: "An Inca citadel in the clouds of the Andes.",
    bestSeason: "May–Sep",
    image: machuPicchu,
    imageAlt: "Machu Picchu stone ruins beneath green peaks",
    credit: unsplash("Eddie Kiszka", "rFESpq5MMTg"),
  },
  {
    slug: "cape-town",
    name: "Cape Town",
    country: "South Africa",
    lat: -33.9249,
    lng: 18.4241,
    hook: "Table Mountain, two oceans and winelands next door.",
    bestSeason: "Nov–Mar",
    image: capeTown,
    imageAlt: "Table Mountain with a cloud resting on its summit",
    credit: unsplash("Jack Prommel", "a5m86vLCE6w"),
  },
  {
    slug: "banff",
    name: "Banff",
    country: "Canada",
    lat: 51.1784,
    lng: -115.5708,
    hook: "Glacier-blue lakes in the Canadian Rockies.",
    bestSeason: "Jun–Sep, Dec–Mar for ski",
    image: banff,
    imageAlt: "Blue Lake Louise below snowy mountains",
    credit: unsplash("Christine Donaldson", "TV1jBQWiHwU"),
  },
  {
    slug: "marrakech",
    name: "Marrakech",
    country: "Morocco",
    lat: 31.6295,
    lng: -7.9811,
    hook: "Souks, riads and the Atlas Mountains on the horizon.",
    bestSeason: "Mar–May, Sep–Nov",
    image: marrakech,
    imageAlt: "Koutoubia Mosque minaret against a clear sky",
    credit: unsplash("Paul Macallan", "CFKksjYRSQ8"),
  },
  {
    slug: "jaipur",
    name: "Jaipur",
    country: "India",
    lat: 26.9124,
    lng: 75.7873,
    hook: "The Pink City: palaces, forts and bazaars of Rajasthan.",
    bestSeason: "Oct–Mar",
    image: jaipur,
    imageAlt: "Decorated horses passing the Hawa Mahal in Jaipur",
    credit: unsplash("Aditya Siva", "6rDbvXzIVpQ"),
  },
  {
    slug: "queenstown",
    name: "Queenstown",
    country: "New Zealand",
    lat: -45.0312,
    lng: 168.6626,
    hook: "Alpine lakes and the adventure capital of the world.",
    bestSeason: "Dec–Feb, Jun–Aug for ski",
    image: queenstown,
    imageAlt: "Mountains beside a lake on the road near Queenstown",
    credit: unsplash("Andreas Sjövall", "ZZUPu8ARD8U"),
  },
  {
    slug: "positano",
    name: "Positano",
    country: "Italy",
    lat: 40.628,
    lng: 14.485,
    hook: "Pastel houses tumbling down to the Amalfi Coast.",
    bestSeason: "May–Jun, Sep",
    image: positano,
    imageAlt: "Colourful village of Positano on a steep hillside",
    credit: unsplash("Khachik Simonian", "TtDa6GZBIYI"),
  },
  {
    slug: "new-york",
    name: "New York",
    country: "United States",
    lat: 40.7128,
    lng: -74.006,
    hook: "Skyline, museums and a different neighbourhood every block.",
    bestSeason: "Apr–Jun, Sep–Nov",
    image: newYork,
    imageAlt: "Manhattan skyline behind the Brooklyn Bridge",
    credit: unsplash("Patrick Tomasso", "SVVTZtTGyaU"),
  },
  {
    slug: "bali",
    name: "Bali",
    country: "Indonesia",
    lat: -8.4316,
    lng: 115.2793,
    hook: "Rice terraces, temples and surf on the Island of the Gods.",
    bestSeason: "Apr–Oct",
    image: bali,
    imageAlt: "Green rice terraces at Tegallalang, Bali",
    credit: unsplash("Niklas Weiss", "-2WlTWZLnRc"),
  },
];
