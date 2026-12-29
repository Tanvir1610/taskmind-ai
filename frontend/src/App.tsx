import { lazy } from "react";
import { Route, Routes } from "react-router";
import { AppLayout } from "@/components/layout/AppLayout";
import { RequireAuth, RequireGuest } from "@/components/layout/guards";
import { LoginPage, RegisterPage } from "@/pages/AuthPages";
import { LandingPage } from "@/pages/LandingPage";
import { NotFoundPage } from "@/pages/NotFoundPage";

// Downloaded on first visit, so the landing page does not load the chart library.
const DashboardPage = lazy(() => import("@/pages/DashboardPage"));
const TasksPage = lazy(() => import("@/pages/TasksPage"));
const NotesPage = lazy(() => import("@/pages/NotesPage"));
const AssistantPage = lazy(() => import("@/pages/AssistantPage"));
const SettingsPage = lazy(() => import("@/pages/SettingsPage"));

export function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route element={<RequireGuest />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>
      <Route element={<RequireAuth />}>
        <Route path="/app" element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="tasks" element={<TasksPage />} />
          <Route path="notes" element={<NotesPage />} />
          <Route path="assistant" element={<AssistantPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
