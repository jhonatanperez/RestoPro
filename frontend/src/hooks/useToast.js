import { useState, useCallback } from "react";

export function useToast(duration = 4000) {
  const [toast, setToast] = useState({ type: "", text: "" });

  const showToast = useCallback((type, text) => {
    setToast({ type, text });
    setTimeout(() => setToast({ type: "", text: "" }), duration);
  }, [duration]);

  return { toast, showToast };
}
