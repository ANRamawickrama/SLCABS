# Sunset Tours

A full-stack tour booking website built with React and Node.js.

## Features

- Public browsing of tour packages, previous tour images, and customer reviews
- Customer registration and login
- Booking flow with date, member count, vehicle selection, and additional details
- Owner-only dashboard for managing bookings, tour packages, and gallery images
- Soft light-purple visual theme with animated, polished UI

## Owner Login

- Email: `owner@sunsettours.com`
- Password: `Owner@12345`

## Project Structure

- `src/` - React frontend
- `server/` - Express API

## Development

Install dependencies in both the root and `server/` folder, then run the client and API.

```bash
npm install
npm install --prefix server
npm run dev
```

The frontend runs on Vite and proxies `/api` requests to the Node.js server.

## Database

The backend now uses a local SQLite database at `server/data/sunset-tours.sqlite`.
The database is seeded automatically from the included sample data on first run.

## Logo

Place the provided logo image at `public/logo.png` so the navbar shows the brand image. If you don't add a logo the site will fall back to the text brand.
