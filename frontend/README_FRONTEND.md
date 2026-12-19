# D.E.R.F. Frontend (Next.js)

Frontend application for the official D.E.R.F. website.

The app uses the Next.js Pages Router. Pages are JavaScript modules under `src/pages/`. Data is loaded with axios and React `useState` / `useEffect`.

---

## Tech Stack

* Next.js 13 (Pages Router)
* JavaScript
* React
* axios
* Tailwind CSS
* next-i18next

---

## Project Structure

```
src/
  pages/        # routes: index, music, shows, press, media, login, stats
  components/   # reusable UI
  context/      # auth and site settings
  lib/          # API helpers
  styles/       # global styles
public/
  locales/      # English and Russian strings
```

---

## Installation

From this directory, on a new checkout:

```bash
npm ci
```

`node_modules` is installed from `package-lock.json`. It is not stored in git.

---

## Environment Configuration

Create `.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:8000
```

---

## Development

```bash
npm run dev
```

The development server listens on port 3000.

---

## Pages

### Homepage (`/`)

* home content for the current locale
* featured media

### Music (`/music`)

* release catalog

### Shows (`/shows`)

* concerts and events

### Press (`/press`)

* press items

### Media Gallery (`/media`)

* photos and videos from `/api/v1/media/list`

### Login (`/login`)

* JWT login against `/api/v1/auth/login`

### Statistics (`/stats`)

* visit summary for a signed-in administrator

The header also links to `/forum` and `/chat`. Those page modules are not in this tree.

---

## Internationalization

* `next-i18next` with locales `en` and `ru`
* Default locale: English
* Page strings live in `public/locales/`
* Content strings are requested from the API with the page locale

---

## API Integration

Requests go to `NEXT_PUBLIC_API_URL`. Example:

```js
api.get('/api/v1/content/releases', { params: { lang } })
```

A reverse proxy in front of a deployed tree serves this Next.js process on `/` and proxies `/api/` to FastAPI. See the repository README and `frontend/nginx.conf`.

---

## WebSocket Chat

```
ws://localhost:8000/api/v1/ws/{room}?token=<access_token>
```

---

## Scripts

```bash
npm run dev
npm run build
npm run start
npm test
npm run test:coverage
```

---

## Authentication

* JWT stored in `localStorage` under `derf_access_token`
* Login and the current user are requested from `/api/v1/auth/`

---

## Production Build

```bash
npm ci
npm run build
npm run start
```

`next start` serves the built site. On derfband.com that process listens on `127.0.0.1:3000`.

---

## License

Private / Internal Use
