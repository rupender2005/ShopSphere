import { useEffect, useRef, useState } from "react";
import { Alert, Box } from "@mui/material";
import env from "../../config/env";

const GoogleSignInButton = ({ onSuccess, onError }) => {
  const buttonRef = useRef(null);
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);
  const [scriptReady, setScriptReady] = useState(Boolean(window.google?.accounts?.id));
  const clientId = env.googleClientId;

  useEffect(() => {
    onSuccessRef.current = onSuccess;
    onErrorRef.current = onError;
  }, [onError, onSuccess]);

  useEffect(() => {
    if (window.google?.accounts?.id) {
      setScriptReady(true);
      return undefined;
    }

    const existing = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
    if (existing) {
      const handleLoad = () => setScriptReady(true);
      const handleError = () => onErrorRef.current?.("Unable to load Google Sign-In. Please try again.");
      existing.addEventListener("load", handleLoad);
      existing.addEventListener("error", handleError);
      return () => {
        existing.removeEventListener("load", handleLoad);
        existing.removeEventListener("error", handleError);
      };
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => setScriptReady(true);
    script.onerror = () => onErrorRef.current?.("Unable to load Google Sign-In. Please try again.");
    document.head.appendChild(script);

    return () => {
      script.onload = null;
      script.onerror = null;
    };
  }, []);

  useEffect(() => {
    if (!scriptReady || !clientId || !buttonRef.current || !window.google?.accounts?.id) return undefined;

    try {
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: (response) => {
          if (!response?.credential) {
            onErrorRef.current?.("Google did not return a valid sign-in credential.");
            return;
          }
          onSuccessRef.current?.(response.credential);
        },
        ux_mode: "popup",
      });

      buttonRef.current.innerHTML = "";
      window.google.accounts.id.renderButton(buttonRef.current, {
        type: "standard",
        theme: "outline",
        size: "large",
        text: "continue_with",
        shape: "rectangular",
        width: Math.min(420, buttonRef.current.clientWidth || 420),
        logo_alignment: "left",
      });
    } catch {
      console.error("Google Sign-In initialization failed");
      onErrorRef.current?.("Unable to initialize Google Sign-In.");
    }

    return () => {
      window.google?.accounts?.id?.cancel?.();
    };
  }, [clientId, scriptReady]);

  if (!clientId) {
    return (
      <Alert severity="info">
        Google Sign-In is not configured yet. Add <strong>VITE_GOOGLE_CLIENT_ID</strong> to the client environment file.
      </Alert>
    );
  }

  return <Box ref={buttonRef} sx={{ width: "100%", minHeight: 44, display: "flex", justifyContent: "center" }} />;
};

export default GoogleSignInButton;
