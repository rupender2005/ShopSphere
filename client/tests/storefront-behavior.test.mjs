import test, { before, after, afterEach } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { createServer } from "vite";

let vite, dom, React, createRoot, MemoryRouter, Routes, Route, useLocation, Cart, Home, ProductPage, ProductDetail, Checkout, Login, Signup, GoogleSignInButton, ProductForm, AdminCategories, authStore, authService, cartStore, cartService, api, setUnauthorizedHandler, products, categories, reviews;
let root, host, initialAuth, initialCart, getProducts, getProduct, createProduct, getProductReviews, getCategories, deleteCategory, getCart, getMe, registerUser;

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
  globalThis.FormData = dom.window.FormData;
  globalThis.DocumentFragment = dom.window.DocumentFragment;
  globalThis.ShadowRoot = dom.window.ShadowRoot;
  globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
  globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);
  globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  dom.window.matchMedia = () => ({
    matches: false, addListener() {}, removeListener() {},
    addEventListener() {}, removeEventListener() {},
  });
  React = await import("react");
  ({ createRoot } = await import("react-dom/client"));
  ({ MemoryRouter, Routes, Route, useLocation } = await import("react-router-dom"));
  vite = await createServer({
    appType: "custom", logLevel: "silent",
    server: { middlewareMode: true, watch: null },
  });
  ({ default: Cart } = await vite.ssrLoadModule("/src/pages/cart/Cart.jsx"));
  ({ default: Home } = await vite.ssrLoadModule("/src/pages/Home.jsx"));
  ({ default: ProductPage } = await vite.ssrLoadModule("/src/pages/product/Products.jsx"));
  ({ default: ProductDetail } = await vite.ssrLoadModule("/src/pages/product/ProductDetail.jsx"));
  ({ default: Checkout } = await vite.ssrLoadModule("/src/pages/checkout/Checkout.jsx"));
  ({ default: Login } = await vite.ssrLoadModule("/src/pages/auth/Login.jsx"));
  ({ default: Signup } = await vite.ssrLoadModule("/src/pages/auth/Signup.jsx"));
  ({ default: GoogleSignInButton } = await vite.ssrLoadModule("/src/components/auth/GoogleSignInButton.jsx"));
  ({ default: ProductForm } = await vite.ssrLoadModule("/src/components/admin/ProductForm.jsx"));
  ({ default: AdminCategories } = await vite.ssrLoadModule("/src/pages/admin/Categories.jsx"));
  ({ default: authStore } = await vite.ssrLoadModule("/src/store/authStore.js"));
  ({ default: authService } = await vite.ssrLoadModule("/src/services/authService.js"));
  ({ default: cartStore } = await vite.ssrLoadModule("/src/store/cartStore.js"));
  ({ default: cartService } = await vite.ssrLoadModule("/src/services/cartService.js"));
  ({ default: api, setUnauthorizedHandler } = await vite.ssrLoadModule("/src/services/api.js"));
  ({ default: products } = await vite.ssrLoadModule("/src/services/productService.js"));
  ({ default: categories } = await vite.ssrLoadModule("/src/services/categoryService.js"));
  ({ default: reviews } = await vite.ssrLoadModule("/src/services/reviewService.js"));
  initialAuth = authStore.getState();
  initialCart = cartStore.getState();
  getProducts = products.getProducts;
  getProduct = products.getProduct;
  createProduct = products.createProduct;
  getProductReviews = reviews.getProductReviews;
  getCategories = categories.getCategories;
  deleteCategory = categories.deleteCategory;
  getCart = cartService.getCart;
  getMe = authService.getMe;
  registerUser = authService.register;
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
  if (products) products.getProduct = getProduct;
  if (products) products.createProduct = createProduct;
  if (reviews) reviews.getProductReviews = getProductReviews;
  if (categories) categories.getCategories = getCategories;
  if (categories) categories.deleteCategory = deleteCategory;
  if (cartService) cartService.getCart = getCart;
  if (authService) authService.getMe = getMe;
  if (authService) authService.register = registerUser;
  localStorage.clear();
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

test("checkout shows retry on cart load failure instead of empty cart", async () => {
  let attempts = 0;
  cartStore.setState({
    cart: null,
    isLoading: false,
    error: null,
    fetchCart: async () => {
      attempts++;
      if (attempts === 1) {
        cartStore.setState({ error: "Cart service down", isLoading: false });
        throw new Error("Cart service down");
      }
      cartStore.setState({
        cart: {
          items: [],
          totalItems: 0,
          totalPrice: 0,
          pricing: {
            subtotal: 0,
            shippingFee: 50,
            marketplaceFee: 5,
            codFee: 0,
            codFeeAmount: 25,
            freeShippingThreshold: 500,
            tax: 0,
            taxIncluded: true,
            totalAmount: 55,
          },
        },
        error: null,
        isLoading: false,
      });
    },
  });
  await render(Checkout);
  assert.match(host.textContent, /Cart service down/);
  assert.doesNotMatch(host.textContent, /Your cart is empty/);
  await click([...host.querySelectorAll("button")].find((button) => button.textContent.includes("Retry")));
  assert.match(host.textContent, /Your cart is empty/);
  assert.equal(attempts, 2);
});

test("checkout uses server pricing and adds COD fee when selected", async () => {
  cartStore.setState({
    cart: {
      items: [{ product: { _id: "p1", name: "Lamp", price: 200 }, quantity: 1 }],
      totalItems: 1,
      totalPrice: 200,
      pricing: {
        subtotal: 200,
        shippingFee: 40,
        marketplaceFee: 7,
        codFee: 0,
        codFeeAmount: 30,
        freeShippingThreshold: 600,
        tax: 30.51,
        taxIncluded: true,
        totalAmount: 247,
      },
    },
    isLoading: false,
    error: null,
    fetchCart: async () => {},
  });
  await render(Checkout);
  assert.match(host.textContent, /₹247\.00/);
  assert.match(host.textContent, /₹600/);
  assert.match(host.textContent, /Cash on Delivery \(\+₹30\.00 fee\)/);
  const codRadio = host.querySelector('input[value="COD"]');
  await click(codRadio);
  assert.match(host.textContent, /₹277\.00/);
});

test("initializeAuth stays signed out on 500 error and clears token on 401", async () => {
  localStorage.setItem("token", "saved-token");
  authService.getMe = async () => {
    const err = new Error("Server error");
    err.status = 500;
    throw err;
  };
  await assert.rejects(() => authStore.getState().initializeAuth(), /Server error/);
  assert.equal(authStore.getState().isAuthenticated, false);
  assert.equal(authStore.getState().user, null);
  assert.equal(localStorage.getItem("token"), "saved-token");

  authService.getMe = async () => {
    const err = new Error("Unauthorized");
    err.status = 401;
    throw err;
  };
  await assert.rejects(() => authStore.getState().initializeAuth(), /Unauthorized/);
  assert.equal(authStore.getState().isAuthenticated, false);
  assert.equal(localStorage.getItem("token"), null);
});

test("signup omits blank optional name", async () => {
  let payload;
  authService.register = async (data) => {
    payload = data;
    return { message: "Check your email" };
  };
  await render(Signup);
  const setValue = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value").set;
  const emailInput = host.querySelector('input[type="email"]');
  const passwordInput = host.querySelector('input[type="password"]');
  await React.act(async () => {
    setValue.call(emailInput, "user@example.com");
    emailInput.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    setValue.call(passwordInput, "password123");
    passwordInput.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
  });
  const submitButton = [...host.querySelectorAll("button")].find((button) => button.textContent.includes("Create account"));
  await click(submitButton);
  assert.equal(payload.name, undefined);
  assert.equal(payload.email, "user@example.com");
});

test("login preserves query string when redirecting from state.from", async () => {
  authStore.setState({ isAuthenticated: true });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  let landed;
  const CaptureLocation = () => {
    landed = useLocation();
    return React.createElement("div", null, `${landed.pathname}${landed.search}${landed.hash}`);
  };
  await React.act(async () => {
    root.render(
      React.createElement(
        MemoryRouter,
        { initialEntries: [{ pathname: "/login", state: { from: { pathname: "/order-success", search: "?id=abc123", hash: "#summary" } } }] },
        React.createElement(
          Routes,
          null,
          React.createElement(Route, { path: "/login", element: React.createElement(Login) }),
          React.createElement(
            Route,
            {
              path: "/order-success",
              element: React.createElement(CaptureLocation),
            },
          ),
        ),
      ),
    );
  });
  assert.equal(landed.pathname, "/order-success");
  assert.equal(landed.search, "?id=abc123");
  assert.equal(landed.hash, "#summary");
});

test("product detail hides strikethrough when discountPrice equals price and survives review error", async () => {
  products.getProduct = async () => ({
    data: { _id: "p1", name: "Ceramic Mug", price: 499, discountPrice: 499, stock: 5, description: "Nice mug" },
  });
  reviews.getProductReviews = async () => {
    throw new Error("Reviews temporarily unavailable");
  };
  await React.act(async () => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    root.render(
      React.createElement(
        MemoryRouter,
        { initialEntries: ["/products/p1"] },
        React.createElement(
          Routes,
          null,
          React.createElement(Route, { path: "/products/:id", element: React.createElement(ProductDetail) }),
        ),
      ),
    );
  });
  assert.match(host.textContent, /Ceramic Mug/);
  assert.match(host.textContent, /Reviews temporarily unavailable/);
  const priceMatches = host.textContent.match(/₹499\.00/g) || [];
  assert.equal(priceMatches.length, 1);
});

test("fetchCart deduplicates concurrent requests and reset ignores stale responses", async () => {
  let calls = 0;
  let resolveRequest;
  cartService.getCart = () => {
    calls++;
    return new Promise((resolve) => {
      resolveRequest = resolve;
    });
  };
  const first = cartStore.getState().fetchCart();
  const second = cartStore.getState().fetchCart();
  assert.equal(calls, 1);
  assert.equal(first, second);
  cartStore.getState().reset();
  resolveRequest({ data: { items: [{ quantity: 1 }], totalItems: 1, totalPrice: 100 } });
  await first;
  assert.equal(cartStore.getState().cart, null);
});

test("401 interceptor ignores credential-check endpoints and logs out on protected ones", async () => {
  let logoutCalls = 0;
  const rejected = api.interceptors.response.handlers[0].rejected;
  setUnauthorizedHandler(() => {
    logoutCalls++;
  });
  localStorage.setItem("token", "active-token");

  await assert.rejects(() =>
    rejected({ config: { url: "/users/change-password" }, response: { status: 401 } }),
  );
  assert.equal(logoutCalls, 0);
  assert.equal(localStorage.getItem("token"), "active-token");

  await assert.rejects(() =>
    rejected({ config: { url: "/auth/login" }, response: { status: 401 } }),
  );
  assert.equal(logoutCalls, 0);

  await assert.rejects(() =>
    rejected({ config: { url: "/orders" }, response: { status: 401 } }),
  );
  assert.equal(logoutCalls, 1);
  assert.equal(localStorage.getItem("token"), null);
});

test("product detail gallery switches active image and shows stock status", async () => {
  products.getProduct = async () => ({
    data: {
      _id: "p2",
      name: "Studio Lamp",
      price: 1200,
      stock: 3,
      thumbnail: "https://example.com/1.jpg",
      images: ["https://example.com/1.jpg", "https://example.com/2.jpg"],
      description: "Warm desk light",
    },
  });
  reviews.getProductReviews = async () => ({ data: [] });
  await React.act(async () => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    root.render(
      React.createElement(
        MemoryRouter,
        { initialEntries: ["/products/p2"] },
        React.createElement(
          Routes,
          null,
          React.createElement(Route, { path: "/products/:id", element: React.createElement(ProductDetail) }),
        ),
      ),
    );
  });
  assert.match(host.textContent, /Only 3 left/);
  const secondThumb = host.querySelector('button[aria-label="View image 2 of 2"]');
  assert.ok(secondThumb);
  await click(secondThumb);
  assert.equal(secondThumb.getAttribute("aria-pressed"), "true");
  assert.equal(host.querySelector('img[alt="Studio Lamp image 2"]')?.getAttribute("src"), "https://example.com/2.jpg");
});

test("cart shows free-shipping progress nudge and line total", async () => {
  authStore.setState({ isAuthenticated: true });
  cartStore.setState({
    cart: {
      items: [{ product: { _id: "p1", name: "Mug", price: 150, stock: 5 }, quantity: 2 }],
      totalItems: 2,
      totalPrice: 300,
      pricing: { subtotal: 300, freeShippingThreshold: 500 },
    },
    isLoading: false,
    error: null,
    fetchCart: async () => {},
  });
  await render(Cart);
  assert.match(host.textContent, /Add ₹200\.00 more for free delivery\./);
  assert.match(host.textContent, /₹150\.00 each/);
  assert.match(host.textContent, /₹300\.00/);
  assert.match(host.textContent, /Continue shopping/);
});

test("GoogleSignInButton does not re-initialize when callbacks change identity", async () => {
  let initCalls = 0;
  let renderCalls = 0;
  const previousGoogle = window.google;
  window.google = {
    accounts: {
      id: {
        initialize: () => { initCalls++; },
        renderButton: () => { renderCalls++; },
        cancel: () => {},
      },
    },
  };
  try {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    await React.act(async () => {
      root.render(React.createElement(GoogleSignInButton, { onSuccess: () => {}, onError: () => {} }));
    });
    await React.act(async () => {
      root.render(React.createElement(GoogleSignInButton, { onSuccess: () => {}, onError: () => {} }));
    });
    assert.equal(initCalls, 1);
    assert.equal(renderCalls, 1);
  } finally {
    window.google = previousGoogle;
  }
});

test("product detail keeps photo attribution aligned when thumbnail differs from images[0]", async () => {
  products.getProduct = async () => ({
    data: {
      _id: "p3",
      name: "Oak Chair",
      price: 3000,
      stock: 4,
      thumbnail: "https://example.com/thumb.jpg",
      images: ["https://example.com/first.jpg", "https://example.com/second.jpg"],
      imageAttributions: [
        { imageNumber: 1, photographer: "Alice", photoUrl: "https://example.com/a" },
        { imageNumber: 2, photographer: "Bob", photoUrl: "https://example.com/b" },
      ],
      description: "Solid oak",
    },
  });
  reviews.getProductReviews = async () => ({ data: [] });
  await React.act(async () => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    root.render(
      React.createElement(
        MemoryRouter,
        { initialEntries: ["/products/p3"] },
        React.createElement(
          Routes,
          null,
          React.createElement(Route, { path: "/products/:id", element: React.createElement(ProductDetail) }),
        ),
      ),
    );
  });
  assert.doesNotMatch(host.textContent, /Photo by/);
  await click(host.querySelector('button[aria-label="View image 2 of 3"]'));
  assert.match(host.textContent, /Photo by Alice/);
  await click(host.querySelector('button[aria-label="View image 3 of 3"]'));
  assert.match(host.textContent, /Photo by Bob/);
});

test("ProductForm blocks missing image on create before calling API", async () => {
  let apiCalls = 0;
  products.createProduct = async () => {
    apiCalls++;
    return { data: {} };
  };
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await React.act(async () => {
    root.render(
      React.createElement(ProductForm, {
        categories: [{ _id: "c1", name: "Lighting" }],
        onSaved: async () => {},
      }),
    );
  });
  const form = host.querySelector("form");
  const setValue = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value").set;
  const setTextArea = Object.getOwnPropertyDescriptor(dom.window.HTMLTextAreaElement.prototype, "value").set;
  const inputs = [...host.querySelectorAll("input")];
  await React.act(async () => {
    setValue.call(inputs[0], "Desk Lamp");
    inputs[0].dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    const desc = host.querySelector("textarea");
    setTextArea.call(desc, "Bright warm LED lamp");
    desc.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    setValue.call(inputs[1], "999");
    inputs[1].dispatchEvent(new dom.window.Event("input", { bubbles: true }));
  });
  await React.act(async () => {
    form.dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true }));
  });
  assert.equal(apiCalls, 0);
  assert.match(host.textContent, /Please choose at least one product image\./);
});

test("admin categories removes deactivated item in place without reloading list", async () => {
  let getCalls = 0;
  categories.getCategories = async () => {
    getCalls++;
    return { data: [{ _id: "c1", name: "Lighting", description: "Lamps" }, { _id: "c2", name: "Desks", description: "Wood" }] };
  };
  categories.deleteCategory = async () => ({ success: true });
  await render(AdminCategories);
  assert.equal(getCalls, 1);
  await click(host.querySelector('button[aria-label="Deactivate Lighting"]'));
  await click([...document.body.querySelectorAll("button")].find((button) => button.textContent.trim() === "Deactivate"));
  assert.equal(getCalls, 1);
  assert.doesNotMatch(host.textContent, /Lighting/);
  assert.match(host.textContent, /Desks/);
});
