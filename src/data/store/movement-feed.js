import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from './connection.js';
import { toMovement } from './mappers.js';

const readers = new Map();
let feed = null;
let last = null;

function deliver(reader) {
  if (last) reader.onData(last.filter((m) => m.clientAt >= reader.since));
}

function listen(code) {
  const since = Math.min(...[...readers.values()].map((r) => r.since));
  if (feed && feed.code === code && feed.since <= since) return;
  feed?.stop();
  last = null;
  const q = query(collection(db, 'foyers', code, 'mouvements'), where('clientAt', '>=', since));
  const stop = onSnapshot(q, (snapshot) => {
    last = snapshot.docs.map((d) => toMovement(d.id, d.data())).filter(Boolean);
    readers.forEach(deliver);
  }, (error) => {
    last = null;
    feed = null;
    readers.forEach((reader) => reader.onError(error));
  });
  feed = { code, since, stop };
}

export function readMovements(code, name, since, onData, onError) {
  if (!db || !code) return;
  const reader = { since, onData, onError };
  readers.set(name, reader);
  listen(code);
  deliver(reader);
}

export function stopReading(name) {
  readers.delete(name);
  if (readers.size) return;
  feed?.stop();
  feed = null;
  last = null;
}
