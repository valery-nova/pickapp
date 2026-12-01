# mobile

Native Flutter app (no WebView). Talks to `apps/backend` through `PickappRepository`.

```bash
flutter pub get
flutter analyze && flutter test
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:4000   # Android emulator -> host backend
```

- `API_BASE_URL` is the backend origin (or the panel, which proxies `/api`). Debug builds default to `http://10.0.2.2:4000`; release builds have no default and show a configuration screen.
- Platform folders (`android/`) are not committed; `.github/workflows/flutter-apk.yml` generates them with `flutter create` and patches the manifest for the debug APK. To run locally, generate them once: `flutter create . --platforms=android --project-name pickapp_mobile --org com.pickapp`, then allow INTERNET (and cleartext for `http://` backends) in the manifest.
- Structure: `lib/core` (API client, models, repository, shared widgets), `lib/features/<feature>` (screens; containers load data, presentational widgets render it).
- Auth today: backend demo mode (cookie kept in `shared_preferences`). When the backend runs with Clerk the login screen says so. `ApiClient.tokenProvider` is the hook for sending a Clerk Bearer token; the Clerk SDK spike is pending.
- LIVE (`lib/features/live`): hosts create a session, start it (camera + mic through LiveKit), see comments, copilot replies and buying-intent alerts, and end it to read the summary. Viewers enter from the store ("En vivo"), watch, chat and open featured products. Video sits behind `LiveVideoSession` (`core/live_video.dart`); comments and status arrive over SSE with automatic reconnection (`core/live_events.dart`). If the backend has no `LIVEKIT_*`, the LIVE runs as chat plus copilot and the screens say so.
- For a debug APK run `bash tool/patch_android_manifest.sh` after `flutter create`: it adds INTERNET, camera, microphone and Bluetooth permissions and allows cleartext HTTP. Not for release builds.
- Not done: push notifications (needs a Firebase project), camera capture for products (gallery only), Clerk sign-in, a real-device LIVE test.
