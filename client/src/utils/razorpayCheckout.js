import env from "../config/env";
import paymentService from "../services/paymentService";

const RAZORPAY_SCRIPT_SRC = "https://checkout.razorpay.com/v1/checkout.js";

let razorpayLoadPromise = null;

const loadRazorpayScript = () => {
  if (window.Razorpay) return Promise.resolve();
  if (razorpayLoadPromise) return razorpayLoadPromise;

  razorpayLoadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${RAZORPAY_SCRIPT_SRC}"]`);
    const script = existing || document.createElement("script");

    const onLoad = () => {
      cleanup();
      if (window.Razorpay) resolve();
      else reject(new Error("Razorpay checkout script failed to initialize."));
    };
    const onError = () => {
      cleanup();
      razorpayLoadPromise = null;
      reject(new Error("Unable to load Razorpay checkout script."));
    };
    const cleanup = () => {
      script.removeEventListener("load", onLoad);
      script.removeEventListener("error", onError);
    };

    script.addEventListener("load", onLoad);
    script.addEventListener("error", onError);

    if (!existing) {
      script.src = RAZORPAY_SCRIPT_SRC;
      script.async = true;
      document.head.appendChild(script);
    }
  });

  return razorpayLoadPromise;
};

export const startRazorpayCheckout = async ({ orderId, user }) => {
  if (!env.razorpayKeyId) {
    throw new Error("VITE_RAZORPAY_KEY_ID is not configured.");
  }

  await loadRazorpayScript();

  if (!window.Razorpay) {
    throw new Error("Razorpay checkout script is not loaded.");
  }

  const payment = await paymentService.createPaymentOrder(orderId);

  return new Promise((resolve) => {
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    const checkout = new window.Razorpay({
      key: env.razorpayKeyId,
      amount: payment.data.amount,
      currency: payment.data.currency,
      name: "ShopSphere",
      description: `Order ${orderId}`,
      order_id: payment.data.orderId,
      prefill: { name: user?.name, email: user?.email },
      handler: async (response) => {
        try {
          const verified = await paymentService.verifyPayment({
            razorpayOrderId: response.razorpay_order_id,
            razorpayPaymentId: response.razorpay_payment_id,
            razorpaySignature: response.razorpay_signature,
            orderId,
          });
          finish({ status: "paid", order: verified.data });
        } catch (error) {
          finish({ status: "error", error });
        }
      },
      modal: {
        ondismiss: () => finish({ status: "dismissed" }),
      },
    });

    checkout.on("payment.failed", (response) => {
      finish({
        status: "error",
        error: new Error(
          response?.error?.description || "Payment was not completed.",
        ),
      });
    });

    checkout.open();
  });
};
