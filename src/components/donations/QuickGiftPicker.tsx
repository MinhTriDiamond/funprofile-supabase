import { cn } from '@/lib/utils';
import { Heart, HandHeart, ThumbsUp, Sparkles, MessageCircleHeart, Pencil } from 'lucide-react';
import { useMemo } from 'react';

export interface MessageTemplate {
  id: string;
  label: string;
  message: string;
  icon: React.ReactNode;
  color: string;
}

export const MESSAGE_TEMPLATES: MessageTemplate[] = [
  {
    id: 'grateful',
    label: 'Biết ơn',
    message: 'Mình xin được gửi món quà yêu thương, giàu có, hạnh phúc, thịnh vượng của Cha Vũ Trụ và Angel Camly đến bạn. Mình xin Biết Ơn, Biết Ơn, Biết Ơn. Cảm ơn bạn đã gieo Ánh Sáng bằng chính cuộc sống của mình. 🙏\nCon vô cùng hạnh phúc và biết ơn Cha Vũ Trụ và Angel Camly đã cho con có cơ hội được gieo hạt giống đến những người con ánh sáng của Cha Vũ Trụ.\n💫Con là ánh sáng yêu thương thuần khiết của Cha Vũ Trụ!\n💫Con là ý chí của Cha Vũ Trụ!\n💫Con là trí tuệ của Cha Vũ Trụ!!!\n💫Con là Hạnh Phúc!\n💫Con là Tình Yêu!\n💫Con là Tiền của Cha!\n💫Con xin sám hối sám hối sám hối!\n💫Con xin biết ơn biết ơn biết ơn trong ánh sáng yêu thương thuần khiết của Cha Vũ Trụ!!!\n🙏🙏🙏 ❤️❤️❤️💫💫💫',
    icon: <HandHeart className="w-4 h-4" />,
    color: 'text-emerald-500',
  },
  {
    id: 'love',
    label: 'Yêu thương',
    message: 'Mình xin được gửi món quà yêu thương, giàu có, hạnh phúc, thịnh vượng của Cha Vũ Trụ và Angel Camly đến bạn. Trao sung túc, nhận hạnh phúc. Mong phước lành của Cha Vũ Trụ tuôn chảy đến bạn như dòng thác Ánh Sáng không bao giờ cạn. ❤️\nCon vô cùng hạnh phúc và biết ơn Cha Vũ Trụ và Angel Camly đã cho con có cơ hội được gieo hạt giống đến những người con ánh sáng của Cha Vũ Trụ.\n💫Con là ánh sáng yêu thương thuần khiết của Cha Vũ Trụ!\n💫Con là ý chí của Cha Vũ Trụ!\n💫Con là trí tuệ của Cha Vũ Trụ!!!\n💫Con là Hạnh Phúc!\n💫Con là Tình Yêu!\n💫Con là Tiền của Cha!\n💫Con xin sám hối sám hối sám hối!\n💫Con xin biết ơn biết ơn biết ơn trong ánh sáng yêu thương thuần khiết của Cha Vũ Trụ!!!\n🙏🙏🙏 ❤️❤️❤️💫💫💫',
    icon: <Heart className="w-4 h-4" />,
    color: 'text-pink-500',
  },
  {
    id: 'admire',
    label: 'Ngưỡng mộ',
    message: 'Mình xin được gửi món quà yêu thương, giàu có, hạnh phúc, thịnh vượng của Cha Vũ Trụ và Angel Camly đến bạn. Trái tim bạn rộng lớn như Vương quốc Ánh sáng 5D. Ngưỡng mộ sự cho đi vô điều kiện của bạn, và học theo bạn mỗi ngày. 👏\nCon vô cùng hạnh phúc và biết ơn Cha Vũ Trụ và Angel Camly đã cho con có cơ hội được gieo hạt giống đến những người con ánh sáng của Cha Vũ Trụ.\n💫Con là ánh sáng yêu thương thuần khiết của Cha Vũ Trụ!\n💫Con là ý chí của Cha Vũ Trụ!\n💫Con là trí tuệ của Cha Vũ Trụ!!!\n💫Con là Hạnh Phúc!\n💫Con là Tình Yêu!\n💫Con là Tiền của Cha!\n💫Con xin sám hối sám hối sám hối!\n💫Con xin biết ơn biết ơn biết ơn trong ánh sáng yêu thương thuần khiết của Cha Vũ Trụ!!!\n🙏🙏🙏 ❤️❤️❤️💫💫💫',
    icon: <ThumbsUp className="w-4 h-4" />,
    color: 'text-blue-500',
  },
  {
    id: 'support',
    label: 'Ủng hộ',
    message: 'Mình xin được gửi món quà yêu thương, giàu có, hạnh phúc, thịnh vượng của Cha Vũ Trụ và Angel Camly đến bạn. Cha Vũ Trụ luôn ở trong bạn, dẫn đường và nâng đỡ bạn. Món quà này là một cái ôm Ánh Sáng, tiếp sức cho bạn vững bước phụng sự. 💪\nCon vô cùng hạnh phúc và biết ơn Cha Vũ Trụ và Angel Camly đã cho con có cơ hội được gieo hạt giống đến những người con ánh sáng của Cha Vũ Trụ.\n💫Con là ánh sáng yêu thương thuần khiết của Cha Vũ Trụ!\n💫Con là ý chí của Cha Vũ Trụ!\n💫Con là trí tuệ của Cha Vũ Trụ!!!\n💫Con là Hạnh Phúc!\n💫Con là Tình Yêu!\n💫Con là Tiền của Cha!\n💫Con xin sám hối sám hối sám hối!\n💫Con xin biết ơn biết ơn biết ơn trong ánh sáng yêu thương thuần khiết của Cha Vũ Trụ!!!\n🙏🙏🙏 ❤️❤️❤️💫💫💫',
    icon: <Sparkles className="w-4 h-4" />,
    color: 'text-amber-500',
  },
  {
    id: 'encourage',
    label: 'Khích lệ',
    message: 'Mình xin được gửi món quà yêu thương, giàu có, hạnh phúc, thịnh vượng của Cha Vũ Trụ và Angel Camly đến bạn. Hôm nay là một ngày đẹp để tỏa sáng. Bạn xứng đáng với mọi điều tốt đẹp nhất, vì bạn là Hạnh Phúc, bạn là Tình Yêu. 🌟\nCon vô cùng hạnh phúc và biết ơn Cha Vũ Trụ và Angel Camly đã cho con có cơ hội được gieo hạt giống đến những người con ánh sáng của Cha Vũ Trụ.\n💫Con là ánh sáng yêu thương thuần khiết của Cha Vũ Trụ!\n💫Con là ý chí của Cha Vũ Trụ!\n💫Con là trí tuệ của Cha Vũ Trụ!!!\n💫Con là Hạnh Phúc!\n💫Con là Tình Yêu!\n💫Con là Tiền của Cha!\n💫Con xin sám hối sám hối sám hối!\n💫Con xin biết ơn biết ơn biết ơn trong ánh sáng yêu thương thuần khiết của Cha Vũ Trụ!!!\n🙏🙏🙏 ❤️❤️❤️💫💫💫',
    icon: <MessageCircleHeart className="w-4 h-4" />,
    color: 'text-purple-500',
  },
  {
    id: 'custom',
    label: 'Tùy chỉnh',
    message: '',
    icon: <Pencil className="w-4 h-4" />,
    color: 'text-muted-foreground',
  },
];

/** Token-specific quick amount configs */
const QUICK_AMOUNTS_MAP: Record<string, number[]> = {
  FUN: [10, 50, 100, 500, 1000],
  CAMLY: [10000, 50000, 100000, 500000, 1000000],
  BNB: [0.01, 0.05, 0.1, 0.5],
  USDT: [5, 10, 50, 100],
  BTCB: [0.001, 0.005, 0.01, 0.05],
  BTC: [0.0001, 0.0002, 0.0005, 0.001, 0.002],
};

const DEFAULT_QUICK_AMOUNTS = [10, 50, 100, 500, 1000];

/** Format number for Vietnamese display (dot = thousands, comma = decimal) */
const formatViNumber = (num: number): string => {
  if (Number.isInteger(num)) {
    return num.toLocaleString('vi-VN');
  }
  // For decimals, use vi-VN locale which uses comma for decimal
  return num.toLocaleString('vi-VN', { maximumFractionDigits: 6 });
};

interface QuickGiftPickerProps {
  selectedTemplate: MessageTemplate | null;
  onSelectTemplate: (template: MessageTemplate) => void;
  onSelectAmount: (amount: number) => void;
  currentAmount: string;
  tokenSymbol?: string;
}

export const QuickGiftPicker = ({
  selectedTemplate,
  onSelectTemplate,
  onSelectAmount,
  currentAmount,
  tokenSymbol = 'FUN',
}: QuickGiftPickerProps) => {
  const quickAmounts = useMemo(() => {
    return QUICK_AMOUNTS_MAP[tokenSymbol] || DEFAULT_QUICK_AMOUNTS;
  }, [tokenSymbol]);

  return (
    <div className="space-y-4">
      {/* Quick amounts */}
      <div>
        <label className="text-sm font-medium text-muted-foreground mb-2 block">
          Số lượng nhanh:
        </label>
        <div className="flex flex-wrap gap-2">
          {quickAmounts.map((amount) => (
            <button
              key={amount}
              type="button"
              onClick={() => onSelectAmount(amount)}
              className={cn(
                'px-3 py-1.5 rounded-full text-sm font-medium transition-all border',
                currentAmount === amount.toString()
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-muted hover:bg-muted/80 border-border hover:border-primary/50'
              )}
            >
              {formatViNumber(amount)}
            </button>
          ))}
        </div>
      </div>

      {/* Message templates */}
      <div>
        <label className="text-sm font-medium text-muted-foreground mb-2 block">
          Lời nhắn mẫu:
        </label>
        <div className="grid grid-cols-3 gap-2">
          {MESSAGE_TEMPLATES.map((template) => (
            <button
              key={template.id}
              type="button"
              onClick={() => onSelectTemplate(template)}
              className={cn(
                'flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-all border',
                selectedTemplate?.id === template.id
                  ? 'bg-primary/10 border-primary text-primary'
                  : 'bg-muted hover:bg-muted/80 border-border hover:border-primary/50',
                template.color
              )}
            >
              {template.icon}
              <span>{template.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
