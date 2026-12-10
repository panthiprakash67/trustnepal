const PROFANITY_TERMS = [
  // English profanity and abusive terms
  "fuck",
  "fucking",
  "fucked",
  "fucker",
  "fuckers",
  "motherfucker",
  "motherfuckers",
  "shit",
  "shitty",
  "bullshit",
  "bitch",
  "bitches",
  "bitching",
  "asshole",
  "assholes",
  "bastard",
  "bastards",
  "dick",
  "dicks",
  "pussy",
  "cunt",
  "slut",
  "whore",

  // Romanized Nepali vulgar terms and common spelling variants
  "lado",
  "laudo",
  "lauda",
  "loda",
  "puti",
  "muji",
  "mugi",
  "machikne",
  "machikney",
  "chikne",
  "chikney",
  "chikni",
  "randi"
];

export function findProfanityTerms(input: string): string[] {
  const normalized = input.normalize("NFKC").toLocaleLowerCase("en-US");
  const tokens = normalized.match(/[\p{L}\p{N}]+/gu) ?? [];
  const tokenSet = new Set(tokens);

  return PROFANITY_TERMS.filter((term) => tokenSet.has(term));
}
