// Sitedeki tüm metinler burada. Yeni proje eklemek için projects listesine bir satır ekle.

export const profile = {
  name: 'Taha Özcan',
  role: 'Software Engineer',
  focus: ['Systems', 'Networking', 'Cloud'],
  location: 'Istanbul',
  status: 'Open to software & AI roles',
  about:
    'Software Engineering graduate working in enterprise IT operations. My focus is on systems, networking and cloud. I like using AI and automation in my work.',
  rotating: ['systems', 'networking', 'cloud', 'automation'],
}

export const links = [
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/taha-ozcan' },
  { label: 'GitHub', href: 'https://github.com/tahaozcn' },
  { label: 'Email', href: 'mailto:tahaozcan@gmail.com' },
]

// Kendi projeleri (GitHub). link yoksa repo private.
export const projects = [
  {
    id: 'tender',
    title: 'Tender Review Agent',
    kind: 'AI',
    text: 'Checks a supplier quote against the current tender, clause by clause. Claude gives each verdict, and code checks the evidence before accepting it. On my synthetic test set it found all 53 planted defects; a script without a model found 31.',
    tags: ['Python', 'FastAPI', 'Claude API', 'Docker'],
    href: 'https://github.com/tahaozcn/tender-review-agent',
    hrefLabel: 'code',
  },
  {
    id: 'calorieto',
    title: 'CalorieTo',
    kind: 'App',
    text: 'A calorie tracking app I built for myself. It logs a meal from one photo: the AI only names the foods and grams, and the calories come from a database. GitHub Actions runs the tests on every push.',
    tags: ['React Native', 'TypeScript', 'Supabase', 'GitHub Actions'],
    href: 'https://calorieto.vercel.app',
    hrefLabel: 'live',
  },
  {
    id: 'categorizer',
    title: 'AI Product Categorizer',
    kind: 'AI',
    text: 'My graduation project. Take a photo of something you want to sell: CLIP picks the category and Gemini Vision writes the description. React front end, Flask back end.',
    tags: ['React', 'Flask', 'CLIP', 'Gemini Vision'],
    href: 'https://github.com/tahaozcn/ai-product-categorizer',
    hrefLabel: 'code',
  },
  {
    id: 'lab',
    title: 'Linux & Networking Lab',
    kind: 'Infra',
    text: 'My own lab on Ubuntu virtual machines: users and permissions, systemd services, nginx, firewall rules and subnetting, plus a Bash script that reports system health. Every session is kept in Git.',
    tags: ['Linux', 'Networking', 'nginx', 'Bash'],
  },
]

// İşte yapılanlar: şirket adı yok.
export const work = [
  {
    id: 'rpa',
    title: 'Network Alert Bot',
    text: 'I built an RPA bot that reads network alerts, sorts them and forwards each one to the right team. It runs in production.',
    tags: ['RPA', 'Automation'],
  },
  {
    id: 'isp',
    title: 'Internet Provider Apps',
    text: 'Built and maintained the web and mobile apps of an internet provider in a 5-person team: sign-up, an infrastructure check and a speed test page.',
    tags: ['Next.js', 'React'],
  },
  {
    id: 'assets',
    title: 'Asset Management Panel',
    text: 'A React panel that tracks which equipment is assigned to whom and when it is returned. Deployed with Docker on the company’s own server.',
    tags: ['React', 'Docker'],
  },
  {
    id: 'archive',
    title: 'Document Archiving Tool',
    text: 'A Python tool that pulls customer contracts from the CRM through its API, prints them and archives them digitally.',
    tags: ['Python', 'REST API'],
  },
]

// Küçük denemeler
export const small = [
  { title: 'RAG Document QA', note: 'ask questions about a PDF', href: 'https://github.com/tahaozcn/rag-document-qa' },
  { title: 'Visual Search', note: 'find products by photo', href: 'https://github.com/tahaozcn/CCGAI' },
  { title: 'Currency Converter', note: 'React + live rates', href: 'https://github.com/tahaozcn/Currency-App' },
  { title: 'Product Carousel', note: 'vanilla JS case', href: 'https://github.com/tahaozcn/taha-ozcan-product-carousel' },
  { title: 'Scoreboard', note: 'basketball score tracker', href: 'https://github.com/tahaozcn/scoreboard' },
]

export const experience = [
  { role: 'Enterprise IT Operations', org: 'Identity, access & automation', when: 'Now' },
  { role: 'Software Engineer', org: 'Web, mobile & internal tools', when: '2025 – 26' },
  { role: 'Web Development Intern', org: 'Client websites', when: '2024' },
  { role: 'B.Eng. Software Engineering', org: 'Bahçeşehir University', when: '2025' },
]

export const stack = [
  'Linux', 'Networking', 'Docker', 'GitHub Actions', 'Python', 'TypeScript',
  'React', 'SQL', 'Supabase', 'Active Directory', 'Entra ID', 'Microsoft 365', 'RPA', 'Claude Code',
]

// Avatara tıklanınca sırayla söylenenler.
export const quips = [
  'Selam! Ben Taha 👋',
  'Have you tried turning it off and on again?',
  'It’s always DNS.',
  'Bu siteyi Claude ile birlikte yaptım.',
  'Ping me, I reply faster than ICMP.',
]
