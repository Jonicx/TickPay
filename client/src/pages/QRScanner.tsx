import { useState, useRef, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { 
  QrCode, 
  Camera, 
  StopCircle,
  CheckCircle,
  XCircle,
  AlertCircle,
  Clock,
  User,
  MapPin,
  Calendar,
  CreditCard,
  Activity,
  RefreshCw,
  Users,
  TrendingUp,
  Loader2,
  Ticket,
  Eye,
  EyeOff,
  Smartphone
} from "lucide-react";
import { useLocation } from "wouter";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import jsQR from "jsqr";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

// Types for QR validation
interface QRValidationResult {
  valid: boolean;
  ticket?: {
    id: string;
    userId: string;
    userName: string;
    eventId: string;
    eventTitle: string;
    eventDate: string;
    eventVenue: string;
    seatNumber?: string;
    purchasePrice: number;
    status: string;
    purchasedAt: string;
    usedAt?: string;
  };
  error?: string;
}

interface EntryStats {
  totalTickets: number;
  usedTickets: number;
  activeTickets: number;
  entryPercentage: number;
}

interface EventOption {
  id: string;
  title: string;
  venue: string;
  date: string;
  isActive: boolean;
}

export default function QRScanner() {
  const { user, isLoading } = useAuth();
  const { t } = useLanguage();
  const [location, navigate] = useLocation();
  const { toast } = useToast();
  
  // QR Scanner state
  const [isScanning, setIsScanning] = useState(false);
  const [manualEntry, setManualEntry] = useState("");
  const [lastScannedCode, setLastScannedCode] = useState<string | null>(null);
  const [validationResult, setValidationResult] = useState<QRValidationResult | null>(null);
  const [selectedEventId, setSelectedEventId] = useState<string>("");
  const [showCamera, setShowCamera] = useState(false);
  const [scanningActive, setScanningActive] = useState(false);
  
  // Refs for camera
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Redirect if not authenticated
  useEffect(() => {
    if (!isLoading && !user) {
      navigate("/login");
    }
  }, [user, isLoading, navigate]);

  // Clean up camera stream on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  // QR scanning loop
  useEffect(() => {
    let animationFrame: number;
    
    const scanQRCode = () => {
      if (!scanningActive || !videoRef.current || !canvasRef.current || !selectedEventId) {
        return;
      }
      
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');
      
      if (video.readyState === video.HAVE_ENOUGH_DATA && context) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);
        
            if (code && code.data !== lastScannedCode) {
          setLastScannedCode(code.data);
          setScanningActive(false);
          
          // Store QR data for validation
          setManualEntry(code.data);
          
          toast({
            title: "QR Code Detected",
            description: "Processing ticket validation...",
          });
        }
      }
      
      if (scanningActive) {
        animationFrame = requestAnimationFrame(scanQRCode);
      }
    };
    
    if (scanningActive) {
      animationFrame = requestAnimationFrame(scanQRCode);
    }
    
    return () => {
      if (animationFrame) {
        cancelAnimationFrame(animationFrame);
      }
    };
  }, [scanningActive, selectedEventId, lastScannedCode, toast]);


  // QR validation mutation
  const validateQRMutation = useMutation({
    mutationFn: async ({ qrCode, eventId }: { qrCode: string; eventId: string }): Promise<QRValidationResult> => {
      const response = await fetch('/api/qr/validate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ qrCode, eventId }),
        credentials: 'include',
      });
      
      if (!response.ok) {
        throw new Error('Failed to validate QR code');
      }
      
      return response.json();
    },
    onSuccess: (data: QRValidationResult) => {
      setValidationResult(data);
      setLastScannedCode(manualEntry || "camera");
      
      if (data.valid) {
        toast({
          title: "Valid Ticket ✅",
          description: `Ticket for ${data.ticket?.eventTitle} is valid and ready for entry.`,
        });
      } else {
        toast({
          title: "Invalid Ticket ❌",
          description: data.error || "This ticket cannot be used for entry.",
          variant: "destructive",
        });
      }
    },
    onError: (error) => {
      console.error('QR validation error:', error);
      toast({
        title: "Validation Error",
        description: "Failed to validate QR code. Please try again.",
        variant: "destructive",
      });
    }
  });

  // Entry marking mutation
  const markEntryMutation = useMutation({
    mutationFn: async ({ ticketId, eventId }: { ticketId: string; eventId: string }): Promise<{ success: boolean; message: string }> => {
      const response = await fetch('/api/qr/entry', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ticketId, eventId }),
        credentials: 'include',
      });
      
      if (!response.ok) {
        throw new Error('Failed to mark ticket as used');
      }
      
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Entry Recorded ✅",
        description: "Ticket has been marked as used. Entry granted!",
      });
      
      // Refresh validation result to show updated status
      if (lastScannedCode && selectedEventId) {
        validateQRMutation.mutate({ qrCode: lastScannedCode, eventId: selectedEventId });
      }
      
      // Refresh stats if viewing event stats
      if (selectedEventId) {
        queryClient.invalidateQueries({ queryKey: ['/api/events/entry-stats', selectedEventId] });
      }
    },
    onError: (error) => {
      console.error('Entry marking error:', error);
      toast({
        title: "Entry Error",
        description: "Failed to record entry. The ticket may already be used.",
        variant: "destructive",
      });
    }
  });

  // User events query for event selection
  const { 
    data: userEvents, 
    isLoading: eventsLoading 
  } = useQuery<EventOption[]>({
    queryKey: ['/api/events/my-events'],
    enabled: !!user,
  });

  // Event entry stats query
  const { 
    data: entryStats, 
    isLoading: statsLoading 
  } = useQuery<EntryStats>({
    queryKey: ['/api/events/entry-stats', selectedEventId],
    enabled: !!selectedEventId,
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  // Auto-validate detected QR codes
  useEffect(() => {
    if (manualEntry && lastScannedCode === manualEntry && selectedEventId) {
      validateQRMutation.mutate({ qrCode: manualEntry, eventId: selectedEventId });
    }
  }, [manualEntry, lastScannedCode, selectedEventId, validateQRMutation]);

  // Start camera for QR scanning
  const startCamera = async () => {
    try {
      setShowCamera(true);
      setIsScanning(true);

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { 
          facingMode: 'environment', // Use back camera on mobile
          width: { ideal: 1280 },
          height: { ideal: 720 }
        }
      });

      streamRef.current = stream;
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
        
        // Wait for video to be ready, then start scanning
        videoRef.current.onloadedmetadata = () => {
          if (selectedEventId) {
            setScanningActive(true);
          }
        };
      }

      toast({
        title: "Camera Started",
        description: selectedEventId ? "Point your camera at the QR code to scan." : "Select an event first to enable scanning.",
      });
      
    } catch (error) {
      console.error('Error starting camera:', error);
      toast({
        title: "Camera Error",
        description: "Unable to access camera. Please ensure camera permissions are granted.",
        variant: "destructive",
      });
      setIsScanning(false);
      setShowCamera(false);
    }
  };

  // Stop camera
  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    
    setIsScanning(false);
    setShowCamera(false);
    setScanningActive(false);
    
    toast({
      title: "Camera Stopped",
      description: "QR scanning has been stopped.",
    });
  };

  // Handle manual QR code entry
  const handleManualScan = () => {
    if (!manualEntry.trim()) {
      toast({
        title: "QR Code Required",
        description: "Please enter a QR code to validate.",
        variant: "destructive",
      });
      return;
    }
    
    if (!selectedEventId) {
      toast({
        title: "Event Required",
        description: "Please select an event first.",
        variant: "destructive",
      });
      return;
    }
    
    validateQRMutation.mutate({ qrCode: manualEntry.trim(), eventId: selectedEventId });
  };

  // Handle entry confirmation
  const handleConfirmEntry = () => {
    if (!validationResult?.ticket?.id || !selectedEventId) {
      return;
    }
    
    markEntryMutation.mutate({ 
      ticketId: validationResult.ticket.id, 
      eventId: selectedEventId 
    });
  };

  // Clear current scan
  const clearScan = () => {
    setValidationResult(null);
    setLastScannedCode(null);
    setManualEntry("");
  };

  // Format currency
  const formatCurrency = (value: number): string => {
    return new Intl.NumberFormat('en-TZ', {
      style: 'currency',
      currency: 'TZS',
      minimumFractionDigits: 0,
    }).format(value);
  };

  // Get status styling
  const getStatusStyling = (status: string) => {
    switch (status) {
      case 'active':
        return { color: 'bg-green-500', icon: CheckCircle, text: 'Active' };
      case 'used':
        return { color: 'bg-blue-500', icon: Clock, text: 'Used' };
      case 'cancelled':
        return { color: 'bg-red-500', icon: XCircle, text: 'Cancelled' };
      case 'refunded':
        return { color: 'bg-orange-500', icon: RefreshCw, text: 'Refunded' };
      default:
        return { color: 'bg-gray-500', icon: AlertCircle, text: 'Unknown' };
    }
  };

  // Show loading state while checking authentication
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <RefreshCw className="h-8 w-8 animate-spin mx-auto mb-4 text-primary" />
          <p className="text-muted-foreground">Loading scanner...</p>
        </div>
      </div>
    );
  }

  // Return null if not authenticated (redirect will happen in useEffect)
  if (!user) {
    return null;
  }

  return (
    <div className="container mx-auto px-4 py-6 max-w-4xl" data-testid="page-qr-scanner">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground mb-2 flex items-center gap-3" data-testid="heading-qr-scanner">
            <QrCode className="h-8 w-8 text-primary" />
            QR Ticket Scanner
          </h1>
          <p className="text-muted-foreground">
            Scan or enter QR codes to validate tickets and manage event entry
          </p>
        </div>
      </div>

      {/* Event Selector */}
      <Card className="bg-card/50 backdrop-blur-sm border-border/50 mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5 text-primary" />
            Select Event
          </CardTitle>
          <CardDescription>
            Choose the event for which you want to scan tickets
          </CardDescription>
        </CardHeader>
        <CardContent>
          {eventsLoading ? (
            <div className="flex items-center justify-center h-16">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : userEvents && userEvents.length > 0 ? (
            <div className="space-y-4">
              <Select value={selectedEventId} onValueChange={setSelectedEventId}>
                <SelectTrigger data-testid="select-event">
                  <SelectValue placeholder="Select an event to scan tickets..." />
                </SelectTrigger>
                <SelectContent>
                  {userEvents.map((event) => (
                    <SelectItem key={event.id} value={event.id}>
                      <div className="flex flex-col">
                        <span className="font-medium">{event.title}</span>
                        <span className="text-sm text-muted-foreground">
                          {event.venue} • {format(new Date(event.date), 'MMM dd, yyyy')}
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              
              {selectedEventId && (
                <Alert className="border-green-500/50 bg-green-500/10">
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  <AlertDescription>
                    Event selected! You can now start scanning QR codes for this event.
                  </AlertDescription>
                </Alert>
              )}
            </div>
          ) : (
            <Alert className="border-orange-500/50 bg-orange-500/10">
              <AlertCircle className="h-4 w-4 text-orange-500" />
              <AlertDescription>
                No events found. You need to be an event organizer or admin to use the QR scanner.
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Main Scanner Interface */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* QR Scanner */}
        <Card className="bg-card/50 backdrop-blur-sm border-border/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Camera className="h-5 w-5 text-primary" />
              QR Code Scanner
            </CardTitle>
            <CardDescription>
              Use your device camera or enter QR code manually
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Camera Interface */}
            <div className="space-y-4">
              {showCamera ? (
                <div className="relative">
                  <video
                    ref={videoRef}
                    className="w-full h-64 bg-black rounded-lg object-cover"
                    autoPlay
                    playsInline
                    muted
                  />
                  <canvas ref={canvasRef} className="hidden" />
                  <div className="absolute inset-0 border-2 border-primary/50 rounded-lg pointer-events-none">
                    <div className="absolute top-4 left-4 w-8 h-8 border-t-2 border-l-2 border-primary"></div>
                    <div className="absolute top-4 right-4 w-8 h-8 border-t-2 border-r-2 border-primary"></div>
                    <div className="absolute bottom-4 left-4 w-8 h-8 border-b-2 border-l-2 border-primary"></div>
                    <div className="absolute bottom-4 right-4 w-8 h-8 border-b-2 border-r-2 border-primary"></div>
                  </div>
                </div>
              ) : (
                <div className="w-full h-64 bg-muted/20 rounded-lg flex items-center justify-center">
                  <div className="text-center">
                    <Smartphone className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                    <p className="text-muted-foreground">Camera not active</p>
                    <p className="text-sm text-muted-foreground/70">Start camera to scan QR codes</p>
                  </div>
                </div>
              )}
            </div>

            {/* Camera Controls */}
            <div className="flex gap-2">
              {!isScanning ? (
                <Button 
                  onClick={startCamera} 
                  className="flex-1"
                  data-testid="button-start-camera"
                >
                  <Camera className="h-4 w-4 mr-2" />
                  Start Camera
                </Button>
              ) : (
                <Button 
                  onClick={stopCamera} 
                  variant="destructive" 
                  className="flex-1"
                  data-testid="button-stop-camera"
                >
                  <StopCircle className="h-4 w-4 mr-2" />
                  Stop Camera
                </Button>
              )}
              
              <Button 
                onClick={clearScan} 
                variant="outline"
                data-testid="button-clear-scan"
              >
                <RefreshCw className="h-4 w-4" />
              </Button>
            </div>

            {/* Manual Entry */}
            <div className="space-y-2">
              <Label htmlFor="manual-qr">Manual QR Code Entry</Label>
              <div className="flex gap-2">
                <Input
                  id="manual-qr"
                  placeholder="Enter QR code or ticket data..."
                  value={manualEntry}
                  onChange={(e) => setManualEntry(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleManualScan()}
                  data-testid="input-manual-qr"
                />
                <Button 
                  onClick={handleManualScan}
                  disabled={!manualEntry.trim() || validateQRMutation.isPending}
                  data-testid="button-validate-manual"
                >
                  {validateQRMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <QrCode className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Validation Results */}
        <Card className="bg-card/50 backdrop-blur-sm border-border/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Ticket className="h-5 w-5 text-secondary" />
              Validation Results
            </CardTitle>
            <CardDescription>
              Ticket information and entry status
            </CardDescription>
          </CardHeader>
          <CardContent>
            {validateQRMutation.isPending ? (
              <div className="flex items-center justify-center h-64">
                <div className="text-center">
                  <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-primary" />
                  <p className="text-muted-foreground">Validating ticket...</p>
                </div>
              </div>
            ) : validationResult ? (
              <div className="space-y-4">
                {/* Validation Status */}
                <Alert className={validationResult.valid ? "border-green-500/50 bg-green-500/10" : "border-red-500/50 bg-red-500/10"}>
                  <div className="flex items-center gap-2">
                    {validationResult.valid ? (
                      <CheckCircle className="h-5 w-5 text-green-500" />
                    ) : (
                      <XCircle className="h-5 w-5 text-red-500" />
                    )}
                    <AlertDescription className="font-medium">
                      {validationResult.valid ? "Valid Ticket" : "Invalid Ticket"}
                    </AlertDescription>
                  </div>
                  {validationResult.error && (
                    <AlertDescription className="mt-2 text-sm">
                      {validationResult.error}
                    </AlertDescription>
                  )}
                </Alert>

                {/* Ticket Details */}
                {validationResult.ticket && (
                  <div className="space-y-4">
                    <div className="p-4 bg-muted/20 rounded-lg space-y-3">
                      {/* Event Info */}
                      <div>
                        <h4 className="font-semibold text-foreground mb-2">Event Details</h4>
                        <div className="space-y-2 text-sm">
                          <div className="flex items-center gap-2">
                            <Calendar className="h-4 w-4 text-muted-foreground" />
                            <span className="font-medium">{validationResult.ticket.eventTitle}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <MapPin className="h-4 w-4 text-muted-foreground" />
                            <span>{validationResult.ticket.eventVenue}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Clock className="h-4 w-4 text-muted-foreground" />
                            <span>{format(new Date(validationResult.ticket.eventDate), 'PPP')}</span>
                          </div>
                        </div>
                      </div>

                      {/* Ticket Info */}
                      <div>
                        <h4 className="font-semibold text-foreground mb-2">Ticket Information</h4>
                        <div className="space-y-2 text-sm">
                          <div className="flex items-center gap-2">
                            <User className="h-4 w-4 text-muted-foreground" />
                            <span>{validationResult.ticket.userName}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <CreditCard className="h-4 w-4 text-muted-foreground" />
                            <span>{formatCurrency(validationResult.ticket.purchasePrice)}</span>
                          </div>
                          {validationResult.ticket.seatNumber && (
                            <div className="flex items-center gap-2">
                              <Ticket className="h-4 w-4 text-muted-foreground" />
                              <span>Seat: {validationResult.ticket.seatNumber}</span>
                            </div>
                          )}
                          <div className="flex items-center gap-2">
                            <div>Status:</div>
                            <Badge className={`${getStatusStyling(validationResult.ticket.status).color} text-white text-xs`}>
                              {getStatusStyling(validationResult.ticket.status).text}
                            </Badge>
                          </div>
                        </div>
                      </div>

                      {/* Purchase Info */}
                      <div className="text-xs text-muted-foreground">
                        <p>Purchased: {format(new Date(validationResult.ticket.purchasedAt), 'PPP')}</p>
                        {validationResult.ticket.usedAt && (
                          <p>Used: {format(new Date(validationResult.ticket.usedAt), 'PPP')}</p>
                        )}
                      </div>
                    </div>

                    {/* Entry Action */}
                    {validationResult.valid && validationResult.ticket.status === 'active' && (
                      <Button 
                        onClick={handleConfirmEntry}
                        disabled={markEntryMutation.isPending}
                        className="w-full"
                        size="lg"
                        data-testid="button-confirm-entry"
                      >
                        {markEntryMutation.isPending ? (
                          <>
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            Recording Entry...
                          </>
                        ) : (
                          <>
                            <CheckCircle className="h-4 w-4 mr-2" />
                            Grant Entry & Mark as Used
                          </>
                        )}
                      </Button>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center justify-center h-64">
                <div className="text-center">
                  <QrCode className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                  <p className="text-muted-foreground">No ticket scanned</p>
                  <p className="text-sm text-muted-foreground/70">Scan a QR code to validate ticket</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Entry Statistics (if event selected) */}
      {selectedEventId && (
        <Card className="bg-card/50 backdrop-blur-sm border-border/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-accent" />
              Event Entry Statistics
            </CardTitle>
            <CardDescription>
              Real-time entry tracking for the selected event
            </CardDescription>
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <div className="flex items-center justify-center h-32">
                <Loader2 className="h-6 w-6 animate-spin text-accent" />
              </div>
            ) : entryStats ? (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="text-center p-4 bg-muted/20 rounded-lg">
                  <Users className="h-6 w-6 mx-auto mb-2 text-primary" />
                  <div className="text-2xl font-bold">{entryStats.totalTickets}</div>
                  <div className="text-sm text-muted-foreground">Total Tickets</div>
                </div>
                <div className="text-center p-4 bg-muted/20 rounded-lg">
                  <CheckCircle className="h-6 w-6 mx-auto mb-2 text-green-500" />
                  <div className="text-2xl font-bold">{entryStats.usedTickets}</div>
                  <div className="text-sm text-muted-foreground">Entries</div>
                </div>
                <div className="text-center p-4 bg-muted/20 rounded-lg">
                  <Clock className="h-6 w-6 mx-auto mb-2 text-blue-500" />
                  <div className="text-2xl font-bold">{entryStats.activeTickets}</div>
                  <div className="text-sm text-muted-foreground">Pending</div>
                </div>
                <div className="text-center p-4 bg-muted/20 rounded-lg">
                  <TrendingUp className="h-6 w-6 mx-auto mb-2 text-secondary" />
                  <div className="text-2xl font-bold">{entryStats.entryPercentage.toFixed(1)}%</div>
                  <div className="text-sm text-muted-foreground">Entry Rate</div>
                </div>
              </div>
            ) : (
              <div className="text-center py-8">
                <Activity className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                <p className="text-muted-foreground">No statistics available</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}