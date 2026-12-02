import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "leaflet/dist/leaflet.css";
import App from "./App.jsx";
import { ToastProvider } from "./hooks/useToast.jsx";
import { AuthProvider } from "./hooks/useAuth.jsx";
import { OfflineProvider } from "./hooks/useOffline.jsx";
import "./styles/global.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <OfflineProvider>
          <AuthProvider>
            <App />
          </AuthProvider>
        </OfflineProvider>
      </ToastProvider>
    </BrowserRouter>
  </React.StrictMode>
);
