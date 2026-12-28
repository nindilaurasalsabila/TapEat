# TapEat — Practicum Modules Code Documentation

This document explains how **TapEat** (Kantin Teknik UMM Mobile Ordering App) implements every requirement in the **Mobile Programming Final Practicum Exam (Modules 1–6, Authentication & RBAC, and Build Guidelines)**.

---

## Quick Requirement-to-Code Map

| Practicum Section | Requirement | Primary Files |
| :--- | :--- | :--- |
| **Module 1** | Custom functions & loops | `src/app/index.tsx`, `src/utils/locationUtils.ts`, `src/app/scan-table.tsx`, `src/contexts/CartContext.tsx` |
| **Module 1** | Type / Interface & Array of Objects | `src/types/food.ts`, `src/services/foodService.ts`, `src/stores/cartStore.ts` |
| **Module 1** | Inline & External Styles | `src/styles/styles.ts`, `src/app/index.tsx`, `src/app/_layout.tsx` |
| **Module 2** | `useState`, `useEffect()`, & Custom Hooks | `src/app/index.tsx`, `src/app/_layout.tsx`, `src/hooks/useMenuSearch.ts`, `src/hooks/useLocationTracking.ts` |
| **Module 2** | `push()`, `back()`, `replace()`, & other `expo-router` APIs | `src/app/_layout.tsx`, `src/app/index.tsx`, `src/app/profile.tsx`, `src/app/order-history.tsx`, `src/app/scan-table.tsx` |
| **Module 2** | `_layout.tsx` & `<Stack.Screen>` | `src/app/_layout.tsx` |
| **Module 3** | External API fetch mapped to Interface | `src/services/foodService.ts` (`DummyProduct`, `DummyProductsResponse`, `fetchMenuFromExternalAPI`) |
| **Module 3** | Custom & Pre-built Async Functions | `src/services/foodService.ts` (`fetchMenuLocal`, `fetchWithTimeout`, `fetchMenuFromAPI`), `src/utils/delay.ts` |
| **Module 3** | `.then()`, `resolve()`, & `reject()` | `src/services/foodService.ts`, `src/utils/delay.ts`, `src/app/index.tsx`, `src/contexts/AuthContext.tsx` |
| **Module 4** | Local Storage (`expo-secure-store`) | `src/services/supabase.ts`, `src/services/accountHistory.ts`, `src/services/tokenManager.ts`, `src/app/document-acces.tsx` |
| **Module 4** | Cloud Storage (Supabase DB & Storage) | `src/services/supabase.ts`, `src/services/foodService.ts`, `src/app/profile-photo.tsx`, `src/services/pushTokenService.ts` |
| **Module 5** | Device Access (`expo-location`, `expo-camera`, `expo-document-picker`, `expo-image-picker`, `expo-file-system`, `expo-clipboard`) | `src/app/device-access.tsx`, `src/app/location-access.tsx`, `src/app/scan-table.tsx`, `src/app/profile-photo.tsx`, `src/app/document-acces.tsx`, `src/app/notifications.tsx` |
| **Module 6** | Push & Local Notifications (`expo-notifications`) | `src/services/notificationService.ts`, `src/services/pushTokenService.ts`, `src/app/notifications.tsx`, `src/app/_layout.tsx` |
| **Section D** | Auth State & Role-Based Access Control (RBAC) | `src/contexts/AuthContext.tsx`, `src/app/_layout.tsx`, `src/app/admin.tsx` |
| **Section E** | App Naming, Custom Icon, & EAS Build Config | `app.json` |

---

## 1. Module 1 — Basic Syntax & UI

### 1.1 Custom Function Declarations & Loops
TapEat uses typed custom function declarations for formatting, validation, geolocation math, and data transformation:

- **`formatPrice(price: number): string`** (`src/app/index.tsx`): Formats numeric prices into Indonesian Rupiah (`Rp 12.000`) using `.toLocaleString("id-ID")`.
- **`getTableNumber(data: string): string | null`** (`src/app/scan-table.tsx`): Uses a regex (`/^TAPEAT[:|/\s-]+MEJA[:|/\s-]+(\d{1,3})$/`) to extract and zero-pad table numbers from scanned QR payloads.
- **`calculateDistance(pointA, pointB)` & `isInsideGeofence(...)`** (`src/utils/locationUtils.ts`): Implements the Haversine formula to compute the distance in meters between the user's GPS coordinates and Kantin Teknik UMM (`CANTEEN_LOCATION`).
- **Loops & Iteration**:
  - **UI rendering loops**: `filteredFoods.map((food, index) => ...)`, `favoriteFoods.map(...)`, and `discountedFoods.map(...)` in `src/app/index.tsx` render menu cards dynamically from state arrays.
  - **Data transformation & filtering**: `foods.filter(...)` in `src/app/index.tsx`, `result.products.map(...)` in `src/services/foodService.ts`, and `state.items.reduce(...)` in `src/contexts/CartContext.tsx` to compute `itemCount` and `total`.

### 1.2 Types, Interfaces, & Arrays of Objects
Core data models are defined with TypeScript interfaces and types:

- **`src/types/food.ts`**:
  - `Food`: `{ id, name, description, price, category, emoji, originalPrice?, discountPercent? }`
  - `ApiResponse<T>`: Generic wrapper `{ success: boolean, data: T, message: string }`
- **`src/stores/cartStore.ts`**:
  - `CartItem`: `{ id, name, price, emoji, description, quantity }`
- **Array of Objects**:
  - `MOCK_FOODS: Food[]` in `src/services/foodService.ts` defines local fallback menu items (`Mie Ayam`, `Nasi Goreng`, `Ayam Geprek`, `Es Teh`).
  - `foods` state (`useState<Food[]>([])`) in `src/app/index.tsx` holds the menu array fetched from Supabase.

### 1.3 Inline & External Styles
TapEat combines centralized external `StyleSheet` definitions with component-level inline styles:

- **External Styles (`src/styles/styles.ts`)**: Exports `styles = StyleSheet.create({ ... })` for reusable layout and typography rules (`container`, `header`, `logo`, `welcomeCard`, `sectionTitle`, etc.).
- **Inline Styles (`src/app/index.tsx`, `src/app/_layout.tsx`)**: Used for dynamic or screen-specific overrides, often merged with external styles via style arrays:
  ```tsx
  <View style={[styles.header, { backgroundColor: COLORS.background }]}>
  ```
  and standalone inline styles such as the loading indicator container in `src/app/_layout.tsx` (`style={{ flex: 1, alignItems: "center", justifyContent: "center" }}`).

---

## 2. Module 2 — State, Hooks, & Page Navigation

### 2.1 `useState`, `useEffect()`, & Custom Hooks
- **State & Lifecycle**:
  - `src/app/index.tsx` manages `foods`, `selectedCategory`, `loading`, `error`, `avatarUrl`, `accountHistory`, and modal state with `useState`, fetches menu data on mount with `useEffect()`, and refreshes the profile photo on screen focus with `useFocusEffect()`.
  - `src/app/_layout.tsx` uses `useState` (`notificationResponse`) and multiple `useEffect()` hooks for auth/role routing, notification listeners, and deep-link navigation.
- **Custom Hooks**:
  - **`useMenuSearch`** (`src/hooks/useMenuSearch.ts`): Combines `useState`, `useRef`, `useCallback`, and `useEffect` with **RxJS** (`Subject`, `debounceTime(300)`, `distinctUntilChanged`, `switchMap`) to debounce menu search input.
  - **`useLocationTracking`** (`src/hooks/useLocationTracking.ts`): Wraps `Location.watchPositionAsync` with `useState`, `useRef`, `useCallback`, and cleanup in `useEffect` to start/stop live GPS tracking safely.

### 2.2 `expo-router` Navigation Functions
TapEat uses `useRouter()`, `useSegments()`, and `useLocalSearchParams()` from `expo-router`:

- **`router.push(...)`**: Navigates forward while keeping history:
  - `src/app/device-access.tsx`: `router.push("/location-access")`, `router.push("/scan-table")`, `router.push("/profile-photo")`.
  - `src/app/index.tsx`: `router.push("/cart")`, `router.push({ pathname: "/detail/[id]", ... })`.
  - `src/app/_layout.tsx`: `router.push({ pathname: "/order-receipt", params: { orderId, orderCode } })` when a buyer taps an order notification.
- **`router.back()`**: Returns to the previous screen in the stack (`src/app/order-history.tsx`, `src/app/profile.tsx`, `src/app/scan-table.tsx`).
- **`router.replace(...)`**: Replaces the current route so the user cannot navigate back to restricted or completed screens:
  - `src/app/_layout.tsx`: `router.replace("/auth")`, `router.replace("/admin")`, `router.replace("/")` for auth/role guards.
  - `src/app/scan-table.tsx`: `router.replace({ pathname: "/", params: { table: scanResult.tableNumber } })`.
- **`useLocalSearchParams()` & `useSegments()`**: Reads `?table=...` route params in `src/app/index.tsx` and inspects active route segments in `src/app/_layout.tsx`.

### 2.3 `_layout.tsx` and `<Stack.Screen>`
`src/app/_layout.tsx` defines the root navigation architecture:
- **`RootLayout`**: Wraps the app in `<AuthProvider>` and `<CartProvider>`, then renders `<RootNavigator />`.
- **`RootNavigator`**: Renders `<Stack>` containing `<Stack.Screen>` declarations for all routes (`index`, `auth`, `admin`, `detail/[id]`, `device-access`, `location-access`, `profile-photo`, `scan-table`, `cart`, `checkout`, `notifications`, `order-receipt`, `order-history`, `profile`, `rate-order`), with dynamic `headerShown` and slide animations based on `route.params?.tabDirection`.

---

## 3. Module 3 — Asynchronous Programming & API Call

### 3.1 Fetching External Endpoint into Typed Interfaces
In `src/services/foodService.ts`:
- **Interfaces**: `DummyProduct` and `DummyProductsResponse` model the JSON structure returned by `https://dummyjson.com/products/category/groceries?limit=30`.
- **`fetchMenuFromExternalAPI()`**: Calls `fetchWithTimeout(...)`, parses JSON into `DummyProductsResponse`, categorizes items (`Makanan` vs `Minuman` via `drinkKeywords`), converts USD prices to IDR with discount calculation, and returns `ApiResponse<Food[]>`.
- **`checkExternalApiStatus()`**: Pings `https://dummyjson.com/test` to verify external API connectivity.
- **`fetchMenuFromAPI()`**: Queries the primary Supabase table `tapeat_menu_items` (where `is_available = true`), validates numeric `id` and `price`, and maps rows into `ApiResponse<Food[]>`.

### 3.2 Custom & Pre-built Async Functions
- **Custom Async Functions**:
  - `delay(ms)` (`src/utils/delay.ts`): Wraps `setTimeout` in a `Promise<void>`.
  - `fetchMenuLocal(isSuccess)` (`src/services/foodService.ts`): Returns a custom `Promise<ApiResponse<Food[]>>`.
  - `fetchWithTimeout(url, timeoutMs)` (`src/services/foodService.ts`): Wraps the built-in `fetch()` with `AbortController` to enforce a 10-second timeout.
- **Pre-built Async Functions**: `fetch()`, `response.json()`, `supabase.from(...).select(...)`, `SecureStore.getItemAsync(...)`, and `Notifications.scheduleNotificationAsync(...)`.

### 3.3 `.then()`, `resolve()`, and `reject()`
- **`resolve()` & `reject()`**: Inside `fetchMenuLocal()` (`src/services/foodService.ts`):
  ```ts
  return new Promise((resolve, reject) => {
    delay(1000).then(() => {
      if (isSuccess) {
        resolve({ success: true, data: MOCK_FOODS, message: "Menu berhasil dimuat" });
      } else {
        reject(new Error("Gagal mengambil data menu lokal"));
      }
    });
  });
  ```
- **`.then()` & `.catch()`**:
  - `src/app/index.tsx`: `fetchMenuFromAPI().then((response) => { ... }).catch((err) => { ... })`.
  - `src/contexts/AuthContext.tsx`: `supabase.auth.getSession().then(({ data, error }) => { ... }).catch(...)`.
  - `src/app/_layout.tsx`: `Notifications.getLastNotificationResponseAsync().then((response) => { ... }).catch(...)`.

---

## 4. Module 4 — Local & Cloud Storage

### 4.1 Local Persistent Storage (`expo-secure-store`)
TapEat uses `expo-secure-store` on native (with a `localStorage` fallback on Web) so sensitive and user-preference data persists across app restarts:
- **Auth Session Persistence (`src/services/supabase.ts`)**: Implements a custom `SecureStorage` adapter (`getItem`, `setItem`, `removeItem`) passed to `createClient(..., { auth: { storage: SecureStorage, persistSession: true, autoRefreshToken: true } })`.
- **Account Switcher History (`src/services/accountHistory.ts`)**: Stores up to 10 previously logged-in emails under `"tapeat_account_history"`.
- **Token Helper (`src/services/tokenManager.ts`)**: `setToken`, `getToken`, `deleteToken` under `"tapeat_token"`.
- **Saved Document Metadata (`src/app/document-acces.tsx`)**: Persists picked PDF metadata under `"tapeat_saved_document"`.
- **Daily Reminder Settings (`src/services/notificationService.ts`)**: Stores `"tapeat_daily_reminder_id"` and `"tapeat_daily_reminder_enabled"`.

### 4.2 Client State Store (Zustand)
`src/stores/cartStore.ts` (`useCartStore`) + `src/contexts/CartContext.tsx` (`useCart`) manage the active cart items and `tableNumber`, enforcing that all items in a cart belong to a single scanned table and automatically clearing the cart when the authenticated user changes.

### 4.3 Cloud Storage (Supabase)
- **PostgreSQL Tables**:
  - `tapeat_menu_items`: Menu catalog queried by `fetchMenuFromAPI()`.
  - `tapeat_profiles`: Stores user `role` (`"admin"` | `"buyer"`) and `avatar_path`.
  - `tapeat_push_tokens`: Stores Expo push tokens per user via `upsert(..., { onConflict: "expo_push_token" })`.
- **Supabase Storage (`avatars` bucket)**: `src/app/profile-photo.tsx` uploads user profile photos to the `avatars` bucket and retrieves public URLs (`supabase.storage.from("avatars").getPublicUrl(...)`), which are also displayed in `src/app/index.tsx`.

---

## 5. Module 5 — Device Access

`src/app/device-access.tsx` acts as the central hub for device capabilities, alongside dedicated feature screens:

- **Location & Maps (`expo-location` + `react-native-maps`)**:
  - `src/app/location-access.tsx` & `src/hooks/useLocationTracking.ts` request foreground location permission (`requestForegroundPermissionsAsync`), fetch current position (`getCurrentPositionAsync`), stream live updates (`watchPositionAsync`), reverse-geocode addresses (`reverseGeocodeAsync`), and render a `MapView` with a 100 m `Circle` geofence around Kantin Teknik UMM.
- **Camera & QR Scanner (`expo-camera`)**:
  - `src/app/scan-table.tsx` uses `CameraView` and `useCameraPermissions()` to scan table QR codes (`TAPEAT-MEJA-XX`) and pass the table number back to Home.
  - `src/components/AdminOrderScanner.tsx` uses `expo-camera` for admin order verification.
- **Gallery / Image Picker (`expo-image-picker`)**:
  - `src/app/profile-photo.tsx` requests media library permissions (`requestMediaLibraryPermissionsAsync`), lets users pick/crop an image, validates size (`<= 5 MB`), and uploads it to Supabase Storage.
- **Document Picker & File System (`expo-document-picker` + `expo-file-system`)**:
  - `src/app/document-acces.tsx` picks PDF files via `DocumentPicker.getDocumentAsync({ type: ["application/pdf"] })`, copies them into persistent app storage using `File` and `Paths` from `expo-file-system`, and restores them on relaunch.
- **Clipboard & Constants (`expo-clipboard` + `expo-constants`)**:
  - `src/app/notifications.tsx` copies the Expo Push Token to the clipboard with `Clipboard.setStringAsync`.
  - `src/services/pushTokenService.ts` reads `Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId`.

---

## 6. Module 6 — Push Notifications

- **Foreground Behavior & Channels (`src/services/notificationService.ts`)**:
  - `Notifications.setNotificationHandler(...)` configures banner, list, and sound display while the app is in the foreground.
  - `requestNotificationPermission()` creates the Android notification channel `"default"` (`AndroidImportance.MAX`) and requests OS permissions.
- **Order Checkout Notifications (`sendOrderNotification`)**:
  1. Sends an **immediate** local notification (`trigger: null`): *"Pesanan Berhasil Dibuat!"*.
  2. Schedules a **30-second delayed** local notification (`TIME_INTERVAL`, `seconds: 30`): *"Pesanan Selesai Dimasak!"* with payload `{ screen: "/order-receipt", orderId, orderCode }`.
- **Push Token Registration (`src/services/pushTokenService.ts`)**:
  - `registerPushToken()` obtains the device's Expo Push Token via `Notifications.getExpoPushTokenAsync({ projectId })` and upserts it to Supabase `tapeat_push_tokens`.
- **Listeners & Deep Linking (`src/app/_layout.tsx`)**:
  - `addNotificationReceivedListener` logs incoming foreground notifications.
  - `addNotificationResponseReceivedListener` & `getLastNotificationResponseAsync` capture notification taps (including cold starts) and navigate buyers directly to `/order-receipt` with `orderId` and `orderCode`.
- **Notification Center (`src/app/notifications.tsx`)**: Lets users test immediate/delayed notifications, toggle daily reminders, register/copy their Expo Push Token, and cancel scheduled notifications.

---

## 7. Section D — Authentication & Role-Based Access Control (RBAC)

`src/contexts/AuthContext.tsx` and `RootNavigator` in `src/app/_layout.tsx` enforce three distinct application states:

1. **Before User Login (`session === null`)**:
   - `RootNavigator` detects `!session` and redirects any non-auth route to `/auth` (`router.replace("/auth")`).
   - Users can only access `src/app/auth.tsx` (Sign In / Sign Up).
2. **After Successful User Login (`session !== null`)**:
   - `AuthProvider` listens to `supabase.auth.onAuthStateChange` and queries `tapeat_profiles.role` for `session.user.id`.
   - While `loading || (session && roleLoading)` is true, `RootNavigator` renders a centered `ActivityIndicator`.
3. **Role-Based Access Control (`role === "admin"` vs `role === "buyer"`)**:
   - **Admin (`role === "admin"`)**: Restricted to `/admin`, `/profile`, and `/notifications`. Any attempt to visit buyer routes redirects to `/admin`. `src/app/admin.tsx` also double-checks `role !== "admin"` on mount.
   - **Buyer (`role === "buyer"`)**: Blocked from `/auth` and `/admin` (redirected to `/`), and granted access to menu browsing, QR table scanning, cart, checkout, order history, receipts, ratings, profile photo, location, documents, and notifications.

---

## 8. Section E — Build & App Configuration (`app.json`)

- **App Naming**: `"name": "TapEat"`, `"package": "com.nindi22.project_mobile"`, `"scheme": "projectmobile"`.
- **Custom App Icon & Splash**: Configures `"icon": "./assets/images/icon.png"`, Android adaptive icon (`backgroundColor: "#FF7A24"`, `foregroundImage: "./assets/images/android-icon-monochrome.png"`), and `expo-splash-screen` (`backgroundColor: "#FBF7F8"`).
- **EAS Build**: Configured with `extra.eas.projectId` (`aafdaf78-75c3-4274-af01-9b91edd97269`) for `eas build -p android --profile preview` to produce a standalone APK.
