import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { authenticate, requireRole, signUser } from './auth.js';
import {
  createBooking,
  createCustomerUser,
  createGalleryItem,
  createPackage,
  createReview,
  deleteGalleryItem,
  deletePackage,
  getOwnerOverview,
  getPublicData,
  getUserByEmail,
  updateGalleryItem,
  updatePackage
} from './db.js';

const app = express();
const port = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

function publicSnapshot(db) {
  return db;
}

app.get('/api/public/site-data', async (_req, res) => {
  res.json(publicSnapshot(getPublicData()));
});

app.post('/api/auth/register', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ message: 'Name, email, and password are required.' });
  }

  const normalizedEmail = String(email).toLowerCase().trim();
  const existing = getUserByEmail(normalizedEmail);
  if (existing) {
    return res.status(409).json({ message: 'Email already exists.' });
  }

  const user = {
    id: randomUUID(),
    name: String(name).trim(),
    email: normalizedEmail,
    passwordHash: await bcrypt.hash(password, 10),
    role: 'customer'
  };

  createCustomerUser(user);

  const token = signUser(user);
  return res.status(201).json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required.' });
  }

  const user = getUserByEmail(String(email).toLowerCase().trim());
  if (!user) {
    return res.status(401).json({ message: 'Invalid credentials.' });
  }

  const matched = await bcrypt.compare(password, user.passwordHash);
  if (!matched) {
    return res.status(401).json({ message: 'Invalid credentials.' });
  }

  const token = signUser(user);
  return res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

app.get('/api/me', authenticate, async (req, res) => {
  res.json({ id: req.user.sub, name: req.user.name, email: req.user.email, role: req.user.role });
});

app.post('/api/bookings', authenticate, requireRole('customer'), async (req, res) => {
  const { packageId, travelDate, members, vehicle, additionalDetails } = req.body;
  if (!packageId || !travelDate || !members || !vehicle) {
    return res.status(400).json({ message: 'Package, travel date, members, and vehicle are required.' });
  }

  const selectedPackage = getPublicData().packages.find((item) => item.id === packageId);
  if (!selectedPackage) {
    return res.status(404).json({ message: 'Package not found.' });
  }

  const booking = {
    id: randomUUID(),
    customerId: req.user.sub,
    customerName: req.user.name,
    packageId,
    packageTitle: selectedPackage.title,
    travelDate,
    members: Number(members),
    vehicle,
    additionalDetails: additionalDetails || '',
    status: 'Pending',
    createdAt: new Date().toISOString()
  };

  createBooking(booking);

  res.status(201).json(booking);
});

app.post('/api/reviews', authenticate, requireRole('customer'), async (req, res) => {
  const { rating, comment } = req.body;
  if (!comment) {
    return res.status(400).json({ message: 'Review text is required.' });
  }

  const review = {
    id: randomUUID(),
    customerId: req.user.sub,
    name: req.user.name,
    rating: Number(rating) || 5,
    comment: String(comment).trim(),
    createdAt: new Date().toISOString()
  };

  createReview(review);

  res.status(201).json(review);
});

app.get('/api/owner/overview', authenticate, requireRole('owner'), async (_req, res) => {
  res.json(getOwnerOverview());
});

app.post('/api/owner/packages', authenticate, requireRole('owner'), async (req, res) => {
  const { title, location, duration, price, image, description, highlights = [] } = req.body;
  if (!title || !location || !duration || !price || !image || !description) {
    return res.status(400).json({ message: 'All package fields are required.' });
  }

  const item = {
    id: randomUUID(),
    title: String(title).trim(),
    location: String(location).trim(),
    duration: String(duration).trim(),
    price: Number(price),
    image: String(image).trim(),
    description: String(description).trim(),
    highlights: Array.isArray(highlights) ? highlights : []
  };

  createPackage(item);

  res.status(201).json(item);
});

app.put('/api/owner/packages/:id', authenticate, requireRole('owner'), async (req, res) => {
  const { id } = req.params;
  const patch = req.body;

  const updated = updatePackage(id, patch);
  if (!updated) {
    return res.status(404).json({ message: 'Package not found.' });
  }

  res.json(updated);
});

app.delete('/api/owner/packages/:id', authenticate, requireRole('owner'), async (req, res) => {
  const { id } = req.params;
  deletePackage(id);
  res.status(204).end();
});

app.post('/api/owner/gallery', authenticate, requireRole('owner'), async (req, res) => {
  const { title, image, caption } = req.body;
  if (!title || !image || !caption) {
    return res.status(400).json({ message: 'All gallery fields are required.' });
  }

  const item = { id: randomUUID(), title, image, caption };
  createGalleryItem(item);

  res.status(201).json(item);
});

app.put('/api/owner/gallery/:id', authenticate, requireRole('owner'), async (req, res) => {
  const { id } = req.params;
  const updated = updateGalleryItem(id, req.body);
  if (!updated) {
    return res.status(404).json({ message: 'Gallery item not found.' });
  }

  res.json(updated);
});

app.delete('/api/owner/gallery/:id', authenticate, requireRole('owner'), async (req, res) => {
  const { id } = req.params;
  deleteGalleryItem(id);
  res.status(204).end();
});

app.listen(port, () => {
  console.log(`Sunset Tours API running on port ${port}`);
});
