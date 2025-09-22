import { useState, useEffect } from 'react';
import { useParams, useLocation } from 'wouter';
import { useStripe, Elements, PaymentElement, useElements } from '@stripe/react-stripe-js';
import { loadStripe } from '@stripe/stripe-js';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import StarParticleBackground from '@/components/StarParticleBackground';
import { ArrowLeft, Calendar, MapPin, Users, CreditCard, Lock, Check } from 'lucide-react';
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
                    /* Stripe Payment Form */
                    <Elements stripe={stripePromise} options={{ clientSecret }}>
                      <PurchaseForm
                        event={event}
                        ticketQuantity={ticketQuantity}
                        totalAmount={totalAmount}
                        onSuccess={handlePaymentSuccess}
                      />
                    </Elements>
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