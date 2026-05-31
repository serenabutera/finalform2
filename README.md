# FORM — Getting it onto your iPhone (no terminal, no commands)

Everything below is done by clicking buttons and dragging files on websites.
Total time: about 15 minutes. Cost: free.

------------------------------------------------------------
WHAT YOU'RE DOING (the big picture)
------------------------------------------------------------
1. Put this folder online for free using a website called Vercel.
2. Vercel gives you a web link.
3. You open that link on your iPhone and "Add to Home Screen."
4. Now it's an icon on your phone that opens like an app.

------------------------------------------------------------
STEP 1 — Make a free GitHub account
------------------------------------------------------------
GitHub is where your project files will live online.
  1. Go to https://github.com
  2. Click "Sign up" and make a free account.

------------------------------------------------------------
STEP 2 — Upload this folder to GitHub (all in the browser)
------------------------------------------------------------
  1. While logged in to GitHub, go to https://github.com/new
  2. Repository name: type   form-app
  3. Leave everything else as-is. Click "Create repository".
  4. On the next page, click the link that says
     "uploading an existing file" (it's in the middle of the page).
  5. Open this "form-app" folder on your computer.
     Select ALL the files and folders inside it
     (index.html, package.json, vite.config.js, the src folder,
      the public folder, .gitignore) and DRAG them onto the
      GitHub upload box.
     - Tip: you can drag the whole contents at once.
  6. Wait for the files to finish uploading (you'll see them listed).
  7. Click the green "Commit changes" button.

------------------------------------------------------------
STEP 3 — Connect Vercel and deploy
------------------------------------------------------------
  1. Go to https://vercel.com
  2. Click "Sign Up" and choose "Continue with GitHub"
     (this links the two accounts — click Authorize if asked).
  3. On your Vercel dashboard, click "Add New..." then "Project".
  4. You'll see your "form-app" repository in the list.
     Click "Import" next to it.
  5. Don't change any settings. Just click "Deploy".
  6. Wait about a minute. When it's done you'll see confetti
     and a screen with your live website preview.
  7. Click "Continue to Dashboard", then click the "Visit" button
     (or the domain link, something like form-app-xxxx.vercel.app).
     That link is your app. Copy it.

------------------------------------------------------------
STEP 4 — Put it on your iPhone home screen
------------------------------------------------------------
  1. On your iPhone, open SAFARI (must be Safari, not Chrome).
  2. Go to your vercel.app link from Step 3.
  3. Tap the Share button (the square with an arrow pointing up,
     at the bottom of the screen).
  4. Scroll down and tap "Add to Home Screen".
  5. Tap "Add" in the top right.
  6. Done — there's now a FORM icon on your home screen.
     Tapping it opens the app fullscreen, no browser bars.

------------------------------------------------------------
IMPORTANT — about your data
------------------------------------------------------------
Your habits, moods, journals, etc. are saved INSIDE your phone's
browser for this app. That means:
  - Your data stays private on your device.
  - It is NOT automatically synced to other devices.
  - Use Settings > Backup & Restore > "Export Backup" once a month
    (the app will remind you) and keep that file somewhere safe,
    like your Notes, email, or iCloud Drive.
  - If you ever get a new phone, install the app the same way and
    use "Restore" to load your backup file.

------------------------------------------------------------
MAKING CHANGES LATER
------------------------------------------------------------
If you want to change the app later, you edit the files in your
GitHub "form-app" repo (you can edit right in the browser), and
Vercel automatically rebuilds and updates your live link within
a minute. Nothing to reinstall on your phone.
