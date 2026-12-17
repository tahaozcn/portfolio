// Sitedeki tüm metinler burada. Yeni proje eklemek için projects listesine bir satır ekle.
// TODO(Taha): e-posta linkini doldur.

export const profile = {
  name: 'Taha Özcan',
  role: 'Software Engineer',
  focus: ['Systems', 'Networking', 'Cloud'],
  location: 'Istanbul',
  status: 'Open to systems & cloud roles',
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
    id: 'calorieto',
    title: 'CalorieTo',
    kind: 'App',
    text: 'AI-assisted calorie tracking app. Expo / React Native client in TypeScript on Supabase, with PostgreSQL and Row Level Security. GitHub Actions runs tests and security checks on every push and deploys database changes automatically.',
    tags: ['React Native', 'TypeScript', 'Supabase', 'GitHub Actions'],
    href: 'https://calorieto.vercel.app',
    hrefLabel: 'live',
    screen: ['$ gh run watch', '✓ tests      passed', '✓ security   passed', '→ db migrated'],
  },
  {
    id: 'categorizer',
    title: 'AI Product Categorizer',
    kind: 'AI',
    text: 'An e-commerce platform that sorts products into categories from a single photo and writes the product description. CLIP handles the classification, Gemini Vision writes the text. React front end, Flask API.',
    tags: ['React', 'Flask', 'CLIP', 'Gemini Vision'],
    href: 'https://github.com/tahaozcn/ai-product-categorizer',
    hrefLabel: 'code',
    screen: ['$ classify shoe.jpg', 'category  sneakers', 'conf      0.94', '→ description ready'],
  },
  {
    id: 'rag',
    title: 'RAG Document QA',
    kind: 'AI',
    text: 'Upload a PDF and ask it anything. The text is split, embedded and searched with FAISS, and answers come from the matching parts of the document.',
    tags: ['Python', 'LangChain', 'FAISS', 'Streamlit'],
    href: 'https://github.com/tahaozcn/rag-document-qa',
    hrefLabel: 'code',
    screen: ['$ ask "notice period?"', 'chunks    4 found', '→ "30 days, p.12"', ''],
  },
  {
    id: 'lab',
    title: 'Linux & Cloud Lab',
    kind: 'Infra',
    text: 'My own lab on Ubuntu virtual machines: users, permissions, systemd services and an nginx web server. Every session is documented in Git. Next up: networking, Bash automation, Azure, Docker and Terraform.',
    tags: ['Linux', 'systemd', 'nginx', 'Git'],
    screen: ['$ systemctl status nginx', '● active (running)', '$ ss -tlnp', 'LISTEN 0.0.0.0:80'],
  },
]

// İşte yapılanlar: şirket adı yok.
export const work = [
  {
    id: 'dispatch',
    title: 'Request Dispatch Bot',
    text: 'Co-developed an RPA bot that sorts incoming requests and alerts and assigns each one to the right on-shift specialist. It runs in production and replaced manual distribution.',
    tags: ['RPA', 'Automation'],
    screen: ['$ dispatch --watch', 'req #4821  vpn', '→ assigned: on-shift', 'queue 0'],
  },
  {
    id: 'chatbot',
    title: 'Internal Request Chatbot',
    text: 'Co-developed a chatbot that lets the team list and look up past requests in plain language instead of digging through the ticket system.',
    tags: ['Chatbot', 'AI'],
    screen: ['> last vpn issues?', '3 results found', '→ #4710  #4688  #4651', ''],
  },
  {
    id: 'assets',
    title: 'Asset Management Panel',
    text: 'A React panel to track office and personal equipment across the company, packaged with Docker so it runs the same on any machine.',
    tags: ['React', 'Docker'],
    screen: ['$ docker compose up', 'panel   running', 'assets  312', 'owners  48'],
  },
  {
    id: 'archive',
    title: 'Document Archiving Tool',
    text: 'A Python tool that pulls customer contracts through the CRM API, prints them and keeps a digital archive, replacing the paper-only workflow.',
    tags: ['Python', 'REST API'],
    screen: ['$ python archive.py', 'fetched   27', 'printed   27', 'archived  27'],
  },
]

// Küçük denemeler
export const small = [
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
