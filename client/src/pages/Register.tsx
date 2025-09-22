import { useState } from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import StarParticleBackground from '@/components/StarParticleBackground';
import { UserPlus, LogIn } from 'lucide-react';

export default function Register() {
  const [, setLocation] = useLocation();
  const { register, isLoading } = useAuth();
  const { language } = useLanguage();
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    email: '',
    phone: '',
    firstName: '',
    lastName: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const registerData = {
        username: formData.username,
        password: formData.password,
        ...(formData.email && { email: formData.email }),
        ...(formData.phone && { phone: formData.phone }),
        ...(formData.firstName && { firstName: formData.firstName }),
        ...(formData.lastName && { lastName: formData.lastName }),
      };
      
      await register(registerData);
      setLocation('/');
    } catch (error) {
      // Error is handled in the auth context
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData(prev => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  return (
    <div className="relative min-h-screen bg-black overflow-hidden">
      <StarParticleBackground />
      
      <div className="relative z-10 flex items-center justify-center min-h-screen p-4">
        <Card className="w-full max-w-md bg-black/90 border-gold-600/20 backdrop-blur-sm">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-bold text-gold-400 mb-2">
              {language === 'sw' ? 'Jiandikishe TickPay' : 'Register for TickPay'}
            </CardTitle>
            <CardDescription className="text-gray-300">
              {language === 'sw' 
                ? 'Unda akaunti yako ya TickPay'
                : 'Create your TickPay account'
              }
            </CardDescription>
          </CardHeader>
          
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="firstName" className="text-gray-200">
                    {language === 'sw' ? 'Jina la Kwanza' : 'First Name'}
                  </Label>
                  <Input
                    id="firstName"
                    name="firstName"
                    type="text"
                    value={formData.firstName}
                    onChange={handleChange}
                    className="bg-black/50 border-gold-600/30 text-white placeholder:text-gray-400 focus:border-gold-400"
                    placeholder={language === 'sw' ? 'Jina lako' : 'Your first name'}
                    data-testid="input-firstName"
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="lastName" className="text-gray-200">
                    {language === 'sw' ? 'Jina la Mwisho' : 'Last Name'}
                  </Label>
                  <Input
                    id="lastName"
                    name="lastName"
                    type="text"
                    value={formData.lastName}
                    onChange={handleChange}
                    className="bg-black/50 border-gold-600/30 text-white placeholder:text-gray-400 focus:border-gold-400"
                    placeholder={language === 'sw' ? 'Jina la ukoo' : 'Your last name'}
                    data-testid="input-lastName"
                  />
                </div>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="username" className="text-gray-200">
                  {language === 'sw' ? 'Jina la Mtumiaji' : 'Username'} *
                </Label>
                <Input
                  id="username"
                  name="username"
                  type="text"
                  value={formData.username}
                  onChange={handleChange}
                  required
                  className="bg-black/50 border-gold-600/30 text-white placeholder:text-gray-400 focus:border-gold-400"
                  placeholder={language === 'sw' ? 'Chagua jina la mtumiaji' : 'Choose a username'}
                  data-testid="input-username"
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="email" className="text-gray-200">
                  {language === 'sw' ? 'Barua Pepe' : 'Email'}
                </Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  value={formData.email}
                  onChange={handleChange}
                  className="bg-black/50 border-gold-600/30 text-white placeholder:text-gray-400 focus:border-gold-400"
                  placeholder={language === 'sw' ? 'barua@mfano.com' : 'email@example.com'}
                  data-testid="input-email"
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="phone" className="text-gray-200">
                  {language === 'sw' ? 'Nambari ya Simu' : 'Phone Number'}
                </Label>
                <Input
                  id="phone"
                  name="phone"
                  type="tel"
                  value={formData.phone}
                  onChange={handleChange}
                  className="bg-black/50 border-gold-600/30 text-white placeholder:text-gray-400 focus:border-gold-400"
                  placeholder={language === 'sw' ? '+255 XXX XXX XXX' : '+255 XXX XXX XXX'}
                  data-testid="input-phone"
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="password" className="text-gray-200">
                  {language === 'sw' ? 'Nenosiri' : 'Password'} *
                </Label>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  value={formData.password}
                  onChange={handleChange}
                  required
                  className="bg-black/50 border-gold-600/30 text-white placeholder:text-gray-400 focus:border-gold-400"
                  placeholder={language === 'sw' ? 'Chagua nenosiri salama' : 'Choose a secure password'}
                  data-testid="input-password"
                />
              </div>
              
              <Button
                type="submit"
                className="w-full bg-gradient-to-r from-gold-600 to-gold-400 text-black font-semibold hover:from-gold-500 hover:to-gold-300 transition-all duration-200"
                disabled={isLoading}
                data-testid="button-register"
              >
                <UserPlus className="w-4 h-4 mr-2" />
                {isLoading 
                  ? (language === 'sw' ? 'Inapakia...' : 'Creating account...')
                  : (language === 'sw' ? 'Jiandikishe' : 'Register')
                }
              </Button>
              
              <div className="text-center">
                <p className="text-gray-400 text-sm">
                  {language === 'sw' ? 'Tayari una akaunti?' : 'Already have an account?'}
                </p>
                <Button
                  type="button"
                  variant="ghost"
                  className="text-gold-400 hover:text-gold-300 p-0 h-auto font-medium"
                  onClick={() => setLocation('/login')}
                  data-testid="link-login"
                >
                  <LogIn className="w-4 h-4 mr-1" />
                  {language === 'sw' ? 'Ingia hapa' : 'Login here'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}