import { useState } from 'react';
import { useParams, Link, useLocation } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { useLanguage } from '@/contexts/LanguageContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import StarParticleBackground from '@/components/StarParticleBackground';
import { ArrowLeft, CreditCard, Calendar, MapPin, Shield, Check, Loader2 } from 'lucide-react';
import type { Event } from '@shared/schema';

export default function Payment() {
  const { t } = useLanguage();
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  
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

  const handlePayment = async () => {
    if (!event) return;
    
    console.log('Payment triggered for event:', event.id);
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
          paymentMethod: 'card', // Could be mpesa, card, etc.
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
      // TODO: Show error message to user
      alert('Payment failed. Please try again.');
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

            <Card className="mb-6">
              <CardHeader>
                <CardTitle className="flex items-center">
                  <CreditCard className="w-5 h-5 mr-2 text-primary" />
{t('payment.form.title')}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="firstName">{t('payment.form.firstName')}</Label>
                    <Input id="firstName" placeholder={t('payment.form.firstNamePlaceholder')} data-testid="input-first-name" />
                  </div>
                  <div>
                    <Label htmlFor="lastName">{t('payment.form.lastName')}</Label>
                    <Input id="lastName" placeholder={t('payment.form.lastNamePlaceholder')} data-testid="input-last-name" />
                  </div>
                </div>
                
                <div>
                  <Label htmlFor="email">{t('payment.form.email')}</Label>
                  <Input id="email" type="email" placeholder={t('payment.form.emailPlaceholder')} data-testid="input-email" />
                </div>
                
                <div>
                  <Label htmlFor="phone">{t('payment.form.phone')}</Label>
                  <Input id="phone" placeholder="+255 123 456 789" data-testid="input-phone" />
                </div>
                
                <div>
                  <Label htmlFor="cardNumber">{t('payment.form.cardNumber')}</Label>
                  <Input id="cardNumber" placeholder="1234 5678 9012 3456" data-testid="input-card-number" />
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="expiry">{t('payment.form.expiryDate')}</Label>
                    <Input id="expiry" placeholder="MM/YY" data-testid="input-expiry" />
                  </div>
                  <div>
                    <Label htmlFor="cvv">CVV</Label>
                    <Input id="cvv" placeholder="123" data-testid="input-cvv" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="flex items-center text-sm text-muted-foreground mb-6">
              <Shield className="w-4 h-4 mr-2 text-primary" />
{t('payment.securityMessage')}
            </div>

            <Button 
              className="w-full" 
              size="lg" 
              onClick={handlePayment}
              disabled={isProcessing}
              data-testid="button-complete-payment"
            >
              {isProcessing ? (
                t('payment.processing')
              ) : (
                <>
                  <CreditCard className="w-5 h-5 mr-2" />
                  {t('payment.completePayment')} - {formatPrice(event.price)}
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