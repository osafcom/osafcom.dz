import type { Locale } from "./i18n/config";

// General terms of sale and online payment. A starting text for the company to review with its
// lawyer; SATIM asks that they be shown and accepted before paying.

type Section = { title: string; body: string };

export const TERMS: Record<Locale, { title: string; intro: string; sections: Section[] }> = {
  fr: {
    title: "Conditions générales de vente et de paiement",
    intro: "Les présentes conditions régissent les ventes de biens et de services conclues avec SPAS OSAFCOM, Médéa (Algérie), sur ce site ou par devis.",
    sections: [
      { title: "1. Commandes et devis", body: "Une commande est ferme après confirmation par OSAFCOM ou après acceptation écrite d’un devis, notamment depuis son QR code. Le devis indique sa durée de validité, les prix, les taxes, le délai et les conditions de paiement." },
      { title: "2. Prix", body: "Les prix sont en dinars algériens. Les taxes applicables figurent sur le devis et la facture. Le droit de timbre s’ajoute aux factures réglées en espèces." },
      { title: "3. Paiement en ligne", body: "Le paiement par carte CIB ou Edahabia s’effectue sur la plateforme sécurisée de la SATIM. OSAFCOM ne reçoit ni ne conserve votre numéro de carte. Un reçu est disponible après le paiement, à imprimer, télécharger ou recevoir par e-mail. En cas de difficulté de paiement, la SATIM répond au 3020." },
      { title: "4. Livraison", body: "Les délais figurent sur le devis. La livraison donne lieu à un bon de livraison que le client signe à réception. Toute réserve doit être portée sur ce bon." },
      { title: "5. Garantie et service après-vente", body: "La durée de garantie des produits figure sur le bon de livraison ; elle court à compter de la livraison et couvre les défauts de fabrication, hors mauvaise utilisation et usure normale." },
      { title: "6. Annulation et remboursement", body: "Une commande peut être annulée avant sa préparation. Un montant payé en ligne pour une commande annulée ou non livrée est remboursé sur la carte utilisée ou par virement." },
      { title: "7. Données personnelles", body: "Les informations saisies servent au traitement des devis, commandes et factures, conformément à la loi n° 18-07 relative à la protection des données à caractère personnel. Vous pouvez demander leur consultation ou correction à support@osafcom.dz." },
      { title: "8. Réclamations et litiges", body: "Écrivez à support@osafcom.dz. À défaut d’accord amiable, les tribunaux de Médéa sont compétents, selon le droit algérien." },
    ],
  },
  en: {
    title: "General terms of sale and payment",
    intro: "These terms apply to goods and services sold by SPAS OSAFCOM, Médéa (Algeria), on this site or by quote. The French text prevails.",
    sections: [
      { title: "1. Orders and quotes", body: "An order is firm once OSAFCOM confirms it, or once a quote is accepted in writing, including from its QR code. The quote states its validity, prices, taxes, delivery time and payment terms." },
      { title: "2. Prices", body: "Prices are in Algerian dinars. Taxes appear on the quote and the invoice. Stamp duty is added to invoices paid in cash." },
      { title: "3. Online payment", body: "Payment by CIB or Edahabia card takes place on SATIM’s secure platform. OSAFCOM never receives or keeps your card number. A receipt can be printed, downloaded or e-mailed. For payment problems, SATIM answers on 3020." },
      { title: "4. Delivery", body: "Delivery times are on the quote. Each delivery comes with a delivery note signed on receipt; note any reservation on it." },
      { title: "5. Warranty and after-sales", body: "The warranty period is on the delivery note, runs from delivery and covers manufacturing defects, not misuse or normal wear." },
      { title: "6. Cancellation and refunds", body: "An order can be cancelled before it is prepared. Money paid online for an order cancelled or not delivered is returned to the card or by transfer." },
      { title: "7. Personal data", body: "The information you give is used for quotes, orders and invoices, under law 18-07 on personal data. Ask support@osafcom.dz to see or correct it." },
      { title: "8. Complaints and disputes", body: "Write to support@osafcom.dz. Failing an amicable solution, the courts of Médéa apply Algerian law." },
    ],
  },
  ar: {
    title: "الشروط العامة للبيع والدفع",
    intro: "تنظم هذه الشروط بيع السلع والخدمات من طرف SPAS OSAFCOM، المدية (الجزائر)، عبر هذا الموقع أو بعرض سعر. النص الفرنسي هو المرجع.",
    sections: [
      { title: "1. الطلبيات وعروض الأسعار", body: "تصبح الطلبية نهائية بعد تأكيدها من OSAFCOM أو بعد قبول عرض السعر كتابياً، بما في ذلك عبر رمز QR. يبين العرض مدة صلاحيته والأسعار والرسوم وأجل التسليم وشروط الدفع." },
      { title: "2. الأسعار", body: "الأسعار بالدينار الجزائري. تظهر الرسوم المطبقة في عرض السعر والفاتورة. يضاف حق الطابع على الفواتير المدفوعة نقداً." },
      { title: "3. الدفع الإلكتروني", body: "يتم الدفع ببطاقة CIB أو الذهبية على منصة SATIM المؤمنة. لا تطّلع OSAFCOM على رقم بطاقتكم ولا تحتفظ به. يمكن طباعة الوصل أو تحميله أو استلامه بالبريد الإلكتروني. عند وجود مشكل في الدفع تجيب SATIM على 3020." },
      { title: "4. التسليم", body: "آجال التسليم مبينة في عرض السعر. يرفق كل تسليم بوصل يوقعه الزبون عند الاستلام، وتدوَّن عليه التحفظات." },
      { title: "5. الضمان وخدمة ما بعد البيع", body: "مدة الضمان مبينة في وصل التسليم وتبدأ من تاريخه، وتغطي عيوب الصنع دون سوء الاستعمال أو الاهتراء العادي." },
      { title: "6. الإلغاء والاسترداد", body: "يمكن إلغاء الطلبية قبل تحضيرها. يُرد المبلغ المدفوع إلكترونياً عن طلبية ملغاة أو غير مسلمة على البطاقة أو بتحويل." },
      { title: "7. المعطيات الشخصية", body: "تستعمل معلوماتكم لمعالجة عروض الأسعار والطلبيات والفواتير وفق القانون 18-07. لطلب الاطلاع عليها أو تصحيحها: support@osafcom.dz." },
      { title: "8. الشكاوى والنزاعات", body: "راسلونا على support@osafcom.dz. وعند تعذر الحل الودي تختص محاكم المدية طبقاً للقانون الجزائري." },
    ],
  },
};
