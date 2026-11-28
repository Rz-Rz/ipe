// Keep the two test ports fixed. A second loopback address can isolate a local test run.
export const host = process.env["IPE_TEST_HOST"] ?? "127.0.0.1";
if (!/^127\.0\.0\.\d{1,3}$/.test(host)) throw new Error("The test host must be a loopback address.");
export const bridgeURL = `http://${host}:4321`;
export const rendererURL = `http://${host}:5173`;
