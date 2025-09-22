import { Link } from 'wouter';
import { useLanguage } from '@/contexts/LanguageContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import TicketCard from '@/components/TicketCard';
import StarParticleBackground from '@/components/StarParticleBackground';
import { Ticket, Calendar, Plus } from 'lucide-react';
import { mockTickets } from '@shared/data';

export default function MyTickets() {
  const { t } = useLanguage();
  
  // TODO: remove mock functionality - get user tickets from API
  const userTickets = mockTickets;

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
              {t('myTickets.tagline')}
            </Badge>
            <h1 className="text-4xl font-bold text-foreground mb-3" data-testid="text-tickets-title">
              {t('myTickets.title')}
            </h1>
            <p className="text-lg text-muted-foreground" data-testid="text-tickets-description">
              {t('myTickets.description')}
            </p>
          </div>
          
          <Link href="/events" data-testid="link-find-events">
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              {t('myTickets.findEvents')}
            </Button>
          </Link>
        </div>

        {/* Tickets List */}
        {userTickets.length > 0 ? (
          <div className="space-y-6" data-testid="list-user-tickets">
            {userTickets.map((ticket) => (
              <TicketCard key={ticket.id} ticket={ticket} />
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
              {t('myTickets.noTickets.title')}
            </h3>
            <p className="text-muted-foreground mb-6 max-w-md mx-auto">
              {t('myTickets.noTickets.message')}
            </p>
            
            <Link href="/events" data-testid="link-explore-events-empty">
              <Button>
                <Calendar className="w-4 h-4 mr-2" />
                {t('myTickets.noTickets.exploreEvents')}
              </Button>
            </Link>
          </div>
        )}

        {/* Ticket Instructions */}
        {userTickets.length > 0 && (
          <div className="mt-12 p-6 bg-card/50 backdrop-blur-sm rounded-xl border border-card-border" data-testid="div-ticket-instructions">
            <h3 className="font-semibold text-foreground mb-3">
              {t('myTickets.instructions.title')}
            </h3>
            <ul className="space-y-2 text-muted-foreground">
              <li className="flex items-start">
                <span className="w-2 h-2 bg-primary rounded-full mt-2 mr-3 flex-shrink-0" />
                {t('myTickets.instructions.step1')}
              </li>
              <li className="flex items-start">
                <span className="w-2 h-2 bg-primary rounded-full mt-2 mr-3 flex-shrink-0" />
                {t('myTickets.instructions.step2')}
              </li>
              <li className="flex items-start">
                <span className="w-2 h-2 bg-primary rounded-full mt-2 mr-3 flex-shrink-0" />
                {t('myTickets.instructions.step3')}
              </li>
            </ul>
          </div>
        )}
      </div>
      </div>
    </div>
  );
}