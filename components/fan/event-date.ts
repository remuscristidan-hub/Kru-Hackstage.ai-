// Ora evenimentului e în UTC în DB; pe ecran o arătăm pe ora României
const dateFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "Europe/Bucharest",
});

export const formatEventDate = (startsAt: string) => dateFormat.format(new Date(startsAt));
