import { create } from "zustand";
import cartService from "../services/cartService";

let inFlightFetch = null;
let fetchGeneration = 0;

const useCartStore = create((set) => ({
  cart: null,
  isLoading: false,
  error: null,

  fetchCart: () => {
    if (inFlightFetch) return inFlightFetch;
    const generation = ++fetchGeneration;
    set({ isLoading: true, error: null });
    inFlightFetch = cartService
      .getCart()
      .then((response) => {
        if (generation === fetchGeneration) {
          set({ cart: response.data, isLoading: false });
        }
        return response.data;
      })
      .catch((error) => {
        if (generation === fetchGeneration) {
          set({ isLoading: false, error: error.message });
        }
        throw error;
      })
      .finally(() => {
        if (generation === fetchGeneration) {
          inFlightFetch = null;
        }
      });
    return inFlightFetch;
  },

  addToCart: async (productId, quantity = 1) => {
    set({ isLoading: true, error: null });
    try {
      const response = await cartService.addToCart({ productId, quantity });
      set({ cart: response.data, isLoading: false });
      return response.data;
    } catch (error) {
      set({ isLoading: false, error: error.message });
      throw error;
    }
  },

  updateCartItem: async (productId, quantity) => {
    set({ isLoading: true, error: null });
    try {
      const response = await cartService.updateCart({ productId, quantity });
      set({ cart: response.data, isLoading: false });
      return response.data;
    } catch (error) {
      set({ isLoading: false, error: error.message });
      throw error;
    }
  },

  removeFromCart: async (productId) => {
    set({ isLoading: true, error: null });
    try {
      const response = await cartService.removeFromCart(productId);
      set({ cart: response.data, isLoading: false });
      return response.data;
    } catch (error) {
      set({ isLoading: false, error: error.message });
      throw error;
    }
  },

  reset: () => {
    fetchGeneration++;
    inFlightFetch = null;
    set({ cart: null, isLoading: false, error: null });
  },
}));

export default useCartStore;
