# Deploying TaskMind AI

Database on Neon, backend on Render, frontend on Vercel, in that order, because each one needs
an address from the one before. All three have free plans.

Button names can change. If one looks different, choose the closest match.

**Never put these in GitHub, chat, screenshots or your video:** the database connection string,
the Gemini key, and `JWT_SECRET`.

## 1. Database (Neon)

1. Create a project at https://neon.com. Choose the **Singapore** region, to match the backend.
2. Create a database named `taskmind` for the live app.
   Keep it separate from the databases on your computer and from `taskmind_test`.
3. Click **Connect**, choose the `taskmind` database and copy the connection string.
   It starts with `postgresql://`. Pooling can stay on.

## 2. Code (GitHub)

1. Create a new, empty, **public** repository on GitHub named `taskmind-ai`.
   Do not add a README there, because the project already has one.
2. In the `taskmind-ai` folder on your computer (skip the first line if it is already a
   Git repository):

   ```
   git init -b main
   git add .
   git status
   ```

3. Read the list. It must **not** contain `backend/.env` or `frontend/.env`.
   Files named `.env.example` are fine.
4. Then:

   ```
   git commit -m "TaskMind AI"
   git remote add origin https://github.com/YOUR-NAME/taskmind-ai.git
   git push -u origin main
   ```

5. Open the **Actions** tab on GitHub. After a few minutes, **Tests** should have a green tick.

If you ever push a secret by accident, deleting the file is not enough, because Git keeps the
history. Create a new key or password and delete the old one.

## 3. Backend (Render)

1. At https://render.com choose **New > Blueprint** and connect the repository.
   Render reads `render.yaml` and shows one service, `taskmind-api`.
2. Enter the values it asks for:

   | Name | Value |
   |---|---|
   | `DATABASE_URL` | The Neon connection string from step 1 |
   | `GEMINI_API_KEY` | Your key from Google AI Studio |
   | `CORS_ORIGINS` | `http://localhost:5173` for now. You change it in step 5 |

   Render creates `JWT_SECRET` by itself.
3. Deploy. The log should end with `Uvicorn running on http://0.0.0.0:...`.
4. Copy the service's address, such as `https://taskmind-api.onrender.com`. Yours may have extra
   letters. Open it: you should see the API documentation.

## 4. Frontend (Vercel)

1. At https://vercel.com choose **Add New > Project** and import the repository.
2. Set **Root Directory** to `frontend`.
3. Under **Environment Variables** add `VITE_API_URL` with your Render address from step 3.
   No `/` at the end.
4. Deploy, then copy the main address, such as `https://taskmind-ai.vercel.app`.
   Use the short production address, not the long one that changes with every deployment.

## 5. Connect them

1. On Render, open the service's **Environment** page and set `CORS_ORIGINS` to your Vercel
   address. Save, and let it redeploy.
2. On your computer, in `backend/` with the virtual environment active:

   ```
   python -m scripts.check_live https://YOUR-API.onrender.com https://YOUR-APP.vercel.app
   ```

   It tries every main feature on the live app, including about 6 real Gemini requests, then deletes
   its temporary accounts. All 17 checks should pass.
3. Open the Vercel address in a private window and on your phone. Create an account and try
   each screen.

## When something fails

| What you see | Likely cause |
|---|---|
| "Could not reach the server" on the website | `CORS_ORIGINS` does not match your Vercel address, or `VITE_API_URL` is wrong. Browser tools (F12) > Console says which |
| Vercel build: "Set VITE_API_URL in Vercel..." | The variable is missing or does not start with `https://` |
| You changed `VITE_API_URL` and nothing happened | It is built into the files. Redeploy on Vercel |
| Render log: "Field required" | The environment variable named above it is missing |
| Render log: "password authentication failed" | Copy the Neon connection string again, including the password |
| "AI features are not set up on this server" | `GEMINI_API_KEY` is missing on Render |
| "The AI service is not set up correctly" | The key is wrong, or `GEMINI_MODEL` names a model you cannot use. The Render log has Google's error code |
| "The AI service is busy" | You reached Gemini's free limit. Wait a minute; if it persists, the daily limit is used up |
| First visit takes about a minute | Normal: Render's free plan sleeps after 15 idle minutes |

## Before the evaluator looks

- Open the site yourself a few minutes before a scheduled demo, so the server is awake.
- Do not delete or pause the Neon, Render or Vercel projects until you have the result.
