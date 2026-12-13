import Image, { type StaticImageData } from "next/image";
import arena from "@/nibiru/renders/NIGHT_Arena.png";
import astro from "@/nibiru/renders/NIGHT_Astro.png";
import centerStage from "@/nibiru/renders/NIGHT_CenterStage.png";
import entrance from "@/nibiru/renders/NIGHT_Entrance.png";
import foodCourt from "@/nibiru/renders/NIGHT_FoodCourt.png";
import lunapark from "@/nibiru/renders/NIGHT_Lunapark.png";
import promenade from "@/nibiru/renders/NIGHT_Promenade.png";
import rocket from "@/nibiru/renders/NIGHT_RocketView.png";
import sunsetDrone from "@/nibiru/renders/SUNSET_Drone.png";

// Randările hărții 3D, făcute de Dan în Blender (nibiru/README.md). Lângă fiecare, creditul „Imagine generată AI” (Art. 9.2)
const SHOTS: { src: StaticImageData; name: string }[] = [
  { src: sunsetDrone, name: "From above, at sunset" },
  { src: arena, name: "Main stage" },
  { src: astro, name: "The astronaut" },
  { src: centerStage, name: "Center stage" },
  { src: entrance, name: "Entrance" },
  { src: lunapark, name: "Lunapark" },
  { src: promenade, name: "Promenade" },
  { src: foodCourt, name: "Food court" },
  { src: rocket, name: "The rocket" },
];

// Galeria locației lui Driftline: un rând care se derulează pe orizontală, cu oprire pe fiecare cadru.
// next/image micșorează PNG-urile de ~2 MB la mărimea țiglei (sizes), ca să nu încarce Wi-Fi-ul sălii
export function NibiruGallery({ venue }: { venue: string }) {
  return (
    <section aria-labelledby="venue-gallery" className="flex flex-col gap-2">
      <h2 id="venue-gallery" className="text-label text-snow/70 uppercase">
        Inside {venue}
      </h2>
      <ul className="-mx-6 flex snap-x snap-mandatory scroll-px-6 gap-2 overflow-x-auto px-6 pb-1">
        {SHOTS.map((shot, i) => (
          <li key={shot.name} className="w-72 shrink-0 snap-start">
            <figure className="flex flex-col overflow-hidden rounded-tile bg-ink">
              <Image
                src={shot.src}
                alt={`${venue}: ${shot.name}`}
                placeholder="blur"
                sizes="288px"
                // primele două se văd fără derulare
                loading={i < 2 ? "eager" : "lazy"}
                className="aspect-video w-full object-cover"
              />
              <figcaption className="flex flex-col px-4 py-3">
                <span className="truncate font-bold">{shot.name}</span>
                <span className="text-body-sm text-snow/70">Imagine generată AI</span>
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}
