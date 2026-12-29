# UWorkSphere desktop app

Opens https://uworksphere.com in its own window on Windows, macOS and Linux.

## Test on your computer
Install Node.js 22 or newer, then run:

    npm install
    npm start

To test against another address (macOS/Linux):

    UWS_URL=http://localhost:3000/auth/login npm start

Windows PowerShell:

    $env:UWS_URL="http://localhost:3000/auth/login"; npm start

## Add the update popup to your website
Copy these from `website-update-popup` into your Next.js project:

1. `app/api/version/route.ts`
2. `components/UpdateBanner.tsx`, then add `<UpdateBanner />` inside `<body>` in `app/layout.tsx`
3. The code in `next.config.example.js`, merged into your own next.config file

If your project uses a `src` folder, put `app` and `components` inside it.
If middleware protects your API routes, leave `/api/version` public.
If you build in Docker or without git, set a new `BUILD_ID` for every build.
Then deploy. The popup appears from the next deployment after this one.

## Make the installers
1. Create a **public** GitHub repository and push this folder to it.
   Installed apps can only download updates from a public repository.
   There are no passwords or keys in this folder. Do not add your website code to it.
2. Run:

       git tag v1.0.0
       git push origin v1.0.0

3. Open the Actions tab and wait for the build to finish.
   The installers then appear under Releases.

## Release a new version of the desktop app
Only needed when you change this folder, not when you change the website.

    npm version patch
    git push --follow-tags

Windows and Linux users then see "New update available" with an install button.

## Icon
Replace `build/icon.png` with your own logo: square PNG, 1024 x 1024.

## macOS self-updates
These need a paid Apple Developer account. Once signing is set up in GitHub
Actions, change `MAC_BUILD_IS_SIGNED` to `true` in `main.js`.
