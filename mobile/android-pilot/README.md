# JaiROADS Android field workspace

The Android app uses the JaiROADS review service and its normal accounts. The debug build from this branch installs as **JaiROADS Sign-in Review**, with its own cache. Earlier installations retain their local drafts and should stay installed until those drafts are synchronized.

Online sign-in opens the canonical dashboard and prepares an encrypted account-scoped cache. A prepared Engineer or Viewer can stay in the shared workspace when the connection drops. Engineers can edit supported cached records and queue documents or photos. Viewers can read prepared content. Offline map packs and cached road data are bundled for Davao de Oro.

The app retries pending writes after reconnecting and uses server receipts to avoid duplicate submissions. Review unresolved conflicts and keep local copies until the server confirms them. Administrative actions, unsupported operations, and data that was never downloaded require a connection.

The review service enables field routes with `JAIROADS_ANDROID_FIELD_ENABLED=true` and uses `database/proposals/android_field_receipts.sql`. Release acceptance includes a physical Android airplane-mode test, reopening saved work offline, and confirming database receipts and private Storage uploads after reconnecting.

The onboarding images ship in the APK. The road mapping photo is by [XT7 Core on Unsplash](https://images.unsplash.com/photo-1709390073380-6abf8acbe485?auto=format&fit=crop&w=1800&q=80), the infrastructure works photo is by [Christian Agbede on Unsplash](https://images.unsplash.com/photo-1763328044351-98341e9963da?auto=format&fit=crop&w=1800&q=80), and the rehabilitation image is JaiROADS artwork.

## Earlier implementation milestones

### v0.4.3 offline capability increment

Adds an interactive local Leaflet road-line map with the existing approximate provincial outline (no network basemap tiles), cached project/record/report details, bounded encrypted caching of authorized documents and photos, native user-directed file export, and queued document/photo upload through the existing private-storage handlers and transactional receipts. Photos require a monthly update; documents require a maintenance record. Earlier local attachments without an explicit upload target remain retained for review. The server must be deployed with the new Android field attachment endpoint and existing receipt table. The field cache is bounded (4 MiB per file, 8 MiB encoded automatic/download cache budget); unavailable/oversized files are not represented as downloaded. This is not yet the same shared React/Inertia UI or a complete offline street basemap. Physical-device, backend, private Storage, and reconnect tests are still required.

### v0.5.0 shared workspace review

The Android package now contains the actual canonical React/Inertia frontend build. An unlocked Engineer or Viewer with a prepared dashboard can use those same pages in a single mounted workspace while connectivity changes. Online visits use the existing server. Offline visits use account-scoped encrypted snapshot projections and local mutations use the existing receipt queue. Cached documents and photos use the existing private-file adapter. The fallback from older unprepared vaults remains available for recovery, not as the normal offline interface. Offline page data is bounded and may be older than the server; network-only management, deletion, settings and uncached data require connectivity. No full offline street-tile download is included. Verify Android build and device/backend acceptance before release.

### v0.5.1 file storage increment

Private downloaded files use individual authenticated encrypted IndexedDB records. Previously saved inline files remain readable. Automatic preparation attempts all authorized file references in the bounded snapshot, with retry backoff and a 256 MiB encoded cache budget. New offline attachments are independently encrypted before the parent metadata is committed; the 20 MiB individual limit matches the canonical document/photo upload limit. The queued attachment budget is also 256 MiB encoded; a full store reports an error and never evicts unacknowledged work. Native export uses bounded chunks. Files cannot be opened offline if the bytes were never downloaded, and device storage and server authorization still apply.

### v0.5.1 additional offline field pages and licensed map packs

The local adapter also serves LGU directory/details in read-only mode and allows version-checked monthly report text edits with queued evidence. Administrative deletions, user/role changes, password changes and formal reassignment remain online-only to preserve fresh authorization and audit rules. To add street or satellite imagery, provide a legally offline-licensed XYZ raster dataset in `public/offline-maps/<id>/<version>/<z>/<x>/<y>.<ext>` and run `node mobile/android-pilot/build-map-manifest.mjs ID VERSION LABEL ATTRIBUTION FORMAT`. A deployment publishes the manifest and tiles from the same origin; the APK prepares and verifies the configured packs automatically while online, activates only complete packs, and offers them in the offline map layer selector. The manifest is intentionally empty until the organization supplies licensed data. Never download offline packs from the public OpenStreetMap tile service. The cached geometry map remains available without a pack. Limit: two packs totaling up to 512 MiB of raster bytes; the prepared zoom and geographic coverage depend on the supplied data. Confirm real device and backend behavior before release.

### Licensed map bundle review

A one-off isolated review workflow renders Davao de Oro roads from the OpenStreetMap France Davao Region PBF extract and a 2025 Sentinel-2 L2A RGB mosaic. It packages SHA-256-verified raster tiles inside the Android APK rather than scraping third-party public tiles. The road layer has native zoom 14 and the satellite layer native zoom 13; higher zooms are enlarged, not higher-resolution survey imagery. Source attribution and imagery acquisition metadata are retained in the manifest. No map is marked ready unless both data sources pass coverage and asset checks. The geographic extent is bounded to the project province and surrounding margin. This is an internal QA build, not a production map survey.

### v0.5.2 expanded offline review

New clients request an expanded, role-authorized workspace snapshot; assigned work and related project/road parents are prioritized. Bounded record and file counts remain, with visible partial-cache state. Encrypted file budgets can expand based on device quota, up to 2 GiB per category, reserving space for pending work. Existing documents support offline metadata revisions using the same server-side authorization and version-checked receipt protocol; file removal/replacement stays online-only. No production data migrations are required.

### Broader offline map review

The proposed bundled dataset now renders roads to native zoom 15, satellite imagery to native zoom 14 (approximately 10 m source resolution), and a machine-readable, attributed ODbL road junction network with named roads and settlements. The offline editor offers local lookup and a single connected road alignment suggestion, with manual tracing when there is no nearby mapped junction or connected path. This is not turn-by-turn driving navigation, a passability guarantee, or survey-grade alignment. The build must verify all raster assets and the network digest.

### Stable Android review signing

The regular Android build now includes the licensed map and road-network pack. Set the repository's GitHub Actions secrets `JAIROADS_ANDROID_KEYSTORE_BASE64`, `JAIROADS_ANDROID_KEYSTORE_PASSWORD`, `JAIROADS_ANDROID_KEY_ALIAS`, `JAIROADS_ANDROID_KEY_PASSWORD`, and `JAIROADS_ANDROID_CERT_SHA256` using the organization's backed-up PKCS12/JKS signing key and verified SHA-256 certificate digest. Never commit or send the private key to a chat. A manual build requires stable signing by default, refuses incomplete configuration, and verifies the certificate before upload. Automatic builds without configured secrets remain explicitly debug-signed review packages. The stable key cannot retroactively match earlier unrelated debug keys. On the initial transition, synchronize all pending work, verify receipts, then migrate installations under the organization's device acceptance procedure. Subsequent stable builds with the same package ID and increasing versionCode can update in place. No private key or secrets are generated or stored in this repository.

### Android build reliability

Android packaging caches only Gradle dependency modules and public offline map data. No signing keys, user records, or private documents enter those caches. A map cache or pinned prior map artifact is accepted only if the generator is unchanged and manifest, tile and network verification passes; otherwise the licensed data is rebuilt. The seed artifact is pinned by SHA-256. Gradle retries a maximum of three times only for transient network/dependency failures, leaving compilation errors visible. Stable signing remains an organization-provisioned, certificate-pinned release gate.
