import test, { before, after, afterEach } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { createServer } from "vite";

let vite, dom, React, createRoot, MemoryRouter, Cart, Home, ProductPage, authStore, cartStore, products, categories;
let root, host, initialAuth, initialCart, getProducts, getCategories;

before(async () => {
  dom = new JSDOM("<!doctype html><html><body></body></html>", {
    url: "http://localhost/", pretendToBeVisual: true,
  });
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true });
  Object.defineProperty(globalThis, "localStorage", { value: dom.window.localStorage, configurable: true });
  globalThis.HTMLElement = dom.window.HTMLElement;
  globalThis.MutationObserver = dom.window.MutationObserver;
  globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  dom.window.matchMedia = () => ({
    matches: false, addListener() {}, removeListener() {},
    addEventListener() {}, removeEventListener() {},
  });
  React = await import("react");
  ({ createRoot } = await import("react-dom/client"));
  ({ MemoryRouter } = await import("react-router-dom"));
  vite = await createServer({
    appType: "custom", logLevel: "silent",
    server: { middlewareMode: true, watch: null },
  });
  ({ default: Cart } = await vite.ssrLoadModule("/src/pages/cart/Cart.jsx"));
  ({ default: Home } = await vite.ssrLoadModule("/src/pages/Home.jsx"));
  ({ default: ProductPage } = await vite.ssrLoadModule("/src/pages/product/Products.jsx"));
  ({ default: authStore } = await vite.ssrLoadModule("/src/store/authStore.js"));
  ({ default: cartStore } = await vite.ssrLoadModule("/src/store/cartStore.js"));
  ({ default: products } = await vite.ssrLoadModule("/src/services/productService.js"));
  ({ default: categories } = await vite.ssrLoadModule("/src/services/categoryService.js"));
  initialAuth = authStore.getState();
  initialCart = cartStore.getState();
  getProducts = products.getProducts;
  getCategories = categories.getCategories;
  // Pre-warm Cart so the first test doesn't absorb initial Vite/MUI SSR load time.
  cartStore.setState({ cart: { items: [], totalItems: 0, totalPrice: 0 }, fetchCart: async () => {} });
  await render(Cart);
  await React.act(async () => root.unmount());
  host?.remove();
  root = null;
  cartStore.setState(initialCart, true);
});

async function render(Component) {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await React.act(async () => {
    root.render(React.createElement(MemoryRouter, null, React.createElement(Component)));
  });
}

async function click(element) {
  assert.ok(element, "Expected an interactive element");
  await React.act(async () => { element.click(); });
}

afterEach(async () => {
  if (root) await React.act(async () => root.unmount());
  host?.remove();
  root = null;
  if (authStore) authStore.setState(initialAuth, true);
  if (cartStore) cartStore.setState(initialCart, true);
  if (products) products.getProducts = getProducts;
  if (categories) categories.getCategories = getCategories;
});

after(async () => {
  await vite?.close();
  dom?.window.close();
});

test("guest cart asks to sign in instead of calling cart API", async () => {
  let called = false;
  authStore.setState({ isAuthenticated: false });
  cartStore.setState({ fetchCart: async () => { called = true; } });
  await render(Cart);
  assert.equal(called, false);
  assert.match(host.textContent, /Sign in to view your cart/);
  assert.doesNotMatch(host.textContent, /Authentication token is required/);
});

test("cart load failures show a retry and recover", async () => {
  authStore.setState({ isAuthenticated: true });
  let attempts = 0;
  cartStore.setState({
    fetchCart: async () => {
      attempts++;
      if (attempts === 1) {
        cartStore.setState({ error: "Cart unavailable", isLoading: false });
        throw new Error("Cart unavailable");
      }
      cartStore.setState({ cart: { items: [], totalItems: 0, totalPrice: 0 }, error: null, isLoading: false });
    },
  });
  await render(Cart);
  assert.match(host.textContent, /Cart unavailable/);
  assert.doesNotMatch(host.textContent, /Your cart is empty/);
  await click([...host.querySelectorAll("button")].find(button => button.textContent.includes("Retry")));
  assert.match(host.textContent, /Your cart is empty/);
  assert.equal(attempts, 2);
});

test("quantity failures keep the cart visible and allow removal", async () => {
  authStore.setState({ isAuthenticated: true });
  const product = { _id: "p1", name: "Desk lamp", price: 100, stock: 3 };
  let requested;
  cartStore.setState({
    cart: { items: [{ product, quantity: 1 }], totalItems: 1, totalPrice: 100 },
    fetchCart: async () => {},
    updateCartItem: async (id, quantity) => {
      requested = [id, quantity];
      cartStore.setState({ error: "Update failed", isLoading: false });
      throw new Error("Update failed");
    },
    removeFromCart: async () => {
      cartStore.setState({ cart: { items: [], totalItems: 0, totalPrice: 0 }, error: null });
    },
  });
  await render(Cart);
  await click(host.querySelector('[aria-label="Increase quantity of Desk lamp"]'));
  assert.deepEqual(requested, ["p1", 2]);
  assert.match(host.textContent, /Update failed/);
  assert.match(host.textContent, /Desk lamp/);
  await click(host.querySelector('[aria-label="Remove Desk lamp from cart"]'));
  assert.match(host.textContent, /Your cart is empty/);
});

test("home keeps categories visible when featured products fail", async () => {
  products.getProducts = async () => { throw new Error("Products unavailable"); };
  categories.getCategories = async () => ({ data: [{ _id: "c1", name: "Workspace" }] });
  await render(Home);
  assert.match(host.textContent, /Workspace/);
  assert.match(host.textContent, /Products unavailable/);
});

test("home keeps featured products visible when categories fail", async () => {
  products.getProducts = async () => ({ data: { products: [] } });
  categories.getCategories = async () => { throw new Error("Categories unavailable"); };
  await render(Home);
  assert.match(host.textContent, /Categories unavailable/);
  assert.match(host.textContent, /Featured products are on the way/);
});

test("applying a new product search returns to page one", async () => {
  const requests = [];
  products.getProducts = async (params) => {
    requests.push(params);
    return { data: {
      products: [{ _id: "p1", name: "Desk lamp", price: 100, stock: 2 }],
      totalPages: 3, totalProducts: 25,
    } };
  };
  categories.getCategories = async () => ({ data: [] });
  await render(ProductPage);
  const button = (text) => [...host.querySelectorAll("button")].find(el => el.textContent.trim() === text);
  await click(button("Next"));
  assert.equal(requests.at(-1).page, 2);

  const input = host.querySelector('input[type="search"]');
  const setValue = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value").set;
  await React.act(async () => {
    setValue.call(input, "  lamp  ");
    input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
  });
  await click(button("Apply filters"));
  assert.equal(requests.at(-1).page, 1);
  assert.equal(requests.at(-1).search, "lamp");
});

test("legacy form imports resolve to the shared components", async () => {
  for (const name of ["Field", "Checkbox", "Radio"]) {
    const canonical = await vite.ssrLoadModule("/src/components/common/forms/Common" + name + ".jsx");
    const legacy = await vite.ssrLoadModule("/src/components/inputs/common" + name + "/common" + name + ".jsx");
    assert.equal(legacy.default, canonical.default);
  }
});
