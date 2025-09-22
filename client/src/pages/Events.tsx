import { useState } from 'react';
import { Link } from 'wouter';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import StarParticleBackground from '@/components/StarParticleBackground';
import { Search, Filter, Calendar, MapPin, Users, ShoppingCart } from 'lucide-react';
import type { Event } from '@shared/schema';

const categories = ['All', 'Music', 'Sports', 'Food', 'Comedy', 'Business'] as const;

export default function Events() {
  const { language } = useLanguage();
  const { isAuthenticated } = useAuth();
  
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  
  // Fetch events from API
  const { data: events = [], isLoading } = useQuery<Event[]>({
    queryKey: ['/api/events'],
  });
  
  const filteredEvents = events.filter((event: Event) => {
    const matchesSearch = event.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         (event.description || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                         event.location.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesCategory = selectedCategory === 'All' || event.category.toLowerCase() === selectedCategory.toLowerCase();
    
    return matchesSearch && matchesCategory;
  });

  const handleSearch = (query: string) => {
    setSearchQuery(query);
  };

  const handleCategoryFilter = (category: string) => {
    setSelectedCategory(category);
  };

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

  return (
    <div className="min-h-screen bg-background text-foreground overflow-hidden relative">
      {/* Enhanced Star Particle Background */}
      <StarParticleBackground />
      <div className="relative py-8 px-4 z-10">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-12">
          <Badge variant="outline" className="mb-4 bg-primary/10 text-primary border-primary/20 px-4 py-2" data-testid="badge-events-tagline">
            <Search className="w-4 h-4 mr-2" />
            {language === 'sw' ? 'Matukio' : 'Events'}
          </Badge>
          <h1 className="text-4xl font-bold text-foreground mb-3" data-testid="text-events-title">
            {language === 'sw' ? 'Chunguza Matukio' : 'Discover Events'}
          </h1>
          <p className="text-lg text-muted-foreground" data-testid="text-events-description">
            {language === 'sw' 
              ? 'Tafuta na nunua tiketi za matukio ya kipekee karibu nawe'
              : 'Find and book tickets for amazing events near you'
            }
          </p>
        </div>

        {/* Search and Filters */}
        <div className="mb-8 space-y-4">
          {/* Search Bar */}
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
            <Input
              placeholder={language === 'sw' ? 'Tafuta matukio...' : 'Search events...'}
              value={searchQuery}
              onChange={(e) => handleSearch(e.target.value)}
              className="pl-10"
              data-testid="input-search-events"
            />
          </div>

          {/* Category Filters */}
          <div className="flex flex-wrap gap-2">
            <Filter className="w-4 h-4 text-muted-foreground mt-2 mr-1" />
            {categories.map((category) => (
              <Button
                key={category}
                variant={selectedCategory === category ? 'default' : 'outline'}
                size="sm"
                onClick={() => handleCategoryFilter(category)}
                data-testid={`button-filter-${category.toLowerCase()}`}
              >
                {language === 'sw' 
                  ? category === 'All' ? 'Zote' 
                    : category === 'Music' ? 'Muziki'
                    : category === 'Sports' ? 'Michezo'
                    : category === 'Food' ? 'Chakula'
                    : category === 'Comedy' ? 'Ucheshi'
                    : category === 'Business' ? 'Biashara'
                    : category
                  : category
                }
              </Button>
            ))}
          </div>
        </div>

        {/* Events Grid */}
        {isLoading ? (
          <div className="text-center py-16">
            <div className="text-white text-xl">
              {language === 'sw' ? 'Inapakia...' : 'Loading...'}
            </div>
          </div>
        ) : filteredEvents.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" data-testid="grid-events">
            {filteredEvents.map((event) => (
              <Card key={event.id} className="bg-card/90 backdrop-blur-sm border-card-border hover-elevate" data-testid={`card-event-${event.id}`}>
                <CardHeader className="p-0">
                  {event.imageUrl && (
                    <img
                      src={event.imageUrl}
                      alt={event.title}
                      className="w-full h-48 object-cover rounded-t-lg"
                      data-testid={`img-event-${event.id}`}
                    />
                  )}
                  {!event.imageUrl && (
                    <div className="w-full h-48 bg-gray-700 rounded-t-lg flex items-center justify-center">
                      <Calendar className="w-12 h-12 text-gray-400" />
                    </div>
                  )}
                </CardHeader>
                
                <CardContent className="p-6">
                  <div className="flex items-start justify-between mb-3">
                    <h3 className="font-semibold text-lg text-foreground line-clamp-2" data-testid={`text-event-title-${event.id}`}>
                      {event.title}
                    </h3>
                    <Badge variant="secondary" className="ml-2 flex-shrink-0" data-testid={`badge-event-category-${event.id}`}>
                      {event.category}
                    </Badge>
                  </div>
                  
                  {event.description && (
                    <p className="text-muted-foreground text-sm mb-4 line-clamp-2" data-testid={`text-event-description-${event.id}`}>
                      {event.description}
                    </p>
                  )}
                  
                  <div className="space-y-2 text-sm text-muted-foreground">
                    <div className="flex items-center">
                      <Calendar className="w-4 h-4 mr-2 text-primary" />
                      <span data-testid={`text-event-date-${event.id}`}>
                        {formatDate(event.date)} - {event.time}
                      </span>
                    </div>
                    
                    <div className="flex items-center">
                      <MapPin className="w-4 h-4 mr-2 text-primary" />
                      <span data-testid={`text-event-location-${event.id}`}>
                        {event.venue}, {event.location}
                      </span>
                    </div>
                    
                    <div className="flex items-center">
                      <Users className="w-4 h-4 mr-2 text-primary" />
                      <span data-testid={`text-event-tickets-${event.id}`}>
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
                  
                  <div className="mt-4 pt-4 border-t border-border/50">
                    <div className="flex items-center justify-between">
                      <span className="text-lg font-bold text-gold-400" data-testid={`text-event-price-${event.id}`}>
                        {formatPrice(event.price)}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        {language === 'sw' ? 'kwa tiketi' : 'per ticket'}
                      </span>
                    </div>
                  </div>
                </CardContent>
                
                <CardFooter className="p-6 pt-0 flex gap-2">
                  <Link href={`/events/${event.id}`} className="flex-1">
                    <Button variant="outline" className="w-full" data-testid={`button-view-${event.id}`}>
                      {language === 'sw' ? 'Ona Zaidi' : 'View Details'}
                    </Button>
                  </Link>
                  
                  {isAuthenticated ? (
                    <Link href={`/purchase/${event.id}`} className="flex-1">
                      <Button 
                        className="w-full bg-gold-600 hover:bg-gold-700 text-black font-semibold"
                        disabled={event.availableTickets <= 0}
                        data-testid={`button-buy-${event.id}`}
                      >
                        <ShoppingCart className="w-4 h-4 mr-2" />
                        {event.availableTickets > 0 
                          ? (language === 'sw' ? 'Nunua' : 'Buy')
                          : (language === 'sw' ? 'Zimeisha' : 'Sold Out')
                        }
                      </Button>
                    </Link>
                  ) : (
                    <Link href="/login" className="flex-1">
                      <Button className="w-full bg-gold-600 hover:bg-gold-700 text-black font-semibold" data-testid={`button-login-buy-${event.id}`}>
                        <ShoppingCart className="w-4 h-4 mr-2" />
                        {language === 'sw' ? 'Ingia ili Ununue' : 'Login to Buy'}
                      </Button>
                    </Link>
                  )}
                </CardFooter>
              </Card>
            ))}
          </div>
        ) : (
          <div className="text-center py-16" data-testid="div-no-events">
            <div className="flex justify-center mb-6">
              <div className="p-6 bg-muted/20 rounded-full">
                <Search className="w-12 h-12 text-muted-foreground" />
              </div>
            </div>
            
            <h3 className="text-xl font-semibold text-foreground mb-2">
              {language === 'sw' ? 'Hakuna matukio yaliyopatikana' : 'No events found'}
            </h3>
            <p className="text-muted-foreground mb-6 max-w-md mx-auto">
              {language === 'sw' 
                ? 'Jaribu kubadilisha kichungi chako au tafuta kwa maneno mengine'
                : 'Try adjusting your filters or search with different terms'
              }
            </p>
            
            <Button onClick={() => { setSearchQuery(''); setSelectedCategory('All'); }}>
              {language === 'sw' ? 'Futa Kichungi' : 'Clear Filters'}
            </Button>
          </div>
        )}
      </div>
      </div>
    </div>
  );
}