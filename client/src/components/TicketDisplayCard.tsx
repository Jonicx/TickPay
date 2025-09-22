import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Calendar, Clock, MapPin, QrCode, Users } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useQuery } from '@tanstack/react-query';
import type { Ticket, Event } from '@shared/schema';

interface TicketDisplayCardProps {
  ticket: Ticket;
  className?: string;
}

export default function TicketDisplayCard({ ticket, className = '' }: TicketDisplayCardProps) {
  const { language } = useLanguage();
  
  // Fetch event details for this ticket
  const { data: event } = useQuery<Event>({
    queryKey: ['/api/events', ticket.eventId],
    enabled: !!ticket.eventId,
  });

  const formatPrice = (price: string) => {
    const numPrice = parseFloat(price);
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

  if (!event) {
    return (
      <Card className={`bg-card/90 backdrop-blur-sm border-card-border ${className}`}>
        <CardContent className="p-6">
          <div className="text-white">
            {language === 'sw' ? 'Inapakia maelezo ya tukio...' : 'Loading event details...'}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={`bg-card/90 backdrop-blur-sm border-card-border hover-elevate ${className}`} data-testid={`card-ticket-${ticket.id}`}>
      <CardContent className="p-6">
        <div className="flex flex-col md:flex-row gap-6">
          {/* Event Image */}
          <div className="flex-shrink-0">
            {event.imageUrl ? (
              <img
                src={event.imageUrl}
                alt={event.title}
                className="w-full md:w-32 h-32 object-cover rounded-lg"
                data-testid={`img-ticket-event-${ticket.id}`}
              />
            ) : (
              <div className="w-full md:w-32 h-32 bg-gray-700 rounded-lg flex items-center justify-center">
                <Calendar className="w-8 h-8 text-gray-400" />
              </div>
            )}
          </div>
          
          {/* Event Details */}
          <div className="flex-1 space-y-3">
            <div className="flex items-start justify-between">
              <h3 className="font-semibold text-lg text-foreground" data-testid={`text-ticket-title-${ticket.id}`}>
                {event.title}
              </h3>
              <Badge variant="secondary" className="bg-primary text-primary-foreground" data-testid={`badge-ticket-category-${ticket.id}`}>
                {event.category}
              </Badge>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
              <div className="flex items-center text-muted-foreground">
                <Calendar className="w-4 h-4 mr-2 text-primary" />
                <span data-testid={`text-ticket-date-${ticket.id}`}>
                  {formatDate(event.date)}
                </span>
              </div>
              
              <div className="flex items-center text-muted-foreground">
                <Clock className="w-4 h-4 mr-2 text-primary" />
                <span data-testid={`text-ticket-time-${ticket.id}`}>{event.time}</span>
              </div>
              
              <div className="flex items-center text-muted-foreground">
                <MapPin className="w-4 h-4 mr-2 text-primary" />
                <span data-testid={`text-ticket-venue-${ticket.id}`}>
                  {event.venue}
                </span>
              </div>
              
              <div className="flex items-center text-muted-foreground">
                <Users className="w-4 h-4 mr-2 text-primary" />
                <span data-testid={`text-ticket-price-${ticket.id}`}>
                  {formatPrice(ticket.purchasePrice)}
                </span>
              </div>
            </div>
            
            <div className="flex items-center text-muted-foreground">
              <MapPin className="w-4 h-4 mr-2 text-primary" />
              <span data-testid={`text-ticket-location-${ticket.id}`}>
                {event.location}
              </span>
            </div>
          </div>
          
          {/* QR Code and Status */}
          <div className="flex-shrink-0 text-center">
            <div className="w-20 h-20 bg-white p-2 rounded-lg mb-2">
              <img
                src={ticket.qrCode}
                alt="QR Code"
                className="w-full h-full object-contain"
                data-testid={`img-ticket-qr-${ticket.id}`}
              />
            </div>
            <Badge 
              variant={ticket.status === 'active' ? 'default' : 'secondary'}
              className="text-xs"
              data-testid={`badge-ticket-status-${ticket.id}`}
            >
              {ticket.status === 'active' 
                ? (language === 'sw' ? 'Hai' : 'Active')
                : ticket.status === 'used' 
                ? (language === 'sw' ? 'Imetumika' : 'Used')
                : (language === 'sw' ? 'Imeghairiwa' : 'Cancelled')
              }
            </Badge>
          </div>
        </div>
        
        {/* Purchase Date */}
        <div className="mt-4 pt-4 border-t border-border/50">
          <div className="flex justify-between items-center text-sm text-muted-foreground">
            <span>
              {language === 'sw' ? 'Ilinunuliwa:' : 'Purchased:'}
            </span>
            <span data-testid={`text-ticket-purchase-date-${ticket.id}`}>
              {ticket.purchasedAt ? formatDate(ticket.purchasedAt) : 'N/A'}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}