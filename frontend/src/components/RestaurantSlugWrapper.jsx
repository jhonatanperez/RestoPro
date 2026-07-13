import { useEffect } from "react";
import { Outlet, useParams, useNavigate } from "react-router-dom";
import { useRestaurant } from "../context/RestaurantContext";
import { useAuth } from "../context/AuthContext";

export default function RestaurantSlugWrapper() {
  const { restaurant_slug } = useParams();
  const { updateSlug } = useRestaurant();
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    updateSlug(restaurant_slug);
    return () => updateSlug(null);
  }, [restaurant_slug, updateSlug]);

  useEffect(() => {
    if (!user || user.is_super_admin) return;
    if (user.slug && user.slug !== restaurant_slug) {
      logout();
      navigate(`/${restaurant_slug}/login`, { replace: true });
    }
  }, [user, restaurant_slug, logout, navigate]);

  return <Outlet />;
}
