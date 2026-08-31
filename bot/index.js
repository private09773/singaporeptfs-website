// index.js
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Client, GatewayIntentBits, Events } = require('discord.js');
const { parseFlights } = require('./flightParser');

const FLIGHT_CHANNEL_ID = process.env.FLIGHT_CHANNEL_ID;
const DB_PATH = path.join(__dirname, '..', 'database', 'flights.json');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

function readDb() {
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    return JSON.parse(raw);
  } catch {
    return { updatedAt: null, flights: [] };
  }
}

function writeDb(flights) {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  fs.writeFileSync(
    DB_PATH,
    JSON.stringify({ updatedAt: new Date().toISOString(), flights }, null, 2)
  );
  console.log(`flights.json now has ${flights.length} flight(s)`);
}

// Each flight is tagged with the Discord message ID it came from,
// so an edit or delete only touches the entries from that message.
function upsertFromMessage(message) {
  if (message.channelId !== FLIGHT_CHANNEL_ID) return;

  const parsed = parseFlights(message.content);
  if (parsed.length === 0) return;

  const db = readDb();
  const withoutThisMessage = db.flights.filter((f) => f.messageId !== message.id);
  const newEntries = parsed.map((flight, i) => ({
    id: `${message.id}-${i}`,
    messageId: message.id,
    ...flight,
  }));

  writeDb([...withoutThisMessage, ...newEntries]);
}

function removeFromMessage(message) {
  const db = readDb();
  const remaining = db.flights.filter((f) => f.messageId !== message.id);
  if (remaining.length !== db.flights.length) writeDb(remaining);
}

client.once(Events.ClientReady, async (c) => {
  console.log(`Logged in as ${c.user.tag}`);

  // Backfill from recent channel history on startup
  try {
    const channel = await client.channels.fetch(FLIGHT_CHANNEL_ID);
    const messages = await channel.messages.fetch({ limit: 50 });
    [...messages.values()].reverse().forEach(upsertFromMessage);
  } catch (err) {
    console.error('Initial sync failed:', err.message);
  }
});

client.on(Events.MessageCreate, upsertFromMessage);
client.on(Events.MessageUpdate, (_old, newMessage) => upsertFromMessage(newMessage));
client.on(Events.MessageDelete, removeFromMessage);

client.login(process.env.DISCORD_TOKEN);