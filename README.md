# ShopSphere

A MERN ecommerce application with a customer storefront and an admin area.

## Stack

- React, Vite, Material UI, Zustand and React Router
- Node.js, Express and MongoDB with Mongoose
- Cloudinary for product images, Razorpay for payments and Nodemailer for email

## Local setup

Install Node.js 22.12 or later and MongoDB, then install dependencies in each application.

```bash
cd server
npm ci
cd ../client
npm ci
```

Copy `server/.env.example` and `client/.env.example` to `.env` in their respective directories. Fill in the values for your local services. See [the setup notes](SETUP_AUTH.md) for the Google sign-in configuration.

Start the applications in separate terminals.

```bash
cd server
npm run dev
```

```bash
cd client
npm run dev
```

Open the URL printed by Vite. Product data can be added through the admin interface. The server also provides a seed command for a disposable development database. Review `server/seed/seed.js` before running it.

## Checks

```bash
cd server
npm test
```

```bash
cd client
npm test
npm run lint
npm run build
```

## Structure

- `client/src/pages/` contains storefront, account and admin screens.
- `client/src/services/` contains API clients.
- `server/routes/` and `server/controllers/` handle application requests.
- `server/models/` defines the data models.
- `client/tests/` and `server/tests/` contain the current automated checks. Client tests include cart interactions and independent homepage loading states. The browser interaction tests use jsdom and Vite.
