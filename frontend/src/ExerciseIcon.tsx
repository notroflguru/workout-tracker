import benchPress from "./exercise-icons/0025-EIeI8Vf.jpg";
import squat from "./exercise-icons/0043-qXTaZnJ.jpg";
import deadlift from "./exercise-icons/0032-ila4NZS.jpg";
import seatedLegExtension from "./exercise-icons/0585-my33uHU.jpg";
import seatedLegCurl from "./exercise-icons/0599-Zg3XY7P.jpg";
import lateralRaises from "./exercise-icons/0334-DsgkuIt.jpg";
import chestFly from "./exercise-icons/0596-v3xmPAR.jpg";
import seatedCableRow from "./exercise-icons/0239-Tq6gbK6.jpg";
import pullUps from "./exercise-icons/0652-lBDjFxJ.jpg";
import latPullDowns from "./exercise-icons/0197-qdRxqCj.jpg";
import hammerCurls from "./exercise-icons/0313-slDvUAU.jpg";
import tricepsExtensions from "./exercise-icons/0201-3ZflifB.jpg";
import legPress from "./exercise-icons/0739-10Z2DXU.jpg";
import reverseFlyMachine from "./exercise-icons/0602-myfUsKf.jpg";
import seatedRowMachine from "./exercise-icons/1350-7I6LNUG.jpg";
import backExtension from "./exercise-icons/0489-zhMwOwE.jpg";
import latPulldownMachine from "./exercise-icons/2736-ky8FLU8.jpg";
import latPulldownAlternativeMachine from "./exercise-icons/0198-RVwzP10.jpg";

const normalize = (name: string) =>
  name
    .toLowerCase()
    .replace(/[\s-]+/g, "")
    .replace(/s$/, "");

// ExerciseDB thumbnails via https://github.com/Alejor-Dev/ejercicios-dataset
// Match names because guest and server catalogs can have different IDs.
const icons = new Map([
  [normalize("Bench press"), benchPress],
  [normalize("Squat"), squat],
  [normalize("Deadlift"), deadlift],
  [normalize("Seated leg extension"), seatedLegExtension],
  [normalize("Seated leg curl"), seatedLegCurl],
  [normalize("Lateral raises"), lateralRaises],
  [normalize("Chest fly"), chestFly],
  [normalize("Seated cable row"), seatedCableRow],
  [normalize("Pull ups"), pullUps],
  [normalize("Lat pull downs"), latPullDowns],
  [normalize("Hammer curls"), hammerCurls],
  [normalize("Triceps extensions"), tricepsExtensions],
  [normalize("Leg Press"), legPress],
  [normalize("Reverse Fly (Machine)"), reverseFlyMachine],
  [normalize("Seated Row (Machine)"), seatedRowMachine],
  [normalize("Back Extension"), backExtension],
  [normalize("Chest fly (elbow pads)"), chestFly],
  [normalize("Lat Pulldown (Machine)"), latPulldownMachine],
  [
    normalize("Lat pulldown (alternative machine)"),
    latPulldownAlternativeMachine,
  ],
]);

export function ExerciseIcon({ name }: { name: string }) {
  const src = icons.get(normalize(name));
  return src ? (
    <img className="exercise-icon" src={src} alt="" />
  ) : (
    <span aria-hidden="true" className="exercise-icon initial">
      {Array.from(name.trim())[0]?.toUpperCase()}
    </span>
  );
}
