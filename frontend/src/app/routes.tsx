import { createBrowserRouter, Navigate, Outlet } from "react-router";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Translate from "./pages/Translate";
import Learn from "./pages/Learn";
import Glove from "./pages/Glove";
import Profile from "./pages/Profile";
import Collect from "./pages/Collect";
import Lab from "./pages/Lab";
import Display from "./pages/Display";
import Live from "./pages/Live";
import Replay from "./pages/Replay";
import Layout from "./components/Layout";
import ClientLayout from "./components/ClientLayout";
import ProtectedRoute from "./components/ProtectedRoute";
import { SensorProvider } from "./context/SensorContext";
import { PiProvider } from "./context/PiContext";

/**
 * The glove and Pi links sit above both views, so switching between the client
 * view and the admin pages keeps the Bluetooth connection.
 */
function GloveProviders() {
  return (
    <SensorProvider>
      <PiProvider>
        <Outlet />
      </PiProvider>
    </SensorProvider>
  );
}

/** Dev pages that used to live under /app now live under /admin. */
const MOVED_TO_ADMIN = ["learn", "glove", "collect", "lab", "display", "profile"];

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
    Component: GloveProviders,
    children: [
      // Client view: the live 3D hand, the recognized signs and the glove's connection. No sign-in.
      {
        path: "/app",
        Component: ClientLayout,
        children: [
          { index: true, Component: Live },
          ...MOVED_TO_ADMIN.map((p) => ({ path: p, element: <Navigate to={`/admin/${p}`} replace /> })),
          { path: "sensor", element: <Navigate to="/admin/glove" replace /> },
          { path: "hand", element: <Navigate to="/admin/glove" replace /> },
          { path: "todo", element: <Navigate to="/admin" replace /> },
        ],
      },
      // Admin view: the team's testing, data collection, calibration and debugging pages.
      {
        path: "/admin",
        element: (
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        ),
        children: [
          { index: true, Component: Translate },
          { path: "learn", Component: Learn },
          { path: "glove", Component: Glove },
          { path: "collect", Component: Collect },
          { path: "lab", Component: Lab },
          { path: "display", Component: Display },
          { path: "replay", Component: Replay },
          { path: "profile", Component: Profile },
        ],
      },
    ],
  },
]);
