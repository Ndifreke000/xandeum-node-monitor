import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useAlertMonitor } from "./hooks/useAlerts";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts";
import Index from "./pages/Index";
import BlockNodeEDA from "./pages/BlockNodeEDA";
import AdvancedFeatures from "./pages/AdvancedFeatures";
import Intelligence from "./pages/Intelligence";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

// Work that runs on every page
function Background() {
  useAlertMonitor();
  useKeyboardShortcuts();
  return null;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <BrowserRouter>
        <Background />
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/nodes/inspector" element={<BlockNodeEDA />} />
          <Route path="/nodes/eda" element={<Navigate to="/nodes/inspector" replace />} />
          <Route path="/advanced" element={<AdvancedFeatures />} />
          <Route path="/intelligence" element={<Intelligence />} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
