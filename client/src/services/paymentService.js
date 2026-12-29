import api from "./api";
import handleServiceError from "../utils/errorHandler";

const createPaymentOrder = async (orderId) => {
  try {
    return (await api.post("/payments/create-order", { orderId })).data;
  } catch (error) {
    throw handleServiceError(error, "paymentService", "createPaymentOrder");
  }
};
const verifyPayment = async (paymentData) => {
  try {
    return (await api.post("/payments/verify", paymentData)).data;
  } catch (error) {
    throw handleServiceError(error, "paymentService", "verifyPayment");
  }
};
export default { createPaymentOrder, verifyPayment };
