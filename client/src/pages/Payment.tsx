import { useState } from 'react';
import { useParams, Link, useLocation } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import StarParticleBackground from '@/components/StarParticleBackground';
import { ArrowLeft, CreditCard, Calendar, MapPin, Shield, Check, Loader2, Phone } from 'lucide-react';
import type { Event } from '@shared/schema';

export default function Payment() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { toast } = useToast();
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'mpesa' | 'card'>('mpesa');
  const [mpesaPhone, setMpesaPhone] = useState('');
  const [checkoutRequestId, setCheckoutRequestId] = useState<string | null>(null);
  
  // Fetch event data from API
  const { data: event, isLoading, error } = useQuery<Event>({
    queryKey: ['/api/events', id],
    enabled: !!id,
  });
  
  if (isLoading) {
    return (
      <div className="min-h-screen bg-background text-foreground overflow-hidden relative">
        <StarParticleBackground />
        <div className="relative py-16 px-4 z-10">
          <div className="max-w-4xl mx-auto flex items-center justify-center">
            <div className="flex items-center space-x-2">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
              <span className="text-muted-foreground">{t('payment.loading')}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="min-h-screen bg-background text-foreground overflow-hidden relative">
        <StarParticleBackground />
        <div className="relative py-16 px-4 z-10">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-2xl font-bold text-foreground mb-4" data-testid="text-event-not-found">
            {t('payment.eventNotFound')}
          </h1>
          <Link href="/events" data-testid="link-back-to-events">
            <Button variant="outline">
              <ArrowLeft className="w-4 h-4 mr-2" />
              {t('payment.backToEvents')}
            </Button>
          </Link>
        </div>
        </div>
      </div>
    );
  }

  const formatPrice = (price: string | number) => {
    const numPrice = typeof price === 'string' ? parseFloat(price) : price;
    return new Intl.NumberFormat('en-TZ', {
      style: 'currency',
      currency: 'TZS',
      minimumFractionDigits: 0,
    }).format(numPrice);
  };

  const formatDate = (date: Date | string) => {
    const dateObj = typeof date === 'string' ? new Date(date) : date;
    return dateObj.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const handleMpesaPayment = async () => {
    if (!event || !user) return;
    
    if (!mpesaPhone) {
      toast({
        title: "Phone Number Required",
        description: "Please enter your M-Pesa phone number",
        variant: "destructive"
      });
      return;
    }
    
    console.log('M-Pesa payment triggered for event:', event.id);
    setIsProcessing(true);
    
    try {
      // Create order first
      const orderResponse = await fetch(`/api/events/${event.id}/purchase`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ticketQuantity: 1,
          paymentMethod: 'mpesa',
        }),
      });

      if (!orderResponse.ok) {
        throw new Error('Order creation failed');
      }

      const orderResult = await orderResponse.json();
      console.log('Order created:', orderResult);
      
      // Initiate M-Pesa payment
      const mpesaResponse = await fetch('/api/mpesa/payment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          orderId: orderResult.order.id,
          phoneNumber: mpesaPhone,
        }),
      });

      if (!mpesaResponse.ok) {
        const errorData = await mpesaResponse.json();
        throw new Error(errorData.message || 'M-Pesa payment initiation failed');
      }

      const mpesaResult = await mpesaResponse.json();
      console.log('M-Pesa STK Push initiated:', mpesaResult);
      
      setCheckoutRequestId(mpesaResult.checkoutRequestId);
      
      toast({
        title: "Payment Request Sent",
        description: "Check your phone for the M-Pesa payment request",
        variant: "default"
      });
      
      // Check payment status
      checkPaymentStatus(mpesaResult.checkoutRequestId);
      
    } catch (error) {
      console.error('M-Pesa payment failed:', error);
      setIsProcessing(false);
      toast({
        title: "Payment Failed",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive"
      });
    }
  };

  const checkPaymentStatus = async (requestId: string, attempts: number = 0) => {
    if (attempts >= 30) { // Stop after 5 minutes (30 attempts * 10 seconds)
      setIsProcessing(false);
      toast({
        title: "Payment Timeout",
        description: "Payment verification timed out. Please check your order history.",
        variant: "destructive"
      });
      return;
    }

    try {
      const response = await fetch(`/api/mpesa/status/${requestId}`);
      const result = await response.json();
      
      if (result.status === 'completed') {
        setIsProcessing(false);
        setPaymentSuccess(true);
        
        toast({
          title: "Payment Successful!",
          description: "Your ticket has been purchased successfully",
          variant: "default"
        });
        
        setTimeout(() => {
          setLocation('/my-tickets');
        }, 2000);
      } else if (result.status === 'failed') {
        setIsProcessing(false);
        toast({
          title: "Payment Failed",
          description: "M-Pesa payment was cancelled or failed",
          variant: "destructive"
        });
      } else {
        // Still pending, check again in 10 seconds
        setTimeout(() => {
          checkPaymentStatus(requestId, attempts + 1);
        }, 10000);
      }
    } catch (error) {
      console.error('Status check failed:', error);
      setTimeout(() => {
        checkPaymentStatus(requestId, attempts + 1);
      }, 10000);
    }
  };

  const handleCardPayment = async () => {
    if (!event) return;
    
    console.log('Card payment triggered for event:', event.id);
    setIsProcessing(true);
    
    try {
      // Create real order via API
      const response = await fetch(`/api/events/${event.id}/purchase`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ticketQuantity: 1,
          paymentMethod: 'card',
        }),
      });

      if (!response.ok) {
        throw new Error('Payment failed');
      }

      const result = await response.json();
      console.log('Payment successful:', result);
      
      setIsProcessing(false);
      setPaymentSuccess(true);
      
      // Redirect to tickets page after success
      setTimeout(() => {
        setLocation('/my-tickets');
      }, 2000);
    } catch (error) {
      console.error('Payment failed:', error);
      setIsProcessing(false);
      toast({
        title: "Payment Failed",
        description: "Card payment failed. Please try again.",
        variant: "destructive"
      });
    }
  };

  if (paymentSuccess) {
    return (
      <div className="min-h-screen bg-background text-foreground overflow-hidden relative">
        <StarParticleBackground />
        <div className="relative py-16 px-4 z-10">
        <div className="max-w-2xl mx-auto text-center">
          <div className="mb-8">
            <div className="w-16 h-16 bg-primary rounded-full flex items-center justify-center mx-auto mb-4">
              <Check className="w-8 h-8 text-primary-foreground" />
            </div>
            <h1 className="text-3xl font-bold text-foreground mb-4" data-testid="text-payment-success">
              {t('payment.success.title')}
            </h1>
            <p className="text-muted-foreground" data-testid="text-success-message">
              {t('payment.success.message')} {event.title}.
            </p>
          </div>
          
          <div className="space-y-4">
            <Link href="/my-tickets" data-testid="link-view-tickets">
              <Button size="lg">
                {t('payment.success.viewTickets')}
              </Button>
            </Link>
            <Link href="/events" data-testid="link-find-more-events">
              <Button variant="outline" size="lg">
                {t('payment.success.findMoreEvents')}
              </Button>
            </Link>
          </div>
        </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground overflow-hidden relative">
      <StarParticleBackground />
      <div className="relative py-8 px-4 z-10">
      <div className="max-w-4xl mx-auto">
        {/* Back Button */}
        <div className="mb-6">
          <Link href={`/events/${event.id}`} data-testid="link-back-to-event">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="w-4 h-4 mr-2" />
              {t('payment.backToEvent')}
            </Button>
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Payment Form */}
          <div>
            <h1 className="text-2xl font-bold text-foreground mb-6" data-testid="text-payment-title">
              {t('payment.title')}
            </h1>

            <Tabs value={paymentMethod} onValueChange={(value) => setPaymentMethod(value as 'mpesa' | 'card')} className="mb-6">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="mpesa" className="flex items-center">
                  <Phone className="w-4 h-4 mr-2" />
                  M-Pesa
                </TabsTrigger>
                <TabsTrigger value="card" className="flex items-center">
                  <CreditCard className="w-4 h-4 mr-2" />
                  Card
                </TabsTrigger>
              </TabsList>

              <TabsContent value="mpesa">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <Phone className="w-5 h-5 mr-2 text-primary" />
                      M-Pesa Payment
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <Label htmlFor="mpesa-phone">M-Pesa Phone Number</Label>
                      <Input 
                        id="mpesa-phone" 
                        placeholder="0712 345 678" 
                        value={mpesaPhone}
                        onChange={(e) => setMpesaPhone(e.target.value)}
                        data-testid="input-mpesa-phone" 
                      />
                      <p className="text-sm text-muted-foreground mt-1">
                        Enter your Vodacom, Airtel, or Tigo M-Pesa number
                      </p>
                    </div>
                    
                    {isProcessing && checkoutRequestId && (
                      <div className="p-4 bg-primary/10 rounded-lg">
                        <div className="flex items-center space-x-2">
                          <Loader2 className="w-4 h-4 animate-spin text-primary" />
                          <span className="text-sm">Waiting for M-Pesa confirmation...</span>
                        </div>
                        <p className="text-sm text-muted-foreground mt-2">
                          Check your phone for the payment request and enter your M-Pesa PIN
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="card">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <CreditCard className="w-5 h-5 mr-2 text-primary" />
                      Card Payment
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="firstName">First Name</Label>
                        <Input id="firstName" placeholder="John" data-testid="input-first-name" />
                      </div>
                      <div>
                        <Label htmlFor="lastName">Last Name</Label>
                        <Input id="lastName" placeholder="Doe" data-testid="input-last-name" />
                      </div>
                    </div>
                    
                    <div>
                      <Label htmlFor="email">Email</Label>
                      <Input id="email" type="email" placeholder="john@example.com" data-testid="input-email" />
                    </div>
                    
                    <div>
                      <Label htmlFor="cardNumber">Card Number</Label>
                      <Input id="cardNumber" placeholder="1234 5678 9012 3456" data-testid="input-card-number" />
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="expiry">Expiry Date</Label>
                        <Input id="expiry" placeholder="MM/YY" data-testid="input-expiry" />
                      </div>
                      <div>
                        <Label htmlFor="cvv">CVV</Label>
                        <Input id="cvv" placeholder="123" data-testid="input-cvv" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>

            <div className="flex items-center text-sm text-muted-foreground mb-6">
              <Shield className="w-4 h-4 mr-2 text-primary" />
              Your payment information is secured with bank-level encryption
            </div>

            <Button 
              className="w-full" 
              size="lg" 
              onClick={paymentMethod === 'mpesa' ? handleMpesaPayment : handleCardPayment}
              disabled={isProcessing}
              data-testid="button-complete-payment"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  {paymentMethod === 'mpesa' && checkoutRequestId ? 
                    'Waiting for confirmation...' : 
                    'Processing...'
                  }
                </>
              ) : (
                <>
                  {paymentMethod === 'mpesa' ? 
                    <Phone className="w-5 h-5 mr-2" /> : 
                    <CreditCard className="w-5 h-5 mr-2" />
                  }
                  Pay {formatPrice(parseFloat(event.price) + 2000)} with {paymentMethod === 'mpesa' ? 'M-Pesa' : 'Card'}
                </>
              )}
            </Button>
          </div>

          {/* Order Summary */}
          <div>
            <Card className="sticky top-8">
              <CardHeader>
                <CardTitle>{t('payment.orderSummary')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-start space-x-4">
                  {event.imageUrl && (
                    <img
                      src={event.imageUrl}
                      alt={event.title}
                      className="w-20 h-20 object-cover rounded-lg"
                      data-testid={`img-payment-event-${event.id}`}
                    />
                  )}
                  <div className="flex-1">
                    <h3 className="font-semibold text-foreground" data-testid={`text-payment-event-title-${event.id}`}>
                      {event.title}
                    </h3>
                    <Badge variant="secondary" className="mb-2" data-testid={`badge-payment-category-${event.id}`}>
                      {event.category}
                    </Badge>
                  </div>
                </div>
                
                <div className="space-y-2 border-t pt-4">
                  <div className="flex items-center text-sm">
                    <Calendar className="w-4 h-4 mr-2 text-primary" />
                    <span className="text-muted-foreground">{t('payment.summary.date')}:</span>
                    <span className="ml-auto text-foreground" data-testid={`text-payment-date-${event.id}`}>
                      {formatDate(event.date)}
                    </span>
                  </div>
                  
                  <div className="flex items-center text-sm">
                    <MapPin className="w-4 h-4 mr-2 text-primary" />
                    <span className="text-muted-foreground">{t('payment.summary.venue')}:</span>
                    <span className="ml-auto text-foreground text-right" data-testid={`text-payment-venue-${event.id}`}>
                      {event.venue}
                    </span>
                  </div>
                </div>
                
                <div className="border-t pt-4 space-y-2">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{t('payment.summary.ticketPrice')}</span>
                    <span className="text-foreground" data-testid={`text-payment-subtotal-${event.id}`}>
                      {formatPrice(event.price)}
                    </span>
                  </div>
                  
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{t('payment.summary.serviceFee')}</span>
                    <span className="text-foreground">TZS 2,000</span>
                  </div>
                  
                  <div className="flex justify-between font-semibold text-lg border-t pt-2">
                    <span className="text-foreground">{t('payment.summary.total')}</span>
                    <span className="text-primary" data-testid={`text-payment-total-${event.id}`}>
                      {formatPrice(parseFloat(event.price) + 2000)}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}