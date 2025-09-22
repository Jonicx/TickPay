import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  TrendingUp, 
  Users, 
  Calendar, 
  CreditCard, 
  DollarSign, 
  BarChart3, 
  Activity,
  RefreshCw,
  UserCheck,
  Eye,
  Edit,
  Plus,
  Loader2,
  AlertCircle,
  CheckCircle,
  Clock,
  XCircle
} from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from "recharts";
import { format } from "date-fns";

// Types for organizer API responses
interface OrganizerSummary {
  totalEvents: number;
  totalTicketsSold: number;
  totalRevenue: number;
  activeEvents: number;
  completedOrders: number;
  pendingOrders: number;
}

interface OrganizerEventPerformance {
  eventId: string;
  eventTitle: string;
  ticketsSold: number;
  revenue: number;
  totalTickets: number;
  salesPercentage: number;
  status: string;
}

interface OrganizerRevenueDataPoint {
  date: string;
  revenue: number;
  ticketsSold: number;
  ordersCount: number;
}

interface OrganizerAttendee {
  userId: string;
  userName: string;
  userEmail: string | null;
  eventId: string;
  eventTitle: string;
  ticketId: string;
  ticketStatus: string;
  purchaseDate: string;
  seatNumber?: string;
}

export default function OrganizerDashboard() {
  const { user, isLoading } = useAuth();
  const { t } = useLanguage();
  const [location, navigate] = useLocation();
  const [selectedEventId, setSelectedEventId] = useState<string | undefined>();

  // Redirect if not authenticated
  useEffect(() => {
    if (!isLoading && !user) {
      navigate("/login");
    }
  }, [user, isLoading, navigate]);

  // Organizer analytics queries
  const { 
    data: summary, 
    isLoading: summaryLoading, 
    error: summaryError 
  } = useQuery<OrganizerSummary>({
    queryKey: ["/api/organizer/analytics/summary"],
    enabled: !!user,
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  const { 
    data: eventsPerformance, 
    isLoading: eventsLoading,
    error: eventsError 
  } = useQuery<OrganizerEventPerformance[]>({
    queryKey: ["/api/organizer/analytics/events"],
    enabled: !!user,
    refetchInterval: 60000, // Refresh every minute
  });

  const { 
    data: revenueData, 
    isLoading: revenueLoading,
    error: revenueError 
  } = useQuery<OrganizerRevenueDataPoint[]>({
    queryKey: ["/api/organizer/analytics/revenue"],
    enabled: !!user,
    refetchInterval: 60000,
  });

  const { 
    data: attendees, 
    isLoading: attendeesLoading,
    error: attendeesError 
  } = useQuery<OrganizerAttendee[]>({
    queryKey: ["/api/organizer/analytics/attendees", selectedEventId],
    enabled: !!user,
    refetchInterval: 120000,
  });

  // Check if any query is loading
  const isAnyLoading = summaryLoading || eventsLoading || revenueLoading || attendeesLoading;

  // Check if any query has errors
  const hasErrors = summaryError || eventsError || revenueError || attendeesError;

  // Refresh all organizer data
  const refreshAnalytics = () => {
    queryClient.invalidateQueries({ 
      predicate: query => 
        Array.isArray(query.queryKey) && 
        query.queryKey[0]?.toString().startsWith('/api/organizer/analytics')
    });
  };

  // Format currency values
  const formatCurrency = (value: number): string => {
    return new Intl.NumberFormat('en-TZ', {
      style: 'currency',
      currency: 'TZS',
      minimumFractionDigits: 0,
    }).format(value);
  };

  // Format numbers with commas
  const formatNumber = (value: number): string => {
    return new Intl.NumberFormat().format(value);
  };

  // Get status badge color and icon
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'upcoming':
        return { color: 'bg-blue-500', icon: Clock, text: 'Upcoming' };
      case 'completed':
        return { color: 'bg-green-500', icon: CheckCircle, text: 'Completed' };
      case 'sold_out':
        return { color: 'bg-orange-500', icon: TrendingUp, text: 'Sold Out' };
      case 'inactive':
        return { color: 'bg-gray-500', icon: XCircle, text: 'Inactive' };
      default:
        return { color: 'bg-gray-500', icon: Clock, text: 'Unknown' };
    }
  };

  // Show loading state while checking authentication
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <RefreshCw className="h-8 w-8 animate-spin mx-auto mb-4 text-primary" />
          <p className="text-muted-foreground">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  // Return null if not authenticated (redirect will happen in useEffect)
  if (!user) {
    return null;
  }

  // Colors for charts
  const chartColors = {
    primary: '#10b981', // green
    secondary: '#f59e0b', // amber/gold
    accent: '#6366f1', // indigo
    muted: '#6b7280', // gray
  };

  return (
    <div className="container mx-auto px-6 py-8" data-testid="page-organizer-dashboard">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-foreground mb-2 flex items-center gap-3" data-testid="heading-organizer-dashboard">
            <Calendar className="h-8 w-8 text-primary" />
            Event Organizer Dashboard
          </h1>
          <p className="text-muted-foreground">
            Manage your events, track sales, and monitor attendee analytics
          </p>
        </div>
        <div className="flex items-center gap-4 mt-4 md:mt-0">
          <Button 
            variant="default" 
            size="sm"
            data-testid="button-create-event"
            onClick={() => navigate("/create-event")}
          >
            <Plus className="h-4 w-4 mr-2" />
            Create Event
          </Button>
          <Button 
            variant="outline" 
            size="sm"
            data-testid="button-refresh-analytics"
            onClick={refreshAnalytics}
            disabled={isAnyLoading}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isAnyLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Welcome Message */}
      <Card className="bg-gradient-to-r from-primary/10 to-secondary/10 border-primary/20 mb-8">
        <CardContent className="p-6">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-primary/20 rounded-full">
              <Calendar className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-foreground">
                Welcome back, {user.firstName || user.username}!
              </h2>
              <p className="text-muted-foreground">
                Here's an overview of your events and sales performance. Analytics update in real-time.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Error States */}
      {hasErrors && (
        <Card className="bg-destructive/10 border-destructive/20 mb-8">
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <AlertCircle className="h-6 w-6 text-destructive" />
              <div>
                <h3 className="font-semibold text-destructive">Analytics Error</h3>
                <p className="text-muted-foreground">
                  Some analytics data could not be loaded. Please check your connection and try refreshing.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
        {/* Total Revenue */}
        <Card className="bg-card/50 backdrop-blur-sm border-border/50" data-testid="kpi-total-revenue">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
            <DollarSign className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground" data-testid="value-total-revenue">
              {summaryLoading ? (
                <Loader2 className="h-6 w-6 animate-spin" />
              ) : summary ? (
                formatCurrency(summary.totalRevenue)
              ) : (
                "TZS 0"
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {summary ? `${formatNumber(summary.completedOrders)} completed orders` : "Loading..."}
            </p>
          </CardContent>
        </Card>

        {/* Tickets Sold */}
        <Card className="bg-card/50 backdrop-blur-sm border-border/50" data-testid="kpi-tickets-sold">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Tickets Sold</CardTitle>
            <CreditCard className="h-4 w-4 text-secondary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground" data-testid="value-tickets-sold">
              {summaryLoading ? (
                <Loader2 className="h-6 w-6 animate-spin" />
              ) : summary ? (
                formatNumber(summary.totalTicketsSold)
              ) : (
                "0"
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {summary ? `${formatNumber(summary.pendingOrders)} pending orders` : "Loading..."}
            </p>
          </CardContent>
        </Card>

        {/* Active Events */}
        <Card className="bg-card/50 backdrop-blur-sm border-border/50" data-testid="kpi-active-events">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Events</CardTitle>
            <Calendar className="h-4 w-4 text-accent" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground" data-testid="value-active-events">
              {summaryLoading ? (
                <Loader2 className="h-6 w-6 animate-spin" />
              ) : summary ? (
                `${formatNumber(summary.activeEvents)} / ${formatNumber(summary.totalEvents)}`
              ) : (
                "0 / 0"
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Active / Total events
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts and Events Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Revenue Trends Chart */}
        <Card className="bg-card/50 backdrop-blur-sm border-border/50" data-testid="chart-revenue-trends">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" />
              Revenue Trends (30 days)
              {revenueLoading && <Loader2 className="h-4 w-4 animate-spin ml-2" />}
            </CardTitle>
            <CardDescription>
              Daily revenue and ticket sales from your events
            </CardDescription>
          </CardHeader>
          <CardContent>
            {revenueLoading ? (
              <div className="h-80 flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : revenueError ? (
              <div className="h-80 flex items-center justify-center bg-muted/20 rounded-lg">
                <div className="text-center">
                  <AlertCircle className="h-12 w-12 mx-auto mb-4 text-destructive" />
                  <p className="text-muted-foreground">Error loading revenue data</p>
                </div>
              </div>
            ) : revenueData && revenueData.length > 0 ? (
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={revenueData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                    <XAxis 
                      dataKey="date" 
                      stroke="#9ca3af"
                      fontSize={12}
                      tickFormatter={(value) => format(new Date(value), 'MMM dd')}
                    />
                    <YAxis stroke="#9ca3af" fontSize={12} />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: '#1f2937', 
                        border: '1px solid #374151',
                        borderRadius: '8px',
                        color: '#f9fafb'
                      }}
                      labelFormatter={(value) => format(new Date(value), 'PPP')}
                      formatter={(value: number, name: string) => [
                        name === 'revenue' ? formatCurrency(value) : formatNumber(value), 
                        name === 'revenue' ? 'Revenue' : 'Tickets Sold'
                      ]}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="revenue" 
                      stroke={chartColors.primary} 
                      strokeWidth={2}
                      dot={{ fill: chartColors.primary, strokeWidth: 2, r: 4 }}
                      activeDot={{ r: 6, stroke: chartColors.primary, strokeWidth: 2 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-80 flex items-center justify-center bg-muted/20 rounded-lg">
                <div className="text-center">
                  <BarChart3 className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                  <p className="text-muted-foreground">No revenue data available yet</p>
                  <p className="text-sm text-muted-foreground/70">Create events to start tracking revenue</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Events Performance */}
        <Card className="bg-card/50 backdrop-blur-sm border-border/50" data-testid="card-events-performance">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-secondary" />
              Events Performance
              {eventsLoading && <Loader2 className="h-4 w-4 animate-spin ml-2" />}
            </CardTitle>
            <CardDescription>
              Overview of your events and their sales performance
            </CardDescription>
          </CardHeader>
          <CardContent>
            {eventsLoading ? (
              <div className="h-80 flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-secondary" />
              </div>
            ) : eventsError ? (
              <div className="h-80 flex items-center justify-center bg-muted/20 rounded-lg">
                <div className="text-center">
                  <AlertCircle className="h-12 w-12 mx-auto mb-4 text-destructive" />
                  <p className="text-muted-foreground">Error loading events data</p>
                </div>
              </div>
            ) : eventsPerformance && eventsPerformance.length > 0 ? (
              <div className="space-y-4 max-h-80 overflow-y-auto">
                {eventsPerformance.map((event) => {
                  const statusBadge = getStatusBadge(event.status);
                  const StatusIcon = statusBadge.icon;
                  
                  return (
                    <div 
                      key={event.eventId} 
                      className="p-4 bg-muted/20 rounded-lg hover-elevate cursor-pointer transition-all"
                      onClick={() => setSelectedEventId(event.eventId)}
                      data-testid={`event-card-${event.eventId}`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="font-medium text-foreground truncate flex-1 mr-4">
                          {event.eventTitle}
                        </h4>
                        <Badge 
                          className={`${statusBadge.color} text-white text-xs`}
                        >
                          <StatusIcon className="h-3 w-3 mr-1" />
                          {statusBadge.text}
                        </Badge>
                      </div>
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <p className="text-muted-foreground">Tickets Sold</p>
                          <p className="font-medium text-foreground">
                            {formatNumber(event.ticketsSold)} / {formatNumber(event.totalTickets)}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Revenue</p>
                          <p className="font-medium text-foreground">
                            {formatCurrency(event.revenue)}
                          </p>
                        </div>
                      </div>
                      <div className="mt-3">
                        <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                          <span>Sales Progress</span>
                          <span>{event.salesPercentage.toFixed(1)}%</span>
                        </div>
                        <div className="w-full bg-muted/40 rounded-full h-2">
                          <div 
                            className="bg-primary rounded-full h-2 transition-all" 
                            style={{ width: `${Math.min(event.salesPercentage, 100)}%` }}
                          ></div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="h-80 flex items-center justify-center bg-muted/20 rounded-lg">
                <div className="text-center">
                  <Calendar className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                  <p className="text-muted-foreground">No events created yet</p>
                  <p className="text-sm text-muted-foreground/70 mb-4">Start by creating your first event</p>
                  <Button 
                    variant="default" 
                    size="sm"
                    onClick={() => navigate("/create-event")}
                    data-testid="button-create-first-event"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Create Event
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Attendees Management */}
      <Card className="bg-card/50 backdrop-blur-sm border-border/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserCheck className="h-5 w-5 text-accent" />
            Attendees Management
            {attendeesLoading && <Loader2 className="h-4 w-4 animate-spin ml-2" />}
          </CardTitle>
          <CardDescription>
            View and manage attendees for your events
          </CardDescription>
        </CardHeader>
        <CardContent>
          {selectedEventId ? (
            attendeesLoading ? (
              <div className="h-40 flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-accent" />
              </div>
            ) : attendeesError ? (
              <div className="h-40 flex items-center justify-center bg-muted/20 rounded-lg">
                <div className="text-center">
                  <AlertCircle className="h-12 w-12 mx-auto mb-4 text-destructive" />
                  <p className="text-muted-foreground">Error loading attendees data</p>
                </div>
              </div>
            ) : attendees && attendees.length > 0 ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-muted-foreground">
                    Showing {attendees.length} attendees for selected event
                  </p>
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => setSelectedEventId(undefined)}
                    data-testid="button-clear-event-filter"
                  >
                    <Eye className="h-4 w-4 mr-2" />
                    View All Events
                  </Button>
                </div>
                <div className="grid gap-3 max-h-64 overflow-y-auto">
                  {attendees.map((attendee) => (
                    <div 
                      key={attendee.ticketId} 
                      className="flex items-center justify-between p-3 bg-muted/20 rounded-lg"
                      data-testid={`attendee-row-${attendee.ticketId}`}
                    >
                      <div className="flex-1">
                        <p className="font-medium text-foreground">{attendee.userName}</p>
                        <p className="text-sm text-muted-foreground">{attendee.userEmail}</p>
                        <p className="text-xs text-muted-foreground">
                          Purchased: {format(new Date(attendee.purchaseDate), 'PPP')}
                        </p>
                      </div>
                      <div className="text-right">
                        <Badge variant="outline" className="text-xs">
                          {attendee.ticketStatus}
                        </Badge>
                        {attendee.seatNumber && (
                          <p className="text-xs text-muted-foreground mt-1">
                            Seat: {attendee.seatNumber}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="h-40 flex items-center justify-center bg-muted/20 rounded-lg">
                <div className="text-center">
                  <Users className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                  <p className="text-muted-foreground">No attendees for this event yet</p>
                </div>
              </div>
            )
          ) : (
            <div className="h-40 flex items-center justify-center bg-muted/20 rounded-lg">
              <div className="text-center">
                <Users className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                <p className="text-muted-foreground">Select an event to view attendees</p>
                <p className="text-sm text-muted-foreground/70">Click on any event above to see its attendees</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}