import { useEffect } from 'react';
import { useLocation, useParams } from 'wouter';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import StarParticleBackground from '@/components/StarParticleBackground';
import { Calendar, MapPin, Users, DollarSign, Clock, Save, ArrowLeft } from 'lucide-react';
import { insertEventSchema, type InsertEvent, type Event } from '@shared/schema';
import { z } from 'zod';

// Form schema for editing (same as create but allow partial updates)
const editEventSchema = insertEventSchema.omit({
  organizerId: true,
  weather: true,
  transport: true,
  isActive: true,
  coordinates: true,
}).extend({
  totalTickets: z.string().transform((val) => parseInt(val)).pipe(z.number().int().positive("Total tickets must be a positive integer")),
});

type EditEventFormData = z.infer<typeof editEventSchema>;

export default function EditEvent() {
  const { id } = useParams();
  const [, setLocation] = useLocation();
  const { user, isAuthenticated } = useAuth();
  const { language } = useLanguage();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const form = useForm<EditEventFormData>({
    resolver: zodResolver(editEventSchema),
    defaultValues: {
      title: '',
      description: '',
      category: '',
      venue: '',
      location: '',
      date: new Date(),
      time: '',
      price: '',
      totalTickets: '0',
      imageUrl: '',
    },
  });

  // Redirect if not authenticated
  if (!isAuthenticated) {
    setLocation('/login');
    return null;
  }

  // Fetch event data
  const { data: event, isLoading } = useQuery<Event>({
    queryKey: ['/api/events', id],
    enabled: !!id,
  });

  // Populate form when event data loads
  useEffect(() => {
    if (event) {
      // Check if user is the organizer
      if (event.organizerId !== user?.id) {
        toast({
          title: language === 'sw' ? 'Hakuna ruhusa' : 'No permission',
          description: language === 'sw' ? 'Huna ruhusa ya kuhariri tukio hili' : 'You do not have permission to edit this event',
          variant: 'destructive',
        });
        setLocation('/manage-events');
        return;
      }

      const eventDate = new Date(event.date);
      form.reset({
        title: event.title,
        description: event.description || '',
        category: event.category,
        venue: event.venue,
        location: event.location,
        date: eventDate,
        time: event.time,
        price: event.price,
        totalTickets: event.totalTickets.toString(),
        imageUrl: event.imageUrl || '',
      });
    }
  }, [event, user?.id, language, toast, setLocation, form]);

  const updateEventMutation = useMutation({
    mutationFn: async (formData: EditEventFormData) => {
      // Validate time format before processing
      if (!formData.time || !/^\d{2}:\d{2}$/.test(formData.time)) {
        throw new Error('Invalid time format. Please use HH:MM format.');
      }

      // Combine date and time into a single Date object with safe parsing
      const eventDate = new Date(formData.date);
      if (isNaN(eventDate.getTime())) {
        throw new Error('Invalid date provided.');
      }

      const [hours, minutes] = formData.time.split(':');
      const hoursNum = parseInt(hours, 10);
      const minutesNum = parseInt(minutes, 10);
      
      if (hoursNum < 0 || hoursNum > 23 || minutesNum < 0 || minutesNum > 59) {
        throw new Error('Invalid time. Hours must be 0-23 and minutes must be 0-59.');
      }

      eventDate.setHours(hoursNum, minutesNum, 0, 0);

      const eventData: Partial<InsertEvent> = {
        ...formData,
        date: eventDate,
        totalTickets: formData.totalTickets,
        imageUrl: formData.imageUrl || null,
      };

      const response = await fetch(`/api/events/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(eventData),
      });
      
      if (!response.ok) {
        const error = await response.json();
        // Handle server validation errors by setting field-level errors
        if (error.errors && Array.isArray(error.errors)) {
          error.errors.forEach((validationError: any) => {
            if (validationError.path && validationError.path.length > 0) {
              const fieldName = validationError.path[0] as keyof EditEventFormData;
              form.setError(fieldName, {
                type: 'server',
                message: validationError.message,
              });
            }
          });
          throw new Error('Please fix the validation errors below.');
        }
        throw new Error(error.message);
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/events'] });
      queryClient.invalidateQueries({ queryKey: ['/api/events', id] });
      toast({
        title: language === 'sw' ? 'Tukio limebadilishwa!' : 'Event updated!',
        description: language === 'sw' ? 'Tukio lako limebadilishwa kikamilifu.' : 'Your event has been updated successfully.',
      });
      setLocation('/manage-events');
    },
    onError: (error: any) => {
      toast({
        title: language === 'sw' ? 'Hitilafu ya kubadilisha tukio' : 'Event update error',
        description: error.message || (language === 'sw' ? 'Kulikuwa na tatizo katika kubadilisha tukio' : 'There was an error updating the event'),
        variant: 'destructive',
      });
    },
  });

  const onSubmit = (data: EditEventFormData) => {
    updateEventMutation.mutate(data);
  };

  const categories = [
    { value: 'music', label: language === 'sw' ? 'Muziki' : 'Music' },
    { value: 'sports', label: language === 'sw' ? 'Michezo' : 'Sports' },
    { value: 'comedy', label: language === 'sw' ? 'Ucheshi' : 'Comedy' },
    { value: 'food', label: language === 'sw' ? 'Chakula' : 'Food' },
    { value: 'business', label: language === 'sw' ? 'Biashara' : 'Business' },
    { value: 'culture', label: language === 'sw' ? 'Utamaduni' : 'Culture' },
    { value: 'education', label: language === 'sw' ? 'Elimu' : 'Education' },
    { value: 'other', label: language === 'sw' ? 'Nyingine' : 'Other' },
  ];

  if (isLoading) {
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
          <div className="text-white text-xl">
            {language === 'sw' ? 'Tukio halijapatikana' : 'Event not found'}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative">
      <StarParticleBackground />
      <div className="relative z-10 container mx-auto px-4 py-8">
        <div className="max-w-2xl mx-auto">
          <div className="mb-6">
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setLocation('/manage-events')}
              className="mb-4"
              data-testid="button-back"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              {language === 'sw' ? 'Rudi Nyuma' : 'Back'}
            </Button>
            
            <h1 className="text-3xl font-bold text-gold-400 mb-2">
              {language === 'sw' ? 'Hariri Tukio' : 'Edit Event'}
            </h1>
            <p className="text-gray-300">
              {language === 'sw' 
                ? 'Badilisha maelezo ya tukio lako hapa chini' 
                : 'Update your event details below'
              }
            </p>
          </div>

          <Card className="bg-black/90 border-gold-600/20 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="text-gold-400">
                {language === 'sw' ? 'Maelezo ya Tukio' : 'Event Details'}
              </CardTitle>
              <CardDescription className="text-gray-300">
                {language === 'sw' 
                  ? 'Badilisha maelezo ya tukio lako kama unahitaji'
                  : 'Update your event information as needed'
                }
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                  <FormField
                    control={form.control}
                    name="title"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-gray-200">
                          {language === 'sw' ? 'Jina la Tukio' : 'Event Title'} *
                        </FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            placeholder={language === 'sw' ? 'Weka jina la tukio lako' : 'Enter your event title'}
                            className="bg-black/50 border-gold-600/30 text-white placeholder:text-gray-400 focus:border-gold-400"
                            data-testid="input-title"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-gray-200">
                          {language === 'sw' ? 'Maelezo' : 'Description'}
                        </FormLabel>
                        <FormControl>
                          <Textarea
                            {...field}
                            rows={4}
                            placeholder={language === 'sw' ? 'Eleza kuhusu tukio lako...' : 'Describe your event...'}
                            className="bg-black/50 border-gold-600/30 text-white placeholder:text-gray-400 focus:border-gold-400"
                            data-testid="input-description"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="category"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-gray-200">
                            {language === 'sw' ? 'Aina ya Tukio' : 'Category'} *
                          </FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger className="bg-black/50 border-gold-600/30 text-white" data-testid="select-category">
                                <SelectValue placeholder={language === 'sw' ? 'Chagua aina' : 'Select category'} />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {categories.map((category) => (
                                <SelectItem key={category.value} value={category.value}>
                                  {category.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="venue"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-gray-200">
                            {language === 'sw' ? 'Mahali' : 'Venue'} *
                          </FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              placeholder={language === 'sw' ? 'Jina la mahali' : 'Venue name'}
                              className="bg-black/50 border-gold-600/30 text-white placeholder:text-gray-400 focus:border-gold-400"
                              data-testid="input-venue"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="location"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-gray-200">
                          {language === 'sw' ? 'Eneo' : 'Location'} *
                        </FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            placeholder={language === 'sw' ? 'Jiji, Mkoa' : 'City, Region'}
                            className="bg-black/50 border-gold-600/30 text-white placeholder:text-gray-400 focus:border-gold-400"
                            data-testid="input-location"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="date"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-gray-200 flex items-center gap-2">
                            <Calendar className="w-4 h-4" />
                            {language === 'sw' ? 'Tarehe' : 'Date'} *
                          </FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              type="date"
                              value={field.value instanceof Date && !isNaN(field.value.getTime()) ? field.value.toISOString().split('T')[0] : ''}
                              onChange={(e) => field.onChange(new Date(e.target.value))}
                              className="bg-black/50 border-gold-600/30 text-white focus:border-gold-400"
                              data-testid="input-date"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="time"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-gray-200 flex items-center gap-2">
                            <Clock className="w-4 h-4" />
                            {language === 'sw' ? 'Muda' : 'Time'} *
                          </FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              type="time"
                              className="bg-black/50 border-gold-600/30 text-white focus:border-gold-400"
                              data-testid="input-time"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="price"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-gray-200 flex items-center gap-2">
                            <DollarSign className="w-4 h-4" />
                            {language === 'sw' ? 'Bei (TZS)' : 'Price (TZS)'} *
                          </FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              type="number"
                              min="0"
                              placeholder="0"
                              className="bg-black/50 border-gold-600/30 text-white placeholder:text-gray-400 focus:border-gold-400"
                              data-testid="input-price"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="totalTickets"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-gray-200 flex items-center gap-2">
                            <Users className="w-4 h-4" />
                            {language === 'sw' ? 'Jumla ya Tiketi' : 'Total Tickets'} *
                          </FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              type="number"
                              min="1"
                              placeholder="100"
                              className="bg-black/50 border-gold-600/30 text-white placeholder:text-gray-400 focus:border-gold-400"
                              data-testid="input-totaltickets"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="imageUrl"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-gray-200">
                          {language === 'sw' ? 'Picha ya Tukio (URL)' : 'Event Image (URL)'}
                        </FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            type="url"
                            placeholder="https://example.com/image.jpg"
                            className="bg-black/50 border-gold-600/30 text-white placeholder:text-gray-400 focus:border-gold-400"
                            data-testid="input-imageurl"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="flex gap-4 pt-6">
                    <Button
                      type="submit"
                      disabled={updateEventMutation.isPending}
                      className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                      data-testid="button-update-event"
                    >
                      <Save className="w-4 h-4 mr-2" />
                      {updateEventMutation.isPending
                        ? (language === 'sw' ? 'Inahifadhi...' : 'Updating...')
                        : (language === 'sw' ? 'Badilisha Tukio' : 'Update Event')
                      }
                    </Button>
                    
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setLocation('/manage-events')}
                      className="px-6"
                      data-testid="button-cancel"
                    >
                      {language === 'sw' ? 'Ghairi' : 'Cancel'}
                    </Button>
                  </div>
                </form>
              </Form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}