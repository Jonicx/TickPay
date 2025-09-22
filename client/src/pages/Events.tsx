import { useState, useEffect } from 'react';
import { Link } from 'wouter';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Separator } from '@/components/ui/separator';
import StarParticleBackground from '@/components/StarParticleBackground';
import EventCard from '@/components/EventCard';
import { 
  Search, Filter, ChevronDown, ChevronUp, Calendar as CalendarIcon, 
  MapPin, DollarSign, SortAsc, SortDesc, ArrowLeft, ArrowRight,
  X, Settings
} from 'lucide-react';
import { format } from 'date-fns';
import type { Event } from '@shared/schema';

const categories = ['All', 'Music', 'Sports', 'Food', 'Comedy', 'Business'] as const;
const sortOptions = [
  { value: 'date-asc', label: 'Date (Earliest First)', labelSw: 'Tarehe (Za Awali Kwanza)' },
  { value: 'date-desc', label: 'Date (Latest First)', labelSw: 'Tarehe (Za Hivi Karibuni Kwanza)' },
  { value: 'price-asc', label: 'Price (Low to High)', labelSw: 'Bei (Nafuu hadi Ghali)' },
  { value: 'price-desc', label: 'Price (High to Low)', labelSw: 'Bei (Ghali hadi Nafuu)' },
  { value: 'popularity-desc', label: 'Most Popular', labelSw: 'Maarufu Zaidi' },
  { value: 'popularity-asc', label: 'Least Popular', labelSw: 'Pungufu Umaarufu' },
  { value: 'title-asc', label: 'Title (A to Z)', labelSw: 'Kichwa (A hadi Z)' },
  { value: 'title-desc', label: 'Title (Z to A)', labelSw: 'Kichwa (Z hadi A)' }
];

interface SearchFilters {
  query?: string;
  category?: string;
  location?: string;
  minPrice?: number;
  maxPrice?: number;
  startDate?: Date;
  endDate?: Date;
  sortBy?: 'date' | 'price' | 'title' | 'popularity';
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export default function Events() {
  const { language } = useLanguage();
  const { isAuthenticated } = useAuth();
  
  // Search and filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedLocation, setSelectedLocation] = useState('');
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 500000]);
  const [startDate, setStartDate] = useState<Date | undefined>();
  const [endDate, setEndDate] = useState<Date | undefined>();
  const [sortBy, setSortBy] = useState<'date' | 'price' | 'title' | 'popularity'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [currentPage, setCurrentPage] = useState(1);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  
  // Build search parameters
  const searchParams = new URLSearchParams();
  if (searchQuery.trim()) searchParams.set('q', searchQuery.trim());
  if (selectedCategory !== 'All') searchParams.set('category', selectedCategory);
  if (selectedLocation.trim()) searchParams.set('location', selectedLocation.trim());
  if (priceRange[0] > 0) searchParams.set('minPrice', priceRange[0].toString());
  if (priceRange[1] < 500000) searchParams.set('maxPrice', priceRange[1].toString());
  if (startDate) searchParams.set('startDate', startDate.toISOString());
  if (endDate) searchParams.set('endDate', endDate.toISOString());
  searchParams.set('sortBy', sortBy);
  searchParams.set('sortOrder', sortOrder);
  searchParams.set('page', currentPage.toString());
  searchParams.set('limit', '12');
  
  // Fetch events using enhanced search API
  const { data: searchResults, isLoading } = useQuery({
    queryKey: ['/api/events/search', searchParams.toString()],
    queryFn: async () => {
      const response = await fetch(`/api/events/search?${searchParams.toString()}`);
      if (!response.ok) throw new Error('Failed to fetch events');
      return response.json();
    },
  });
  
  const events = searchResults?.events || [];
  const totalEvents = searchResults?.total || 0;
  const totalPages = searchResults?.totalPages || 1;
  const hasMore = searchResults?.hasMore || false;
  
  // Reset page when filters change
  useEffect(() => {
    if (currentPage !== 1) {
      setCurrentPage(1);
    }
  }, [searchQuery, selectedCategory, selectedLocation, priceRange, startDate, endDate, sortBy, sortOrder]);

  const handleSearch = (query: string) => {
    setSearchQuery(query);
  };

  const handleCategoryFilter = (category: string) => {
    setSelectedCategory(category);
  };
  
  const handleSortChange = (value: string) => {
    const [sortField, order] = value.split('-');
    setSortBy(sortField as 'date' | 'price' | 'title' | 'popularity');
    setSortOrder(order as 'asc' | 'desc');
  };
  
  const clearAllFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All');
    setSelectedLocation('');
    setPriceRange([0, 500000]);
    setStartDate(undefined);
    setEndDate(undefined);
    setSortBy('date');
    setSortOrder('asc');
    setCurrentPage(1);
  };
  
  const activeFiltersCount = [
    searchQuery.trim(),
    selectedCategory !== 'All' ? selectedCategory : null,
    selectedLocation.trim(),
    priceRange[0] > 0 || priceRange[1] < 500000 ? 'price' : null,
    startDate,
    endDate
  ].filter(Boolean).length;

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

        {/* Enhanced Search and Filters */}
        <div className="mb-8 space-y-6">
          {/* Main Search Bar and Controls */}
          <div className="flex flex-col lg:flex-row gap-4 items-start lg:items-center">
            {/* Search Input */}
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
              <Input
                placeholder={language === 'sw' ? 'Tafuta matukio, maeneo, au waandaaji...' : 'Search events, locations, or organizers...'}
                value={searchQuery}
                onChange={(e) => handleSearch(e.target.value)}
                className="pl-10"
                data-testid="input-search-events"
              />
            </div>
            
            {/* Sort Dropdown */}
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground whitespace-nowrap">
                {language === 'sw' ? 'Panga kwa:' : 'Sort by:'}
              </span>
              <Select value={`${sortBy}-${sortOrder}`} onValueChange={handleSortChange}>
                <SelectTrigger className="w-[200px]" data-testid="select-sort">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {sortOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {language === 'sw' ? option.labelSw : option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            {/* Advanced Filters Toggle */}
            <Button
              variant="outline"
              onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
              className="flex items-center gap-2"
              data-testid="button-toggle-filters"
            >
              <Settings className="w-4 h-4" />
              {language === 'sw' ? 'Vichujio vya Hali ya Juu' : 'Advanced Filters'}
              {activeFiltersCount > 0 && (
                <Badge variant="secondary" className="ml-1">
                  {activeFiltersCount}
                </Badge>
              )}
              {showAdvancedFilters ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </Button>
          </div>

          {/* Category Filters - Always Visible */}
          <div className="flex flex-wrap gap-2">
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

          {/* Advanced Filters Panel */}
          <Collapsible open={showAdvancedFilters} onOpenChange={setShowAdvancedFilters}>
            <CollapsibleContent className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <Filter className="w-5 h-5" />
                      {language === 'sw' ? 'Vichujio vya Hali ya Juu' : 'Advanced Filters'}
                    </span>
                    <Button variant="ghost" size="sm" onClick={clearAllFilters} data-testid="button-clear-filters">
                      <X className="w-4 h-4 mr-1" />
                      {language === 'sw' ? 'Futa Yote' : 'Clear All'}
                    </Button>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {/* Location Filter */}
                    <div className="space-y-2">
                      <label className="text-sm font-medium flex items-center gap-1">
                        <MapPin className="w-4 h-4" />
                        {language === 'sw' ? 'Eneo/Jengo' : 'Location/Venue'}
                      </label>
                      <Input
                        placeholder={language === 'sw' ? 'Ingiza eneo...' : 'Enter location...'}
                        value={selectedLocation}
                        onChange={(e) => setSelectedLocation(e.target.value)}
                        data-testid="input-location-filter"
                      />
                    </div>

                    {/* Price Range Filter */}
                    <div className="space-y-2">
                      <label className="text-sm font-medium flex items-center gap-1">
                        <DollarSign className="w-4 h-4" />
                        {language === 'sw' ? 'Kiwango cha Bei' : 'Price Range'}
                      </label>
                      <div className="px-3 py-2 border rounded-md space-y-3">
                        <Slider
                          value={priceRange}
                          onValueChange={(value) => setPriceRange(value as [number, number])}
                          max={500000}
                          min={0}
                          step={5000}
                          className="w-full"
                          data-testid="slider-price-range"
                        />
                        <div className="flex justify-between text-xs text-muted-foreground">
                          <span>TZS {priceRange[0].toLocaleString()}</span>
                          <span>TZS {priceRange[1].toLocaleString()}</span>
                        </div>
                      </div>
                    </div>

                    {/* Date Range Filter */}
                    <div className="space-y-2">
                      <label className="text-sm font-medium flex items-center gap-1">
                        <CalendarIcon className="w-4 h-4" />
                        {language === 'sw' ? 'Kiwango cha Tarehe' : 'Date Range'}
                      </label>
                      <div className="flex gap-2">
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button variant="outline" className="w-full justify-start text-left" data-testid="button-start-date">
                              <CalendarIcon className="mr-2 h-4 w-4" />
                              {startDate ? format(startDate, 'MMM d, yyyy') : (language === 'sw' ? 'Kuanzia' : 'From')}
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                            <Calendar
                              mode="single"
                              selected={startDate}
                              onSelect={setStartDate}
                              initialFocus
                            />
                          </PopoverContent>
                        </Popover>
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button variant="outline" className="w-full justify-start text-left" data-testid="button-end-date">
                              <CalendarIcon className="mr-2 h-4 w-4" />
                              {endDate ? format(endDate, 'MMM d, yyyy') : (language === 'sw' ? 'Hadi' : 'To')}
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                            <Calendar
                              mode="single"
                              selected={endDate}
                              onSelect={setEndDate}
                              initialFocus
                            />
                          </PopoverContent>
                        </Popover>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </CollapsibleContent>
          </Collapsible>

          {/* Results Summary */}
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span data-testid="text-results-summary">
              {isLoading ? (
                language === 'sw' ? 'Inapakia...' : 'Loading...'
              ) : (
                language === 'sw' 
                  ? `Matukio ${totalEvents} yamepatikana`
                  : `${totalEvents} events found`
              )}
            </span>
            <span>
              {language === 'sw' ? 'Ukurasa' : 'Page'} {currentPage} {language === 'sw' ? 'ya' : 'of'} {totalPages}
            </span>
          </div>
        </div>

        {/* Events Grid */}
        {isLoading ? (
          <div className="text-center py-16">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
            <div className="text-foreground text-xl">
              {language === 'sw' ? 'Inapakia matukio...' : 'Loading events...'}
            </div>
          </div>
        ) : events.length > 0 ? (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8" data-testid="grid-events">
              {events.map((event) => (
                <EventCard 
                  key={event.id} 
                  event={event} 
                  showPurchaseButton={true}
                />
              ))}
            </div>
            
            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center space-x-4" data-testid="pagination-controls">
                <Button
                  variant="outline"
                  onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                  disabled={currentPage === 1}
                  data-testid="button-prev-page"
                >
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  {language === 'sw' ? 'Nyuma' : 'Previous'}
                </Button>
                
                <div className="flex items-center space-x-2">
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    const page = Math.max(1, Math.min(totalPages - 4, currentPage - 2)) + i;
                    return (
                      <Button
                        key={page}
                        variant={page === currentPage ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setCurrentPage(page)}
                        data-testid={`button-page-${page}`}
                      >
                        {page}
                      </Button>
                    );
                  })}
                </div>
                
                <Button
                  variant="outline"
                  onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                  disabled={currentPage === totalPages}
                  data-testid="button-next-page"
                >
                  {language === 'sw' ? 'Mbele' : 'Next'}
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </div>
            )}
          </>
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
                ? 'Jaribu kubadilisha vichujio vyako au tafuta kwa maneno mengine'
                : 'Try adjusting your filters or search with different terms'
              }
            </p>
            
            <Button onClick={clearAllFilters} data-testid="button-clear-all-filters">
              {language === 'sw' ? 'Futa Vichujio Vyote' : 'Clear All Filters'}
            </Button>
          </div>
        )}
      </div>
      </div>
    </div>
  );
}