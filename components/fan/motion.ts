// design-system.md, Mișcare: aceleași valori ca --ease-enter / --ease-exit din app/(fan)/kru-mock.css, pentru motion/react
export const EASE_ENTER = [0.16, 1, 0.3, 1] as const;
export const EASE_EXIT = [0.7, 0, 0.84, 0] as const;

// duration-fast / duration-base / duration-slow, în secunde
export const enter = { duration: 0.25, ease: EASE_ENTER };
export const exit = { duration: 0.15, ease: EASE_EXIT };
export const slow = { duration: 0.4, ease: EASE_ENTER };

// Discover → pagina serii: aceleași clase ca în kru-mock.css (::view-transition-*(.nav-forward) etc.)
export const NAV_SLIDE = { "nav-forward": "nav-forward", "nav-back": "nav-back", default: "none" };
export const eventMorphName = (eventId: string) => `event-${eventId}`;
