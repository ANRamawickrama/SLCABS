import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, '..', 'data');
const databasePath = path.join(dataDir, 'sunset-tours.sqlite');
const seedPath = path.join(dataDir, 'db.json');

const database = new Database(databasePath);

database.pragma('journal_mode = WAL');

database.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    passwordHash TEXT NOT NULL,
    role TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS packages (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    location TEXT NOT NULL,
    duration TEXT NOT NULL,
    price REAL NOT NULL,
    image TEXT NOT NULL,
    description TEXT NOT NULL,
    highlights TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS gallery (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    image TEXT NOT NULL,
    caption TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS bookings (
    id TEXT PRIMARY KEY,
    customerId TEXT NOT NULL,
    customerName TEXT NOT NULL,
    packageId TEXT NOT NULL,
    packageTitle TEXT NOT NULL,
    travelDate TEXT NOT NULL,
    members INTEGER NOT NULL,
    vehicle TEXT NOT NULL,
    additionalDetails TEXT NOT NULL,
    status TEXT NOT NULL,
    createdAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS reviews (
    id TEXT PRIMARY KEY,
    customerId TEXT NOT NULL,
    name TEXT NOT NULL,
    rating INTEGER NOT NULL,
    comment TEXT NOT NULL,
    createdAt TEXT NOT NULL
  );
`);

function loadSeed() {
  return JSON.parse(readFileSync(seedPath, 'utf8'));
}

function seedDatabase() {
  const counts = {
    users: database.prepare('SELECT COUNT(*) AS count FROM users').get().count,
    packages: database.prepare('SELECT COUNT(*) AS count FROM packages').get().count,
    gallery: database.prepare('SELECT COUNT(*) AS count FROM gallery').get().count,
    bookings: database.prepare('SELECT COUNT(*) AS count FROM bookings').get().count,
    reviews: database.prepare('SELECT COUNT(*) AS count FROM reviews').get().count
  };

  if (counts.users || counts.packages || counts.gallery || counts.bookings || counts.reviews) {
    database.prepare("UPDATE users SET name = ?, passwordHash = ?, role = ? WHERE email = ?").run(
      'Site Owner',
      bcrypt.hashSync('Owner@12345', 10),
      'owner',
      'owner@sunsettours.com'
    );
    return;
  }

  const seed = loadSeed();
  const ownerPasswordHash = bcrypt.hashSync('Owner@12345', 10);

  const insertUsers = database.prepare('INSERT INTO users (id, name, email, passwordHash, role) VALUES (?, ?, ?, ?, ?)');
  const insertPackage = database.prepare('INSERT INTO packages (id, title, location, duration, price, image, description, highlights) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
  const insertGallery = database.prepare('INSERT INTO gallery (id, title, image, caption) VALUES (?, ?, ?, ?)');
  const insertBooking = database.prepare('INSERT INTO bookings (id, customerId, customerName, packageId, packageTitle, travelDate, members, vehicle, additionalDetails, status, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  const insertReview = database.prepare('INSERT INTO reviews (id, customerId, name, rating, comment, createdAt) VALUES (?, ?, ?, ?, ?, ?)');

  const seedTransaction = database.transaction(() => {
    for (const user of seed.users) {
      insertUsers.run(user.id, user.name, user.email, user.id === 'owner-1' ? ownerPasswordHash : user.passwordHash, user.role);
    }

    for (const item of seed.packages) {
      insertPackage.run(item.id, item.title, item.location, item.duration, item.price, item.image, item.description, JSON.stringify(item.highlights));
    }

    for (const item of seed.gallery) {
      insertGallery.run(item.id, item.title, item.image, item.caption);
    }

    for (const item of seed.bookings) {
      insertBooking.run(item.id, item.customerId, item.customerName, item.packageId, item.packageTitle, item.travelDate, item.members, item.vehicle, item.additionalDetails, item.status, item.createdAt);
    }

    for (const item of seed.reviews) {
      insertReview.run(item.id, item.customerId, item.name, item.rating, item.comment, item.createdAt);
    }
  });

  seedTransaction();
}

seedDatabase();

function mapPackage(row) {
  return {
    ...row,
    price: Number(row.price),
    highlights: JSON.parse(row.highlights || '[]')
  };
}

export function getPublicData() {
  const packages = database.prepare('SELECT * FROM packages ORDER BY rowid DESC').all().map(mapPackage);
  const gallery = database.prepare('SELECT * FROM gallery ORDER BY rowid DESC').all();
  const reviews = database.prepare('SELECT * FROM reviews ORDER BY rowid DESC').all();

  return { packages, gallery, reviews };
}

export function getUserByEmail(email) {
  return database.prepare('SELECT * FROM users WHERE email = ? LIMIT 1').get(email);
}

export function createCustomerUser(user) {
  database.prepare('INSERT INTO users (id, name, email, passwordHash, role) VALUES (?, ?, ?, ?, ?)').run(
    user.id,
    user.name,
    user.email,
    user.passwordHash,
    user.role
  );
}

export function getUserById(id) {
  return database.prepare('SELECT * FROM users WHERE id = ? LIMIT 1').get(id);
}

export function createBooking(booking) {
  database.prepare('INSERT INTO bookings (id, customerId, customerName, packageId, packageTitle, travelDate, members, vehicle, additionalDetails, status, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
    booking.id,
    booking.customerId,
    booking.customerName,
    booking.packageId,
    booking.packageTitle,
    booking.travelDate,
    booking.members,
    booking.vehicle,
    booking.additionalDetails,
    booking.status,
    booking.createdAt
  );
}

export function createReview(review) {
  database.prepare('INSERT INTO reviews (id, customerId, name, rating, comment, createdAt) VALUES (?, ?, ?, ?, ?, ?)').run(
    review.id,
    review.customerId,
    review.name,
    review.rating,
    review.comment,
    review.createdAt
  );
}

export function createPackage(item) {
  database.prepare('INSERT INTO packages (id, title, location, duration, price, image, description, highlights) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
    item.id,
    item.title,
    item.location,
    item.duration,
    item.price,
    item.image,
    item.description,
    JSON.stringify(item.highlights)
  );
}

export function updatePackage(id, patch) {
  const current = database.prepare('SELECT * FROM packages WHERE id = ? LIMIT 1').get(id);
  if (!current) return null;

  const next = {
    ...mapPackage(current),
    ...patch,
    price: Number(patch.price ?? current.price),
    highlights: Array.isArray(patch.highlights) ? patch.highlights : mapPackage(current).highlights
  };

  database.prepare('UPDATE packages SET title = ?, location = ?, duration = ?, price = ?, image = ?, description = ?, highlights = ? WHERE id = ?').run(
    next.title,
    next.location,
    next.duration,
    next.price,
    next.image,
    next.description,
    JSON.stringify(next.highlights),
    id
  );

  return next;
}

export function deletePackage(id) {
  database.prepare('DELETE FROM packages WHERE id = ?').run(id);
}

export function createGalleryItem(item) {
  database.prepare('INSERT INTO gallery (id, title, image, caption) VALUES (?, ?, ?, ?)').run(item.id, item.title, item.image, item.caption);
}

export function updateGalleryItem(id, patch) {
  const current = database.prepare('SELECT * FROM gallery WHERE id = ? LIMIT 1').get(id);
  if (!current) return null;

  const next = { ...current, ...patch };
  database.prepare('UPDATE gallery SET title = ?, image = ?, caption = ? WHERE id = ?').run(next.title, next.image, next.caption, id);
  return next;
}

export function deleteGalleryItem(id) {
  database.prepare('DELETE FROM gallery WHERE id = ?').run(id);
}

export function getOwnerOverview() {
  return {
    bookings: database.prepare('SELECT * FROM bookings ORDER BY rowid DESC').all(),
    packages: database.prepare('SELECT * FROM packages ORDER BY rowid DESC').all().map(mapPackage),
    gallery: database.prepare('SELECT * FROM gallery ORDER BY rowid DESC').all(),
    reviews: database.prepare('SELECT * FROM reviews ORDER BY rowid DESC').all(),
    customers: database.prepare("SELECT id, name, email, role FROM users WHERE role = 'customer' ORDER BY rowid DESC").all()
  };
}