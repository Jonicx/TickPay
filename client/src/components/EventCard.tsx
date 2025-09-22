import { Link } from 'wouter';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import MoodRing from '@/components/MoodRing';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { Calendar, Clock, MapPin, Users, Cloud, Sun, CloudRain, Zap, User, ShoppingCart } from 'lucide-react';
import type { Event } from '@shared/schema';

interface EventCardProps {
  event: Event;
  className?: string;
  showPurchaseButton?: boolean;
}

export default function EventCard({ event, className = '', showPurchaseButton = false }: EventCardProps) {
  const { isAuthenticated } = useAuth();
  const { language } = useLanguage();
  
  const formatPrice = (price: string | number) => {
    const numPrice = typeof price === 'string' ? parseFloat(price) : price;
    return new Intl.NumberFormat('en-TZ', {
      style: 'currency',
      currency: 'TZS',
      minimumFractionDigits: 0,
    }).format(numPrice);
  };

  const formatDate = (dateString: Date | string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const getWeatherIcon = (condition: string) => {
    switch (condition) {
      case 'sunny': return <Sun className="w-4 h-4 text-yellow-400" />;
      case 'cloudy': return <Cloud className="w-4 h-4 text-gray-400" />;
      case 'rainy': return <CloudRain className="w-4 h-4 text-blue-400" />;
      case 'stormy': return <Zap className="w-4 h-4 text-purple-400" />;
      default: return <Sun className="w-4 h-4 text-yellow-400" />;
    }
  };

  return (
    <Card className={`group overflow-hidden bg-card/90 backdrop-blur-sm border-card-border relative hover-elevate ${className}`} data-testid={`card-event-${event.id}`}>
      {/* Dynamic Mood Ring - use default mood for API events */}
      <MoodRing mood="excited" />
      
      <div className="relative">
        {event.imageUrl ? (
          <img
            src={event.imageUrl}
            alt={event.title}
            className="w-full h-48 object-cover"
            data-testid={`img-event-${event.id}`}
          />
        ) : (
          <div className="w-full h-48 bg-gradient-to-br from-primary/20 to-gold-600/20 flex items-center justify-center">
            <Calendar className="w-12 h-12 text-gold-400/60" />
          </div>
        )}
        <div className="absolute top-3 left-3">
          <Badge variant="secondary" className="bg-primary text-primary-foreground" data-testid={`badge-category-${event.id}`}>
            {event.category}
          </Badge>
        </div>
        <div className="absolute top-3 right-3 flex space-x-2">
          {event.weather && (
            <Badge variant="outline" className="bg-background/80 text-foreground border-border flex items-center gap-1" data-testid={`badge-weather-${event.id}`}>
              {getWeatherIcon(event.weather.condition)}
              {event.weather.temp}°C
            </Badge>
          )}
          <Badge variant="outline" className="bg-gold-400/90 text-black border-gold-500 font-semibold" data-testid={`badge-price-${event.id}`}>
            {formatPrice(event.price)}
          </Badge>
        </div>
        {/* Availability indicator */}
        {event.availableTickets <= 5 && event.availableTickets > 0 && (
          <div className="absolute bottom-3 left-3">
            <Badge variant="outline" className="bg-orange-500/90 text-white border-orange-600">
              {language === 'sw' ? `Zimesalia ${event.availableTickets}` : `Only ${event.availableTickets} left`}
            </Badge>
          </div>
        )}
        {event.availableTickets <= 0 && (
          <div className="absolute bottom-3 left-3">
            <Badge variant="outline" className="bg-red-500/90 text-white border-red-600">
              {language === 'sw' ? 'Zimeisha' : 'Sold Out'}
            </Badge>
          </div>
        )}
      </div>
      
      <CardContent className="p-4">
        <h3 className="font-semibold text-lg text-foreground mb-4 line-clamp-2" data-testid={`text-title-${event.id}`}>
          {event.title}
        </h3>
        
        <div className="space-y-2">
          <div className="flex items-center text-sm text-muted-foreground">
            <Calendar className="w-4 h-4 mr-2 text-primary" />
            <span data-testid={`text-date-${event.id}`}>{formatDate(event.date)}</span>
            <Clock className="w-4 h-4 ml-4 mr-2 text-primary" />
            <span data-testid={`text-time-${event.id}`}>{event.time}</span>
          </div>
          
          <div className="flex items-center text-sm text-muted-foreground">
            <MapPin className="w-4 h-4 mr-2 text-primary" />
            <span className="line-clamp-1" data-testid={`text-location-${event.id}`}>
              {event.venue}, {event.location}
            </span>
          </div>
          
          <div className="flex items-center text-sm text-muted-foreground">
            <Users className="w-4 h-4 mr-2 text-primary" />
            <span data-testid={`text-tickets-${event.id}`}>
              {event.availableTickets > 0 
                ? (language === 'sw' 
                    ? `Tiketi ${event.availableTickets} zinapatikana`
                    : `${event.availableTickets} tickets available`
                  )
                : (language === 'sw' ? 'Tiketi zimeisha' : 'Sold out')
              }
            </span>
          </div>
        </div>
      </CardContent>
      
      <CardFooter className="p-4 pt-0">
        {!showPurchaseButton ? (
          /* Simple view button for homepage */
          <Link href={`/events/${event.id}`} className="w-full" data-testid={`link-event-details-${event.id}`}>
            <Button className="w-full" size="sm">
              <Users className="w-3 h-3 mr-1" />
              {language === 'sw' ? 'Ona' : 'View'}
            </Button>
          </Link>
        ) : (
          /* Full button layout for events page */
          <div className="flex gap-2 w-full">
            <Link href={`/events/${event.id}`} className="flex-1">
              <Button variant="outline" className="w-full" size="sm" data-testid={`button-view-${event.id}`}>
                {language === 'sw' ? 'Ona Zaidi' : 'View Details'}
              </Button>
            </Link>
            
            {isAuthenticated ? (
              <Link href={`/purchase/${event.id}`} className="flex-1">
                <Button 
                  className="w-full bg-gold-600 hover:bg-gold-700 text-black font-semibold"
                  size="sm"
                  disabled={event.availableTickets <= 0}
                  data-testid={`button-buy-${event.id}`}
                >
                  <ShoppingCart className="w-3 h-3 mr-1" />
                  {event.availableTickets > 0 
                    ? (language === 'sw' ? 'Nunua' : 'Buy')
                    : (language === 'sw' ? 'Zimeisha' : 'Sold Out')
                  }
                </Button>
              </Link>
            ) : (
              <Link href="/login" className="flex-1">
                <Button 
                  className="w-full bg-gold-600 hover:bg-gold-700 text-black font-semibold" 
                  size="sm"
                  data-testid={`button-login-buy-${event.id}`}
                >
                  <ShoppingCart className="w-3 h-3 mr-1" />
                  {language === 'sw' ? 'Ingia' : 'Login'}
                </Button>
              </Link>
            )}
          </div>
        )}
      </CardFooter>
    </Card>
  );
}