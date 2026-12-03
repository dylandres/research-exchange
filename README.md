# Research Exchange

## Run locally (hits DEV database)

Requires [Node.js](https://nodejs.org) 22.18 or later (`brew install node` on macOS).

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

## View production build (hits PROD database)

https://research-exchange-plat.vercel.app

## Run tests

```bash
npm test                          # unit tests
npx playwright install chromium   # first time only
npm run test:e2e                  # end-to-end tests
```
