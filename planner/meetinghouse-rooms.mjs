export const rooms = [
  ["Ward Building", "Use when the activity is listed for the building as a whole."],
  ["Room 102", "Upper hallway on the map, left of the double doors."],
  ["Room 103", "Upper hallway, right of the double doors."],
  ["Room 104", "Between Room 103 and the Kitchen."],
  ["Kitchen", "Between Room 104 and Rooms 105–107."],
  ["Young Women Room (105–107)", "Upper hallway, right of the Kitchen."],
  ...[105,106,107].map(n=>["Room "+n,"Young Women rooms next to the kitchen."]),
  ["Room 108", "Between Rooms 105–107 and the Relief Society Room."],
  ["Relief Society Room", "Upper-right corner of the map."],
  ["Gym", "Center of the map."],
  ["Gym (Chapel Side)", "Half of the gym nearest the chapel."],
  ["Gym (Platform Side)", "Half of the gym nearest the platform."],
  ["Platform", "Marked Platform/Nursery on the map."],
  ...[109,110,111].map(n=>["Room "+n,"Hallway next to the Primary room."]),
  ["Chapel","Across from the gym."],
  ["Primary Room", "Lower-right corner of the map."],
  ["High Council Room", "Lower hallway, next to the stake offices."],
  ["Parking Lot", "Outside the building."],
  ["Pavilion", "Outside the building."],
];
export const reservationNote = "Listing a room here does not reserve it. For a required reservation, book in the Church calendar first and check for the imported event.";
export const roomSuggestion = (defaults, auxiliary, subgroup = "") =>
  defaults.find(row => row.auxiliary_slug === auxiliary && row.subgroup === subgroup)?.room_name ||
  defaults.find(row => row.auxiliary_slug === auxiliary && !row.subgroup)?.room_name || "";
