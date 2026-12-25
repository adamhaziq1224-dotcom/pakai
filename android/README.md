# PAKAI for Android

The same interface as the website, packed into an app. It works without internet and needs no internet permission.

## Build
```
node android/web/build.mjs
cd android
gradlew assembleRelease
```
Needs `npm install` in `app/`, Android Studio's JDK in `JAVA_HOME` and the SDK path in `local.properties`. The APK is in `app/build/outputs/apk/release/`. Raise `versionCode` in `app/build.gradle` for every update.

## Good to know
- Clothes, photos and outfits are saved on the phone only. Uninstalling the app deletes them.
- There is no Gemini key in the app. Outfits use PAKAI's own matching. Online AI needs a PAKAI server.
- The APK is signed with this computer's debug key, which is fine for installing it directly. The Play Store needs the owner's own signing key and an `.aab` file.
