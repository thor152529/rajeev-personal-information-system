# Personal Information System

A plain HTML/CSS/JavaScript frontend with a Vercel serverless API and Supabase PostgreSQL database.

## Local development

1. Install Node.js (LTS).
2. Run `npm install`.
3. Create a `.env` file:
   `DATABASE_URL="YOUR_SUPABASE_TRANSACTION_POOLER_CONNECTION_STRING"`
4. Run `npm run dev`.
5. Open the URL printed by Vercel CLI, normally `http://localhost:3000`.

Before running the application, execute `schema.sql` in Supabase SQL Editor to create the `profiles` table.

## Vercel deployment

Deploy this repository to Vercel and add the `DATABASE_URL` environment variable under Project Settings > Environment Variables.

Use the Supabase Transaction Pooler connection string for the serverless API.

Do not commit `.env` or expose the database password in frontend code.
