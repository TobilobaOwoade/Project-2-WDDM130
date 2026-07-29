# Student Service Portal

WDDM130 Project 2: a multi-page server-rendered application built with Node.js, Express, EJS, and `express-fileupload`.

## Features

- Home, About, Service Request, and Results/Confirmation pages
- Shared EJS header and footer partials
- Server-side validation with preserved form values and clear error messages
- Student ID and email format checks
- JPG, PNG, and WebP student card uploads (maximum 2 MB)
- Generated request number, response time, fee, timestamp, and summary
- Responsive, accessible interface
- Vercel-ready configuration

## Run locally

1. Install dependencies: `npm install`
2. Start the application: `npm start`
3. Visit `http://localhost:3000`

For automatic restarts while editing, use `npm run dev`.

## Test

Run `npm test` to verify page routes, validation, file upload processing, confirmation output, and the custom 404 page.

## Deploy

Push the project to GitHub, import the repository into Vercel, and deploy. The included `vercel.json` routes all requests through the Express application.
