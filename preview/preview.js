import { gardenMap } from "./rendered/garden-map.js";

const featuredNotes = new Map([
  ["xiaoxiang", "元妃将「有凤来仪」赐名为潇湘馆。第二十三回，林黛玉迁入这里。"],
  ["yihong", "元妃改题「怡红快绿」，赐名怡红院。第二十三回，贾宝玉迁入这里。"],
  ["hengwu", "元妃将「蘅芷清芬」赐名为蘅芜院。第二十三回，薛宝钗迁入这里。"],
  ["garden-main-gate", "门外通往荣国府，进门便进入大观园。"],
]);

const placeById = new Map(gardenMap.places.map((place) => [place.id, place]));
const viewport = document.getElementById("viewport");
const markers = document.getElementById("markers");
const status = document.getElementById("status");
const toolbar = document.getElementById("toolbar");
const title = document.getElementById("place-title");
const person = document.getElementById("place-person");
const note = document.getElementById("place-note");
const gardenButton = document.getElementById("garden");
const estateButton = document.getElementById("estate");
const primaryList = document.getElementById("featured-places");
const secondaryList = document.getElementById("other-places");
const listButtons = new Map();
const markerButtons = new Map();

let scene;
let selection = null;

function selectPlace(id) {
  selection = id;
  const place = placeById.get(id);
  title.textContent = place?.name ?? "选择地点";
  person.textContent = place?.relatedPerson ?? "";
  person.hidden = !place?.relatedPerson;
  note.textContent = place
    ? featuredNotes.get(id) ?? place.note
    : "点击园景标记或使用下方地点列表。";

  for (const buttons of [listButtons, markerButtons]) {
    for (const [placeId, button] of buttons) {
      button.setAttribute("aria-pressed", String(id === placeId));
    }
  }
  if (id !== null) scene?.focus(id);
}

function showOverview(kind) {
  selectPlace(null);
  gardenButton.setAttribute("aria-pressed", String(kind === "garden"));
  estateButton.setAttribute("aria-pressed", String(kind === "estate"));
  scene?.overview(kind);
}

for (const place of gardenMap.places) {
  if (place.region !== "garden") continue;
  const item = document.createElement("li");
  const button = document.createElement("button");
  const name = document.createElement("span");
  const description = document.createElement("small");
  name.textContent = place.name;
  description.textContent = place.relatedPerson ?? place.kind;
  button.type = "button";
  button.setAttribute("aria-pressed", "false");
  button.addEventListener("click", () => selectPlace(place.id));
  button.append(name, description);
  item.append(button);
  listButtons.set(place.id, button);

  const isFeatured = place.id === "xiaoxiang" || place.id === "yihong" || place.id === "hengwu";
  (isFeatured ? primaryList : secondaryList).append(item);
}

function projectMarkers(points) {
  for (const point of points) {
    const place = placeById.get(point.id);
    if (!place) continue;
    let button = markerButtons.get(point.id);
    if (!button) {
      button = document.createElement("button");
      button.className = "marker";
      button.type = "button";
      button.textContent = place.name;
      button.setAttribute("aria-pressed", String(selection === point.id));
      button.addEventListener("click", () => selectPlace(point.id));
      button.addEventListener("pointerdown", (event) => event.stopPropagation());
      markers.append(button);
      markerButtons.set(point.id, button);
    }
    button.style.left = `${point.x}px`;
    button.style.top = `${point.y}px`;
    button.hidden = !point.visible;
  }
}

function showUnavailable() {
  scene?.dispose();
  scene = undefined;
  status.textContent = "三维园景暂时无法显示。你仍可从地点列表查看园中各处。";
  status.hidden = false;
  toolbar.hidden = true;
  markers.replaceChildren();
  markerButtons.clear();
}

gardenButton.addEventListener("click", () => showOverview("garden"));
estateButton.addEventListener("click", () => showOverview("estate"));
document.getElementById("zoom-in").addEventListener("click", () => scene?.zoom(1.24));
document.getElementById("zoom-out").addEventListener("click", () => scene?.zoom(1 / 1.24));

try {
  const { mountGardenScene } = await import("./rendered/garden-scene.js");
  scene = mountGardenScene(viewport, gardenMap, selectPlace, projectMarkers, showUnavailable);
  status.hidden = true;
  toolbar.hidden = false;
  if (selection !== null) scene.focus(selection);
} catch {
  showUnavailable();
}

window.addEventListener("pagehide", (event) => {
  if (!event.persisted) scene?.dispose();
});
