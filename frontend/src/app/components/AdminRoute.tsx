import { Navigate } from "react-router";
import { useAdminMode } from "../lib/adminMode";

/** Admin-only pages send everyone else to the Live page. */
export default function AdminRoute({ children }: { children: React.ReactNode }) {
  return useAdminMode() ? <>{children}</> : <Navigate to="/app" replace />;
}
