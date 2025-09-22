import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { 
  TrendingUp, 
  Users, 
  Calendar, 
  CreditCard, 
  DollarSign, 
  BarChart3, 
  Activity,
  RefreshCw,
  Shield,
  Loader2,
  AlertCircle
} from "lucide-react";
import { useEffect } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from "recharts";
import { format } from "date-fns";

// Types for API responses (corrected to match backend camelCase format)
interface AnalyticsSummary {
  totalUsers: number;
  totalEvents: number;
  totalTicketsSold: number;
  totalRevenue: number;
  completedOrders: number;
  pendingOrders: number;
}

interface RevenueDataPoint {
  date: string;
  revenue: number;
  ticketsSold: number;
  ordersCount: number;
}

interface UserTrendPoint {
  date: string;
  newUsers: number;
  cumulativeUsers: number;
}

interface EventPerformance {
  eventId: string;
  eventTitle: string;
  ticketsSold: number;
  revenue: number;
  category: string;
}

interface PaymentBreakdown {
  method: string;
  count: number;
  revenue: number;
  percentage: number;
}

export default function AdminDashboard() {
  const { user, isAdmin, isLoading } = useAuth();
  const { t } = useLanguage();
  const [location, navigate] = useLocation();

  // Redirect if not admin
  useEffect(() => {
    if (!isLoading && (!user || !isAdmin)) {
      navigate("/");
    }
  }, [user, isAdmin, isLoading, navigate]);

  // Analytics queries with hierarchical cache keys and real-time updates
  const { 
    data: summary, 
    isLoading: summaryLoading, 
    error: summaryError 
  } = useQuery<AnalyticsSummary>({
    queryKey: ["/api/admin/analytics/summary"],
    enabled: !!user && isAdmin,
    refetchInterval: 30000, // Refresh every 30 seconds for real-time updates
  });

  const { 
    data: revenueData, 
    isLoading: revenueLoading,
    error: revenueError 
  } = useQuery<RevenueDataPoint[]>({
    queryKey: ["/api/admin/analytics/revenue"],
    enabled: !!user && isAdmin,
    refetchInterval: 60000, // Refresh every minute
  });

  const { 
    data: userTrends, 
    isLoading: userTrendsLoading,
    error: userTrendsError 
  } = useQuery<UserTrendPoint[]>({
    queryKey: ["/api/admin/analytics/users"],
    enabled: !!user && isAdmin,
    refetchInterval: 60000, // Refresh every minute
  });

  const { 
    data: eventPerformance, 
    isLoading: eventsLoading,
    error: eventsError 
  } = useQuery<EventPerformance[]>({
    queryKey: ["/api/admin/analytics/events"],
    enabled: !!user && isAdmin,
    refetchInterval: 120000, // Refresh every 2 minutes
  });

  const { 
    data: paymentBreakdown, 
    isLoading: paymentsLoading,
    error: paymentsError 
  } = useQuery<PaymentBreakdown[]>({
    queryKey: ["/api/admin/analytics/payments"],
    enabled: !!user && isAdmin,
    refetchInterval: 120000, // Refresh every 2 minutes
  });

  // Check if any query is loading
  const isAnyLoading = summaryLoading || revenueLoading || userTrendsLoading || eventsLoading || paymentsLoading;

  // Check if any query has errors
  const hasErrors = summaryError || revenueError || userTrendsError || eventsError || paymentsError;

  // Refresh all analytics data (fixed cache invalidation)
  const refreshAnalytics = () => {
    queryClient.invalidateQueries({ 
      predicate: query => 
        Array.isArray(query.queryKey) && 
        query.queryKey[0]?.toString().startsWith('/api/admin/analytics')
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

  // Return null if not admin (redirect will happen in useEffect)
  if (!user || !isAdmin) {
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
    <div className="container mx-auto px-6 py-8" data-testid="page-admin-dashboard">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-foreground mb-2 flex items-center gap-3" data-testid="heading-admin-dashboard">
            <Shield className="h-8 w-8 text-primary" />
            Admin Dashboard
          </h1>
          <p className="text-muted-foreground">
            Comprehensive analytics and insights for TickPay platform
          </p>
        </div>
        <div className="flex items-center gap-4 mt-4 md:mt-0">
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
              <Shield className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-foreground">
                Welcome, {user.firstName || user.username}!
              </h2>
              <p className="text-muted-foreground">
                You have administrator access to the TickPay platform. Real-time analytics update every 30 seconds.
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
                {summaryError && <p className="text-sm text-muted-foreground">• Summary: {summaryError.message}</p>}
                {revenueError && <p className="text-sm text-muted-foreground">• Revenue: {revenueError.message}</p>}
                {userTrendsError && <p className="text-sm text-muted-foreground">• User Trends: {userTrendsError.message}</p>}
                {eventsError && <p className="text-sm text-muted-foreground">• Events: {eventsError.message}</p>}
                {paymentsError && <p className="text-sm text-muted-foreground">• Payments: {paymentsError.message}</p>}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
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
              {summary ? `${formatNumber(summary.completedOrders)} completed orders` : "Loading orders..."}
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
              {summary ? `${formatNumber(summary.pendingOrders)} pending orders` : "Loading tickets..."}
            </p>
          </CardContent>
        </Card>

        {/* Total Users */}
        <Card className="bg-card/50 backdrop-blur-sm border-border/50" data-testid="kpi-total-users">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Users</CardTitle>
            <Users className="h-4 w-4 text-accent" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground" data-testid="value-total-users">
              {summaryLoading ? (
                <Loader2 className="h-6 w-6 animate-spin" />
              ) : summary ? (
                formatNumber(summary.totalUsers)
              ) : (
                "0"
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Registered platform users
            </p>
          </CardContent>
        </Card>

        {/* Total Events */}
        <Card className="bg-card/50 backdrop-blur-sm border-border/50" data-testid="kpi-total-events">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Events</CardTitle>
            <Calendar className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground" data-testid="value-total-events">
              {summaryLoading ? (
                <Loader2 className="h-6 w-6 animate-spin" />
              ) : summary ? (
                formatNumber(summary.totalEvents)
              ) : (
                "0"
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Events on the platform
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Section */}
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
              Daily revenue and ticket sales analytics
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
                    <Line 
                      type="monotone" 
                      dataKey="ticketsSold" 
                      stroke={chartColors.secondary} 
                      strokeWidth={2}
                      dot={{ fill: chartColors.secondary, strokeWidth: 2, r: 4 }}
                      activeDot={{ r: 6, stroke: chartColors.secondary, strokeWidth: 2 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-80 flex items-center justify-center bg-muted/20 rounded-lg">
                <div className="text-center">
                  <BarChart3 className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                  <p className="text-muted-foreground">No revenue data available</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* User Growth Chart */}
        <Card className="bg-card/50 backdrop-blur-sm border-border/50" data-testid="chart-user-trends">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-accent" />
              User Growth (30 days)
              {userTrendsLoading && <Loader2 className="h-4 w-4 animate-spin ml-2" />}
            </CardTitle>
            <CardDescription>
              User registration and growth trends
            </CardDescription>
          </CardHeader>
          <CardContent>
            {userTrendsLoading ? (
              <div className="h-80 flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-accent" />
              </div>
            ) : userTrendsError ? (
              <div className="h-80 flex items-center justify-center bg-muted/20 rounded-lg">
                <div className="text-center">
                  <AlertCircle className="h-12 w-12 mx-auto mb-4 text-destructive" />
                  <p className="text-muted-foreground">Error loading user trends</p>
                </div>
              </div>
            ) : userTrends && userTrends.length > 0 ? (
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={userTrends}>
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
                        formatNumber(value), 
                        name === 'newUsers' ? 'New Users' : 'Total Users'
                      ]}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="newUsers" 
                      stroke={chartColors.accent} 
                      strokeWidth={2}
                      dot={{ fill: chartColors.accent, strokeWidth: 2, r: 4 }}
                      activeDot={{ r: 6, stroke: chartColors.accent, strokeWidth: 2 }}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="cumulativeUsers" 
                      stroke={chartColors.secondary} 
                      strokeWidth={2}
                      dot={{ fill: chartColors.secondary, strokeWidth: 2, r: 4 }}
                      activeDot={{ r: 6, stroke: chartColors.secondary, strokeWidth: 2 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-80 flex items-center justify-center bg-muted/20 rounded-lg">
                <div className="text-center">
                  <Activity className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                  <p className="text-muted-foreground">No user growth data available</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bottom Section: Payment Methods and Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Payment Methods Breakdown */}
        <Card className="bg-card/50 backdrop-blur-sm border-border/50" data-testid="chart-payment-methods">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-secondary" />
              Payment Methods
              {paymentsLoading && <Loader2 className="h-4 w-4 animate-spin ml-2" />}
            </CardTitle>
            <CardDescription>
              Payment method distribution and revenue
            </CardDescription>
          </CardHeader>
          <CardContent>
            {paymentsLoading ? (
              <div className="h-80 flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-secondary" />
              </div>
            ) : paymentsError ? (
              <div className="h-80 flex items-center justify-center bg-muted/20 rounded-lg">
                <div className="text-center">
                  <AlertCircle className="h-12 w-12 mx-auto mb-4 text-destructive" />
                  <p className="text-muted-foreground">Error loading payment data</p>
                </div>
              </div>
            ) : paymentBreakdown && paymentBreakdown.length > 0 ? (
              <div className="space-y-4">
                {paymentBreakdown.map((payment, index) => (
                  <div key={payment.method} className="flex items-center justify-between p-3 bg-muted/20 rounded-lg">
                    <div className="flex items-center gap-3">
                      <div 
                        className="w-4 h-4 rounded-full" 
                        style={{ backgroundColor: [chartColors.primary, chartColors.secondary, chartColors.accent, chartColors.muted][index % 4] }}
                      ></div>
                      <div>
                        <p className="font-medium text-foreground">{payment.method}</p>
                        <p className="text-sm text-muted-foreground">{payment.percentage.toFixed(1)}% of transactions</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-medium text-foreground">{formatCurrency(payment.revenue)}</p>
                      <p className="text-sm text-muted-foreground">{formatNumber(payment.count)} orders</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="h-80 flex items-center justify-center bg-muted/20 rounded-lg">
                <div className="text-center">
                  <CreditCard className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                  <p className="text-muted-foreground">No payment data available</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <Card className="bg-card/50 backdrop-blur-sm border-border/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary" />
              Quick Actions
            </CardTitle>
            <CardDescription>
              Common administrative tasks
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button className="w-full justify-start" variant="outline" data-testid="button-manage-users">
              <Users className="h-4 w-4 mr-2" />
              Manage Users
            </Button>
            <Button className="w-full justify-start" variant="outline" data-testid="button-review-events">
              <Calendar className="h-4 w-4 mr-2" />
              Review Events
            </Button>
            <Button className="w-full justify-start" variant="outline" data-testid="button-payment-settings">
              <CreditCard className="h-4 w-4 mr-2" />
              Payment Settings
            </Button>
            <Button className="w-full justify-start" variant="outline" data-testid="button-system-reports">
              <BarChart3 className="h-4 w-4 mr-2" />
              System Reports
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* System Status */}
      <Card className="bg-card/50 backdrop-blur-sm border-border/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-secondary" />
            System Status
          </CardTitle>
          <CardDescription>
            Platform health and performance indicators
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="flex items-center justify-between p-3 bg-muted/20 rounded-lg">
              <span className="text-sm font-medium">API Status</span>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                <span className="text-sm text-muted-foreground">Operational</span>
              </div>
            </div>
            <div className="flex items-center justify-between p-3 bg-muted/20 rounded-lg">
              <span className="text-sm font-medium">Database</span>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                <span className="text-sm text-muted-foreground">Connected</span>
              </div>
            </div>
            <div className="flex items-center justify-between p-3 bg-muted/20 rounded-lg">
              <span className="text-sm font-medium">Payment Systems</span>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                <span className="text-sm text-muted-foreground">Active</span>
              </div>
            </div>
            <div className="flex items-center justify-between p-3 bg-muted/20 rounded-lg">
              <span className="text-sm font-medium">M-Pesa Integration</span>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                <span className="text-sm text-muted-foreground">Online</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}