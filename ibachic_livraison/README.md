# IbaChic Livraison

Private Flutter app for the delivery team. Delivery staff accounts are created in the website admin panel under **Livreurs**; there is no public sign-up.

## Run locally

Start the Django backend, then run:

```powershell
flutter pub get
flutter run -d chrome --dart-define=API_BASE=http://127.0.0.1:8000
```

For an Android emulator, `10.0.2.2` is used as the backend host by default. For a physical device, pass the computer's LAN URL with `--dart-define=API_BASE=http://<computer-ip>:8000` and allow that device through the backend host/CORS settings.

Sign in with the Tunisian phone number and password created by an administrator. The app only requests delivery-safe fields for orders marked **TAKEN BY THE DELIVERY**. Drivers can call the customer or mark a delivery complete. French and Tunisian Arabic (Tounsi) are available from the language selector.

Use an HTTPS API URL for release builds.
