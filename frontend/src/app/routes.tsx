import { createBrowserRouter, Navigate } from "react-router";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Translate from "./pages/Translate";
import Learn from "./pages/Learn";
import Glove from "./pages/Glove";
import Profile from "./pages/Profile";
import Collect from "./pages/Collect";
import Lab from "./pages/Lab";
import Display from "./pages/Display";
import Layout from "./components/Layout";
import ProtectedRoute from "./components/ProtectedRoute";
import { SensorProvider } from "./context/SensorContext";
import { PiProvider } from "./context/PiContext";

export const router = createBrowserRouter([
  {
    path: "/",
    Component: Landing,
  },
  {
    path: "/login",
    Component: Login,
  },
  {
    path: "/app",
    element: (
      <ProtectedRoute>
        <SensorProvider>
          <PiProvider>
            <Layout />
          </PiProvider>
        </SensorProvider>
      </ProtectedRoute>
    ),
    children: [
      { index: true, Component: Translate },
      { path: "learn", Component: Learn },
      { path: "glove", Component: Glove },
      { path: "collect", Component: Collect },
      { path: "lab", Component: Lab },
      { path: "display", Component: Display },
      { path: "profile", Component: Profile },
      // Old URLs: the Sensor page and the hand visualizer are now the Glove page.
      { path: "sensor", element: <Navigate to="/app/glove" replace /> },
      { path: "hand", element: <Navigate to="/app/glove" replace /> },
      { path: "todo", element: <Navigate to="/app" replace /> },
    ],
  },
]);
