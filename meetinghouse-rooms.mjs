import {active} from "./catalog.mjs";
export const rooms=[["Ward Building","General location"],...active.map(x=>[x.name,""])];
export const reservationNote = "Listing a room here does not reserve it. For a required reservation, book in the Church calendar first and check for the imported event.";
export const roomSuggestion = (defaults, auxiliary, subgroup = "") =>
  defaults.find(row => row.auxiliary_slug === auxiliary && row.subgroup === subgroup)?.room_name ||
  defaults.find(row => row.auxiliary_slug === auxiliary && !row.subgroup)?.room_name || "";
