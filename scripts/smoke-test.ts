import axios from "axios";
import assert from "assert";

const API = process.env.TEST_API_URL || "http://localhost:3001/api/v1";
const results: { test: string; passed: boolean; error?: string }[] = [];

async function test(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    results.push({ test: name, passed: true });
    console.log(`  ✓ ${name}`);
  } catch (err: any) {
    results.push({ test: name, passed: false, error: err.message });
    console.error(`  ✗ ${name}: ${err.message}`);
  }
}

async function runSmokeTests() {
  console.log("\n🔥 TCG Funded — Smoke Tests\n");
  console.log(`Testing: ${API}\n`);

  // --- HEALTH ---
  await test("API health check", async () => {
    const res = await axios.get(`${API}/health`);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.status, "ok");
  });

  // --- MARKET DATA ---
  await test("Market prices available", async () => {
    const res = await axios.get(`${API}/market/prices`);
    assert.strictEqual(res.status, 200);
    const prices = res.data.data;
    assert(Object.keys(prices).length > 0, "No prices returned");
    assert(prices["EURUSD"], "EURUSD price missing");
    assert(typeof prices["EURUSD"].bid === "number", "Bid not a number");
    assert(typeof prices["EURUSD"].ask === "number", "Ask not a number");
    assert(prices["EURUSD"].ask > prices["EURUSD"].bid, "Ask not > bid");
  });

  await test("Symbols list returns 9 symbols", async () => {
    const res = await axios.get(`${API}/market/symbols`);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.data.length, 9);
  });

  await test("Candle data for EURUSD", async () => {
    const res = await axios.get(`${API}/market/candles`, {
      params: { symbol: "EURUSD", interval: "1h", outputsize: 10 },
    });
    assert.strictEqual(res.status, 200);
    const candles = res.data.data;
    assert(candles.length > 0, "No candles returned");
    assert(candles[0].open, "Candle missing open");
    assert(candles[0].close, "Candle missing close");
  });

  // --- AUTH (requires test credentials in env) ---
  const TEST_EMAIL = process.env.TEST_EMAIL;
  const TEST_JWT = process.env.TEST_JWT; // pre-generated test user JWT

  if (TEST_JWT) {
    const authHeaders = { Authorization: `Bearer ${TEST_JWT}` };

    await test("Auth: GET /auth/me returns profile", async () => {
      const res = await axios.get(`${API}/auth/me`, { headers: authHeaders });
      assert.strictEqual(res.status, 200);
      assert(res.data.data.email, "No email in profile");
    });

    await test("Accounts: GET /accounts returns array", async () => {
      const res = await axios.get(`${API}/accounts`, { headers: authHeaders });
      assert.strictEqual(res.status, 200);
      assert(Array.isArray(res.data.data), "Accounts not an array");
    });

    await test("Notifications: GET /notifications/count", async () => {
      const res = await axios.get(`${API}/notifications/count`, {
        headers: authHeaders,
      });
      assert.strictEqual(res.status, 200);
      assert(typeof res.data.data.unread === "number", "unread count missing");
    });

    await test("Payouts: GET /payouts returns array", async () => {
      const res = await axios.get(`${API}/payouts`, { headers: authHeaders });
      assert.strictEqual(res.status, 200);
      assert(Array.isArray(res.data.data), "Payouts not an array");
    });
  }

  // --- SECURITY CHECKS ---
  await test("Auth required: /accounts returns 401 without token", async () => {
    try {
      await axios.get(`${API}/accounts`);
      assert.fail("Should have thrown 401");
    } catch (err: any) {
      assert.strictEqual(err.response?.status, 401, "Expected 401");
    }
  });

  await test("Admin required: /admin/dashboard returns 401 without token", async () => {
    try {
      await axios.get(`${API}/admin/dashboard`);
      assert.fail("Should have thrown 401");
    } catch (err: any) {
      assert.strictEqual(err.response?.status, 401, "Expected 401");
    }
  });

  await test("Invalid symbol returns 404", async () => {
    try {
      await axios.get(`${API}/market/prices/FAKECOIN`);
      assert.fail("Should have thrown 404");
    } catch (err: any) {
      assert.strictEqual(err.response?.status, 404, "Expected 404");
    }
  });

  // --- PRICING ---
  await test("Leaderboard is publicly accessible", async () => {
    const res = await axios.get(`${API}/leaderboard?period=monthly`);
    assert.strictEqual(res.status, 200);
    assert(Array.isArray(res.data.data), "Leaderboard not an array");
  });

  // --- RESULTS SUMMARY ---
  console.log("\n" + "─".repeat(50));
  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;
  console.log(`\nResults: ${passed} passed, ${failed} failed\n`);

  if (failed > 0) {
    console.log("Failed tests:");
    results
      .filter((r) => !r.passed)
      .forEach((r) => {
        console.log(`  ✗ ${r.test}: ${r.error}`);
      });
    process.exit(1);
  } else {
    console.log("✅ All smoke tests passed! Platform is healthy.\n");
    process.exit(0);
  }
}

runSmokeTests();
