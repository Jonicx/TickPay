import { useLocation } from 'wouter';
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
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import StarParticleBackground from '@/components/StarParticleBackground';
import { Calendar, MapPin, Users, DollarSign, Clock, Save, ArrowLeft } from 'lucide-react';
import { insertEventSchema, type InsertEvent } from '@shared/schema';
import { z } from 'zod';

// Form schema with additional validations  
const createEventSchema = insertEventSchema.omit({
  organizerId: true,
  weather: true,
  transport: true,
  isActive: true,
  coordinates: true,
}).extend({
  totalTickets: z.string().transform((val) => parseInt(val)).pipe(z.number().int().positive("Total tickets must be a positive integer")),
});

type CreateEventFormData = z.infer<typeof createEventSchema>;

export default function CreateEvent() {
  const [, setLocation] = useLocation();
  const { user, isAuthenticated } = useAuth();
  const { language } = useLanguage();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const form = useForm<CreateEventFormData>({
    resolver: zodResolver(createEventSchema),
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

  const createEventMutation = useMutation({
    mutationFn: async (formData: CreateEventFormData) => {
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

      const eventData: InsertEvent = {
        ...formData,
        date: eventDate,
        totalTickets: formData.totalTickets,
        imageUrl: formData.imageUrl || null,
        coordinates: null,
        weather: null,
        transport: null,
        isActive: true,
      };

      const response = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(eventData),
      });
      
      if (!response.ok) {
        const error = await response.json();
        // Handle server validation errors by setting field-level errors
        if (error.errors && Array.isArray(error.errors)) {
          error.errors.forEach((validationError: any) => {
            if (validationError.path && validationError.path.length > 0) {
              const fieldName = validationError.path[0] as keyof CreateEventFormData;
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
      toast({
        title: language === 'sw' ? 'Tukio limeundwa!' : 'Event created!',
        description: language === 'sw' ? 'Tukio lako limeundwa kikamilifu.' : 'Your event has been created successfully.',
      });
      setLocation('/manage-events');
    },
    onError: (error: any) => {
      toast({
        title: language === 'sw' ? 'Hitilafu ya kuunda tukio' : 'Event creation error',
        description: error.message || (language === 'sw' ? 'Kulikuwa na tatizo katika kuunda tukio' : 'There was an error creating the event'),
        variant: 'destructive',
      });
    },
  });

  const onSubmit = (data: CreateEventFormData) => {
    createEventMutation.mutate(data);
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
              {language === 'sw' ? 'Unda Tukio Jipya' : 'Create New Event'}
            </h1>
            <p className="text-gray-300">
              {language === 'sw' 
                ? 'Jaza maelezo ya tukio lako hapa chini' 
                : 'Fill in the details for your event below'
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
                  ? 'Weka maelezo ya kina ya tukio lako'
                  : 'Provide detailed information about your event'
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
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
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
                      disabled={createEventMutation.isPending}
                      className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                      data-testid="button-create-event"
                    >
                      <Save className="w-4 h-4 mr-2" />
                      {createEventMutation.isPending
                        ? (language === 'sw' ? 'Inahifadhi...' : 'Creating...')
                        : (language === 'sw' ? 'Unda Tukio' : 'Create Event')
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