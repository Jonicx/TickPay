import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/use-toast';
import StarParticleBackground from '@/components/StarParticleBackground';
import { Plus, Edit, Trash2, Eye, Calendar, MapPin, Users, DollarSign } from 'lucide-react';
import type { Event } from '@shared/schema';

export default function ManageEvents() {
  const [, setLocation] = useLocation();
  const { user, isAuthenticated } = useAuth();
  const { language } = useLanguage();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Redirect if not authenticated
  if (!isAuthenticated) {
    setLocation('/login');
    return null;
  }

  // Fetch all events and filter by organizer on frontend
  const { data: allEvents, isLoading } = useQuery<Event[]>({
    queryKey: ['/api/events'],
    retry: false,
  });

  // Filter events by current user
  const myEvents = allEvents?.filter((event: Event) => event.organizerId === user?.id) || [];

  const deleteEventMutation = useMutation({
    mutationFn: async (eventId: string) => {
      const response = await fetch(`/api/events/${eventId}`, {
        method: 'DELETE',
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message);
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/events'] });
      toast({
        title: language === 'sw' ? 'Tukio limefutwa!' : 'Event deleted!',
        description: language === 'sw' ? 'Tukio lako limefutwa kikamilifu.' : 'Your event has been deleted successfully.',
      });
    },
    onError: (error: any) => {
      toast({
        title: language === 'sw' ? 'Hitilafu ya kufuta tukio' : 'Event deletion error',
        description: error.message || (language === 'sw' ? 'Kulikuwa na tatizo katika kufuta tukio' : 'There was an error deleting the event'),
        variant: 'destructive',
      });
    },
  });

  const handleDelete = (eventId: string) => {
    if (window.confirm(language === 'sw' ? 'Je, una uhakika unataka kufuta tukio hili?' : 'Are you sure you want to delete this event?')) {
      deleteEventMutation.mutate(eventId);
    }
  };

  const formatDate = (date: string | Date) => {
    return new Date(date).toLocaleDateString(language === 'sw' ? 'sw-TZ' : 'en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const formatCurrency = (amount: string) => {
    return new Intl.NumberFormat(language === 'sw' ? 'sw-TZ' : 'en-US', {
      style: 'currency',
      currency: 'TZS',
      minimumFractionDigits: 0,
    }).format(parseFloat(amount));
  };

  const getCategoryLabel = (category: string) => {
    const categories: Record<string, string> = {
      music: language === 'sw' ? 'Muziki' : 'Music',
      sports: language === 'sw' ? 'Michezo' : 'Sports',
      business: language === 'sw' ? 'Biashara' : 'Business',
      comedy: language === 'sw' ? 'Ucheshi' : 'Comedy',
      food: language === 'sw' ? 'Chakula' : 'Food',
      art: language === 'sw' ? 'Sanaa' : 'Art',
      education: language === 'sw' ? 'Elimu' : 'Education',
      technology: language === 'sw' ? 'Teknolojia' : 'Technology',
    };
    return categories[category] || category;
  };

  if (isLoading) {
    return (
      <div className="relative min-h-screen bg-black overflow-hidden">
        <StarParticleBackground />
        <div className="relative z-10 container mx-auto px-4 py-8">
          <div className="text-center text-gold-400">
            {language === 'sw' ? 'Inapakia...' : 'Loading...'}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-black overflow-hidden">
      <StarParticleBackground />
      
      <div className="relative z-10 container mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gold-400 mb-2">
              {language === 'sw' ? 'Simamia Matukio Yangu' : 'Manage My Events'}
            </h1>
            <p className="text-gray-300">
              {language === 'sw' 
                ? 'Simamia na uhariri matukio yako'
                : 'Manage and edit your events'
              }
            </p>
          </div>
          
          <Button
            onClick={() => setLocation('/create-event')}
            className="bg-gradient-to-r from-gold-600 to-gold-400 text-black font-semibold hover:from-gold-500 hover:to-gold-300"
            data-testid="button-create-event"
          >
            <Plus className="w-4 h-4 mr-2" />
            {language === 'sw' ? 'Unda Tukio' : 'Create Event'}
          </Button>
        </div>

        {/* Events Grid */}
        {myEvents.length === 0 ? (
          <Card className="bg-black/90 border-gold-600/20 backdrop-blur-sm">
            <CardContent className="text-center py-12">
              <Calendar className="w-16 h-16 text-gold-400 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-gold-400 mb-2">
                {language === 'sw' ? 'Hakuna matukio' : 'No events yet'}
              </h3>
              <p className="text-gray-300 mb-6">
                {language === 'sw' 
                  ? 'Haujafanya tukio lolote bado. Anza kwa kuunda tukio lako la kwanza!'
                  : "You haven't created any events yet. Get started by creating your first event!"
                }
              </p>
              <Button
                onClick={() => setLocation('/create-event')}
                className="bg-gradient-to-r from-gold-600 to-gold-400 text-black font-semibold hover:from-gold-500 hover:to-gold-300"
                data-testid="button-create-first-event"
              >
                <Plus className="w-4 h-4 mr-2" />
                {language === 'sw' ? 'Unda Tukio la Kwanza' : 'Create First Event'}
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {myEvents.map((event: Event) => (
              <Card key={event.id} className="bg-black/90 border-gold-600/20 backdrop-blur-sm hover-elevate group">
                <CardHeader>
                  <div className="flex justify-between items-start mb-2">
                    <Badge variant="secondary" className="bg-gold-400/20 text-gold-400">
                      {getCategoryLabel(event.category)}
                    </Badge>
                    <Badge variant={event.isActive ? "default" : "destructive"}>
                      {event.isActive 
                        ? (language === 'sw' ? 'Hai' : 'Active')
                        : (language === 'sw' ? 'Hakiko' : 'Inactive')
                      }
                    </Badge>
                  </div>
                  
                  <CardTitle className="text-gold-400 text-lg line-clamp-2">
                    {event.title}
                  </CardTitle>
                  
                  <CardDescription className="text-gray-300 line-clamp-2">
                    {event.description}
                  </CardDescription>
                </CardHeader>
                
                <CardContent>
                  <div className="space-y-3 mb-6">
                    <div className="flex items-center text-sm text-gray-300">
                      <Calendar className="w-4 h-4 mr-2 text-gold-400" />
                      {formatDate(event.date)} {language === 'sw' ? 'saa' : 'at'} {event.time}
                    </div>
                    
                    <div className="flex items-center text-sm text-gray-300">
                      <MapPin className="w-4 h-4 mr-2 text-gold-400" />
                      {event.venue}, {event.location}
                    </div>
                    
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center text-gray-300">
                        <Users className="w-4 h-4 mr-2 text-gold-400" />
                        {event.availableTickets}/{event.totalTickets} {language === 'sw' ? 'tiketi' : 'tickets'}
                      </div>
                      <div className="flex items-center text-gold-400 font-semibold">
                        <DollarSign className="w-4 h-4 mr-1" />
                        {formatCurrency(event.price)}
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setLocation(`/events/${event.id}`)}
                      className="flex-1 border-gold-600/30 text-gold-400 hover:bg-gold-400/10"
                      data-testid={`button-view-${event.id}`}
                    >
                      <Eye className="w-4 h-4 mr-2" />
                      {language === 'sw' ? 'Ona' : 'View'}
                    </Button>
                    
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setLocation(`/edit-event/${event.id}`)}
                      className="flex-1 border-gold-600/30 text-gold-400 hover:bg-gold-400/10"
                      data-testid={`button-edit-${event.id}`}
                    >
                      <Edit className="w-4 h-4 mr-2" />
                      {language === 'sw' ? 'Hariri' : 'Edit'}
                    </Button>
                    
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDelete(event.id)}
                      className="border-red-600/30 text-red-400 hover:bg-red-400/10"
                      disabled={deleteEventMutation.isPending}
                      data-testid={`button-delete-${event.id}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}