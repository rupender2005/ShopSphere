const FREE_SHIPPING_THRESHOLD = 500;
const SHIPPING_FEE = 50;
const MARKETPLACE_FEE = 5;
const COD_FEE = 25;

const calculateOrderPricing = (rawSubtotal, paymentMethod = "Razorpay") => {
  const subtotal = Number(rawSubtotal) || 0;
  const shippingFee = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
  const marketplaceFee = MARKETPLACE_FEE;
  const codFee = paymentMethod === "COD" ? COD_FEE : 0;
  // Product prices already include GST; store the included portion for display only.
  const tax = Number(((subtotal * 18) / 118).toFixed(2));
  const totalAmount = Number(
    (subtotal + shippingFee + marketplaceFee + codFee).toFixed(2),
  );

  return {
    subtotal,
    shippingFee,
    marketplaceFee,
    codFee,
    codFeeAmount: COD_FEE,
    freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
    tax,
    taxIncluded: true,
    totalAmount,
  };
};

module.exports = {
  calculateOrderPricing,
};
