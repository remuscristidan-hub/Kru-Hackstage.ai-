// „Neon Wolves” → „NW”: avatarele fără poză (squad-uri, artiști)
export const initials = (name: string) =>
  name
    .split(" ")
    .slice(0, 2)
    .filter(Boolean)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
