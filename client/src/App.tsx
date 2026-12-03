import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useLocation } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import NotFound from "./pages/NotFound";
import ResearchWorkspace from "./research/Research";

function Routes() {
  const [location] = useLocation();
  const pages = {
    "/": "research",
    "/sources": "sources",
    "/history": "history",
    "/setup": "setup",
  } as const;
  const page = pages[location as keyof typeof pages];
  return page ? <ResearchWorkspace page={page} /> : <NotFound />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light" switchable>
        <TooltipProvider>
          <Toaster />
          <Routes />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
