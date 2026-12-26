# PAKAI for Android

The same interface as the website, packed into an app. It works without internet. With internet, Gemini works too, through the PAKAI website.

## Build
```
node android/web/build.mjs
cd android
gradlew assembleRelease
```
Needs `npm install` in `app/`, Android Studio's JDK in `JAVA_HOME` and the SDK path in `local.properties`. The APK is in `app/build/outputs/apk/release/`. Raise `versionCode` in `app/build.gradle` for every update.

## Good to know
- Clothes, photos and outfits are saved on the phone only. Uninstalling the app deletes them.
- There is no Gemini key in the app. `Online.java` sends AI requests to the PAKAI website, which holds the key. Change `SERVER` there if the address changes.
- Without a connection, outfits use PAKAI's own matching.
- The APK is signed with this computer's debug key, which is fine for installing it directly. The Play Store needs the owner's own signing key and an `.aab` file.
