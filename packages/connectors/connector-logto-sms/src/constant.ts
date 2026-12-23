import type { ConnectorMetadata, ManagedVerification } from '@logto/connector-kit';
import { ServiceConnector } from '@logto/connector-kit';

export const smsEndpoint = '/services/sms';
export const smsVerificationCheckEndpoint = '/services/sms/verifications/check';

/**
 * A code from Twilio Verify is valid for 10 minutes and allows 5 checks. Logto stops at 4, because
 * using all of them may block new verifications for the same number until the current one expires.
 */
export const verificationLimits: ManagedVerification['limits'] = {
  expirationDuration: 600,
  maxRetryAttempts: 4,
};

export const defaultMetadata: ConnectorMetadata = {
  id: ServiceConnector.Sms,
  target: ServiceConnector.Sms,
  platform: null,
  name: {
    en: 'Logto SMS service',
    de: 'Logto SMS-Dienst',
    es: 'Servicio de SMS de Logto',
    'fa-IR': 'سرویس پیامک لاگتو',
    fr: 'Service SMS Logto',
    it: 'Servizio SMS Logto',
    ja: 'Logto SMS サービス',
    ko: 'Logto SMS 서비스',
    'pl-PL': 'Usługa SMS Logto',
    'pt-BR': 'Serviço de SMS do Logto',
    'pt-PT': 'Serviço de SMS do Logto',
    ru: 'SMS-сервис Logto',
    'tr-TR': 'Logto SMS hizmeti',
    'zh-CN': 'Logto 短信服务',
    'zh-HK': 'Logto 短訊服務',
    'zh-TW': 'Logto 簡訊服務',
  },
  logo: './logo.svg',
  logoDark: './logo-dark.svg',
  description: {
    en: 'An out-of-the-box SMS solution for reliable verification code delivery.',
    de: 'Eine sofort einsatzbereite SMS-Lösung für eine zuverlässige Zustellung von Verifizierungscodes.',
    es: 'Una solución de SMS lista para usar para una entrega confiable de códigos de verificación.',
    'fa-IR': 'یک راهکار پیامک آماده برای استفاده جهت ارسال مطمئن کدهای تأیید.',
    fr: 'Une solution SMS clé en main pour une livraison fiable des codes de vérification.',
    it: 'Una soluzione SMS pronta all’uso per una consegna affidabile dei codici di verifica.',
    ja: '即座に利用可能な SMS ソリューションで、認証コードの信頼性の高い配信を保証します。',
    ko: '즉시 사용 가능한 SMS 솔루션으로 안정적인 인증 코드 전송을 보장합니다.',
    'pl-PL':
      'Gotowe do użycia rozwiązanie SMS zapewniające niezawodne dostarczanie kodów weryfikacyjnych.',
    'pt-BR': 'Uma solução de SMS pronta para uso para entrega confiável de códigos de verificação.',
    'pt-PT': 'Uma solução de SMS pronta a usar para entrega fiável de códigos de verificação.',
    ru: 'Готовое к использованию SMS-решение для надежной доставки кодов подтверждения.',
    'tr-TR':
      'Doğrulama kodlarının güvenilir şekilde iletilmesi için kullanıma hazır bir SMS çözümü.',
    'zh-CN': '一款开箱即用的短信解决方案，保证可靠的验证码投递。',
    'zh-HK': '一個即插即用的短訊解決方案，保證可靠的驗證碼傳遞。',
    'zh-TW': '一個開箱即用的簡訊解決方案，保證可靠的驗證碼傳遞。',
  },
  readme: './README.md',
  formItems: [],
};
