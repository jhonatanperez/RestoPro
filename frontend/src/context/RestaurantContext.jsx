import { createContext, useContext, useState, useCallback } from "react";
import { setSlug } from "../api";

const RestaurantContext = createContext(null);

export function RestaurantProvider({ children }) {
  const [restaurantSlug, setRestaurantSlug] = useState(null);

  const updateSlug = useCallback((slug) => {
    setRestaurantSlug(slug);
    setSlug(slug);
  }, []);

  return (
    <RestaurantContext.Provider value={{ restaurantSlug, updateSlug }}>
      {children}
    </RestaurantContext.Provider>
  );
}

export function useRestaurant() {
  const ctx = useContext(RestaurantContext);
  if (!ctx) throw new Error("useRestaurant must be used within RestaurantProvider");
  return ctx;
}
