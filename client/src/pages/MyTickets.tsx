import { Link } from 'wouter';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import TicketDisplayCard from '@/components/TicketDisplayCard';
import StarParticleBackground from '@/components/StarParticleBackground';
import { Ticket, Calendar, Plus } from 'lucide-react';
import type { Ticket as TicketType } from '@shared/schema';

export default function MyTickets() {
  const { language } = useLanguage();
  const { user, isAuthenticated } = useAuth();
  
  // Fetch user tickets from API
  const { data: userTickets = [], isLoading } = useQuery<TicketType[]>({
    queryKey: ['/api/tickets/user', user?.id],
    enabled: !!user?.id && isAuthenticated,
  });

  return (
    <div className="min-h-screen bg-background text-foreground overflow-hidden relative">
      <StarParticleBackground />
      <div className="relative py-8 px-4 z-10">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-12">
          <div>
            <Badge variant="outline" className="mb-4 bg-yellow-400/10 text-yellow-400 border-yellow-400/20 px-4 py-2" data-testid="badge-tickets-tagline">
              <Ticket className="w-4 h-4 mr-2" />
              {language === 'sw' ? 'Tiketi Zangu' : 'My Tickets'}
            </Badge>
            <h1 className="text-4xl font-bold text-foreground mb-3" data-testid="text-tickets-title">
              {language === 'sw' ? 'Tiketi Zangu' : 'My Tickets'}
            </h1>
            <p className="text-lg text-muted-foreground" data-testid="text-tickets-description">
              {language === 'sw' ? 'Ona na udhibiti tiketi zako zote' : 'View and manage all your tickets'}
            </p>
          </div>
          
          <Link href="/events" data-testid="link-find-events">
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              {language === 'sw' ? 'Tafuta Matukio' : 'Find Events'}
            </Button>
          </Link>
        </div>

        {/* Tickets List */}
        {isLoading ? (
          <div className="text-center py-16">
            <div className="text-white text-xl">
              {language === 'sw' ? 'Inapakia...' : 'Loading...'}
            </div>
          </div>
        ) : userTickets.length > 0 ? (
          <div className="space-y-6" data-testid="list-user-tickets">
            {userTickets.map((ticket) => (
              <TicketDisplayCard key={ticket.id} ticket={ticket} />
            ))}
          </div>
        ) : (
          <div className="text-center py-16" data-testid="div-no-tickets">
            <div className="flex justify-center mb-6">
              <div className="p-6 bg-muted/20 rounded-full">
                <Ticket className="w-12 h-12 text-muted-foreground" />
              </div>
            </div>
            
            <h3 className="text-xl font-semibold text-foreground mb-2">
              {language === 'sw' ? 'Huna tiketi' : 'No tickets yet'}
            </h3>
            <p className="text-muted-foreground mb-6 max-w-md mx-auto">
              {language === 'sw' 
                ? 'Haujampata tiketi bado. Tafuta matukio ya kupendeza na nunua tiketi zako za kwanza!'
                : "You haven't purchased any tickets yet. Find exciting events and buy your first tickets!"
              }
            </p>
            
            <Link href="/events" data-testid="link-explore-events-empty">
              <Button>
                <Calendar className="w-4 h-4 mr-2" />
                {language === 'sw' ? 'Chunguza Matukio' : 'Explore Events'}
              </Button>
            </Link>
          </div>
        )}

        {/* Ticket Instructions */}
        {userTickets.length > 0 && (
          <div className="mt-12 p-6 bg-card/50 backdrop-blur-sm rounded-xl border border-card-border" data-testid="div-ticket-instructions">
            <h3 className="font-semibold text-foreground mb-3">
              {language === 'sw' ? 'Maagizo ya kutumia tiketi' : 'How to use your tickets'}
            </h3>
            <ul className="space-y-2 text-muted-foreground">
              <li className="flex items-start">
                <span className="w-2 h-2 bg-primary rounded-full mt-2 mr-3 flex-shrink-0" />
                {language === 'sw' 
                  ? 'Onyesha tiketi yako kwenye mlango wa kuingia'
                  : 'Show your ticket at the entrance gate'
                }
              </li>
              <li className="flex items-start">
                <span className="w-2 h-2 bg-primary rounded-full mt-2 mr-3 flex-shrink-0" />
                {language === 'sw'
                  ? 'QR code itascaniwa kwa kuingia'
                  : 'QR code will be scanned for entry'
                }
              </li>
              <li className="flex items-start">
                <span className="w-2 h-2 bg-primary rounded-full mt-2 mr-3 flex-shrink-0" />
                {language === 'sw'
                  ? 'Hifadhi tiketi mpaka mwisho wa tukio'
                  : 'Keep your ticket until the end of the event'
                }
              </li>
            </ul>
          </div>
        )}
      </div>
      </div>
    </div>
  );
}