const test = require("node:test");
const assert = require("node:assert/strict");
const { getProducts } = require("../controllers/product.controller");

test("invalid product pagination and categories return 400", async () => {
  for (const query of [{ page: "0" }, { limit: "0" }, { page: "-1" }, { limit: "1.5" }, { category: "invalid" }]) {
    let status;
    const res = {
      status(code) { status = code; return this; },
      json(body) { return body; }
    };
    await getProducts({ query }, res);
    assert.equal(status, 400);
  }
});
