import { useState, useEffect } from 'react';
import { useParams, useLocation } from 'wouter';
import { useStripe, Elements, PaymentElement, useElements } from '@stripe/react-stripe-js';
import { loadStripe } from '@stripe/stripe-js';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import StarParticleBackground from '@/components/StarParticleBackground';
import { ArrowLeft, Calendar, MapPin, Users, CreditCard, Lock, Check, Smartphone, Clock } from 'lucide-react';
import type { Event } from '@shared/schema';

// Initialize Stripe - referencing javascript_stripe integration
if (!import.meta.env.VITE_STRIPE_PUBLIC_KEY) {
  throw new Error('Missing required Stripe key: VITE_STRIPE_PUBLIC_KEY');
}
const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLIC_KEY);

// Payment form component that handles Stripe integration
const PurchaseForm = ({ event, ticketQuantity, totalAmount, onSuccess }: {
  event: Event;
  ticketQuantity: number;
  totalAmount: number;
  onSuccess: (paymentIntentId?: string) => void;
}) => {
  const stripe = useStripe();
  const elements = useElements();
  const { language } = useLanguage();
  const { toast } = useToast();
  const [isProcessing, setIsProcessing] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!stripe || !elements) {
      return;
    }

    setIsProcessing(true);

    try {
      const { error, paymentIntent } = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: `${window.location.origin}/my-tickets`,
        },
        redirect: "if_required",
      });

      if (error) {
        toast({
          title: language === 'sw' ? 'Malipo yameshindwa' : 'Payment Failed',
          description: error.message,
          variant: 'destructive',
        });
      } else if (paymentIntent && paymentIntent.status === 'succeeded') {
        // Pass the payment intent ID to complete the order
        onSuccess(paymentIntent.id);
      } else {
        toast({
          title: language === 'sw' ? 'Malipo yameshindwa' : 'Payment Failed',
          description: language === 'sw' ? 'Malipo hayakukamilika' : 'Payment not completed',
          variant: 'destructive',
        });
      }
    } catch (error: any) {
      toast({
        title: language === 'sw' ? 'Hitilafu ya malipo' : 'Payment Error',
        description: error.message || (language === 'sw' ? 'Kulikuwa na tatizo katika malipo' : 'There was an error processing payment'),
        variant: 'destructive',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-TZ', {
      style: 'currency',
      currency: 'TZS',
      minimumFractionDigits: 0,
    }).format(price);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="bg-black/30 p-6 rounded-lg border border-gold-600/20">
        <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <Lock className="w-5 h-5 text-green-400" />
          {language === 'sw' ? 'Malipo ya Salama' : 'Secure Payment'}
        </h3>
        <PaymentElement />
      </div>

      <div className="border-t border-gold-600/20 pt-6">
        <div className="flex justify-between items-center mb-4">
          <span className="text-gray-300">
            {language === 'sw' ? `Tiketi ${ticketQuantity}` : `${ticketQuantity} Ticket${ticketQuantity > 1 ? 's' : ''}`}
          </span>
          <span className="text-white font-semibold">
            {formatPrice(totalAmount)}
          </span>
        </div>
        
        <Button
          type="submit"
          disabled={!stripe || isProcessing}
          className="w-full bg-green-600 hover:bg-green-700 text-white py-3"
          data-testid="button-confirm-payment"
        >
          <CreditCard className="w-5 h-5 mr-2" />
          {isProcessing
            ? (language === 'sw' ? 'Inahakiki malipo...' : 'Processing Payment...')
            : (language === 'sw' ? `Lipa ${formatPrice(totalAmount)}` : `Pay ${formatPrice(totalAmount)}`)
          }
        </Button>
      </div>
    </form>
  );
};

// M-Pesa payment form component
const MPesaForm = ({ event, ticketQuantity, totalAmount, orderId, onSuccess }: {
  event: Event;
  ticketQuantity: number;
  totalAmount: number;
  orderId: string;
  onSuccess: () => void;
}) => {
  const { language } = useLanguage();
  const { toast } = useToast();
  const [phoneNumber, setPhoneNumber] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentStep, setPaymentStep] = useState<'input' | 'waiting' | 'checking'>('input');
  const [checkoutRequestId, setCheckoutRequestId] = useState('');

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-TZ', {
      style: 'currency',
      currency: 'TZS',
      minimumFractionDigits: 0,
    }).format(price);
  };

  // Format phone number for display
  const formatPhoneNumber = (phone: string) => {
    // Remove any non-digit characters
    const cleaned = phone.replace(/\D/g, '');
    
    // Add formatting for Tanzanian numbers
    if (cleaned.length === 10 && cleaned.startsWith('0')) {
      return cleaned.replace(/(\d{4})(\d{3})(\d{3})/, '$1 $2 $3');
    } else if (cleaned.length === 12 && cleaned.startsWith('254')) {
      return `+${cleaned.replace(/(\d{3})(\d{3})(\d{3})(\d{3})/, '$1 $2 $3 $4')}`;
    }
    return phone;
  };

  // M-Pesa payment mutation
  const mpesaPaymentMutation = useMutation({
    mutationFn: async ({ orderId, phoneNumber }: { orderId: string; phoneNumber: string }) => {
      const response = await fetch('/api/mpesa/payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, phoneNumber }),
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message);
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      setCheckoutRequestId(data.checkoutRequestId);
      setPaymentStep('waiting');
      toast({
        title: language === 'sw' ? 'Ombi la malipo limetumwa' : 'Payment request sent',
        description: data.customerMessage || (language === 'sw' ? 'Angalia simu yako na uingie PIN ya M-Pesa' : 'Check your phone and enter your M-Pesa PIN'),
      });
      
      // Start checking payment status after a short delay
      setTimeout(() => {
        setPaymentStep('checking');
        checkPaymentStatus(data.checkoutRequestId);
      }, 10000); // Wait 10 seconds before checking
    },
    onError: (error: any) => {
      toast({
        title: language === 'sw' ? 'Hitilafu ya M-Pesa' : 'M-Pesa Error',
        description: error.message,
        variant: 'destructive',
      });
      setPaymentStep('input');
    },
  });

  // Check payment status
  const checkPaymentStatus = async (requestId: string) => {
    try {
      const response = await fetch(`/api/mpesa/status/${requestId}`);
      const data = await response.json();
      
      if (data.ResultCode === '0') {
        // Payment successful
        toast({
          title: language === 'sw' ? 'Malipo yamefanikiwa!' : 'Payment successful!',
          description: language === 'sw' ? 'Tiketi zako zimeshacreated' : 'Your tickets have been created',
        });
        onSuccess();
      } else if (data.ResultCode && data.ResultCode !== '1032') {
        // Payment failed (not timeout)
        toast({
          title: language === 'sw' ? 'Malipo yameshindwa' : 'Payment failed',
          description: data.ResultDesc || (language === 'sw' ? 'Malipo hayakufanikiwa' : 'Payment was not successful'),
          variant: 'destructive',
        });
        setPaymentStep('input');
      } else {
        // Still pending or timeout, check again
        setTimeout(() => checkPaymentStatus(requestId), 5000);
      }
    } catch (error) {
      console.error('Error checking payment status:', error);
      setTimeout(() => checkPaymentStatus(requestId), 5000);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!phoneNumber.trim()) {
      toast({
        title: language === 'sw' ? 'Nambari ya simu inahitajika' : 'Phone number required',
        description: language === 'sw' ? 'Tafadhali ingiza nambari ya simu yako' : 'Please enter your phone number',
        variant: 'destructive',
      });
      return;
    }

    setIsProcessing(true);
    mpesaPaymentMutation.mutate({ orderId, phoneNumber });
  };

  const validatePhoneNumber = (phone: string) => {
    const cleaned = phone.replace(/\D/g, '');
    return cleaned.length >= 9 && (cleaned.startsWith('0') || cleaned.startsWith('254') || cleaned.startsWith('7') || cleaned.startsWith('1'));
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {paymentStep === 'input' && (
        <>
          <div className="bg-black/30 p-6 rounded-lg border border-gold-600/20">
            <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
              <Smartphone className="w-5 h-5 text-green-400" />
              {language === 'sw' ? 'Lipa kwa M-Pesa' : 'Pay with M-Pesa'}
            </h3>
            
            <div className="space-y-4">
              <div>
                <Label htmlFor="phoneNumber" className="text-gray-300">
                  {language === 'sw' ? 'Nambari ya Simu' : 'Phone Number'}
                </Label>
                <Input
                  id="phoneNumber"
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder={language === 'sw' ? '0712345678' : '0712345678'}
                  className="mt-1 bg-black/50 border-gold-600/30 text-white placeholder:text-gray-400"
                  data-testid="input-phone-number"
                />
                <p className="text-xs text-gray-400 mt-1">
                  {language === 'sw' ? 'Ingiza nambari ya M-Pesa' : 'Enter your M-Pesa number'}
                </p>
              </div>
              
              <div className="bg-green-900/20 p-4 rounded-lg border border-green-600/20">
                <div className="flex items-center gap-2 text-green-400 mb-2">
                  <Check className="w-4 h-4" />
                  <span className="text-sm font-medium">
                    {language === 'sw' ? 'Malipo ya M-Pesa yamehakikishwa' : 'M-Pesa payment secured'}
                  </span>
                </div>
                <p className="text-xs text-green-300">
                  {language === 'sw' 
                    ? 'Utapokea ujumbe wa kuhakikisha malipo kwenye simu yako'
                    : 'You will receive a payment confirmation message on your phone'
                  }
                </p>
              </div>
            </div>
          </div>

          <div className="border-t border-gold-600/20 pt-6">
            <div className="flex justify-between items-center mb-4">
              <span className="text-gray-300">
                {language === 'sw' ? `Tiketi ${ticketQuantity}` : `${ticketQuantity} Ticket${ticketQuantity > 1 ? 's' : ''}`}
              </span>
              <span className="text-white font-semibold">
                {formatPrice(totalAmount)}
              </span>
            </div>
            
            <Button
              type="submit"
              disabled={isProcessing || !validatePhoneNumber(phoneNumber)}
              className="w-full bg-green-600 hover:bg-green-700 text-white py-3"
              data-testid="button-mpesa-pay"
            >
              <Smartphone className="w-5 h-5 mr-2" />
              {isProcessing
                ? (language === 'sw' ? 'Inatuma ombi...' : 'Sending request...')
                : (language === 'sw' ? `Lipa ${formatPrice(totalAmount)} kwa M-Pesa` : `Pay ${formatPrice(totalAmount)} via M-Pesa`)
              }
            </Button>
          </div>
        </>
      )}

      {paymentStep === 'waiting' && (
        <div className="bg-blue-900/20 p-6 rounded-lg border border-blue-600/20 text-center">
          <Smartphone className="w-12 h-12 text-blue-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-white mb-2">
            {language === 'sw' ? 'Angalia simu yako' : 'Check your phone'}
          </h3>
          <p className="text-blue-300 mb-4">
            {language === 'sw' 
              ? `Umepokea ujumbe kwenye ${formatPhoneNumber(phoneNumber)}. Fuata maagizo ili kumaliza malipo.`
              : `You should receive a message on ${formatPhoneNumber(phoneNumber)}. Follow the instructions to complete payment.`
            }
          </p>
          <div className="flex items-center justify-center gap-2 text-blue-400">
            <Clock className="w-4 h-4 animate-pulse" />
            <span className="text-sm">
              {language === 'sw' ? 'Inasubiri uhakikisho...' : 'Waiting for confirmation...'}
            </span>
          </div>
        </div>
      )}

      {paymentStep === 'checking' && (
        <div className="bg-yellow-900/20 p-6 rounded-lg border border-yellow-600/20 text-center">
          <div className="animate-spin w-8 h-8 border-2 border-yellow-400 border-t-transparent rounded-full mx-auto mb-4"></div>
          <h3 className="text-lg font-semibold text-white mb-2">
            {language === 'sw' ? 'Inahakiki malipo...' : 'Checking payment...'}
          </h3>
          <p className="text-yellow-300">
            {language === 'sw' 
              ? 'Tafadhali subiri tukihakiki hali ya malipo yako'
              : 'Please wait while we verify your payment status'
            }
          </p>
        </div>
      )}
    </form>
  );
};

export default function PurchaseTicket() {
  const { id } = useParams();
  const [, setLocation] = useLocation();
  const { user, isAuthenticated } = useAuth();
  const { language } = useLanguage();
  const { toast } = useToast();
  
  const [ticketQuantity, setTicketQuantity] = useState(1);
  const [clientSecret, setClientSecret] = useState('');
  const [orderId, setOrderId] = useState('');
  const [paymentSuccess, setPaymentSuccess] = useState(false);

  // Redirect if not authenticated
  if (!isAuthenticated) {
    setLocation('/login');
    return null;
  }

  // Fetch event data
  const { data: event, isLoading: eventLoading } = useQuery<Event>({
    queryKey: ['/api/events', id],
    enabled: !!id,
  });

  // Create payment intent mutation
  const createPaymentMutation = useMutation({
    mutationFn: async ({ eventId, quantity }: { eventId: string; quantity: number }) => {
      const response = await fetch(`/api/events/${eventId}/purchase`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticketQuantity: quantity }),
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message);
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      setClientSecret(data.clientSecret);
      setOrderId(data.orderId);
    },
    onError: (error: any) => {
      toast({
        title: language === 'sw' ? 'Hitilafu ya kuunda agizo' : 'Order Creation Error',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  // Complete order after successful payment
  const completeOrderMutation = useMutation({
    mutationFn: async (paymentIntentId: string) => {
      const response = await fetch(`/api/orders/${orderId}/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentIntentId }),
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message);
      }
      
      return response.json();
    },
    onSuccess: () => {
      setPaymentSuccess(true);
      toast({
        title: language === 'sw' ? 'Malipo yamefanikiwa!' : 'Payment Successful!',
        description: language === 'sw' ? 'Tiketi zako zimesajiliwa kikamilifu.' : 'Your tickets have been successfully registered.',
      });
      
      // Redirect to tickets page after success
      setTimeout(() => {
        setLocation('/my-tickets');
      }, 2000);
    },
    onError: (error: any) => {
      toast({
        title: language === 'sw' ? 'Hitilafu ya kukamilisha agizo' : 'Order Completion Error',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const handlePurchaseTickets = () => {
    if (!id || !event) return;
    createPaymentMutation.mutate({ eventId: id, quantity: ticketQuantity });
  };

  const handlePaymentSuccess = async (paymentIntentId?: string) => {
    // If payment intent ID is provided directly, use it
    if (paymentIntentId) {
      completeOrderMutation.mutate(paymentIntentId);
      return;
    }
    
    // Otherwise, try to get it from URL params (for redirects)
    const urlParams = new URLSearchParams(window.location.search);
    const urlPaymentIntentId = urlParams.get('payment_intent');
    
    if (urlPaymentIntentId) {
      completeOrderMutation.mutate(urlPaymentIntentId);
    } else {
      // If no payment intent ID available, show error
      toast({
        title: language === 'sw' ? 'Hitilafu ya malipo' : 'Payment Error',
        description: language === 'sw' ? 'Haikuweza kukamilisha agizo' : 'Unable to complete order',
        variant: 'destructive',
      });
    }
  };

  const formatPrice = (price: string | number) => {
    const numPrice = typeof price === 'string' ? parseFloat(price) : price;
    return new Intl.NumberFormat('en-TZ', {
      style: 'currency',
      currency: 'TZS',
      minimumFractionDigits: 0,
    }).format(numPrice);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  if (eventLoading) {
    return (
      <div className="min-h-screen relative">
        <StarParticleBackground />
        <div className="relative z-10 flex items-center justify-center min-h-screen">
          <div className="text-white text-xl">
            {language === 'sw' ? 'Inapakia...' : 'Loading...'}
          </div>
        </div>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="min-h-screen relative">
        <StarParticleBackground />
        <div className="relative z-10 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-white mb-4">
              {language === 'sw' ? 'Tukio halijapatikana' : 'Event not found'}
            </h1>
            <Button variant="outline" onClick={() => setLocation('/events')}>
              <ArrowLeft className="w-4 h-4 mr-2" />
              {language === 'sw' ? 'Rudi kwa matukio' : 'Back to Events'}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const totalAmount = parseFloat(event.price) * ticketQuantity;
  const maxTickets = Math.min(event.availableTickets, 10); // Limit to 10 tickets per purchase

  if (paymentSuccess) {
    return (
      <div className="min-h-screen relative">
        <StarParticleBackground />
        <div className="relative z-10 flex items-center justify-center min-h-screen">
          <Card className="bg-black/90 border-green-600/30 max-w-md mx-auto">
            <CardContent className="p-8 text-center">
              <div className="w-16 h-16 bg-green-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <Check className="w-8 h-8 text-white" />
              </div>
              <h2 className="text-2xl font-bold text-white mb-2">
                {language === 'sw' ? 'Malipo yamefanikiwa!' : 'Payment Successful!'}
              </h2>
              <p className="text-gray-300 mb-6">
                {language === 'sw' 
                  ? 'Tiketi zako zimesajiliwa. Utaongozwa kwenye ukurasa wa tiketi zako.'
                  : 'Your tickets have been registered. You will be redirected to your tickets page.'
                }
              </p>
              <Button onClick={() => setLocation('/my-tickets')} className="w-full">
                {language === 'sw' ? 'Ona Tiketi Zangu' : 'View My Tickets'}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative">
      <StarParticleBackground />
      <div className="relative z-10 container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="mb-6">
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setLocation('/events')}
              className="mb-4"
              data-testid="button-back"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              {language === 'sw' ? 'Rudi' : 'Back'}
            </Button>
            
            <h1 className="text-3xl font-bold text-gold-400 mb-2">
              {language === 'sw' ? 'Nunua Tiketi' : 'Purchase Tickets'}
            </h1>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Event Details */}
            <div>
              <Card className="bg-black/90 border-gold-600/20">
                <CardHeader>
                  <CardTitle className="text-gold-400">{event.title}</CardTitle>
                  <Badge variant="outline" className="w-fit bg-gold-400/10 text-gold-400 border-gold-400/30">
                    {event.category}
                  </Badge>
                </CardHeader>
                <CardContent className="space-y-4">
                  {event.imageUrl && (
                    <img
                      src={event.imageUrl}
                      alt={event.title}
                      className="w-full h-48 object-cover rounded-lg"
                    />
                  )}
                  
                  <div className="space-y-3">
                    <div className="flex items-center text-gray-300">
                      <Calendar className="w-4 h-4 mr-3 text-gold-400" />
                      <span>{formatDate(event.date.toString())} - {event.time}</span>
                    </div>
                    
                    <div className="flex items-center text-gray-300">
                      <MapPin className="w-4 h-4 mr-3 text-gold-400" />
                      <span>{event.venue}, {event.location}</span>
                    </div>
                    
                    <div className="flex items-center text-gray-300">
                      <Users className="w-4 h-4 mr-3 text-gold-400" />
                      <span>
                        {language === 'sw' 
                          ? `Tiketi ${event.availableTickets} zinapatikana`
                          : `${event.availableTickets} tickets available`
                        }
                      </span>
                    </div>
                  </div>

                  {event.description && (
                    <div className="pt-4 border-t border-gray-700">
                      <p className="text-gray-300">{event.description}</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Purchase Form */}
            <div>
              <Card className="bg-black/90 border-gold-600/20">
                <CardHeader>
                  <CardTitle className="text-gold-400">
                    {language === 'sw' ? 'Chagua Tiketi' : 'Select Tickets'}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  {!clientSecret ? (
                    <>
                      {/* Ticket Quantity Selection */}
                      <div>
                        <Label htmlFor="quantity" className="text-gray-200 mb-2 block">
                          {language === 'sw' ? 'Idadi ya Tiketi' : 'Number of Tickets'}
                        </Label>
                        <Input
                          id="quantity"
                          type="number"
                          min="1"
                          max={maxTickets}
                          value={ticketQuantity}
                          onChange={(e) => setTicketQuantity(parseInt(e.target.value) || 1)}
                          className="bg-black/50 border-gold-600/30 text-white"
                          data-testid="input-ticket-quantity"
                        />
                        <p className="text-sm text-gray-400 mt-1">
                          {language === 'sw' 
                            ? `Upeo wa tiketi 10 kwa ununuzi mmoja`
                            : `Maximum 10 tickets per purchase`
                          }
                        </p>
                      </div>

                      {/* Price Summary */}
                      <div className="bg-black/30 p-4 rounded-lg border border-gold-600/20">
                        <div className="flex justify-between items-center mb-2">
                          <span className="text-gray-300">
                            {language === 'sw' ? 'Bei ya tiketi moja' : 'Price per ticket'}
                          </span>
                          <span className="text-white">{formatPrice(event.price)}</span>
                        </div>
                        <div className="flex justify-between items-center mb-2">
                          <span className="text-gray-300">
                            {language === 'sw' ? 'Idadi' : 'Quantity'}
                          </span>
                          <span className="text-white">{ticketQuantity}</span>
                        </div>
                        <div className="border-t border-gray-600 pt-2 mt-2">
                          <div className="flex justify-between items-center">
                            <span className="text-lg font-semibold text-white">
                              {language === 'sw' ? 'Jumla' : 'Total'}
                            </span>
                            <span className="text-lg font-bold text-gold-400">
                              {formatPrice(totalAmount)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <Button
                        onClick={handlePurchaseTickets}
                        disabled={createPaymentMutation.isPending || event.availableTickets < ticketQuantity}
                        className="w-full bg-gold-600 hover:bg-gold-700 text-black font-semibold py-3"
                        data-testid="button-proceed-payment"
                      >
                        {createPaymentMutation.isPending
                          ? (language === 'sw' ? 'Inaandaa...' : 'Preparing...')
                          : (language === 'sw' ? 'Endelea na Malipo' : 'Proceed to Payment')
                        }
                      </Button>
                    </>
                  ) : (
                    /* Payment Method Selection */
                    <Tabs defaultValue="mpesa" className="w-full">
                      <TabsList className="grid w-full grid-cols-2 bg-black/50 border-gold-600/30">
                        <TabsTrigger 
                          value="mpesa" 
                          className="flex items-center gap-2 data-[state=active]:bg-green-600 data-[state=active]:text-white"
                          data-testid="tab-mpesa"
                        >
                          <Smartphone className="w-4 h-4" />
                          M-Pesa
                        </TabsTrigger>
                        <TabsTrigger 
                          value="card" 
                          className="flex items-center gap-2 data-[state=active]:bg-blue-600 data-[state=active]:text-white"
                          data-testid="tab-stripe"
                        >
                          <CreditCard className="w-4 h-4" />
                          {language === 'sw' ? 'Kadi' : 'Card'}
                        </TabsTrigger>
                      </TabsList>
                      
                      <TabsContent value="mpesa" className="mt-6">
                        <MPesaForm
                          event={event}
                          ticketQuantity={ticketQuantity}
                          totalAmount={totalAmount}
                          orderId={orderId}
                          onSuccess={() => setLocation('/my-tickets')}
                        />
                      </TabsContent>
                      
                      <TabsContent value="card" className="mt-6">
                        <Elements stripe={stripePromise} options={{ clientSecret }}>
                          <PurchaseForm
                            event={event}
                            ticketQuantity={ticketQuantity}
                            totalAmount={totalAmount}
                            onSuccess={handlePaymentSuccess}
                          />
                        </Elements>
                      </TabsContent>
                    </Tabs>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}