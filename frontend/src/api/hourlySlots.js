export const HOURLY_SLOTS = [
  { key: "08:00-09:00", start: "08:00", end: "09:00", label: "8:00 AM - 9:00 AM" },
  { key: "09:00-10:00", start: "09:00", end: "10:00", label: "9:00 AM - 10:00 AM" },
  { key: "10:00-11:00", start: "10:00", end: "11:00", label: "10:00 AM - 11:00 AM" },
  { key: "11:00-12:00", start: "11:00", end: "12:00", label: "11:00 AM - 12:00 PM" },
  { key: "13:00-14:00", start: "13:00", end: "14:00", label: "1:00 PM - 2:00 PM" },
  { key: "14:00-15:00", start: "14:00", end: "15:00", label: "2:00 PM - 3:00 PM" },
  { key: "15:00-16:00", start: "15:00", end: "16:00", label: "3:00 PM - 4:00 PM" },
  { key: "16:00-17:00", start: "16:00", end: "17:00", label: "4:00 PM - 5:00 PM" }
];

export function formatTime12h(time) {
  const [hours, minutes] = String(time || "00:00").slice(0, 5).split(":").map(Number);
  const period = hours >= 12 ? "PM" : "AM";
  const displayHour = hours % 12 || 12;
  return `${displayHour}:${String(minutes).padStart(2, "0")} ${period}`;
}

export function slotKey(startTime, endTime) {
  return `${String(startTime || "").slice(0, 5)}-${String(endTime || "").slice(0, 5)}`;
}
