# ProPulse

A project monitoring dashboard built by Team Yukti for Smart India Hackathon 2026, problem SIH26103. Track progress and spending, review early warnings, and explore how schedule and budget changes affect delivery.

**Start here for Vercel.** This folder is the repository root. The public dashboard works with no API keys, database or sign-in. A new browser starts with 24 fictional project records based on the presentation. Its edits and documents stay in IndexedDB for that browser profile and website address.

## 1. Run locally

Install [Node.js 24](https://nodejs.org/en/download) and [Git](https://git-scm.com/downloads). In VS Code, open the extracted folder containing `package.json`. Open **Terminal → New Terminal** and run these commands in order.

```sh
npm ci
npm run dev
```

Open the local URL printed in the terminal. Use Ctrl+C to stop the dev server. If Windows PowerShell blocks npm scripts, choose **Command Prompt** as the VS Code terminal or use `npm.cmd ci` and `npm.cmd run dev`.

To run the tests, check TypeScript and build the production files, run these commands from the same folder.

```sh
npm test
npm run build
npm run preview
```

The build creates `dist/`. Open the URL printed by the preview command. Opening `index.html` directly from File Explorer skips the build and will not start the application.

## 2. Add the project to GitHub

Extract the ZIP before adding files. Keep `app/`, `public/`, `package.json`, `package-lock.json`, `index.html` and `vercel.json` together. Include the hidden files, especially `.gitignore`. Keep private keys, real environment files, `node_modules/` and `dist/` out of Git.

### New empty repository

Create an [empty GitHub repository](https://github.com/new) without an initial README, license or .gitignore. Run the following commands from the extracted project folder. Replace YOUR-USERNAME and YOUR-REPO with your actual GitHub account and repository names.

```sh
git init -b main
git add .
git status
git commit -m "Add ProPulse project monitoring dashboard"
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPO.git
git push -u origin main
```

### Existing repository with commits

Clone your repository, create a branch and use an empty subfolder so existing project files are preserved.

```sh
git clone https://github.com/YOUR-USERNAME/YOUR-REPO.git
cd YOUR-REPO
git switch -c add-propulse
mkdir propulse
```

Copy the **contents** of the extracted project folder into `propulse/` inside your clone. Check that `propulse/package.json` exists. Then run the following commands from the repository root.

```sh
git add propulse
git status
git commit -m "Add ProPulse dashboard"
git push -u origin add-propulse
```

Open a pull request on GitHub and merge it into the branch that Vercel will deploy. If the repo is already cloned, start at the branch creation step inside your existing clone.

## 3. Deploy on Vercel

1. Go to [Vercel new project](https://vercel.com/new) and connect your GitHub account.
2. Give Vercel access to the repository, select it and choose **Import**.
3. Choose the root directory containing this app's `package.json`. Use `./` for the new repository above, or `propulse` for the existing-repository example.
4. Review the settings below. The included `vercel.json` supplies the framework, install command, build command and output directory.
5. Leave environment variables empty for guest mode. Click **Deploy**.
6. Open the production URL in a private browser window. Confirm the dashboard opens and select **At risk** to test the project filter. Share the production URL. If the host asks for a Vercel login, check the project's Deployment Protection settings.

| Setting | Value |
| --- | --- |
| Framework | Vite |
| Node.js | 24.x |
| Install command | `npm ci --include=dev` |
| Build command | `npm run build` |
| Output directory | `dist` |
| Required environment variables | None |

Push future updates to the connected production branch. Avoid editing the generated files in `dist/` because every build recreates them.

## 4. Try the application

- Select **New project** to set dates, budget in ₹ crore, spending and target progress. Edit a project to record a later update.
- Open **Documents → Add document → Try a sample report → Analyse report**. Check the extracted figures. Choose whether to apply them to the selected project.
- Open **Risk analysis** for suggested actions. In **What-if simulator**, try adjusting one slider. The original record stays unchanged.
- Open **Reports** to download CSV data or use the browser's print dialog to save a weekly PDF.
- To start fresh, open **Settings**, choose the Administrator preview and save. Reopen Settings and choose **Clear samples**. This also deletes files and edits attached to sample projects. It keeps newly created projects.

## 5. Optional email sign-in and cloud storage

Skip this section for a public demonstration. The original hosted site's ChatGPT login and Cloudflare bindings are specific to that host. This edition can instead use Supabase for optional personal accounts, PostgreSQL records and private files.

1. Create a fresh [Supabase project](https://supabase.com/dashboard). Open its SQL Editor and run the complete `supabase/setup.sql` file. This creates a portfolio table and a private document bucket, with account-scoped access policies. Use a dedicated project so unrelated storage policies cannot grant extra access.
2. Under Authentication, enable email sign-in using magic links. Allow signups if you want new users to register. Set the Site URL to the Vercel production URL. Allow the exact production URL with its trailing slash as a redirect. For local testing, allow your actual Vite URL, typically `http://localhost:5173/`. Configure a mail provider for public sign-in and check its limits.
3. In Vercel's project settings add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` using the Supabase project URL and **publishable** key. Both values go into the browser bundle. Never use a database password, service-role key, or secret key in any VITE_ variable.
4. Redeploy. For local development, copy `.env.example` to `.env.local`, set both values and restart Vite. Keep `.env.local` out of Git.
5. Open the profile menu and select **Sign in with email**. Sign in using the emailed link, edit a sample, then reload and confirm the change. Use a second account to check that the first account's records and files stay private. Test a small upload, download and deletion before using real project data.

Guest projects stay in that browser. Signing in opens a separate personal portfolio. Existing hosted accounts, databases, browser records and uploaded documents do not migrate with the source code.

## Features and limits

- React, TypeScript and Vite. No ChatGPT or Cloudflare runtime is required in this edition.
- Local OCR reads printed English using Tesseract. PDF.js extracts PDF text. The reader also accepts DOCX, XLSX, TXT, CSV, Markdown, PNG, JPEG and WebP. File limits are 10 MB, 12 PDF pages and 9,000 characters for the text preview. Review extracted values before applying them.
- The assistant matches keywords against your portfolio. Scores and recommendations use explicit rules. Recent pace is estimated by a linear fit to progress history. No external language model is configured.
- Roles are display previews. They do not implement shared team permissions.
- Guest data is accessible to anyone using the same browser profile. Clearing website data or using a different domain gives a fresh workspace. Export reports before clearing storage. CSV reports are summaries, not full backups.

## File guide

| Path | Contents |
| --- | --- |
| `app/main.tsx` and `app/workspace.tsx` | Application entry, sign-in, navigation and dashboard |
| `app/model.ts` and `app/schema.ts` | Calculations, sample records and validation |
| `app/guest.ts` and `app/cloud.ts` | Browser and optional cloud storage |
| `app/reader.ts` and `app/documents.tsx` | Document reading and the review workflow |
| `app/charts.tsx`, `work.tsx`, `intelligence.tsx` | Charts, tasks, risk analysis, scenarios and reports |
| `app/context.tsx`, `dialog.tsx`, `globals.css` | Shared controls, forms and styling |
| `public/` | Local fonts, artwork, document readers, worker scripts and third-party license notices |
| `supabase/setup.sql` | Optional database and file policies |
| `tests/` | Model, parsing and browser-storage tests |
| `package-lock.json` | Reproducible npm dependency versions |

## Troubleshooting

- **Vercel cannot find package.json** — Check the chosen root directory. A ZIP uploaded as a single repository file cannot be built.
- **npm ci fails** — Make sure the committed `package-lock.json` matches `package.json` and use Node.js 24. Run `npm install` after intentional dependency edits and commit both files.
- **PDF or OCR does not load** — Check that all files under `public/lib/` were committed, including the WASM and English trained-data files. Serve the application at the root of its own domain.
- **Sign-in is missing** — Guest-only mode is the default. Both Supabase variables must be present at build time.
- **An uploaded document is missing** — Check whether you are using the same browser profile, site URL and guest or personal workspace as before.

## Official references

- [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite)
- [Vercel for GitHub](https://vercel.com/docs/git/vercel-for-github)
- [Node.js versions on Vercel](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)
- [Supabase React setup](https://supabase.com/docs/guides/getting-started/quickstarts/reactjs)
- [Passwordless email](https://supabase.com/docs/guides/auth/auth-email-passwordless)
- [Row level security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Storage access controls](https://supabase.com/docs/guides/storage/security/access-control)
