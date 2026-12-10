import React from "react";
import ReactDOM from "react-dom/client";
import { TtsCheckScreen } from "../components/TtsCheckScreen";
import { getRandomHiyokoImageUrl } from "../assets/imageUrls";
import "../styles/global.css";
import "./tts-check.css";

function TtsCheckApp() {
  const [isOffline, setIsOffline] = React.useState(() =>
    typeof navigator === "undefined" ? false : !navigator.onLine,
  );
  const [imageUrl] = React.useState(() => getRandomHiyokoImageUrl());

  React.useEffect(() => {
    if (typeof window === "undefined") return undefined;

    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  return (
    <div className="viewport">
      <TtsCheckScreen imageUrl={imageUrl} isOffline={isOffline} />
    </div>
  );
}

const rootElement = document.getElementById("root");

if (rootElement) {
  ReactDOM.createRoot(rootElement).render(
    <React.StrictMode>
      <TtsCheckApp />
    </React.StrictMode>,
  );
}
