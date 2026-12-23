# WhatsApp Group Random Draw

A mobile-friendly, shared random-number draw app using React, Vite and Supabase.

## Features
- Organizer creates a draw room and enters participant names.
- App creates a unique private access code for each participant.
- Each participant opens the same room URL, selects their name and enters their code.
- The database assigns one unused number from 1 to the participant count.
- A participant cannot draw twice; numbers cannot repeat.
- Results refresh for everyone every 3 seconds.

## 1. Create Supabase project
1. Go to https://supabase.com and create a project.
2. Open **SQL Editor**.
3. Paste all content from `supabase.sql` and run it.
4. Open **Project Settings > API** (or API Keys).
5. Copy the Project URL and the publishable/anon key. Never use a `service_role` or secret key in the browser.

## 2. Configure the app
1. Copy `.env.example` to `.env`.
2. Fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. Install Node.js (LTS), then run:
   ```bash
   npm install
   npm run dev
   ```
4. Open the local URL shown by Vite to test.

## 3. Deploy to Vercel
1. Upload this project folder to a new GitHub repository.
2. Sign in at https://vercel.com and import that repository.
3. In Vercel project settings, add environment variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Deploy. Vercel will build with `npm run build`.
5. Share the deployed room URL in WhatsApp.

## How to run a draw
1. Organizer opens the site and creates a session with participant names.
2. Save the generated participant codes. Send each code privately to its matching participant.
3. Share the room link in the WhatsApp group.
4. Each participant opens the link, selects their own name, enters their private code, and presses **SPIN / RANDOM DRAW**.
5. Everyone sees the results update automatically.

## Important notes
- This starter uses a private per-participant access code as a lightweight identity check. Send codes privately; do not post the full code list in the WhatsApp group.
- Anyone who knows a participant's code can draw for that participant. For stronger identity verification, add phone OTP or a proper login flow.
- The app does not currently include admin cancellation, editing participants after creation, or resetting a completed draw. Create a new room for a new draw.
- Keep the Supabase `service_role` key secret. Only the publishable/anon key belongs in the Vercel frontend environment.
- Supabase free-plan quotas and Vercel deployment limits may change; check their current plans before relying on a large event.
