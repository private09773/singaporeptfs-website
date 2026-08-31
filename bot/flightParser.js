// flightParser.js
// Parses plain comma-separated flight lines, e.g.:
// MNL, SIN, 14:30, Scheduled
// Supports multiple flights in one message (one per line).
function parseFlights(content) {
  return content
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => line.split(',').map((part) => part.trim()))
    .filter((parts) => parts.length === 4 && parts.every((p) => p.length > 0))
    .map(([departure, arrival, time, status]) => ({
      departure,
      arrival,
      time,
      status,
    }));
}

module.exports = { parseFlights };