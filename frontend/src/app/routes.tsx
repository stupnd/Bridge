import { createBrowserRouter, Navigate, Outlet } from "react-router";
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
import MyWords from "./pages/MyWords";
import AdminRoute from "./components/AdminRoute";
import Layout from "./components/Layout";
import ProtectedRoute from "./components/ProtectedRoute";
import { SensorProvider } from "./context/SensorContext";
import { PiProvider } from "./context/PiContext";

/** The glove and Pi links sit above every page, so moving between pages keeps the Bluetooth connection. */
function GloveProviders() {
  return (
    <SensorProvider>
      <PiProvider>
        <Outlet />
      </PiProvider>
    </SensorProvider>
  );
}

const ADMIN_PAGES = [
  ["translate", Translate],
  ["glove", Glove],
  ["display", Display],
  ["collect", Collect],
  ["lab", Lab],
  ["replay", Replay],
] as const;

/** Old links: the app used to be split into a client view (/app) and admin pages (/admin). */
const OLD_ADMIN_PAGES = ["learn", "glove", "collect", "lab", "display", "replay", "profile"];

export const router = createBrowserRouter([
  // No landing page: the site opens on the app, which sends you to sign in first.
  { path: "/", element: <Navigate to="/app" replace /> },
  { path: "/login", Component: Login },
  {
    Component: GloveProviders,
    children: [
      // The app: sign in once, every page is here.
      {
        path: "/app",
        element: (
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        ),
        children: [
          { index: true, Component: Live },
          { path: "learn", Component: Learn },
          { path: "vocab", Component: MyWords },
          { path: "words", element: <Navigate to="/app/vocab" replace /> },
          { path: "profile", Component: Profile },
          // Admin mode only (turned on from Account).
          ...ADMIN_PAGES.map(([path, Page]) => ({ path, element: <AdminRoute><Page /></AdminRoute> })),
        ],
      },
      { path: "/admin", element: <Navigate to="/app/translate" replace /> },
      ...OLD_ADMIN_PAGES.map((p) => ({ path: `/admin/${p}`, element: <Navigate to={`/app/${p}`} replace /> })),
    ],
  },
]);
