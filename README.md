# Circle Cut

Circle Cut is a React Native (Expo) app that crops photos into circles and saves them in different sizes and formats. All image processing happens on the user's device.

| | |
|---|---|
| App name | Circle Cut |
| Android package | `com.circlecut` |
| Developer | SRIYOG Consulting |
| Support email | app@sriyog.com |
| Category | Photography (suggested; confirm in Play Console) |
| Android version code | 2 |

## Features

- Select images from the photo library or files
- Take a new photo with the camera
- Crop images into a circle
- Zoom, move and rotate the image while editing
- Output sizes: 256px, 500px, 1080px or original size
- Export as PNG, JPG or PDF
- Save, share or print the finished image

## Tech stack

React Native, Expo (SDK 58), Expo Router, TypeScript. Builds are made with EAS Build.

## Run locally

```
npm install
npx expo start
```

## Build

```
npx eas-cli build --platform android --profile preview      # APK for testing on a phone
npx eas-cli build --platform android --profile production   # AAB for Google Play
```

Check your connection before building (`ping -n 20 api.expo.dev`), because the project upload fails on a connection with packet loss.

## Google Play store listing (draft)

**Short description (max 80 characters)**

Crop photos into circles and save them in different sizes and formats.

**Full description**

Circle Cut makes it easy to turn regular photos into circular images for profile pictures, social media, display pictures, and other creative uses.

Features
- Select images from your photo library or files.
- Take a new photo using your camera.
- Crop images into a circular shape.
- Zoom in and out to adjust your image.
- Move and position your image.
- Rotate your image while editing.
- Choose from different output sizes: 256px, 500px, 1080px, or original size.
- Export images in PNG, JPG, and PDF formats.
- Save, share, or print your finished images.

How to use
1. Select an image from your device or take a new photo.
2. Adjust the image using zoom, movement, and rotation controls.
3. Choose your preferred output size and format.
4. Save, share, or print your circular image.

Circle Cut provides a simple way to prepare circular images without complicated editing tools.

## Privacy policy (draft, to be published on a public web page)

**Privacy Policy - Circle Cut**
Effective date: November 23, 2026

1. **Information We Collect.** Circle Cut does not collect or upload your personal information or images to any server. The app does not use analytics, advertising, or user accounts.
2. **Photos and Camera Permissions.** Circle Cut requests access to your photos and files so you can select images for cropping. Camera access is used only when you choose to take a new photo using the app. These permissions are used to provide the app's image-cropping features.
3. **Image Storage and Sharing.** Your cropped images are saved directly to your device. Circle Cut does not upload your images to a server. Images are shared with other apps or people only when you choose to use the sharing feature.
4. **Third-Party Services.** Circle Cut does not use analytics or advertising services and does not require you to create an account.
5. **Data Security.** Since Circle Cut does not collect or transmit your images or personal information to its servers, the app does not maintain a server-side database of user information.
6. **Children's Privacy.** Circle Cut does not knowingly collect personal information from children or other users.
7. **Changes to This Privacy Policy.** This Privacy Policy may be updated if the app's features or privacy practices change. Any updated version will be made available through the privacy policy page.
8. **Contact Us.** Developer: SRIYOG Consulting, Email: app@sriyog.com

## Release checklist

- [x] App name set to "Circle Cut" and final logo added
- [x] Unneeded `SYSTEM_ALERT_WINDOW` permission blocked in `app.json`
- [x] Source code and dependencies checked: no network calls, analytics, ads or accounts
- [x] Release APK tested on a real Android phone
- [x] Package name changed to `com.circlecut` and final production `.aab` rebuilt
- [x] Privacy policy published: https://legal.appstor.io/circle-cut/privacy-policy
- [x] Play Console account ready (organisation account); build uploaded to internal testing
- [ ] Data safety form completed
- [ ] Content rating questionnaire completed
- [ ] Category and developer display name confirmed
- [ ] Store graphics reviewed (512x512 icon, 1024x500 feature graphic, phone screenshots)
- [ ] Final listing review (title, descriptions, contact email, privacy URL, screenshots)
