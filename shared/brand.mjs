// @ts-check
export const foxMark = `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" viewBox="0 0 66 62" width="66" height="62">
  <path fill="#f26528" d="M1 1L21 15H45L65 1V35L33 61L1 35Z"/>
  <path fill="#ffa35f" d="M1 1L21 15L1 35M65 1L45 15L65 35"/>
  <path fill="#df4718" d="M21 15H45L33 49Z"/>
  <path fill="#fff3dc" d="M1 35L23 34L33 49L43 34L65 35L33 61Z"/>
  <path fill="#252a35" d="M10 25H19L24 32H16ZM56 25H47L42 32H50ZM26 44H40L33 52Z"/></svg>`;

export const editions = {
  porcelain: {
    label: "瓷白", dark: false, shell: "#f4f0e8", light: "#fffaf0", ink: "#242833", muted: "#66615d",
    panel: "#fffcf7", tray: "#ddd5c9", edge: "#bfb6aa", tile: "#fffefa", base: "#f8f4ed",
    accent: "#bb4316", active: "#ffd9c0", check: "#d2dfd9", hero: "#303441",
  },
  "midnight-blue": {
    label: "午夜蓝", dark: true, shell: "#0c162b", light: "#1c3557", ink: "#f3f7ff", muted: "#b0c2da",
    panel: "#16253d", tray: "#0b1529", edge: "#081121", tile: "#2a4163", base: "#1b304f",
    accent: "#ffab76", active: "#51352e", check: "#3e5a7d", hero: "#213961",
  },
  forest: {
    label: "森林绿", dark: true, shell: "#0e2521", light: "#294b3b", ink: "#fff9ea", muted: "#b9cebf",
    panel: "#19372f", tray: "#0b221c", edge: "#061b16", tile: "#305649", base: "#214236",
    accent: "#ffb87f", active: "#5a3e28", check: "#436759", hero: "#23483e",
  },
  carbon: {
    label: "极简黑", dark: true, shell: "#101012", light: "#252529", ink: "#fafafa", muted: "#bdbdc4",
    panel: "#1c1c20", tray: "#0b0b0c", edge: "#050506", tile: "#323236", base: "#27272b",
    accent: "#ff9d68", active: "#503024", check: "#48484c", hero: "#29292e",
  },
};

/** @param {string} id */
export function editionFor(id) {
  return Object.prototype.hasOwnProperty.call(editions, id) ? editions[/** @type {keyof typeof editions} */ (id)] : undefined;
}

/** @param {typeof editions[keyof typeof editions]} edition */
export function palette(edition) {
  const { label, dark, ...colors } = edition;
  /** @type {Record<string,string>} */
  const vars = {};
  for (const [key, value] of Object.entries(colors)) vars["--gf-" + key] = value;
  return {
    ...vars,
    "--gf-rim": dark ? "#ffffff25" : "#fff",
    "--gf-line": dark ? "#ffffff26" : "#30211524",
    "--gf-shadow": dark ? "#0004" : "#48250618",
    "--gf-key": "linear-gradient(145deg,var(--gf-tile),var(--gf-base))",
    "--gf-orange": "linear-gradient(145deg,#ff894d,#ec5218)",
  };
}
