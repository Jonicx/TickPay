import { useState } from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import StarParticleBackground from '@/components/StarParticleBackground';
import { LogIn, UserPlus } from 'lucide-react';

export default function Login() {
  const [, setLocation] = useLocation();
  const { login, isLoading } = useAuth();
  const { language } = useLanguage();
  const [formData, setFormData] = useState({
    username: '',
    password: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await login(formData.username, formData.password);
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
              {language === 'sw' ? 'Ingia TickPay' : 'Login to TickPay'}
            </CardTitle>
            <CardDescription className="text-gray-300">
              {language === 'sw' 
                ? 'Weka maelezo yako ya kuingia hapa chini'
                : 'Enter your login details below'
              }
            </CardDescription>
          </CardHeader>
          
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="username" className="text-gray-200">
                  {language === 'sw' ? 'Jina la Mtumiaji' : 'Username'}
                </Label>
                <Input
                  id="username"
                  name="username"
                  type="text"
                  value={formData.username}
                  onChange={handleChange}
                  required
                  className="bg-black/50 border-gold-600/30 text-white placeholder:text-gray-400 focus:border-gold-400"
                  placeholder={language === 'sw' ? 'Weka jina lako la mtumiaji' : 'Enter your username'}
                  data-testid="input-username"
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="password" className="text-gray-200">
                  {language === 'sw' ? 'Nenosiri' : 'Password'}
                </Label>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  value={formData.password}
                  onChange={handleChange}
                  required
                  className="bg-black/50 border-gold-600/30 text-white placeholder:text-gray-400 focus:border-gold-400"
                  placeholder={language === 'sw' ? 'Weka nenosiri lako' : 'Enter your password'}
                  data-testid="input-password"
                />
              </div>
              
              <Button
                type="submit"
                className="w-full bg-gradient-to-r from-gold-600 to-gold-400 text-black font-semibold hover:from-gold-500 hover:to-gold-300 transition-all duration-200"
                disabled={isLoading}
                data-testid="button-login"
              >
                <LogIn className="w-4 h-4 mr-2" />
                {isLoading 
                  ? (language === 'sw' ? 'Inapakia...' : 'Logging in...')
                  : (language === 'sw' ? 'Ingia' : 'Login')
                }
              </Button>
              
              <div className="text-center">
                <p className="text-gray-400 text-sm">
                  {language === 'sw' ? 'Hauna akaunti?' : "Don't have an account?"}
                </p>
                <Button
                  type="button"
                  variant="ghost"
                  className="text-gold-400 hover:text-gold-300 p-0 h-auto font-medium"
                  onClick={() => setLocation('/register')}
                  data-testid="link-register"
                >
                  <UserPlus className="w-4 h-4 mr-1" />
                  {language === 'sw' ? 'Jiandikishe hapa' : 'Register here'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}