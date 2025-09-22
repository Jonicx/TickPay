import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import ParallaxBackground from "@/components/ParallaxBackground";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { AuthProvider } from "@/contexts/AuthContext";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import Home from "@/pages/Home";
import Events from "@/pages/Events";
import EventDetails from "@/pages/EventDetails";
import MyTickets from "@/pages/MyTickets";
import Payment from "@/pages/Payment";
import About from "@/pages/About";
import HowToSell from "@/pages/HowToSell";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import CreateEvent from "@/pages/CreateEvent";
import EditEvent from "@/pages/EditEvent";
import ManageEvents from "@/pages/ManageEvents";
import PurchaseTicket from "@/pages/PurchaseTicket";
import AdminDashboard from "@/pages/AdminDashboard";
import OrganizerDashboard from "@/pages/OrganizerDashboard";
import QRScanner from "@/pages/QRScanner";
import Profile from "@/pages/Profile";
import NotFound from "@/pages/not-found";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/events" component={Events} />
      <Route path="/events/:id" component={EventDetails} />
      <Route path="/how-to-sell" component={HowToSell} />
      <Route path="/about" component={About} />
      <Route path="/my-tickets" component={MyTickets} />
      <Route path="/payment/:id" component={Payment} />
      <Route path="/login" component={Login} />
      <Route path="/register" component={Register} />
      <Route path="/create-event" component={CreateEvent} />
      <Route path="/edit-event/:id" component={EditEvent} />
      <Route path="/manage-events" component={ManageEvents} />
      <Route path="/purchase/:id" component={PurchaseTicket} />
      <Route path="/admin" component={AdminDashboard} />
      <Route path="/organizer" component={OrganizerDashboard} />
      <Route path="/scanner" component={QRScanner} />
      <Route path="/profile" component={Profile} />
      {/* Fallback to 404 */}
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <LanguageProvider>
          <AuthProvider>
            <div className="dark">
              <ParallaxBackground>
                <div className="flex flex-col min-h-screen">
                  <Navigation />
                  <main className="flex-1">
                    <Router />
                  </main>
                  <Footer />
                </div>
              </ParallaxBackground>
            </div>
          </AuthProvider>
        </LanguageProvider>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
