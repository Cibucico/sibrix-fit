# End-to-end flows (Maestro)

These flows drive the real app on an Android phone or emulator.

| Flow | Checks |
| --- | --- |
| `onboarding-consent.yaml` | Full onboarding with consent ends on Today with Beginner Home; survives a relaunch |
| `onboarding-flagged-health.yaml` | A "yes" on the health check blocks Continue until the see-a-doctor note is acknowledged |
| `onboarding-decline-consent.yaml` | Declining consent keeps no health data, lands in the library, shows "Not given" |
| `library.yaml` | Search, filters, exercise detail and the harder-variation link (run after onboarding) |

## Running

1. Install Maestro: https://docs.maestro.dev/getting-started/installing-maestro
2. Build and install a development build (`appId: za.co.sibrix.fit`):
   `npx eas-cli build --profile development --platform android`, or `npx expo run:android` with Android Studio.
3. Start an emulator or plug in a phone, then:

```bash
maestro test e2e/onboarding-consent.yaml e2e/onboarding-flagged-health.yaml e2e/onboarding-decline-consent.yaml e2e/library.yaml
```

The flows tap by visible English text and accessibility labels, so run them with the
device language set to English.
