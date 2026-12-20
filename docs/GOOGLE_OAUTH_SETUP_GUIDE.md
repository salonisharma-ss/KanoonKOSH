# Google Sign-In & Sign-Up Setup Guide for KanoonKOSH (Beginner-Friendly)

KanoonKOSH already has the Google OAuth 2.0 / OpenID Connect code implemented (`convex/auth.ts`, `convex/lib/authPolicy.ts`, `convex/http.ts`, `components/AuthForm.tsx`, and `/profile`). It only needs your own **Google Cloud Client ID** and **Client Secret** stored securely in Convex environment variables.

---

## Step 1: Open Google Cloud Console
1. Open [Google Cloud Console](https://console.cloud.google.com/) in your browser and sign in with your Google account.
2. In the top project dropdown, click **Select a project → New Project**.
3. Name the project `KanoonKOSH` and click **Create** (select it once created).

---

## Step 2: Configure the OAuth Consent Screen
1. In the left navigation menu, go to **APIs & Services → OAuth consent screen** (or **Google Auth Platform → Branding / Audience**).
2. Choose **External** user type and click **Create**.
3. Fill in the required fields:
   - **App name:** `KanoonKOSH`
   - **User support email:** your support email address
   - **Authorized domains:**
     - `nyaya-setu-henna.vercel.app` (and your custom domain later if you add one)
     - `convex.site` (required because the Convex OAuth callback URL is hosted on `.convex.site`)
   - **Developer contact information:** your email address
4. Under **Scopes**, ensure these standard OIDC scopes are selected:
   - `openid`
   - `.../auth/userinfo.email`
   - `.../auth/userinfo.profile`
5. While in **Testing** publishing status, add your test Gmail addresses under **Test users**. When ready for public launch, submit/publish the consent screen to **In production**.

---

## Step 3: Create the OAuth 2.0 Client ID Credentials
1. Go to **APIs & Services → Credentials → + Create Credentials → OAuth client ID**.
2. Set **Application type** to **Web application** and **Name** to `KanoonKOSH Web Client`.
3. Under **Authorized JavaScript origins**, add BOTH:
   - `http://localhost:3000`
   - `https://nyaya-setu-henna.vercel.app`
4. Under **Authorized redirect URIs**, enter your **Convex `.convex.site` callback URI** (note: `.convex.site`, NOT `.vercel.app` or `.convex.cloud`):
   - **Current Development Convex deployment:**
     `https://confident-tiger-448.convex.site/api/auth/callback/google`
   - **Dedicated Production Convex deployment (when created):**
     `https://<YOUR-PRODUCTION-CONVEX-SLUG>.convex.site/api/auth/callback/google`
5. Click **Create**. Google will display your:
   - **Client ID** (looks like `1234567890-abcdefg.apps.googleusercontent.com`)
   - **Client Secret** (looks like `GOCSPX-...`)

**Important:** NEVER commit the Client Secret into GitHub, `.env.local`, or chat messages.

---

## Step 4: Configure Credentials Securely in Convex Dashboard
Set the credentials directly on your Convex deployment (NOT inside `.env` committed to Git):

Option A — **Via Terminal (Recommended):**
```bash
npx convex env set AUTH_GOOGLE_ID "<YOUR_CLIENT_ID>"
npx convex env set AUTH_GOOGLE_SECRET "<YOUR_CLIENT_SECRET>"
# Ensure SITE_URL matches where your browser accesses the app:
# For local testing:
npx convex env set SITE_URL "http://localhost:3000"
# For Vercel production deployment (dedicated prod Convex):
npx convex env set SITE_URL "https://nyaya-setu-henna.vercel.app" --prod
```

Option B — **Via Convex Dashboard UI:**
1. Open [dashboard.convex.dev](https://dashboard.convex.dev/) → select your `nyayasetu` project (`dev` or `prod` deployment).
2. Click **Settings → Environment Variables → Add Variable**:
   - Name: `AUTH_GOOGLE_ID` → Value: your Google Client ID
   - Name: `AUTH_GOOGLE_SECRET` → Value: your Google Client Secret
   - Verify `SITE_URL` matches `http://localhost:3000` (for dev) or `https://nyaya-setu-henna.vercel.app` (for production).

---

## Step 5: Verify End-to-End Flow
1. Visit `/signup` or `/login` and click **Continue with Google** (or **Sign up with Google**).
2. Select your Google account and grant consent.
3. Confirm:
   - **New Google User:** Redirects back and prompts you to choose **Client / Citizen** or **Lawyer / Legal Professional** (advocates remain `pending` KYC verification and are never auto-verified).
   - **Existing Email/Password User without Link:** Redirects safely with the conflict message instructing you to sign in via password and link Google in **Profile → Security → Verify Ownership & Link Google**.
   - **Returning Google User:** Signs straight into `/user-dashboard` or `/dashboard` (enforcing 2FA OTP if enabled).
