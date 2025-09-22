import { useLanguage } from '@/contexts/LanguageContext';
import { Card, CardContent } from "@/components/ui/card";
import StarParticleBackground from '@/components/StarParticleBackground';
import { AlertCircle } from "lucide-react";

export default function NotFound() {
  const { t } = useLanguage();
  
  return (
    <div className="min-h-screen bg-background text-foreground overflow-hidden relative">
      <StarParticleBackground />
      <div className="relative w-full flex items-center justify-center min-h-screen z-10">
      <Card className="w-full max-w-md mx-4">
        <CardContent className="pt-6">
          <div className="flex mb-4 gap-2">
            <AlertCircle className="h-8 w-8 text-red-500" />
            <h1 className="text-2xl font-bold text-gray-900">{t('notFound.title')}</h1>
          </div>

          <p className="mt-4 text-sm text-gray-600">
            {t('notFound.message')}
          </p>
        </CardContent>
      </Card>
      </div>
    </div>
  );
}
