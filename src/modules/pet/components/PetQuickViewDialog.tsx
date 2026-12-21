import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { PublicPetCard } from './PublicPetCard';
import { useLanguage } from '@/i18n/LanguageContext';

interface Props {
  userId: string;
  currentUserId?: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PetQuickViewDialog({ userId, currentUserId, open, onOpenChange }: Props) {
  const { language } = useLanguage();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm" onClick={(e) => e.stopPropagation()}>
        <DialogHeader>
          <DialogTitle>{language === 'vi' ? 'Linh thú Lumi' : 'Lumi Spirit Pet'}</DialogTitle>
        </DialogHeader>
        <PublicPetCard userId={userId} currentUserId={currentUserId} />
      </DialogContent>
    </Dialog>
  );
}
