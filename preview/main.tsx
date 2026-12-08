import { createRoot } from "react-dom/client";
import type { ComponentType } from "react";
import { AppShell } from "@/components/app-shell";
import { Providers } from "@/components/providers";
import { usePathname } from "@/lib/nav";
import Landing from "@/components/pages/landing";
import Login from "@/components/pages/login";
import Dashboard from "@/components/pages/dashboard";
import Competitions from "@/components/pages/competitions";
import Candidates from "@/components/pages/candidates";
import Risk from "@/components/pages/risk-analysis";
import Cases from "@/components/pages/cases";
import Simulator from "@/components/pages/simulator";
import Audit from "@/components/pages/audit";
import Reports from "@/components/pages/reports";
import Settings from "@/components/pages/settings";
import Profile from "@/components/pages/profile";
import Evaluate from "@/components/pages/evaluate";
import Mine from "@/components/pages/my-applications";
import TakeTest from "@/components/pages/take-test";
import Assessment from "@/components/pages/assessment";
import AssessmentsList from "@/components/pages/assessments-list";
import Constructor from "@/components/pages/constructor";
import Observer from "@/components/pages/observer";
import Sealed from "@/components/pages/sealed";

const ROUTES: Record<string, ComponentType> = {
  "/dashboard": Dashboard, "/tanlovlar": Competitions, "/nomzodlar": Candidates, "/xavf-tahlili": Risk, "/tekshiruv": Cases,
  "/simulyator": Simulator, "/shaffoflik": Audit, "/hisobotlar": Reports, "/sozlamalar": Settings, "/baholash": Evaluate, "/mening-arizalarim": Mine, "/test": TakeTest, "/baholar": AssessmentsList, "/konstruktor": Constructor, "/kuzatuv": Observer, "/tanlov": Sealed, "/profil": Profile,
};

function Router() {
  const path = usePathname();
  if (path === "/kirish") return <Login />;
  if (path === "/baho") return <Assessment />;
  const Page = ROUTES[path];
  if (!Page) return <Landing />;
  return <AppShell><Page key={path} /></AppShell>;
}

try { if (localStorage.getItem("hk-theme") === "dark") document.documentElement.classList.add("dark"); } catch {}
createRoot(document.getElementById("root")!).render(<Providers><Router /></Providers>);
