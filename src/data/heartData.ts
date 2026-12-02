import type { PartInfo, QuizQuestion } from '../types/lab';

export const HEART_PARTS: Record<string, PartInfo> = {
  left_ventricle: {
    id: 'left_ventricle',
    nameUz: 'Chap qorincha',
    nameLatin: 'Ventriculus sinister',
    category: 'chamber',
    colorHex: '#dc2626',
    summary: 'Yurakning eng kuchli va devori eng qalin kamerasi.',
    functionDetails:
      'Kislorodga boy arterial qonni katta bosim bilan aortaga haydab, butun tana a’zolariga yetkazib beradi.',
    fact: 'Chap qorincha devori o‘ng qorinchaga qaraganda taxminan 3 baravar qalinroq bo‘ladi.',
  },
  right_ventricle: {
    id: 'right_ventricle',
    nameUz: 'O‘ng qorincha',
    nameLatin: 'Ventriculus dexter',
    category: 'chamber',
    colorHex: '#b91c1c',
    summary: 'Venoz qonni o‘pka arteriyasi orqali o‘pkaga yo‘naltiruvchi kamera.',
    functionDetails:
      'Karbonat angidridga boy qonni kichik qon aylanish doirasiga — o‘pkaga yuborib, gaz almashinuvini ta’minlaydi.',
    fact: 'Bu yerda bosim chap qorinchaga nisbatan 4–5 baravar pastroq bo‘ladi.',
  },
  left_atrium: {
    id: 'left_atrium',
    nameUz: 'Chap bo‘lmacha',
    nameLatin: 'Atrium sinistrum',
    category: 'chamber',
    colorHex: '#ef4444',
    summary: 'O‘pkadan qaytgan toza arterial qonni qabul qiluvchi yuqori kamera.',
    functionDetails:
      'To‘rtta o‘pka venasi orqali kislorodli qonni qabul qilib, mitral klapan orqali chap qorinchaga o‘tkazadi.',
    fact: 'Har bir yurak urishida avval bo‘lmachalar, so‘ngra qorinchalar qisqaradi.',
  },
  right_atrium: {
    id: 'right_atrium',
    nameUz: 'O‘ng bo‘lmacha',
    nameLatin: 'Atrium dextrum',
    category: 'chamber',
    colorHex: '#991b1b',
    summary: 'Butun tanadan qaytgan venoz qonni yig‘uvchi kamera.',
    functionDetails:
      'Yuqori va pastki kovak venalardan kelgan kislorodsiz qonni qabul qilib, o‘ng qorinchaga uzatadi.',
    fact: 'Yurakning tabiiy "batareyasi" — sinoatrial tugun aynan o‘ng bo‘lmachada joylashgan.',
  },
  aorta: {
    id: 'aorta',
    nameUz: 'Aorta ravog‘i',
    nameLatin: 'Arcus aortae',
    category: 'vessel',
    colorHex: '#f43f5e',
    summary: 'Inson tanasidagi eng yirik va elastik arterial qon tomiri.',
    functionDetails:
      'Chap qorinchadan chiqib, bosh, qo‘llar va barcha ichki a’zolarga kislorodli qon tarqatuvchi uchta yirik shoxchaga bo‘linadi.',
    fact: 'Katta yoshli insonda aortaning diametri taxminan 2.5–3 santimetrga teng.',
  },
  pulmonary_trunk: {
    id: 'pulmonary_trunk',
    nameUz: 'O‘pka arteriyasi',
    nameLatin: 'Truncus pulmonalis',
    category: 'vessel',
    colorHex: '#3b82f6',
    summary: 'Venoz qonni yurakdan o‘pkaga olib boruvchi asosiy tomir.',
    functionDetails:
      'O‘ng qorinchadan chiqib, chap va o‘ng o‘pka arteriyalariga ajraladi va qonni kislorod bilan to‘yintirish uchun o‘pkaga yetkazadi.',
    fact: 'Arteriya deb atalsa-da, ichida kislorodsiz (venoz) qon oqadigan yagona yirik arteriya tizimidir.',
  },
  vena_cava: {
    id: 'vena_cava',
    nameUz: 'Yuqori va pastki kovak venalar',
    nameLatin: 'Vena cava superior et inferior',
    category: 'vessel',
    colorHex: '#2563eb',
    summary: 'Tananing yuqori va pastki qismlaridan venoz qonni qaytaruvchi yirik tomirlar.',
    functionDetails:
      'Bosh, qo‘llar, gavda va oyoqlardan yig‘ilgan qonni to‘g‘ridan-to‘g‘ri o‘ng bo‘lmachaga olib keladi.',
    fact: 'Pastki kovak vena inson tanasidagi eng keng vena tomiri hisoblanadi.',
  },
  coronary_arteries: {
    id: 'coronary_arteries',
    nameUz: 'Toj (koronar) arteriyalar',
    nameLatin: 'Arteriae coronariae',
    category: 'coronary',
    colorHex: '#fb7185',
    summary: 'Yurak mushagining o‘zini oziqlantiruvchi qon tomirlar tarmog‘i.',
    functionDetails:
      'Yurak to‘xtovsiz ishlashi uchun uning mushak hujayralarini kislorod va ozuqa moddalari bilan uzluksiz ta’minlaydi.',
    fact: 'Bu tomirlar tiqilib qolishi yurak xuruji (infarkt) ga olib kelishi mumkin.',
  },
};

export const HEART_QUIZ: QuizQuestion[] = [
  {
    id: 'q1',
    question: 'Qaysi kamera kislorodli qonni butun tanaga (aortaga) haydaydi?',
    options: ['O‘ng bo‘lmacha', 'Chap qorincha', 'O‘ng qorincha', 'Chap bo‘lmacha'],
    correctIndex: 1,
    explanation:
      'Chap qorincha eng qalin mushak devoriga ega bo‘lib, qonni yuqori bosim bilan aortaga haydaydi.',
  },
  {
    id: 'q2',
    question: 'Yurakning tabiiy ritm beruvchi tuguni (SA node) qayerda joylashgan?',
    options: ['O‘ng bo‘lmachada', 'Chap qorinchada', 'Aorta ravog‘ida', 'O‘pka arteriyasida'],
    correctIndex: 0,
    explanation:
      'Sinoatrial tugun o‘ng bo‘lmachada joylashgan va yurakning urish tezligini belgilaydi.',
  },
  {
    id: 'q3',
    question: 'Yurak mushagining o‘zini qaysi tomirlar kislorod bilan ta’minlaydi?',
    options: ['Kovak venalar', 'O‘pka arteriyasi', 'Toj (koronar) arteriyalar', 'Uyqu arteriyasi'],
    correctIndex: 2,
    explanation:
      'Toj (koronar) arteriyalar aortaning boshlanish qismidan chiqib, yurak mushagini oziqlantiradi.',
  },
];
