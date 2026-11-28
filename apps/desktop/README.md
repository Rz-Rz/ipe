# IPE desktop application

The Electron shell of IPE. The main process hosts the kernel on the Node adapters; the interface is a React page that reaches the core through one channel (`src/api.ts`), carried by Electron's message channel in the application and by a local HTTP bridge for the tests and for a browser.

## Run

From the repository root, once (`pnpm install`):

```sh
pnpm --filter @ipe/desktop build      # the interface (Vite) and the main process (esbuild)
pnpm --filter @ipe/desktop start      # electron .
```

To start on a project folder: `IPE_OPEN_PROJECT=/path/to/folder pnpm --filter @ipe/desktop start`. A folder of Markdown files without a manifest is adopted as a project; none of its files is rewritten.

Under WSL, Electron needs the display of the machine (`DISPLAY=:0` with WSLg) and the `--no-sandbox` flag: `pnpm --filter @ipe/desktop exec electron . --no-sandbox`.

## Develop

```sh
pnpm --filter @ipe/desktop dev                      # the interface on http://127.0.0.1:5173
pnpm --filter @ipe/desktop bridge 4321              # the service behind the bridge on http://127.0.0.1:4321
```

Then open `http://127.0.0.1:5173/?bridge=http://127.0.0.1:4321` in a browser, or run the window on the Vite server: `IPE_RENDERER_URL=http://127.0.0.1:5173 pnpm --filter @ipe/desktop start`.

Environment variables of the main process: `IPE_OPEN_PROJECT` (the project to open at start), `IPE_RENDERER_URL` (load the interface from this address instead of the built files), `IPE_BRIDGE_PORT` (also expose the bridge from the application, loopback only).

## Test

```sh
pnpm test                 # unit tests of every package, the service included
pnpm e2e                  # Playwright: the interface in a browser against the bridge, then the Electron smoke test
pnpm e2e:browser          # the browser tests only
pnpm e2e:electron         # the Electron smoke test only (needs a display)
```

The end-to-end tests write one screenshot per gesture under `test-results/screenshots/`; the copies of one run are kept under `e2e/screenshots/`.

## Providers and questions

Open **Providers** in the main window. Select a provider, enter your access key and choose **Connect and test**. Testing requests its model list. The panel shows the connection state, available models, capabilities, billing, limits and prices with the catalogue source and date. Test again after a network failure, or enter a replacement key after a refusal. Disconnect removes the credential. Previous calls remain in their projects.

The panel identifies the key store. Electron encrypts credentials with the operating system's secret store and saves the ciphertext in the application data folder. When that store is unavailable, the key lasts for the session. The browser bridge always uses session memory. Reopened desktop connections start untested.

With a saved chapter open, select text for a passage question or choose **Ask** for the current unit. The scope picker also offers the whole project. Select a connection and one of its models. Under **Project instructions**, edit and save the Markdown instructions shared by every provider in this project. Review the material and character counts, then choose **Send question**. A change to the reviewed material requires another preview.

Cancel a running request with **Cancel call**. A failed call shows its reason and any retry delay. **Retry** starts a new call and **Abandon** closes the question. An answer appears in **Objects** as a proposal. Its inspector shows the text, model, version sent, material considered and usage. Accept, reject or delete the proposal there. The Providers panel keeps the usage and dated estimate for each call in the open project.

The browser acceptance tests start the bridge with the explicit `--test-providers` flag, which loads fixtures from `e2e/`. The desktop application registers Claude. Provider gesture screenshots are regenerated directly in `e2e/screenshots/`. If another local application occupies the test ports, `IPE_TEST_HOST=127.0.0.2 pnpm e2e --workers=1` uses the same ports on a separate loopback address.
