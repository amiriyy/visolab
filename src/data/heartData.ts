import type { PartInfo, QuizQuestion } from '../types/lab';

export const HEART_PARTS: Record<string, PartInfo> = {
  'left-ventricle': {
    id: 'left-ventricle',
    nameUz: 'Chap qorincha',
    nameLatin: 'Ventriculus sinister',
    category: 'chamber',
    colorHex: '#dc2626',
    summary: 'Yurakning eng kuchli va devori eng qalin kamerasi.',
    functionDetails:
      'Kislorodga boy arterial qonni katta bosim bilan aortaga haydab, butun tana a’zolariga yetkazib beradi.',
    fact: 'Chap qorincha devori o‘ng qorinchaga qaraganda taxminan 3 baravar qalinroq bo‘ladi.',
  },
  'right-ventricle': {
    id: 'right-ventricle',
    nameUz: 'O‘ng qorincha',
    nameLatin: 'Ventriculus dexter',
    category: 'chamber',
    colorHex: '#b91c1c',
    summary: 'Venoz qonni o‘pka arteriyasi orqali o‘pkaga yo‘naltiruvchi kamera.',
    functionDetails:
      'Karbonat angidridga boy qonni kichik qon aylanish doirasiga — o‘pkaga yuborib, gaz almashinuvini ta’minlaydi.',
    fact: 'Bu yerda bosim chap qorinchaga nisbatan 4–5 baravar pastroq bo‘ladi.',
  },
  'ventricular-wall': {
    id: 'ventricular-wall',
    nameUz: 'Miokard (Qorincha devori)',
    nameLatin: 'Myocardium',
    category: 'chamber',
    colorHex: '#991b1b',
    summary: 'Yurakning qisqarishini ta’minlovchi kuchli mushak qavati.',
    functionDetails:
      'Maxsus ko‘ndalang-targ‘il yurak mushak tolalaridan tashkil topgan bo‘lib, umr bo‘yi charchamasdan ritmik qisqaradi.',
    fact: 'Inson yuragi bir kunda o‘rtacha 100 000 marta qisqarib, ~7 500 litr qon haydaydi.',
  },
  'left-atrium': {
    id: 'left-atrium',
    nameUz: 'Chap bo‘lmacha',
    nameLatin: 'Atrium sinistrum',
    category: 'chamber',
    colorHex: '#ef4444',
    summary: 'O‘pkadan qaytgan toza arterial qonni qabul qiluvchi yuqori kamera.',
    functionDetails:
      'To‘rtta o‘pka venasi orqali kislorodli qonni qabul qilib, mitral klapan orqali chap qorinchaga o‘tkazadi.',
    fact: 'Har bir yurak urishida avval bo‘lmachalar, so‘ngra qorinchalar qisqaradi.',
  },
  'right-atrium': {
    id: 'right-atrium',
    nameUz: 'O‘ng bo‘lmacha',
    nameLatin: 'Atrium dextrum',
    category: 'chamber',
    colorHex: '#b91c1c',
    summary: 'Butun tanadan qaytgan venoz qonni yig‘uvchi kamera.',
    functionDetails:
      'Yuqori va pastki kovak venalardan kelgan kislorodsiz qonni qabul qilib, o‘ng qorinchaga uzatadi.',
    fact: 'Yurakning tabiiy "batareyasi" — sinoatrial tugun aynan o‘ng bo‘lmachada joylashgan.',
  },
  'ascending-aorta': {
    id: 'ascending-aorta',
    nameUz: 'Ko‘tariluvchi aorta',
    nameLatin: 'Aorta ascendens',
    category: 'vessel',
    colorHex: '#f43f5e',
    summary: 'Chap qorinchadan bevosita chiqadigan aortaning boshlang‘ich qismi.',
    functionDetails:
      'Aorta klapanidan so‘ng boshlanib, toj arteriyalariga shox beradi va aorta ravog‘iga ulanadi.',
    fact: 'Yurak qisqarganda eng yuqori qon bosimi aynan shu qismga tushadi.',
  },
  'aortic-arch': {
    id: 'aortic-arch',
    nameUz: 'Aorta ravog‘i',
    nameLatin: 'Arcus aortae',
    category: 'vessel',
    colorHex: '#fb7185',
    summary: 'Inson tanasidagi eng yirik arterial qon tomir ravog‘i.',
    functionDetails:
      'Bosh, bo‘yin va qo‘llarga kislorodli qon yetkazib beruvchi uchta yirik arteriya shoxchasini chiqaradi.',
    fact: 'Katta yoshli insonda aortaning diametri taxminan 2.5–3 santimetrga teng.',
  },
  'pulmonary-trunk': {
    id: 'pulmonary-trunk',
    nameUz: 'O‘pka arteriyasi',
    nameLatin: 'Truncus pulmonalis',
    category: 'vessel',
    colorHex: '#3b82f6',
    summary: 'Venoz qonni yurakdan o‘pkaga olib boruvchi asosiy tomir.',
    functionDetails:
      'O‘ng qorinchadan chiqib, chap va o‘ng o‘pka arteriyalariga ajraladi va qonni kislorod bilan to‘yintirish uchun o‘pkaga yetkazadi.',
    fact: 'Arteriya deb atalsa-da, ichida kislorodsiz (venoz) qon oqadigan yagona yirik arteriya tizimidir.',
  },
  'superior-vena-cava': {
    id: 'superior-vena-cava',
    nameUz: 'Yuqori kovak vena',
    nameLatin: 'Vena cava superior',
    category: 'vessel',
    colorHex: '#2563eb',
    summary: 'Bosh va qo‘llardan venoz qonni qaytaruvchi yirik tomir.',
    functionDetails:
      'Tananing yuqori qismidan yig‘ilgan kislorodsiz qonni to‘g‘ridan-to‘g‘ri o‘ng bo‘lmachaga olib keladi.',
    fact: 'Kovak venalarda klapanlar bo‘lmaydi — qon gravitatsiya va ko‘krak bosimi yordamida oqadi.',
  },
  'left-coronary': {
    id: 'left-coronary',
    nameUz: 'Chap toj (koronar) arteriya',
    nameLatin: 'Arteria coronaria sinistra',
    category: 'coronary',
    colorHex: '#fb7185',
    summary: 'Yurakning chap qismini oziqlantiruvchi asosiy toj tomir.',
    functionDetails:
      'Chap qorincha va chap bo‘lmacha mushaklarini kislorod va ozuqa moddalari bilan uzluksiz ta’minlaydi.',
    fact: 'Bu tomirning tiqilib qolishi og‘ir miokard infarktiga olib kelishi mumkin.',
  },
  'right-coronary': {
    id: 'right-coronary',
    nameUz: 'O‘ng toj (koronar) arteriya',
    nameLatin: 'Arteria coronaria destra',
    category: 'coronary',
    colorHex: '#f43f5e',
    summary: 'Yurakning o‘ng qismini va ritm tugunini oziqlantiruvchi tomir.',
    functionDetails:
      'O‘ng bo‘lmacha, o‘ng qorincha hamda yurakning o‘tkazuvchi tizimini qon bilan ta’minlaydi.',
    fact: 'Koronar arteriyalar yurak bo‘shashgan (diastola) paytida eng faol qon bilan to‘ladi.',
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
